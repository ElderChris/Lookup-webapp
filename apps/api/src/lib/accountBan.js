// =============================================================================
// src/lib/accountBan.js — Blocco dell'account al terzo avvertimento
// =============================================================================
// Con BAN_THRESHOLD avvertimenti in corso l'account viene bloccato:
//   - stato 'banned': niente accesso, sessioni chiuse; profilo, volumi e post
//     spariscono dalle parti pubbliche come per un account sospeso
//   - richieste di prestito non ancora consegnate annullate; chi ha un
//     prestito in corso con l'account viene avvisato
//   - email con un link personale (valido fino all'eliminazione) per
//     scaricare i propri dati e, se possibile, chiedere il riesame
//     dell'ultimo avvertimento: l'account non puo' piu' accedere
//   - eliminazione dopo BAN_DELETION_DAYS giorni (job retention), con
//     l'impronta dell'email conservata per impedire una nuova iscrizione
// Un avvertimento annullato in ricorso che riporta sotto la soglia toglie il
// blocco (unbanUser).
// =============================================================================

import { randomBytes, createHash } from 'node:crypto';
import { revokeSessions, deleteAccount } from './accountStatus.js';
import {
  BAN_THRESHOLD,
  activeWarningsWhere,
  deletionDueFrom,
  bannedEmailExpiryFrom,
} from './moderation.js';
import { DEFAULT_WEB_ORIGIN } from './authLinks.js';
import {
  sendAccountBannedEmail,
  sendAccountUnbannedEmail,
  sendBannedAccountDeletedEmail,
} from './moderationEmails.js';
import { notifyBanCounterparts } from '../services/notifications.js';

/** Prefisso dei token di accesso senza sessione (tabella verification) */
export const BANNED_ACCESS_PREFIX = 'banned-access:';

const sha256 = (value) => createHash('sha256').update(value).digest('hex');

/** Impronta dell'email: minuscole, senza spazi ai lati */
export function emailHash(email) {
  return sha256(
    String(email ?? '')
      .trim()
      .toLowerCase()
  );
}

/** True se l'email appartiene a un account eliminato dopo un blocco */
export async function isEmailBanned(prisma, email, now = new Date()) {
  const row = await prisma.bannedEmail.findUnique({ where: { emailHash: emailHash(email) } });
  return !!row && row.expiresAt > now;
}

/** Utente bloccato a cui appartiene il token, o null (scaduto, sconosciuto, sbloccato) */
export async function userFromAccessToken(prisma, token, now = new Date()) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const row = await prisma.verification.findFirst({
    where: { identifier: BANNED_ACCESS_PREFIX + sha256(token), expiresAt: { gt: now } },
  });
  if (!row) return null;
  const user = await prisma.user.findUnique({ where: { id: row.value } });
  return user && user.status === 'banned' ? user : null;
}

/**
 * Dopo un nuovo avvertimento: se gli avvertimenti in corso raggiungono la
 * soglia, blocca l'account.
 * @returns {Promise<{ activeWarnings: number, banned: boolean }>}
 */
export async function applyWarningThreshold(ctx, userId, now = new Date()) {
  const activeWarnings = await ctx.prisma.userWarning.count({
    where: activeWarningsWhere(userId, now),
  });
  if (activeWarnings < BAN_THRESHOLD) return { activeWarnings, banned: false };
  const banned = await banUser(ctx, userId, now);
  return { activeWarnings, banned };
}

/**
 * Blocca un account attivo. Restituisce false se non era attivo.
 * @param {{ prisma: any, log: any }} ctx
 */
