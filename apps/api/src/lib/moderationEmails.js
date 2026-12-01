// =============================================================================
// src/lib/moderationEmails.js — Email della moderazione comunitaria
// =============================================================================
// Alla libreria segnalata: apertura del caso (con i motivi e il tempo per
// rispondere) ed esito. Chi ha segnalato riceve l'esito solo nell'app.
// All'account: esito del riesame, blocco al terzo avvertimento (con il link
// personale per dati e riesame), sblocco, eliminazione dopo il blocco.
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
      `Avvertimenti in corso: ${activeWarnings} su 3: al terzo l'account viene bloccato. ` +
      `Se non sei d'accordo puoi chiedere un riesame, una volta, entro 14 giorni dal profilo.`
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

/** Esito del riesame di un avvertimento */
export function sendAppealDecidedEmail(user, { outcome, note }, logger) {
  const annulled = outcome === 'annulled';
  const main = annulled
    ? "Il riesame è stato accolto: l'avvertimento è stato annullato e non conta più."
    : "Il riesame non è stato accolto: l'avvertimento resta valido fino alla sua scadenza.";
  const reason = note ? `Motivazione: ${note}` : '';
  return sendEmail({
    to: user.email,
    subject: annulled
      ? 'Lookup — Avvertimento annullato'
      : 'Lookup — Esito del riesame del tuo avvertimento',
    text: `Ciao ${user.displayName || ''},\n\n${main}\n` + (reason ? `${reason}\n` : ''),
    html:
      `<p>Ciao ${escapeHtml(user.displayName)},</p><p>${escapeHtml(main)}</p>` +
      (reason ? `<p>${escapeHtml(reason)}</p>` : ''),
    logger,
  });
}

/** Blocco al terzo avvertimento in corso */
export function sendAccountBannedEmail(user, { deletionDueAt, link }, logger) {
  const due = formatDate(deletionDueAt);
  return sendEmail({
    to: user.email,
    subject: 'Lookup — Il tuo account è stato bloccato',
    text:
      `Ciao ${user.displayName || ''},\n\n` +
      `hai ricevuto il terzo avvertimento in corso: come previsto dai termini d'uso il tuo account è stato bloccato. ` +
      `La tua libreria e i tuoi volumi non sono più visibili, le richieste di prestito non ancora consegnate sono state annullate.\n\n` +
      `L'account verrà eliminato il ${due}. Fino ad allora, da questo link personale puoi scaricare i tuoi dati ` +
      `e, se l'ultimo avvertimento è recente, chiederne il riesame:\n${link}\n\n` +
      `Non inoltrare questa email: il link dà accesso ai tuoi dati. Dopo l'eliminazione non sarà possibile ` +
      `iscriversi di nuovo con questa email.`,
    html:
      `<p>Ciao ${escapeHtml(user.displayName)},</p>` +
      `<p>hai ricevuto il terzo avvertimento in corso: come previsto dai termini d'uso il tuo account è stato <strong>bloccato</strong>. ` +
      `La tua libreria e i tuoi volumi non sono più visibili, le richieste di prestito non ancora consegnate sono state annullate.</p>` +
      `<p>L'account verrà eliminato il <strong>${escapeHtml(due)}</strong>. Fino ad allora puoi scaricare i tuoi dati ` +
      `e, se l'ultimo avvertimento è recente, chiederne il riesame:</p>` +
      `<p><a href="${link}">Apri la pagina del tuo account</a></p>` +
      `<p style="color:#666;font-size:.9em">Non inoltrare questa email: il link dà accesso ai tuoi dati. ` +
      `Dopo l'eliminazione non sarà possibile iscriversi di nuovo con questa email.</p>`,
    logger,
  });
}

