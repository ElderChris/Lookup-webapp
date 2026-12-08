// =============================================================================
// src/lib/restrictions.js — Motivazione delle decisioni dell'amministrazione
// =============================================================================
// Ogni restrizione decisa da un amministratore (sospensione o eliminazione
// dell'account, volume nascosto o eliminato, foto della copertina tolta,
// post eliminato) porta una motivazione: la regola dei termini violata e i
// fatti, scritti da chi decide. L'interessato la riceve per email (e
// nell'app, quando puo' ancora entrare), con il modo per contestarla
// (Regolamento UE 2022/2065, art. 17; BUG-118).
// =============================================================================

import { sendEmail } from './mailer.js';
import { escapeHtml } from './accountEmails.js';
import { DEFAULT_WEB_ORIGIN } from './authLinks.js';

const TERMS_URL = `${DEFAULT_WEB_ORIGIN}/terms.html`;

/** Regole dei termini di utilizzo che una decisione puo' citare */
export const RESTRICTION_RULES = {
  account: { label: 'punto 2 dei termini di utilizzo, «Iscrizione e account»', anchor: 'account' },
  volumi: {
    label: 'punto 3 dei termini di utilizzo, «Pubblicazione dei volumi»',
    anchor: 'volumi',
  },
  prestiti: { label: 'punto 4 dei termini di utilizzo, «Prestiti»', anchor: 'prestiti' },
  recensioni: {
    label: 'punto 5 dei termini di utilizzo, «Recensioni e post»',
    anchor: 'recensioni',
  },
  comportamenti: {
    label: 'punto 6 dei termini di utilizzo, «Comportamenti non ammessi»',
    anchor: 'comportamenti',
  },
  legge: { label: 'contenuto illegale per la legge italiana o europea', anchor: 'comportamenti' },
};

/** Proprieta' del corpo delle PATCH: regola e fatti (se mancano o sono
    troppo corti risponde readRestriction con REASON_REQUIRED). Le DELETE
    non dichiarano il corpo: prima si controlla chi chiede (401/403). */
export const RESTRICTION_PROPS = {
  rule: { type: 'string', enum: Object.keys(RESTRICTION_RULES) },
  reason: { type: 'string', maxLength: 1000 },
};

/**
 * Motivazione presa dal corpo della richiesta, o null se manca o e' troppo
 * corta (i fatti valgono solo se scritti: almeno 10 caratteri).
 * @param {{ rule?: string, reason?: string }|undefined} body
 */
export function readRestriction(body) {
  const rule = body?.rule;
  const reason = typeof body?.reason === 'string' ? body.reason.trim() : '';
  if (typeof rule !== 'string' || !Object.hasOwn(RESTRICTION_RULES, rule)) return null;
  if (reason.length < 10 || reason.length > 1000) return null;
  return { rule, reason };
}

/** Errore 400 per una restrizione senza motivazione */
export function reasonRequired(reply) {
  return reply.code(400).send({
    error: {
      code: 'REASON_REQUIRED',
      message:
        "Indica la regola dei termini violata e i fatti (almeno 10 caratteri): l'interessato li riceve",
    },
  });
}

/** Testo della regola citata */
export function ruleLabel(rule) {
  return RESTRICTION_RULES[rule]?.label || 'termini di utilizzo';
}

/** Riga breve per le notifiche nell'app */
export function restrictionLine({ rule, reason }) {
  return `Motivo: ${reason} (${ruleLabel(rule)})`;
}

/**
 * Email con la motivazione di una restrizione: cosa e' stato deciso, i
 * fatti, la regola, che la decisione l'ha presa una persona e come
 * contestarla.
 * @param {{ email: string, displayName?: string }} user
 * @param {{ subject: string, what: string, rule: string, reason: string, after?: string }} info
 */
export function sendRestrictionEmail(user, { subject, what, rule, reason, after = '' }, logger) {
  const ruleUrl = `${TERMS_URL}#${RESTRICTION_RULES[rule]?.anchor || 'sospensione'}`;
  const contest =
    "Se pensi che la decisione sia sbagliata puoi chiederne il riesame a chi gestisce il servizio, scrivendo ai contatti indicati al punto 1 dei termini di utilizzo. La decisione è stata presa da una persona dell'amministrazione, non in modo automatico.";
  return sendEmail({
    to: user.email,
    subject: `Lookup — ${subject}`,
    text:
      `Ciao ${user.displayName || ''},\n\n${what}\n\n` +
      `Motivo: ${reason}\nRegola: ${ruleLabel(rule)}\n${ruleUrl}\n\n` +
      (after ? `${after}\n\n` : '') +
      `${contest}\n${TERMS_URL}#servizio`,
    html:
      `<p>Ciao ${escapeHtml(user.displayName)},</p><p>${escapeHtml(what)}</p>` +
      `<p><strong>Motivo:</strong> ${escapeHtml(reason)}<br>` +
      `<strong>Regola:</strong> <a href="${ruleUrl}">${escapeHtml(ruleLabel(rule))}</a></p>` +
      (after ? `<p>${escapeHtml(after)}</p>` : '') +
      `<p style="color:#666;font-size:.9em">${escapeHtml(contest)} ` +
      `<a href="${TERMS_URL}#servizio">Termini di utilizzo</a></p>`,
    logger,
  });
}

/** Sospensione revocata: l'account torna attivo */
export function sendAccountReactivatedEmail(user, logger) {
  return sendEmail({
    to: user.email,
    subject: 'Lookup — Il tuo account è di nuovo attivo',
    text:
      `Ciao ${user.displayName || ''},\n\n` +
      'la sospensione del tuo account è stata revocata: puoi di nuovo accedere e il profilo, i volumi e i post sono di nuovo visibili.',
    html:
      `<p>Ciao ${escapeHtml(user.displayName)},</p>` +
      '<p>la sospensione del tuo account è stata revocata: puoi di nuovo accedere e il profilo, i volumi e i post sono di nuovo visibili.</p>',
    logger,
  });
}
