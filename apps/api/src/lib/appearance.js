// =============================================================================
// src/lib/appearance.js — Aspetto della pagina della libreria
// =============================================================================
// Chi cura una libreria sceglie lo sfondo della pagina e come si dispongono i
// volumi. Il colore non si sceglie: ogni sfondo porta uno degli accostamenti
// della palette di Lookup (theme), usato per la copertina della libreria,
// l'avatar, le schede e le storie. Lo sfondo «Notte» (theme midnight) e'
// stato tolto: stonava con il resto (migrazione 20261214100000).
// =============================================================================

/** Sfondo → colore della copertina */
export const THEME_OF_BACKGROUND = Object.freeze({
  carta: 'classic',
  quaderno: 'classic',
  legno: 'bordeaux',
  damasco: 'bordeaux',
  mappa: 'sage',
  lino: 'sage',
  // Riservati agli enti
  tufo: 'classic',
  marmo: 'classic',
  mattoni: 'bordeaux',
  intonaco: 'sage',
});

export const BACKGROUNDS = Object.freeze(Object.keys(THEME_OF_BACKGROUND));

/** Sfondi e disposizioni che solo gli enti possono scegliere */
export const ORG_BACKGROUNDS = Object.freeze(['tufo', 'marmo', 'mattoni', 'intonaco']);
export const ORG_VIEW_MODES = Object.freeze(['catalog']);

/** Disposizioni dei volumi: griglia, scaffale, vetrina, schedario (enti) */
export const VIEW_MODES = Object.freeze(['grid', 'shelf', 'showcase', 'catalog']);

export const SORT_OPTIONS = Object.freeze(['recent', 'title', 'author', 'year']);

/** Consigliati: quanti volumi e quanto lunga la descrizione */
export const MAX_PICKS = 3;
export const PICK_NOTE_MAX = 160;
