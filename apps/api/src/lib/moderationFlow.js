// =============================================================================
// src/lib/moderationFlow.js — Esame dei casi: giuria, voto, decisione
// =============================================================================
// Dopo la difesa (risposta della libreria o scadenza dei 3 giorni):
//   1. advanceCase estrae 5 giurati fra i volontari attivi che hanno ancora i
//      requisiti e non sono coinvolti; se non bastano decide l'amministratore
//   2. ogni giurato vota «avvertimento» o «nessuna violazione» entro 7 giorni;
//      il caso si chiude appena una parte arriva a 3 voti (closeCase)
//   3. allo scadere senza maggioranza decide l'amministratore; chi non ha
//      votato conta come caso lasciato scadere
// Affidabilita': il giurato perde il ruolo con 3 casi scaduti sugli ultimi
// 10 o con 2 verdetti di avvertimento annullati in ricorso in 12 mesi.
// advanceCase si chiama dove serve (risposta, decisione, elenchi) e dal job
// periodico `moderation` (jobs/moderationTick.js).
// =============================================================================

import { Prisma } from './prismaClient.js';
import {
  JURY_SIZE,
  JURY_MAJORITY,
  VOTING_DAYS,
  JUROR_MIN_ACCOUNT_MONTHS,
  JUROR_EXPIRED_LIMIT,
  JUROR_EXPIRED_WINDOW,
  JUROR_OVERTURNED_LIMIT,
  REPORT_REASONS,
  activeWarningsWhere,
  casePhase,
  phaseWhere,
  warningExpiryFrom,
} from './moderation.js';
import { ACTIVE_LOAN_STATUSES } from './loanStatus.js';
import { applyWarningThreshold } from './accountBan.js';
import {
  sendCaseDecidedEmail,
  sendJuryCaseEmail,
  sendJurorStatusEmail,
} from './moderationEmails.js';
import {
  notifyModerationOutcome,
  notifyJuryCase,
  notifyJurorStatus,
} from '../services/notifications.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function httpError(statusCode, code, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

function accountCutoff(now) {
  const d = new Date(now);
  d.setMonth(d.getMonth() - JUROR_MIN_ACCOUNT_MONTHS);
  return d;
}

// -----------------------------------------------------------------------------
// Requisiti del giurato
// -----------------------------------------------------------------------------

/**
 * Requisiti per fare il giurato.
 * @returns {Promise<{ ok: boolean, missing: string[] }>} missing: testi leggibili
 */
export async function jurorRequirements(prisma, userId, now = new Date()) {
  const [user, completedLoans, activeWarnings] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { status: true, emailVerified: true, createdAt: true },
    }),
    prisma.loanRequest.count({
      where: { status: 'returned', OR: [{ requesterId: userId }, { lenderId: userId }] },
    }),
    prisma.userWarning.count({ where: activeWarningsWhere(userId, now) }),
  ]);
  const missing = [];
  if (!user || user.status !== 'active' || !user.emailVerified) {
    missing.push('email confermata e account attivo');
  }
  if (user && user.createdAt > accountCutoff(now)) {
    missing.push(`iscrizione da almeno ${JUROR_MIN_ACCOUNT_MONTHS} mesi`);
  }
  if (completedLoans === 0) missing.push('almeno un prestito concluso (dato o ricevuto)');
  if (activeWarnings > 0) missing.push('nessun avvertimento in corso');
  return { ok: missing.length === 0, missing };
}

// -----------------------------------------------------------------------------
// Sorteggio e avanzamento dei casi
// -----------------------------------------------------------------------------

/**
 * Giurati estraibili per un caso: attivi, con i requisiti, non coinvolti
 * (la libreria, chi l'ha segnalata, chi la segue, chi ha un prestito in corso
 * con lei). Ordine casuale.
 */
