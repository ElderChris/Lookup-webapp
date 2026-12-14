// =============================================================================
// src/jobs/queue.js — BullMQ queue setup
// =============================================================================
// Infrastruttura per background jobs. Ogni tipo di job vive in una queue
// dedicata (permette rate limit / priority / retry policy separate).
//
// Le queue registrate qui:
//   - `overdue-loans` — controllo prestiti scaduti + reminder
//   - `upcoming-deadline` — avviso qualche giorno prima della scadenza
//   - `retention` — pulizia notturna dei dati da non conservare (jobs/retention.js)
//   - `moderation` — avanzamento dei casi di moderazione (jobs/moderationTick.js)
//
// PATTERN DI USO:
//   1. Il modulo `queue.js` esporta le queue instances (per aggiungere job)
//   2. Il modulo `worker.js` registra i worker che processano i job
//   3. `app.js` chiama `bootstrapJobs()` a startup per lanciare i worker
//      + registrare i job ricorrenti (Job Scheduler)
//
// PERCHE' BULLMQ (invece di node-cron):
//   - Persistente: se il processo crasha, i job vengono ritentati
//   - Distributed: piu' istanze backend condividono la stessa queue Redis
//     (un solo worker esegue ogni job — lock a livello Redis)
//   - Retry con exponential backoff su failure
//   - Delayed jobs e job ricorrenti (Job Scheduler)
//   - Si puo' aggiungere una dashboard (Bull Board) se servisse
// =============================================================================

import { Queue, QueueEvents } from 'bullmq';
import { config } from '../config.js';

/**
 * Connessione Redis condivisa tra queue + worker.
 * BullMQ richiede `maxRetriesPerRequest: null` per stability delle blocking commands.
 */
export function makeConnection() {
  const url = new URL(config.redis.url);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    password: url.password || undefined,
    maxRetriesPerRequest: null,
  };
}

const connection = makeConnection();

// -----------------------------------------------------------------------------
// Queue instances (esportate per addJob / repeat scheduling)
// -----------------------------------------------------------------------------

/** Overdue loans check — genera reminder + notifiche + email */
export const overdueLoansQueue = new Queue('overdue-loans', { connection });

/** Retention policy — purge audit log oltre soglia */
export const retentionQueue = new Queue('retention', { connection });

/** Upcoming deadline — reminder T-N giorni pre-scadenza */
export const upcomingDeadlineQueue = new Queue('upcoming-deadline', { connection });

/** Moderazione — sorteggio delle giurie e voti scaduti */
export const moderationQueue = new Queue('moderation', { connection });

// -----------------------------------------------------------------------------
// QueueEvents: listener per il logging centrale
// -----------------------------------------------------------------------------

/**
 * Setup listener globali per tracing dei job. Chiamato una volta a startup.
 * @param {import('pino').Logger} logger
 */
export function attachQueueEvents(logger) {
  const queues = ['overdue-loans', 'retention', 'upcoming-deadline', 'moderation'];
  const listeners = [];
  for (const name of queues) {
    const events = new QueueEvents(name, { connection });
    events.on('completed', ({ jobId }) => {
      logger.info({ queue: name, jobId }, '[job] completed');
    });
    events.on('failed', ({ jobId, failedReason }) => {
      logger.warn({ queue: name, jobId, reason: failedReason }, '[job] failed');
    });
    listeners.push(events);
  }
  return listeners;
}

// -----------------------------------------------------------------------------
// Job ricorrenti: Job Scheduler di BullMQ
// -----------------------------------------------------------------------------
// Fino al 20 nov 2026 i job ricorrenti erano "repeatable job" (`queue.add`
// con l'opzione `repeat`), API rimossa in BullMQ 6, che si rifiuta di partire
// se in Redis trova ancora le vecchie definizioni. Ora sono Job Scheduler
// (`upsertJobScheduler`, idempotente: un id fisso per ogni job).
// Le vecchie definizioni in Redis le ha rimosse all'avvio la versione
// precedente di questo file (ancora su BullMQ 5): un'installazione deve
// averla avviata almeno una volta prima di passare a BullMQ 6.

const SCHEDULES = [
  {
    queue: overdueLoansQueue,
    id: 'check-overdue-loans',
    // Ogni ora (in dev si puo' accorciare via env per test rapidi)
    pattern: process.env.OVERDUE_JOB_SCHEDULE || '0 * * * *',
    opts: { removeOnComplete: 50, removeOnFail: 100 },
  },
  {
    queue: retentionQueue,
    id: 'purge-audit-log',
    // Ogni notte alle 3:00 UTC
    pattern: process.env.RETENTION_JOB_SCHEDULE || '0 3 * * *',
    opts: { removeOnComplete: 30, removeOnFail: 100 },
  },
  {
    queue: upcomingDeadlineQueue,
    id: 'notify-upcoming-deadlines',
    // promemoria cortese, una volta al giorno alle 9:00 UTC
    pattern: process.env.PRE_DEADLINE_JOB_SCHEDULE || '0 9 * * *',
    opts: { removeOnComplete: 30, removeOnFail: 100 },
  },
  {
    queue: moderationQueue,
    id: 'advance-moderation-cases',
    // Ogni 15 minuti: giurie da estrarre, voti scaduti
    pattern: process.env.MODERATION_JOB_SCHEDULE || '*/15 * * * *',
    opts: { removeOnComplete: 30, removeOnFail: 100 },
  },
];

/**
 * Registra i job ricorrenti. Idempotente: si chiama a ogni avvio.
 */
export async function registerRecurringJobs(logger) {
  for (const { queue, id, pattern, opts } of SCHEDULES) {
    await queue.upsertJobScheduler(id, { pattern, tz: 'UTC' }, { name: id, data: {}, opts });
    logger.info({ queue: queue.name, schedule: pattern }, '[jobs] scheduler registrato');
  }
}

/**
 * Cleanup risorse queue in shutdown.
 */
export async function closeQueues() {
  await Promise.all([
    overdueLoansQueue.close(),
    retentionQueue.close(),
    upcomingDeadlineQueue.close(),
  ]);
}

// -----------------------------------------------------------------------------
// refresh periodico gauge bull_queue_size per Prometheus
// -----------------------------------------------------------------------------
// I gauge devono essere aggiornati periodicamente perche' Prometheus scrapa
// il valore attuale al momento dello scrape. Un timer ogni 30s legge lo stato
// di ogni queue e aggiorna le gauge.

let _queueSizeTimer = null;

/**
 * Avvia il polling periodico delle dimensioni delle queue.
 * Chiamato da app.js dopo la registrazione dei job.
 */
export async function startQueueSizePolling() {
  const { bullQueueSize } = await import('../lib/metrics.js');
  const queues = {
    'overdue-loans': overdueLoansQueue,
    retention: retentionQueue,
    'upcoming-deadline': upcomingDeadlineQueue,
  };
  const STATES = ['waiting', 'active', 'completed', 'failed', 'delayed'];

  const poll = async () => {
    try {
      for (const [name, queue] of Object.entries(queues)) {
        const counts = await queue.getJobCounts(...STATES);
        for (const state of STATES) {
          bullQueueSize.labels(name, state).set(counts[state] || 0);
        }
      }
    } catch (err) {
      console.warn('[metrics] queue size polling failed:', err.message);
    }
  };

  await poll(); // primo run immediato
  _queueSizeTimer = setInterval(poll, 30_000);
}

/**
 * Ferma il polling (a shutdown).
 */
export function stopQueueSizePolling() {
  if (_queueSizeTimer) {
    clearInterval(_queueSizeTimer);
    _queueSizeTimer = null;
  }
}
