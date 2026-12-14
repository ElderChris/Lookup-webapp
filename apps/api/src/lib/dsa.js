// =============================================================================
// src/lib/dsa.js — Obblighi del Regolamento UE 2022/2065 (DSA)
// =============================================================================
// Segnalazioni di contenuti illegali (art. 16): categorie, email di conferma
// a chi segnala, avviso agli amministratori, comunicazione della decisione
// con i mezzi di ricorso.
// Destinatari attivi (art. 24): registrazione del mese in cui un account usa
// il servizio e media mensile sugli ultimi sei mesi conclusi.
// =============================================================================

import { prisma } from './prisma.js';
import { sendEmail } from './mailer.js';
import { escapeHtml } from './accountEmails.js';
import { DEFAULT_WEB_ORIGIN } from './authLinks.js';

/** Tipi di contenuto illegale che si possono segnalare */
export const DSA_CATEGORIES = {
  copyright: "Violazione del diritto d'autore o di altri diritti",
  privacy: 'Dati personali pubblicati senza consenso',
  hate: "Incitamento all'odio o discriminazione",
  defamation: 'Diffamazione',
  violence: 'Violenza o minacce',
  minors: 'Abusi su minori',
  scam: 'Truffa o frode',
  other: 'Altro contenuto illegale',
};

/** Per gli abusi su minori nome ed email sono facoltativi (art. 16, par. 2, lett. c) */
export const ANONYMOUS_CATEGORIES = ['minors'];

export const DSA_STATUS = {
  received: 'In esame',
  removed: 'Contenuto rimosso',
  rejected: 'Nessuna violazione',
};

const REDRESS =
  "Se non sei d'accordo con la decisione puoi chiederne il riesame al punto di contatto indicato nei Termini di utilizzo " +
  `(${DEFAULT_WEB_ORIGIN}/terms.html#servizio), ` +
  "rivolgerti all'autorità giudiziaria o presentare un reclamo all'AGCOM, il coordinatore dei servizi digitali per l'Italia.";

/**
 * Conferma di ricezione a chi ha segnalato (art. 16, par. 4).
 * @param {{ id: string, notifierName: string|null, notifierEmail: string|null, contentUrl: string, category: string }} notice
 */
export function sendNoticeReceivedEmail(notice, logger) {
  if (!notice.notifierEmail) return Promise.resolve({ ok: false, skipped: true });
  const label = DSA_CATEGORIES[notice.category] || notice.category;
  return sendEmail({
    to: notice.notifierEmail,
    subject: 'Lookup — Abbiamo ricevuto la tua segnalazione',
    text:
      `Ciao ${notice.notifierName || ''},\n\n` +
      `abbiamo ricevuto la tua segnalazione (codice ${notice.id}).\n` +
      `Contenuto: ${notice.contentUrl}\nMotivo: ${label}\n\n` +
      `La esaminiamo con diligenza e senza decisioni automatiche: ti scriviamo quando abbiamo deciso.`,
    html:
      `<p>Ciao ${escapeHtml(notice.notifierName || '')},</p>` +
      `<p>abbiamo ricevuto la tua segnalazione (codice <code>${escapeHtml(notice.id)}</code>).</p>` +
      `<p>Contenuto: ${escapeHtml(notice.contentUrl)}<br>Motivo: ${escapeHtml(label)}</p>` +
      `<p>La esaminiamo con diligenza e senza decisioni automatiche: ti scriviamo quando abbiamo deciso.</p>`,
    logger,
  });
}

/**
 * Avviso agli amministratori di una nuova segnalazione.
 * @param {Array<{ email: string }>} admins
 */
export async function sendNoticeAdminAlert(admins, notice, logger) {
  const label = DSA_CATEGORIES[notice.category] || notice.category;
  const panel = `${DEFAULT_WEB_ORIGIN}/admin.html#dsa`;
  await Promise.all(
    admins.map((a) =>
      sendEmail({
        to: a.email,
        subject: `Lookup — Nuova segnalazione di contenuto illegale (${label})`,
        text: `Contenuto: ${notice.contentUrl}\nMotivo: ${label}\n\nEsamina la segnalazione: ${panel}`,
        html:
          `<p>Contenuto: ${escapeHtml(notice.contentUrl)}<br>Motivo: ${escapeHtml(label)}</p>` +
          `<p><a href="${panel}">Esamina la segnalazione</a></p>`,
        logger,
      })
    )
  );
}