async function eligibleJurors(prisma, c, now, limit) {
  const rows = await prisma.$queryRaw`
    SELECT j.user_id AS id
      FROM jurors j
      JOIN users u ON u.id = j.user_id
     WHERE j.status = 'active'
       AND u.status = 'active'
       AND u.email_verified
       AND u.created_at <= ${accountCutoff(now)}
       AND u.id <> ${c.targetId}
       AND u.id NOT IN (SELECT r.reporter_id FROM library_reports r WHERE r.case_id = ${c.id})
       AND NOT EXISTS (SELECT 1 FROM user_follows f
                        WHERE f.follower_id = u.id AND f.followed_id = ${c.targetId})
       AND NOT EXISTS (SELECT 1 FROM loan_requests l
                        WHERE l.status IN (${Prisma.join(ACTIVE_LOAN_STATUSES)})
                          AND ((l.requester_id = u.id AND l.lender_id = ${c.targetId})
                            OR (l.lender_id = u.id AND l.requester_id = ${c.targetId})))
       AND EXISTS (SELECT 1 FROM loan_requests l
                    WHERE l.status = 'returned'
                      AND (l.requester_id = u.id OR l.lender_id = u.id))
       AND NOT EXISTS (SELECT 1 FROM user_warnings w
                        WHERE w.user_id = u.id AND w.revoked_at IS NULL AND w.expires_at > ${now})
     ORDER BY random()
     LIMIT ${limit}`;
  return rows.map((r) => r.id);
}

/**
 * Porta avanti un caso aperto: difesa finita → giuria o amministratore;
 * voto scaduto senza maggioranza → amministratore. Idempotente.
 * @returns {Promise<string>} fase dopo l'avanzamento
 */
export async function advanceCase(ctx, caseId, now = new Date()) {
  const { prisma } = ctx;
  const c = await prisma.moderationCase.findUnique({
    where: { id: caseId },
    include: { target: { select: { displayName: true } } },
  });
  if (!c) return null;
  const phase = casePhase(c, now);

  if (phase === 'drawing') {
    const ids = await eligibleJurors(prisma, c, now, JURY_SIZE);
    if (ids.length < JURY_SIZE) {
      await prisma.moderationCase.updateMany({
        where: { id: c.id, status: 'open', reviewMode: null },
        data: { reviewMode: 'admin', adminReason: 'no_jurors' },
      });
      return 'review';
    }
    const votingDueAt = new Date(now.getTime() + VOTING_DAYS * DAY_MS);
    const drawn = await prisma.$transaction(async (tx) => {
      const res = await tx.moderationCase.updateMany({
        where: { id: c.id, status: 'open', reviewMode: null },
        data: { reviewMode: 'jury', juryDrawnAt: now, votingDueAt },
      });
      if (res.count === 0) return false; // gia' estratta da un'altra richiesta
      await tx.caseJuror.createMany({
        data: ids.map((jurorId) => ({ caseId: c.id, jurorId, assignedAt: now })),
      });
      return true;
    });
    if (drawn) await announceJury(ctx, c, ids, votingDueAt);
    return 'voting';
  }

  if (phase === 'voting' && c.votingDueAt && c.votingDueAt <= now) {
    const res = await prisma.moderationCase.updateMany({
      where: { id: c.id, status: 'open', reviewMode: 'jury' },
      data: { reviewMode: 'admin', adminReason: 'no_majority' },
    });
    if (res.count > 0) {
      const late = await prisma.caseJuror.findMany({
        where: { caseId: c.id, vote: null },
        select: { jurorId: true },
      });
      await prisma.caseJuror.updateMany({
        where: { caseId: c.id, vote: null },
        data: { expiredAt: now },
      });
      for (const { jurorId } of late) await checkJurorReliability(ctx, jurorId, now);
    }
    return 'review';
  }
  return phase;
}

/** Avanza tutti i casi in attesa di sorteggio o con il voto scaduto */
export async function advancePendingCases(ctx, now = new Date(), where = {}) {
  const pending = await ctx.prisma.moderationCase.findMany({
    where: {
      AND: [
        where,
        {
          OR: [
            phaseWhere('drawing', now),
            { status: 'open', reviewMode: 'jury', votingDueAt: { lte: now } },
          ],
        },
      ],
    },
    select: { id: true },
  });
  for (const { id } of pending) await advanceCase(ctx, id, now);
  return pending.length;
}

async function announceJury(ctx, c, jurorIds, votingDueAt) {
  const users = await ctx.prisma.user.findMany({
    where: { id: { in: jurorIds } },
    select: { id: true, email: true, displayName: true },
  });
  for (const u of users) {
    await notifyJuryCase(ctx, { jurorId: u.id, targetName: c.target.displayName, votingDueAt });
    setImmediate(() => {
      sendJuryCaseEmail(u, { targetName: c.target.displayName, votingDueAt }, ctx.log).catch(
        (err) => ctx.log.warn({ err: err.message }, '[jury] email failed')
      );
    });
  }
}

