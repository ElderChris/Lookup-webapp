/* =============================================================================
   profileIcons.js — Icone del profilo
   =============================================================================
   Dieci icone per le persone e dieci per gli enti, scelte in Personalizza
   (stile «Tratto», prototipo A scelto da Chris, dic 2026). Linee color
   currentColor su viewBox 48x48, senza riempimento: prendono il colore del
   cerchio o della copertina su cui stanno. Le chiavi sono le stesse di
   apps/api/src/lib/profileIcons.js (validazione sul server).

   Senza icona si vede l'iniziale del nome; una foto caricata ha la
   precedenza su entrambe.
   ============================================================================= */

export const PERSON_PROFILE_ICONS = [
  [
    'libro',
    'Libro aperto',
    '<path d="M6 14 Q15 10 24 14 Q33 10 42 14 V36 Q33 32 24 36 Q15 32 6 36 Z"/><path d="M24 14 V36"/><path d="M10 20 Q15 18 20 20 M10 25 Q15 23 20 25 M28 20 Q33 18 38 20 M28 25 Q33 23 38 25"/>',
  ],
  [
    'occhiali',
    'Occhiali',
    '<circle cx="14" cy="26" r="7"/><circle cx="34" cy="26" r="7"/><path d="M21 25 Q24 22 27 25"/><path d="M7 25 L4 19 M41 25 L44 19"/>',
  ],
  [
    'tazza',
    'Tazza',
    '<path d="M10 20 H32 V29 Q32 38 21 38 Q10 38 10 29 Z"/><path d="M32 23 Q39 23 39 28 Q39 33 32 32"/><path d="M16 15 Q14 12 16 8 M22 15 Q20 12 22 8 M28 15 Q26 12 28 8"/><path d="M7 42 H36"/>',
  ],
  [
    'piuma',
    'Piuma',
    '<path d="M38 6 Q18 10 14 32 L11 42"/><path d="M38 6 Q37 26 15 31"/><path d="M21 23 L30 18 M18 28 L26 25"/><path d="M26 42 H42"/>',
  ],
  [
    'gatto',
    'Gatto sui libri',
    '<path d="M8 35 H40 V41 H8 Z"/><path d="M11 29 H37 V35 H11 Z"/><path d="M16 29 Q16 19 24 19 Q32 19 32 29"/><path d="M18 21 L17 13 L22 18 M30 21 L31 13 L26 18"/><path d="M32 27 Q40 25 38 16"/><path d="M21 24 H21.1 M27 24 H27.1"/>',
  ],
  [
    'lampada',
    'Lampada',
    '<path d="M15 8 H33 L37 20 H11 Z"/><path d="M24 20 V39"/><path d="M15 40 H33"/><path d="M18 26 L14 30 M30 26 L34 30"/>',
  ],
  [
    'pila',
    'Pila di libri',
    '<path d="M10 37 H38 V42 H10 Z"/><path d="M12 30 H36 V37 H12 Z"/><path d="M8 23 H34 V30 H8 Z"/><path d="M14 16 H34 V23 H14 Z"/><path d="M29 16 V10 L31.5 12 L34 10 V16"/>',
  ],
  [
    'poltrona',
    'Poltrona',
    '<path d="M13 22 V15 Q13 10 18 10 H30 Q35 10 35 15 V22"/><path d="M8 23 Q8 20 11 20 Q14 20 14 24 V29 H34 V24 Q34 20 37 20 Q40 20 40 23 V34 H8 Z"/><path d="M12 34 V40 M36 34 V40"/>',
  ],
  [
    'luna',
    'Luna e stelle',
    '<path d="M30 8 A16 16 0 1 0 41 31 A12 12 0 1 1 30 8 Z"/><path d="M11 9 L12.2 12.8 L16 14 L12.2 15.2 L11 19 L9.8 15.2 L6 14 L9.8 12.8 Z"/><path d="M38 12 H38.1 M42 20 H42.1"/>',
  ],
  [
    'albero',
    'Albero',
    '<path d="M24 6 Q38 8 38 20 Q38 31 24 31 Q10 31 10 20 Q10 8 24 6 Z"/><path d="M24 42 V20"/><path d="M24 30 L17 24 M24 26 L31 20"/><path d="M14 42 H34"/>',
  ],
];