/** Blocco tolto (riesame accolto o decisione dell'amministrazione) */
export function sendAccountUnbannedEmail(user, logger) {
  return sendEmail({
    to: user.email,
    subject: 'Lookup — Il tuo account è di nuovo attivo',
    text:
      `Ciao ${user.displayName || ''},\n\n` +
      `il blocco del tuo account è stato tolto: puoi accedere di nuovo e la tua libreria è tornata visibile. ` +
      `Le richieste di prestito annullate al momento del blocco non vengono ripristinate.`,
    html:
      `<p>Ciao ${escapeHtml(user.displayName)},</p>` +
      `<p>il blocco del tuo account è stato tolto: puoi accedere di nuovo e la tua libreria è tornata visibile. ` +
      `Le richieste di prestito annullate al momento del blocco non vengono ripristinate.</p>`,
    logger,
  });
}

/** Eliminazione 30 giorni dopo il blocco */
export function sendBannedAccountDeletedEmail(user, logger) {
  return sendEmail({
    to: user.email,
    subject: 'Lookup — Il tuo account è stato eliminato',
    text:
      `Ciao ${user.displayName || ''},\n\n` +
      `trascorsi 30 giorni dal blocco, il tuo account Lookup e i dati collegati sono stati eliminati. ` +
      `Conserviamo solo un'impronta della tua email (non l'indirizzo), per 3 anni, per impedire una nuova iscrizione.`,
    html:
      `<p>Ciao ${escapeHtml(user.displayName)},</p>` +
      `<p>trascorsi 30 giorni dal blocco, il tuo account Lookup e i dati collegati sono stati eliminati. ` +
      `Conserviamo solo un'impronta della tua email (non l'indirizzo), per 3 anni, per impedire una nuova iscrizione.</p>`,
    logger,
  });
}

const JURY_URL = `${DEFAULT_WEB_ORIGIN}/profile.html#panel-jury`;

/** A un giurato estratto per un caso */
export function sendJuryCaseEmail(user, { targetName, votingDueAt }, logger) {
  const due = formatDate(votingDueAt);
  return sendEmail({
    to: user.email,
    subject: 'Lookup — Sei nella giuria di una segnalazione',
    text:
      `Ciao ${user.displayName || ''},\n\n` +
      `sei fra i 5 giurati estratti per esaminare una segnalazione sulla libreria «${targetName}». ` +
      `Leggi segnalazioni e risposta e vota entro il ${due}:\n${JURY_URL}\n\n` +
      `Se non puoi votare, il caso passa all'amministrazione; lasciarne scadere troppi fa perdere il ruolo di giurato.`,
    html:
      `<p>Ciao ${escapeHtml(user.displayName)},</p>` +
      `<p>sei fra i 5 giurati estratti per esaminare una segnalazione sulla libreria <strong>${escapeHtml(targetName)}</strong>. ` +
      `Leggi segnalazioni e risposta e vota entro il ${escapeHtml(due)}.</p>` +
      `<p><a href="${JURY_URL}">Apri il caso</a></p>` +
      `<p style="color:#666;font-size:.9em">Se non puoi votare, il caso passa all'amministrazione; ` +
      `lasciarne scadere troppi fa perdere il ruolo di giurato.</p>`,
    logger,
  });
}

/** Candidatura accettata o rifiutata, ruolo revocato */
export function sendJurorStatusEmail(user, { status, note }, logger) {
  const TEXT = {
    active: {
      subject: 'Lookup — Sei un giurato della comunità',
      main: 'La tua candidatura è stata accettata: da ora puoi essere estratto per le giurie che esaminano le segnalazioni.',
    },
    rejected: {
      subject: 'Lookup — Candidatura a giurato non accettata',
      main: 'La tua candidatura a giurato non è stata accettata.',
    },
    revoked: {
      subject: 'Lookup — Ruolo di giurato revocato',
      main: 'Il tuo ruolo di giurato è stato revocato.',
    },
  }[status];
  const reason = note ? `Motivo: ${note}` : '';
  return sendEmail({
    to: user.email,
    subject: TEXT.subject,
    text: `Ciao ${user.displayName || ''},\n\n${TEXT.main}\n` + (reason ? `${reason}\n` : ''),
    html:
      `<p>Ciao ${escapeHtml(user.displayName)},</p><p>${escapeHtml(TEXT.main)}</p>` +
      (reason ? `<p>${escapeHtml(reason)}</p>` : ''),
    logger,
  });
}