/**
 * Decisione comunicata a chi ha segnalato, con i mezzi di ricorso
 * (art. 16, par. 5).
 */
export function sendNoticeDecidedEmail(notice, logger) {
  if (!notice.notifierEmail) return Promise.resolve({ ok: false, skipped: true });
  const removed = notice.status === 'removed';
  const outcome = removed
    ? 'il contenuto è stato rimosso o reso non visibile.'
    : 'non abbiamo riscontrato una violazione: il contenuto resta visibile.';
  return sendEmail({
    to: notice.notifierEmail,
    subject: 'Lookup — Esito della tua segnalazione',
    text:
      `Ciao ${notice.notifierName || ''},\n\n` +
      `abbiamo esaminato la tua segnalazione (codice ${notice.id}) su ${notice.contentUrl}: ${outcome}\n` +
      `Motivazione: ${notice.decisionNote}\n\n` +
      `La decisione è stata presa da una persona, senza strumenti automatici.\n${REDRESS}`,
    html:
      `<p>Ciao ${escapeHtml(notice.notifierName || '')},</p>` +
      `<p>abbiamo esaminato la tua segnalazione (codice <code>${escapeHtml(notice.id)}</code>) su ${escapeHtml(notice.contentUrl)}: <strong>${escapeHtml(outcome)}</strong></p>` +
      `<p>Motivazione: ${escapeHtml(notice.decisionNote)}</p>` +
      `<p style="color:#666;font-size:.9em">La decisione è stata presa da una persona, senza strumenti automatici. ${escapeHtml(REDRESS)}</p>`,
    logger,
  });
}

// -----------------------------------------------------------------------------
// Destinatari attivi (art. 24)
// -----------------------------------------------------------------------------

/** Primo giorno del mese (UTC) della data indicata */
export function monthStart(date = new Date()) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

// Ultimo mese registrato per ciascun account, per scrivere al massimo una
// volta al mese per account e processo
const seen = new Map();
const SEEN_MAX = 50000;

/**
 * Registra che l'account ha usato il servizio questo mese. Non blocca la
 * richiesta e non fallisce: un errore lascia solo il dato incompleto.
 * @param {string} userId
 */
export function trackActiveMonth(userId, now = new Date()) {
  const month = monthStart(now);
  const key = month.getTime();
  if (seen.get(userId) === key) return;
  if (seen.size >= SEEN_MAX) seen.clear();
  seen.set(userId, key);
  prisma.userActiveMonth
    .createMany({ data: [{ userId, month }], skipDuplicates: true })
    .catch(() => seen.delete(userId));
}

/** Svuota la memoria dei mesi gia' registrati (test) */
export function resetActiveMonthCache() {
  seen.clear();
}

/**
 * Account attivi per mese negli ultimi sei mesi conclusi e media mensile
 * (art. 24, par. 2). Restituisce anche il mese in corso, parziale.
 */
export async function activeRecipients(db = prisma, now = new Date()) {
  const current = monthStart(now);
  const from = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() - 6, 1));
  const rows = await db.$queryRaw`
    SELECT to_char(month, 'YYYY-MM') AS month, COUNT(*)::int AS count
    FROM user_active_months
    WHERE month >= ${from}::date
    GROUP BY month
    ORDER BY month`;
  const byMonth = new Map(rows.map((r) => [r.month, r.count]));
  const first = await db.userActiveMonth.findFirst({
    orderBy: { month: 'asc' },
    select: { month: true },
  });
  const since = first ? first.month.toISOString().slice(0, 7) : null;

  const months = [];
  for (let i = 6; i >= 1; i--) {
    const m = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() - i, 1));
    const label = m.toISOString().slice(0, 7);
    // Mesi prima dell'inizio della raccolta: senza dato, non zero
    if (!since || label < since) continue;
    months.push({ month: label, count: byMonth.get(label) ?? 0 });
  }
  const currentLabel = current.toISOString().slice(0, 7);
  const average = months.length
    ? Math.round(months.reduce((sum, m) => sum + m.count, 0) / months.length)
    : null;
  return {
    average,
    months,
    currentMonth: { month: currentLabel, count: byMonth.get(currentLabel) ?? 0, partial: true },
    since,
  };
}