// -----------------------------------------------------------------------------
// Decisione
// -----------------------------------------------------------------------------

/**
 * Chiude un caso aperto: avvertimento (con eventuale blocco al terzo) o
 * archiviazione; esito alla libreria e a chi ha segnalato.
 * @param {{ outcome: 'warn'|'dismiss', decidedBy: 'admin'|'jury', note: string|null }} d
 */
export async function closeCase(ctx, caseId, { outcome, decidedBy, note }, now = new Date()) {
  const { prisma, log } = ctx;
  const c = await prisma.moderationCase.findUnique({
    where: { id: caseId },
    include: {
      target: { select: { id: true, email: true, displayName: true } },
      reports: { select: { reporterId: true } },
    },
  });
  if (!c) throw httpError(404, 'NOT_FOUND', 'Caso non trovato');
  const status = outcome === 'warn' ? 'warned' : 'dismissed';
  const warning = await prisma.$transaction(async (tx) => {
    const res = await tx.moderationCase.updateMany({
      where: { id: c.id, status: 'open' },
      data: { status, decidedAt: now, decidedBy, decisionNote: note },
    });
    if (res.count === 0) throw httpError(409, 'ALREADY_DECIDED', 'Caso già deciso');
    if (outcome !== 'warn') return null;
    return tx.userWarning.create({
      data: { userId: c.targetId, caseId: c.id, expiresAt: warningExpiryFrom(now) },
    });
  });
  // Terzo avvertimento in corso: blocco dell'account
  const { activeWarnings, banned } =
    outcome === 'warn'
      ? await applyWarningThreshold(ctx, c.targetId, now)
      : {
          activeWarnings: await prisma.userWarning.count({
            where: activeWarningsWhere(c.targetId, now),
          }),
          banned: false,
        };
  await notifyModerationOutcome(ctx, {
    targetId: c.targetId,
    targetDisplayName: c.target.displayName,
    outcome: status,
    reporterIds: c.reports.map((r) => r.reporterId),
  });
  // Se l'account e' stato bloccato basta l'email del blocco, con il link
  // personale per leggere gli avvertimenti e chiedere il riesame
  if (!banned) {
    setImmediate(() => {
      sendCaseDecidedEmail(
        c.target,
        { outcome: status, note, expiresAt: warning?.expiresAt, activeWarnings },
        log
      ).catch((err) => log.warn({ err: err.message }, '[moderation] email failed'));
    });
  }
  return { status, warning, activeWarnings, banned };
}

/**
 * Voto di un giurato. Chiude il caso appena una parte arriva a 3 voti.
 * @returns {Promise<{ vote: string, closed: boolean, outcome: string|null }>}
 */
export async function castVote(ctx, caseId, jurorId, { vote, comment }, now = new Date()) {
  const { prisma } = ctx;
  await advanceCase(ctx, caseId, now); // voto scaduto: il caso passa all'amministratore
  const seat = await prisma.caseJuror.findUnique({
    where: { caseId_jurorId: { caseId, jurorId } },
    include: { case: true },
  });
  if (!seat) throw httpError(404, 'NOT_FOUND', 'Caso non assegnato');
  if (casePhase(seat.case, now) !== 'voting') {
    throw httpError(409, 'VOTING_CLOSED', 'Il voto su questo caso è chiuso');
  }
  const res = await prisma.caseJuror.updateMany({
    where: { caseId, jurorId, vote: null },
    data: { vote, comment: comment || null, votedAt: now },
  });
  if (res.count === 0) throw httpError(409, 'ALREADY_VOTED', 'Hai già votato');

  const votes = await prisma.caseJuror.groupBy({
    by: ['vote'],
    where: { caseId, vote: { not: null } },
    _count: { _all: true },
  });
  const count = Object.fromEntries(votes.map((v) => [v.vote, v._count._all]));
  const winner =
    (count.warn || 0) >= JURY_MAJORITY
      ? 'warn'
      : (count.dismiss || 0) >= JURY_MAJORITY
        ? 'dismiss'
        : null;
  if (!winner) return { vote, closed: false, outcome: null };

  const n = count[winner];
  const note =
    winner === 'warn'
      ? `Decisione della giuria della comunità: ${n} giurati su ${JURY_SIZE} hanno ritenuto la segnalazione fondata.`
      : `Decisione della giuria della comunità: ${n} giurati su ${JURY_SIZE} non hanno riscontrato violazioni.`;
  try {
    await closeCase(ctx, caseId, { outcome: winner, decidedBy: 'jury', note }, now);
  } catch (err) {
    if (err.code !== 'ALREADY_DECIDED') throw err; // un voto contemporaneo lo ha gia' chiuso
  }
  return { vote, closed: true, outcome: winner === 'warn' ? 'warned' : 'dismissed' };
}

