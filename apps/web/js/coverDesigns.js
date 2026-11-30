/* =============================================================================
   coverDesigns.js — Disegni delle copertine delle librerie
   =============================================================================
   Un disegno per ogni tipo di libreria, non scelto dall'utente: la copertina
   dice a colpo d'occhio chi c'e' dietro (una persona, un lettore, una
   biblioteca, una bottega, una scuola...). Il colore di fondo resta il tema
   scelto in "Personalizza".

   Disegni a tratto nello stesso stile dello scaffale delle versioni
   precedenti: linee color carta semitrasparenti (currentColor), qualche
   campitura leggera. viewBox 0 0 200 140, ritagliato al formato della
   copertina (5:3): il disegno sta nella fascia centrale, sotto l'etichetta
   del tipo in alto a sinistra.

   Usati da ui-helpers.libraryCoverData e dalle schede delle librerie.
   ============================================================================= */

/** Libri in piedi su un ripiano: [x, altezza] a partire dalla base y */
function books(base, list, width = 4) {
  return list
    .map(
      ([x, h]) =>
        `<rect x="${x}" y="${base - h}" width="${width}" height="${h}" fill="currentColor" fill-opacity="0.35" stroke-width="1.2"/>`
    )
    .join('');
}

/** Finestra con campitura leggera */
const pane = (x, y, w, h) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="currentColor" fill-opacity="0.2"/>`;

/* Le scene sono disegnate su una base comune (suolo a y=90) e portate al
   centro della copertina dal gruppo esterno in wrap() */
const wrap = (inner) =>
  `<g transform="translate(10 32) scale(0.9)" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity="0.8">${inner}</g>`;

export const LIBRARY_COVER_DESIGNS = [
  {
    // Casa con la libreria in finestra
    key: 'personale',
    name: 'Libreria personale',
    render() {
      return wrap(
        '<path d="M40 90h120"/>' +
          '<path d="M64 90V52M136 90V52M56 57l44-30 44 30"/>' +
          '<path d="M124 43V30h8v17"/>' +
          '<rect x="74" y="56" width="52" height="24"/>' +
          books(80, [
            [78, 15],
            [83, 18],
            [88, 14],
            [93, 17],
            [100, 19],
            [105, 15],
            [110, 17],
            [117, 14],
          ])
      );
    },
  },
  {
    // Poltrona e lampada da lettura
    key: 'lettore',
    name: 'Lettore',
    render() {
      return wrap(
        '<path d="M40 90h120"/>' +
          '<path d="M76 80V62a8 8 0 0 1 8-8h28a8 8 0 0 1 8 8v18"/>' +
          '<path d="M66 90V74a5 5 0 0 1 10 0v6h44v-6a5 5 0 0 1 10 0v16"/>' +
          '<path d="M89 72c3.5-3 7-3 9 0c2-3 5.5-3 9 0"/>' +
          '<path d="M152 90V34M142 90h20"/>' +
          '<path d="M142 34h20l-4-10h-12z" fill="currentColor" fill-opacity="0.35"/>' +
          '<path d="M146 42l-6 16M158 42l6 16" stroke-dasharray="2 4" stroke-width="1.6"/>'
      );
    },
  },
  {
    // Tempio a colonne con scalinata
    key: 'biblioteca_pubblica',
    name: 'Biblioteca pubblica',
    render() {
      return wrap(
        '<path d="M40 90h120M44 84h112M48 78h104"/>' +
          '<path d="M46 40L100 20l54 20z" fill="currentColor" fill-opacity="0.2"/>' +
          '<path d="M50 46h100"/>' +
          '<path d="M58 46v32M70 46v32M82 46v32M118 46v32M130 46v32M142 46v32"/>' +
          '<path d="M92 78V60a8 8 0 0 1 16 0v18" fill="currentColor" fill-opacity="0.2"/>'
      );
    },
  },
  {
    // Casa di quartiere con la porta aperta, albero e panchina
    key: 'biblioteca_comunita',
    name: 'Biblioteca di comunità',
    render() {
      return wrap(
        '<path d="M24 90h152"/>' +
          '<path d="M62 90V52M138 90V52M56 56l44-28 44 28"/>' +
          '<path d="M90 90V66h20v24"/>' +
          '<path d="M90 66l-8 4v20" fill="currentColor" fill-opacity="0.2"/>' +
          '<rect x="88" y="45" width="24" height="12"/>' +
          '<path d="M94 52c2-1.5 4-1.5 6 0c2-1.5 4-1.5 6 0" stroke-width="1.4"/>' +
          pane(70, 62, 12, 10) +
          pane(118, 62, 12, 10) +
          '<circle cx="38" cy="62" r="13" fill="currentColor" fill-opacity="0.2"/><path d="M38 75v15"/>' +
          '<path d="M150 80h22M150 75h22M154 80v10M168 80v10"/>'
      );
    },
  },
  {
    // Bottega con tenda e vetrina di libri
    key: 'libreria_indipendente',
    name: 'Libreria indipendente',
    render() {
      return wrap(
        '<path d="M40 90h120"/>' +
          '<path d="M52 90V44M148 90V44"/>' +
          '<path d="M48 40h104l-4-14H52z" fill="currentColor" fill-opacity="0.2"/>' +
          '<path d="M48 40a6.5 6.5 0 0 0 13 0a6.5 6.5 0 0 0 13 0a6.5 6.5 0 0 0 13 0a6.5 6.5 0 0 0 13 0a6.5 6.5 0 0 0 13 0a6.5 6.5 0 0 0 13 0a6.5 6.5 0 0 0 13 0a6.5 6.5 0 0 0 13 0"/>' +
          '<rect x="60" y="54" width="48" height="30"/>' +
          books(78, [
            [64, 13],
            [69, 16],
            [74, 12],
            [80, 15],
            [85, 14],
            [91, 17],
            [97, 13],
          ]) +
          '<path d="M118 90V54h22v36"/><circle cx="134" cy="73" r="1.2" fill="currentColor"/>'
      );
    },
  },
  {
    // Portone ad arco con le locandine
    key: 'associazione_culturale',
    name: 'Associazione culturale',
    render() {
      return wrap(
        '<path d="M40 90h120"/>' +
          '<path d="M54 90V36h92v54M50 30h100v6H50z"/>' +
          '<path d="M86 90V62a14 14 0 0 1 28 0v28" fill="currentColor" fill-opacity="0.2"/>' +
          pane(62, 48, 16, 22) +
          '<path d="M65 54h10M65 58h10M65 62h6" stroke-width="1.4"/>' +
          pane(122, 48, 16, 22) +
          '<path d="M125 54h10M125 58h10M125 62h6" stroke-width="1.4"/>' +
          '<path d="M100 30V12"/><path d="M100 12l11 4-11 4" fill="currentColor" fill-opacity="0.35"/>'
      );
    },
  },
  {
    // Osservatorio con la cupola aperta
    key: 'centro_studi',
    name: 'Centro studi',
    render() {
      return wrap(
        '<path d="M40 90h120"/>' +
          '<path d="M58 90V56h84v34M54 56h92"/>' +
          '<path d="M70 56a30 30 0 0 1 60 0" fill="currentColor" fill-opacity="0.2"/>' +
          '<path d="M96 28v28M104 27v29"/>' +
          '<path d="M100 36l26-16M121 17l7 6"/>' +
          pane(68, 66, 10, 14) +
          pane(122, 66, 10, 14) +
          '<path d="M90 90V68h20v22"/>'
      );
    },
  },
  {
    // Scuola con la torre dell'orologio
    key: 'scuola',
    name: 'Scuola',
    render() {
      return wrap(
        '<path d="M28 90h144"/>' +
          '<path d="M36 90V54h128v36M32 54h136"/>' +
          '<path d="M84 54V30h32v24"/>' +
          '<path d="M80 30l20-14 20 14z" fill="currentColor" fill-opacity="0.2"/>' +
          '<circle cx="100" cy="42" r="6"/><path d="M100 42v-3.5M100 42h3" stroke-width="1.4"/>' +
          pane(46, 62, 12, 10) +
          pane(64, 62, 12, 10) +
          pane(124, 62, 12, 10) +
          pane(142, 62, 12, 10) +
          '<path d="M90 90V68h20v22M100 68v22"/>'
      );
    },
  },
  {
    // Scaffale: enti di altro tipo
    key: 'altro',
    name: 'Ente',
    render() {
      return wrap(
        '<path d="M40 90h120"/>' +
          '<path d="M50 90V24h100v66M50 46h100M50 68h100"/>' +
          books(46, [
            [55, 15],
            [60, 17],
            [65, 13],
            [70, 16],
            [79, 14],
            [84, 17],
            [94, 15],
            [99, 12],
            [111, 16],
            [116, 14],
            [121, 17],
          ]) +
          books(68, [
            [55, 15],
            [61, 13],
            [66, 16],
            [75, 14],
            [80, 17],
            [89, 13],
            [95, 15],
            [100, 16],
            [125, 14],
            [130, 17],
            [135, 15],
          ]) +
          '<path d="M106 68l9-15" stroke-width="3.2"/>'
      );
    },
  },
];

/* Mappa rapida per chiave → design */
export const LIBRARY_COVER_DESIGN_MAP = Object.fromEntries(
  LIBRARY_COVER_DESIGNS.map((d) => [d.key, d])
);
