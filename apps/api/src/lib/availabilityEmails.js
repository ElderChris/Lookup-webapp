// =============================================================================
// src/lib/availabilityEmails.js — Volume in prestito e di nuovo disponibile
// =============================================================================
// Email a chi ha un volume tra i preferiti quando va in prestito e quando
// torna disponibile, e a chi ha chiesto l'avviso dal box «Avvisami» quando
// torna. Insieme alla notifica nell'app: vedi services/notifications.js,
// notifyBookAvailable() e notifyBookLent().
// =============================================================================

import { sendEmail } from './mailer.js';
import { escapeHtml } from './accountEmails.js';
import { DEFAULT_WEB_ORIGIN } from './authLinks.js';

const LIKE_FOOTER =
  'Ricevi questa email perché il volume è tra i tuoi preferiti: per non riceverne altre su questo libro, toglilo dai preferiti dalla sua pagina.';
const WATCH_FOOTER =
  "Ricevi questa email perché hai chiesto di essere avvisato del rientro di questo volume. L'avviso valeva una volta sola: non ne riceverai altri.";

const bookUrl = (book) => `${DEFAULT_WEB_ORIGIN}/book-detail.html?id=${book.id}`;

/**
 * Volume di nuovo disponibile.
 * @param {{ email: string, displayName: string }} user
 * @param {{ id: number, title: string, author: string }} book
 * @param {string} ownerName
 * @param {object} [logger]
 * @param {{ watch?: boolean }} [opts] watch: avviso chiesto dal box, non preferito
 */
export function sendBookAvailableEmail(user, book, ownerName, logger, { watch = false } = {}) {
  const url = bookUrl(book);
  const why = watch ? '' : ', tra i tuoi preferiti,';
  return sendEmail({
    to: user.email,
    subject: `Lookup — "${book.title}" è di nuovo disponibile`,
    text:
      `Ciao ${user.displayName || ''},\n\n` +
      `"${book.title}" di ${book.author}${why} è di nuovo disponibile ` +
      `nella libreria di ${ownerName}. Se ti interessa, puoi chiederlo in prestito da qui:\n${url}\n\n` +
      (watch ? WATCH_FOOTER : LIKE_FOOTER),
    html:
      `<p>Ciao ${escapeHtml(user.displayName)},</p>` +
      `<p><strong>${escapeHtml(book.title)}</strong> di ${escapeHtml(book.author)}${why} ` +
      `è di nuovo disponibile nella libreria di ${escapeHtml(ownerName)}.</p>` +
      `<p><a href="${url}">Apri il volume e chiedilo in prestito</a></p>` +
      `<p style="color:#666;font-size:.9em">${escapeHtml(watch ? WATCH_FOOTER : LIKE_FOOTER)}</p>`,
    logger,
  });
}

/**
 * Volume tra i preferiti appena andato in prestito.
 * @param {{ email: string, displayName: string }} user
 * @param {{ id: number, title: string, author: string }} book
 * @param {string} ownerName
 * @param {object} [logger]
 */
export function sendBookLentEmail(user, book, ownerName, logger) {
  const url = bookUrl(book);
  return sendEmail({
    to: user.email,
    subject: `Lookup — "${book.title}" è in prestito`,
    text:
      `Ciao ${user.displayName || ''},\n\n` +
      `"${book.title}" di ${book.author}, tra i tuoi preferiti, è appena andato in prestito ` +
      `dalla libreria di ${ownerName}. Ti scriveremo quando torna disponibile.\n${url}\n\n` +
      LIKE_FOOTER,
    html:
      `<p>Ciao ${escapeHtml(user.displayName)},</p>` +
      `<p><strong>${escapeHtml(book.title)}</strong> di ${escapeHtml(book.author)}, tra i tuoi preferiti, ` +
      `è appena andato in prestito dalla libreria di ${escapeHtml(ownerName)}. ` +
      `Ti scriveremo quando torna disponibile.</p>` +
      `<p><a href="${url}">Apri il volume</a></p>` +
      `<p style="color:#666;font-size:.9em">${escapeHtml(LIKE_FOOTER)}</p>`,
    logger,
  });
}