export const ORG_PROFILE_ICONS = [
  [
    'colonnato',
    'Colonnato',
    '<path d="M5 17 L24 6 L43 17 Z"/><path d="M8 21 H40"/><path d="M12 21 V35 M20 21 V35 M28 21 V35 M36 21 V35"/><path d="M8 35 H40"/><path d="M5 40 H43"/>',
  ],
  [
    'casa-libri',
    'Casa dei libri',
    '<path d="M7 22 L24 8 L41 22"/><path d="M12 19 V40 H36 V19"/><path d="M16 29 Q20 27 24 29 Q28 27 32 29 V36 Q28 34 24 36 Q20 34 16 36 Z"/><path d="M24 29 V36"/>',
  ],
  [
    'bottega',
    'Bottega',
    '<path d="M6 11 H42 V17 Q39 21 36 17 Q33 21 30 17 Q27 21 24 17 Q21 21 18 17 Q15 21 12 17 Q9 21 6 17 Z"/><path d="M9 21 V40 H39 V21"/><path d="M13 26 H29 V36 H13 Z"/><path d="M16 36 V30 M19 36 V29 M22 36 V31 M25 36 L27 30"/><path d="M32 40 V27 H36 V40"/>',
  ],
  [
    'associazione',
    'Associazione',
    '<circle cx="15" cy="15" r="5"/><circle cx="33" cy="15" r="5"/><path d="M5 38 Q5 25 15 25 Q21 25 24 30 Q27 25 33 25 Q43 25 43 38"/><path d="M19 38 Q24 35 29 38"/>',
  ],
  [
    'tocco',
    'Tocco',
    '<path d="M4 18 L24 10 L44 18 L24 26 Z"/><path d="M12 22 V31 Q24 37 36 31 V22"/><path d="M42 19 V29"/><path d="M40 29 H44 L42 33 Z"/>',
  ],
  [
    'scuola',
    'Scuola',
    '<path d="M8 40 V21 L24 11 L40 21 V40 Z"/><path d="M24 11 V4 L30 6 L24 8"/><circle cx="24" cy="21" r="3"/><path d="M20 40 V31 H28 V40"/><path d="M12 27 H16 V31 H12 Z M32 27 H36 V31 H32 Z"/>',
  ],
  [
    'faro',
    'Faro',
    '<path d="M18 42 L21 15 H27 L30 42 Z"/><path d="M17 15 H31"/><path d="M20 15 V9 H28 V15"/><path d="M15 11 L8 8 M33 11 L40 8 M15 14 L8 15 M33 14 L40 15"/><path d="M19.5 26 H28.5 M18.6 34 H29.4"/>',
  ],
  [
    'scaffale',
    'Scaffale',
    '<path d="M8 6 V42 M40 6 V42"/><path d="M8 18 H40 M8 30 H40 M8 42 H40"/><path d="M12 18 V9 M15.5 18 V10 M19 18 V8 M24 18 L27 10"/><path d="M12 30 V22 M15.5 30 V21 M31 30 V22 M34.5 30 V23"/><path d="M12 42 V34 M27 42 V33 M30.5 42 V34"/>',
  ],
  [
    'mappamondo',
    'Mappamondo',
    '<circle cx="24" cy="21" r="13"/><path d="M11 21 H37"/><path d="M24 8 Q16 21 24 34 Q32 21 24 8"/><path d="M13 34 Q24 44 35 34"/><path d="M24 39 V44 M18 44 H30"/>',
  ],
  [
    'lanterna',
    'Lanterna',
    '<path d="M18 10 H30"/><path d="M20 10 V6 H28 V10"/><path d="M16 14 H32 L30 36 H18 Z"/><path d="M24 31 Q20 27 24 21 Q28 27 24 31 Z"/><path d="M15 40 H33"/>',
  ],
];

/** Icone del set del tipo di account: [[chiave, nome, tracciati], ...] */
export function profileIconsFor(accountType) {
  return accountType === 'organization' ? ORG_PROFILE_ICONS : PERSON_PROFILE_ICONS;
}

/**
 * SVG dell'icona, o stringa vuota se la chiave non e' del set giusto (per
 * esempio l'icona di una persona diventata ente).
 * @param {string|null} key
 * @param {string} accountType - 'person' | 'organization'
 * @param {string} [className]
 */
export function profileIconSvg(key, accountType, className = 'profile-icon') {
  const icon = key && profileIconsFor(accountType).find(([k]) => k === key);
  if (!icon) return '';
  return `<svg class="${className}" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon[2]}</svg>`;
}