export async function banUser(ctx, userId, now = new Date()) {
  const { prisma, log } = ctx;
  const deletionDueAt = deletionDueFrom(now);
  const res = await prisma.user.updateMany({
    where: { id: userId, status: 'active' },
    data: { status: 'banned', bannedAt: now, deletionDueAt },
  });
  if (res.count === 0) return false;
  await revokeSessions(prisma, userId);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, displayName: true },
  });

  // Prestiti: le richieste non ancora consegnate si annullano; per i volumi
  // gia' consegnati si avvisa l'altra persona
  const involving = { OR: [{ requesterId: userId }, { lenderId: userId }] };
  const select = {
    id: true,
    requesterId: true,
    lenderId: true,
    book: { select: { id: true, title: true } },
  };
  const [open, inHand] = await Promise.all([
    prisma.loanRequest.findMany({
      where: { ...involving, status: { in: ['requested', 'confirmed'] } },
      select,
    }),
    prisma.loanRequest.findMany({
      where: { ...involving, status: { in: ['borrowed', 'returning'] } },
      select,
    }),
  ]);
  if (open.length) {
    await prisma.loanRequest.updateMany({
      where: { id: { in: open.map((l) => l.id) } },
      data: { status: 'cancelled', cancelledAt: now },
    });
  }
  const other = (l) => (l.requesterId === userId ? l.lenderId : l.requesterId);
  await notifyBanCounterparts(ctx, {
    bannedId: userId,
    bannedName: user.displayName,
    cancelled: open.map((l) => ({ recipientId: other(l), loanId: l.id, book: l.book })),
    inHand: inHand.map((l) => ({ recipientId: other(l), loanId: l.id, book: l.book })),
  });

  // Accesso senza sessione fino all'eliminazione: dati e riesame
  const token = randomBytes(32).toString('hex');
  await prisma.verification.create({
    data: {
      id: randomBytes(16).toString('hex'),
      identifier: BANNED_ACCESS_PREFIX + sha256(token),
      value: userId,
      expiresAt: deletionDueAt,
    },
  });
  const link = `${DEFAULT_WEB_ORIGIN}/account-bloccato.html?token=${token}`;
  setImmediate(() => {
    sendAccountBannedEmail(user, { deletionDueAt, link }, log).catch((err) =>
      log.warn({ err: err.message }, '[ban] email failed')
    );
  });
  return true;
}

/** Toglie il blocco (riesame accolto o decisione dell'amministratore) */
export async function unbanUser(ctx, userId, { notify = true } = {}) {
  const { prisma, log } = ctx;
  const res = await prisma.user.updateMany({
    where: { id: userId, status: 'banned' },
    data: { status: 'active', bannedAt: null, deletionDueAt: null },
  });
  if (res.count === 0) return false;
  await prisma.verification.deleteMany({
    where: { value: userId, identifier: { startsWith: BANNED_ACCESS_PREFIX } },
  });
  if (notify) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, displayName: true },
    });
    setImmediate(() => {
      sendAccountUnbannedEmail(user, log).catch((err) =>
        log.warn({ err: err.message }, '[ban] email failed')
      );
    });
  }
  return true;
}

/**
 * Elimina gli account bloccati arrivati alla scadenza e conserva
 * l'impronta della loro email. Usato dal job notturno di conservazione.
 * @returns {Promise<number>} account eliminati
 */
export async function deleteExpiredBans(prisma, logger, now = new Date()) {
  const due = await prisma.user.findMany({
    where: { status: 'banned', deletionDueAt: { lte: now } },
    select: { id: true },
  });
  let deleted = 0;
  for (const { id } of due) {
    const user = await deleteAccount(prisma, id);
    if (!user) continue;
    await prisma.bannedEmail.upsert({
      where: { emailHash: emailHash(user.email) },
      create: { emailHash: emailHash(user.email), expiresAt: bannedEmailExpiryFrom(now) },
      update: { bannedAt: now, expiresAt: bannedEmailExpiryFrom(now) },
    });
    deleted += 1;
    sendBannedAccountDeletedEmail(user, logger).catch((err) =>
      logger.warn({ err: err.message }, '[ban] email failed')
    );
  }
  return deleted;
}