// -----------------------------------------------------------------------------
// Affidabilita' dei giurati
// -----------------------------------------------------------------------------

/**
 * Revoca il ruolo a un giurato inaffidabile: troppi casi lasciati scadere
 * sugli ultimi assegnati o troppi verdetti di avvertimento annullati in
 * ricorso nell'ultimo anno. @returns {Promise<boolean>} revocato
 */
export async function checkJurorReliability(ctx, jurorId, now = new Date()) {
  const { prisma, log } = ctx;
  const juror = await prisma.juror.findUnique({ where: { userId: jurorId } });
  if (!juror || juror.status !== 'active') return false;

  const recent = await prisma.caseJuror.findMany({
    where: { jurorId },
    orderBy: { assignedAt: 'desc' },
    take: JUROR_EXPIRED_WINDOW,
    select: { expiredAt: true },
  });
  const expired = recent.filter((r) => r.expiredAt).length;

  const yearAgo = new Date(now);
  yearAgo.setFullYear(yearAgo.getFullYear() - 1);
  const overturned = await prisma.caseJuror.count({
    where: {
      jurorId,
      vote: 'warn',
      case: {
        decidedBy: 'jury',
        warning: { appealOutcome: 'annulled', appealDecidedAt: { gte: yearAgo } },
      },
    },
  });

  let note = null;
  if (expired >= JUROR_EXPIRED_LIMIT) {
    note = `Hai lasciato scadere ${expired} casi sugli ultimi ${recent.length} assegnati.`;
  } else if (overturned >= JUROR_OVERTURNED_LIMIT) {
    note = `${overturned} avvertimenti che hai votato sono stati annullati in ricorso nell'ultimo anno.`;
  }
  if (!note) return false;
  await prisma.juror.update({
    where: { userId: jurorId },
    data: { status: 'revoked', decidedAt: now, decidedBy: 'system', statusNote: note },
  });
  await notifyJurorStatus(ctx, { userId: jurorId, status: 'revoked' });
  const user = await prisma.user.findUnique({
    where: { id: jurorId },
    select: { email: true, displayName: true },
  });
  setImmediate(() => {
    sendJurorStatusEmail(user, { status: 'revoked', note }, log).catch((err) =>
      log.warn({ err: err.message }, '[jury] email failed')
    );
  });
  return true;
}

/** Dopo un avvertimento annullato in ricorso: controlla i giurati che lo avevano votato */
export async function checkJurorsAfterAppeal(ctx, caseId, now = new Date()) {
  const seats = await ctx.prisma.caseJuror.findMany({
    where: { caseId, vote: 'warn' },
    select: { jurorId: true },
  });
  for (const { jurorId } of seats) await checkJurorReliability(ctx, jurorId, now);
}

/** Caso visto da un giurato: motivi, note e risposta, senza i nomi di chi ha segnalato */
export function caseDtoForJuror(seat, targetActiveWarnings, now = new Date()) {
  const c = seat.case;
  return {
    id: c.id,
    phase: casePhase(c, now),
    status: c.status,
    target: c.target,
    targetActiveWarnings,
    createdAt: c.createdAt.toISOString(),
    votingDueAt: c.votingDueAt ? c.votingDueAt.toISOString() : null,
    reports: c.reports.map((r) => ({
      label: REPORT_REASONS[r.reason] || r.reason,
      note: r.note,
      createdAt: r.createdAt.toISOString(),
    })),
    defense: c.defense,
    myVote: seat.vote,
    votedAt: seat.votedAt ? seat.votedAt.toISOString() : null,
    expired: !!seat.expiredAt,
    decidedAt: c.decidedAt ? c.decidedAt.toISOString() : null,
    decidedBy: c.decidedBy,
  };
}
