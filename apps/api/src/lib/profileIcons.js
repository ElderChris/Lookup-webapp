// =============================================================================
// src/lib/profileIcons.js — Icone del profilo
// =============================================================================
// Dieci icone per le persone e dieci per gli enti (stile «Tratto», scelto da
// Chris a dic 2026). I disegni sono nel sito (apps/web/js/profileIcons.js);
// qui solo le chiavi, per validare la scelta. Senza icona si vede l'iniziale.
// =============================================================================

export const PERSON_ICONS = [
  'libro',
  'occhiali',
  'tazza',
  'piuma',
  'gatto',
  'lampada',
  'pila',
  'poltrona',
  'luna',
  'albero',
];

export const ORG_ICONS = [
  'colonnato',
  'casa-libri',
  'bottega',
  'associazione',
  'tocco',
  'scuola',
  'faro',
  'scaffale',
  'mappamondo',
  'lanterna',
];

/** L'icona appartiene al set del tipo di account? */
export function isProfileIconFor(key, accountType) {
  return (accountType === 'organization' ? ORG_ICONS : PERSON_ICONS).includes(key);
}
