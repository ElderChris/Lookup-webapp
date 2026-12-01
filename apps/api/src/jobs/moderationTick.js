// =============================================================================
// src/jobs/moderationTick.js — Avanzamento dei casi di moderazione
// =============================================================================
// Ogni 15 minuti: estrae la giuria dei casi con la difesa finita e passa
// all'amministrazione i casi con il voto scaduto senza maggioranza
// (lib/moderationFlow.js). Le stesse operazioni avvengono anche alla
// risposta della libreria e quando si aprono gli elenchi: il job serve a
// non lasciare casi fermi se nessuno li guarda.
// =============================================================================

import { prisma } from '../lib/prisma.js';
import { advancePendingCases } from '../lib/moderationFlow.js';

/**
 * @param {import('bullmq').Job} job
 * @param {import('pino').Logger} logger
 */
export async function processModerationTick(job, logger) {
  const advanced = await advancePendingCases({ prisma, log: logger });
  logger.info({ advanced }, '[moderation] casi avanzati');
  return { advanced };
}
