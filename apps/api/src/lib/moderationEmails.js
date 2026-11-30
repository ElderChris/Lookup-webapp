// =============================================================================
// src/lib/moderationEmails.js — Email della moderazione comunitaria
// =============================================================================
// Alla libreria segnalata: apertura del caso (con i motivi e il tempo per
// rispondere) ed esito. Chi ha segnalato riceve l'esito solo nell'app.
// =============================================================================

import { sendEmail } from './mailer.js';
import { escapeHtml } from './accountEmails.js';
import { DEFAULT_WEB_ORIGIN } from './authLinks.js';

const PANEL_URL = `${DEFAULT_WEB_ORIGIN}/profile.html#panel-moderation`;

const formatDate = (d) =>
  new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

/**
 * @param {{ email: string, displayName: string }} user
 * @param {{ labels: string[], defenseDueAt: Date }} info
 */
export function sendCaseOpenedEmail(user, { labels, defenseDueAt }, logger) {
  const due = formatDate(defenseDueAt);
  const list = labels.join(', ');
  return sendEmail({
    to: user.email,
    subject: 'Lookup — La tua libreria è stata segnalata',
    text:
      `Ciao ${user.displayName || ''},\n\n` +
      `la tua libreria è stata segnalata da altri utenti per: ${list}.\n` +
      `Puoi leggere le segnalazioni (senza il nome di chi le ha fatte) e rispondere una volta entro il ${due}:\n${PANEL_URL}\n\n` +
      `Dopo la tua risposta, o allo scadere del tempo, la segnalazione viene esaminata. ` +
      `Se viene accolta ricevi un avvertimento, valido 12 mesi.`,
    html:
      `<p>Ciao ${escapeHtml(user.displayName)},</p>` +
      `<p>la tua libreria è stata segnalata da altri utenti per: <strong>${escapeHtml(list)}</strong>.</p>` +
      `<p>Puoi leggere le segnalazioni (senza il nome di chi le ha fatte) e rispondere una volta entro il ${escapeHtml(due)}.</p>` +
      `<p><a href="${PANEL_URL}">Leggi e rispondi</a></p>` +
      `<p style="color:#666;font-size:.9em">Dopo la tua risposta, o allo scadere del tempo, la segnalazione viene esaminata. ` +
      `Se viene accolta ricevi un avvertimento, valido 12 mesi.</p>`,
    logger,
  });
}

/**
 * @param {{ email: string, displayName: string }} user
 * @param {{ outcome: 'warned'|'dismissed', note: string|null, expiresAt?: Date, activeWarnings?: number }} info
 */
export function sendCaseDecidedEmail(user, { outcome, note, expiresAt, activeWarnings }, logger) {
  const warned = outcome === 'warned';
  const subject = warned
    ? 'Lookup — Hai ricevuto un avvertimento'
    : 'Lookup — La segnalazione sulla tua libreria è stata archiviata';
  const main = warned
    ? `La segnalazione sulla tua libreria è stata accolta: hai ricevuto un avvertimento, valido fino al ${formatDate(expiresAt)}. ` +
      `Avvertimenti in corso: ${activeWarnings}.`
    : 'La segnalazione sulla tua libreria è stata esaminata e archiviata: nessuna violazione.';
  const reason = note ? `Motivazione: ${note}` : '';
  return sendEmail({
    to: user.email,
    subject,
    text:
      `Ciao ${user.displayName || ''},\n\n${main}\n` +
      (reason ? `${reason}\n` : '') +
      `\nDettagli nel tuo profilo:\n${PANEL_URL}`,
    html:
      `<p>Ciao ${escapeHtml(user.displayName)},</p><p>${escapeHtml(main)}</p>` +
      (reason ? `<p>${escapeHtml(reason)}</p>` : '') +
      `<p><a href="${PANEL_URL}">Apri i dettagli nel profilo</a></p>`,
    logger,
  });
}
