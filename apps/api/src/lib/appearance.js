// =============================================================================
// src/lib/appearance.js — Aspetto della pagina della libreria
// =============================================================================
// Chi cura una libreria sceglie lo sfondo della pagina e come si dispongono i
// volumi. Il colore non si sceglie: ogni sfondo porta uno dei quattro
// accostamenti della palette di Lookup (theme), usato per la copertina della
// libreria, l'avatar, le schede e le storie.
// =============================================================================

/** Sfondo → colore della copertina */
export const THEME_OF_BACKGROUND = Object.freeze({
  carta: 'classic',
  quaderno: 'classic',
  legno: 'bordeaux',
  damasco: 'bordeaux',
  mappa: 'sage',
  lino: 'sage',
  notte: 'midnight',
});

export const BACKGROUNDS = Object.freeze(Object.keys(THEME_OF_BACKGROUND));

/** Disposizioni dei volumi: griglia, scaffale, vetrina */
export const VIEW_MODES = Object.freeze(['grid', 'shelf', 'showcase']);

export const SORT_OPTIONS = Object.freeze(['recent', 'title', 'author', 'year']);

/** Consigliati: quanti volumi e quanto lunga la descrizione */
export const MAX_PICKS = 3;
export const PICK_NOTE_MAX = 160;
