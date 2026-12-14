// =============================================================================
// src/lib/italianDate.js — Date in italiano nei testi (email e notifiche)
// =============================================================================
// «entro l'8 dicembre», «fino all'11 marzo», «il 1° giugno»: l'articolo si
// elide davanti a 8 e 11 e il primo del mese si scrive 1°. Il fuso e' quello
// italiano, anche se il server gira in UTC.
// =============================================================================

const ELIDED = { il: "l'", al: "all'", dal: "dall'", del: "dell'" };

/** Data per esteso, es. "8 dicembre 2026" (opts come toLocaleDateString) */
export function formatItDate(d, opts = { day: 'numeric', month: 'long', year: 'numeric' }) {
  return new Date(d).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome', ...opts });
}

/**
 * Preposizione + data gia' formattata che inizia con il giorno.
 * @param {'il'|'al'|'dal'|'del'} prep
 * @param {string} text es. "8 dicembre 2026"
 */
export function withPrep(prep, text) {
  const day = parseInt(text, 10);
  if (day === 1) return `${prep} ${text.replace(/^1(?=\D)/, '1°')}`;
  if ((day === 8 || day === 11) && ELIDED[prep]) return `${ELIDED[prep]}${text}`;
  return `${prep} ${text}`;
}

/** Scorciatoia: withPrep(prep, formatItDate(d, opts)) */
export function itDate(prep, d, opts) {
  return withPrep(prep, formatItDate(d, opts));
}
