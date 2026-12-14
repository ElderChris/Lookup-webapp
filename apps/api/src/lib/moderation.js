// =============================================================================
// src/lib/moderation.js — Moderazione comunitaria: regole e stato dei casi
// =============================================================================
// Una libreria segnalata ha al massimo un caso aperto: le segnalazioni
// successive si aggiungono a quello. La libreria puo' rispondere una volta
// entro DEFENSE_DAYS giorni; finita la fase di difesa (risposta inviata o
// tempo scaduto) il caso passa a una giuria di utenti estratti a sorte, o
// all'amministratore se mancano giurati o la maggioranza. Un avvertimento vale WARNING_MONTHS mesi e
// si puo' contestare una volta (ricorso all'amministratore) entro APPEAL_DAYS
// giorni. Con BAN_THRESHOLD avvertimenti in corso l'account viene bloccato
// ed eliminato dopo BAN_DELETION_DAYS giorni (lib/accountBan.js).
// Flusso completo (difesa, sorteggio, voto, ricorso): lib/moderationFlow.js.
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

export const APPEAL_DAYS = 14;

// Giuria
export const JURY_SIZE = 5;
export const JURY_MAJORITY = 3;
export const VOTING_DAYS = 7;
/** Requisiti del giurato: iscritto da almeno 3 mesi, un prestito concluso,
    nessun avvertimento in corso, email confermata e account attivo */
export const JUROR_MIN_ACCOUNT_MONTHS = 3;
/** Revoca: casi lasciati scadere sugli ultimi N assegnati */
export const JUROR_EXPIRED_LIMIT = 3;
export const JUROR_EXPIRED_WINDOW = 10;
/** Revoca: verdetti di avvertimento annullati in ricorso in 12 mesi */
export const JUROR_OVERTURNED_LIMIT = 2;
export const BAN_THRESHOLD = 3;
export const BAN_DELETION_DAYS = 30;
/** Per quanto si conserva l'impronta dell'email di un account eliminato */
export const BANNED_EMAIL_YEARS = 3;

const DAY_MS = 24 * 60 * 60 * 1000;

export function appealDueFrom(warningCreatedAt) {
  return new Date(new Date(warningCreatedAt).getTime() + APPEAL_DAYS * DAY_MS);
}

/** Avvertimento contestabile: in corso, mai contestato, entro 14 giorni */
export function canAppeal(w, now = new Date()) {
  return (
    !w.appealAt && !w.revokedAt && new Date(w.expiresAt) > now && now < appealDueFrom(w.createdAt)
  );
}

export function deletionDueFrom(date = new Date()) {
  return new Date(date.getTime() + BAN_DELETION_DAYS * DAY_MS);
}

export function bannedEmailExpiryFrom(date = new Date()) {
  const d = new Date(date);
  d.setFullYear(d.getFullYear() + BANNED_EMAIL_YEARS);
  return d;
}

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
 *   drawing  difesa finita, giuria non ancora estratta (lo fa advanceCase)
 *   voting   la giuria sta votando
 *   review   decide l'amministratore (giurati insufficienti o nessuna maggioranza)
 *   warned | dismissed  chiuso
 */
export function casePhase(c, now = new Date()) {
  if (c.status !== 'open') return c.status;
  if (!c.defenseAt && now < new Date(c.defenseDueAt)) return 'defense';
  if (c.reviewMode === 'jury') return 'voting';
  if (c.reviewMode === 'admin') return 'review';
  return 'drawing';
}

/** Filtro Prisma dei casi in una fase */
export function phaseWhere(state, now = new Date()) {
  const defenseOver = { OR: [{ defenseAt: { not: null } }, { defenseDueAt: { lte: now } }] };
  if (state === 'defense') return { status: 'open', defenseAt: null, defenseDueAt: { gt: now } };
  if (state === 'drawing') return { status: 'open', reviewMode: null, ...defenseOver };
  if (state === 'voting') return { status: 'open', reviewMode: 'jury' };
  if (state === 'review') return { status: 'open', reviewMode: 'admin' };
  if (state === 'closed') return { status: { in: ['warned', 'dismissed'] } };
  return {};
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
