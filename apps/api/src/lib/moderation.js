// =============================================================================
// src/lib/moderation.js — Moderazione comunitaria: regole e stato dei casi
// =============================================================================
// Una libreria segnalata ha al massimo un caso aperto: le segnalazioni
// successive si aggiungono a quello. La libreria puo' rispondere una volta
// entro DEFENSE_DAYS giorni; finita la fase di difesa (risposta inviata o
// tempo scaduto) il caso e' pronto per la decisione, che in questo primo
// passo prende l'amministratore. Un avvertimento vale WARNING_MONTHS mesi.
// Regole complete: progetto-moderazione.md (documentazione locale).
// =============================================================================

/** Motivi della segnalazione (chiave -> etichetta mostrata) */
export const REPORT_REASONS = {
  offensive: 'Contenuti offensivi',
  spam: 'Spam o pubblicità',
  misleading: 'Volumi inesistenti o annunci ingannevoli',
  loan_conduct: 'Comportamento scorretto nei prestiti',
  fake_identity: 'Falso ente o identità falsa',
  other: 'Altro',
};

export const DEFENSE_DAYS = 3;
export const WARNING_MONTHS = 12;
/** Lo stesso utente puo' segnalare la stessa libreria una volta ogni 30 giorni */
export const REPORT_COOLDOWN_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

export function defenseDueFrom(date = new Date()) {
  return new Date(date.getTime() + DEFENSE_DAYS * DAY_MS);
}

export function warningExpiryFrom(date = new Date()) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + WARNING_MONTHS);
  return d;
}

export function cooldownStart(now = new Date()) {
  return new Date(now.getTime() - REPORT_COOLDOWN_DAYS * DAY_MS);
}

/**
 * Fase di un caso:
 *   defense  aperto, la libreria puo' ancora rispondere
 *   review   aperto, in attesa della decisione
 *   warned | dismissed  chiuso
 */
export function casePhase(c, now = new Date()) {
  if (c.status !== 'open') return c.status;
  if (!c.defenseAt && now < new Date(c.defenseDueAt)) return 'defense';
  return 'review';
}

/** Filtro Prisma degli avvertimenti in corso (non annullati, non scaduti) */
export function activeWarningsWhere(userId, now = new Date()) {
  return { userId, revokedAt: null, expiresAt: { gt: now } };
}

/** Motivi raggruppati di un caso: [{ reason, label, count }] */
export function summarizeReasons(reports) {
  const counts = new Map();
  for (const r of reports) counts.set(r.reason, (counts.get(r.reason) || 0) + 1);
  return [...counts.entries()].map(([reason, count]) => ({
    reason,
    label: REPORT_REASONS[reason] || reason,
    count,
  }));
}
