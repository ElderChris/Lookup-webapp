// =============================================================================
// apps/api/prisma/seed.mjs
// =============================================================================
// Esegue: npm run db:seed (da apps/api/) oppure cd apps/api && npx prisma db seed
//
// Cancella i dati esistenti e carica i dati di prova:
//   - Tassonomia BISAC completa (prisma/taxonomy.mjs, 81 generi)
//   - Napoli (qui sotto, derivati dal prototipo): 6 persone, 4 enti e
//     l'amministratore, 20 volumi, aspetto delle librerie, post
//   - Bari, Roma, Milano e Pisa (seed-cinque-citta.mjs): 40 librerie con
//     volumi, prestiti, recensioni, aggiornamenti e follow
//   - Account dimostrativi di Bari (seed-dimostrativi.mjs): lettrice,
//     prestiti in ogni stato, ente, nuovo iscritto
// Totale: 55 utenti, 393 volumi. Mai in produzione: tutti gli account hanno
// la stessa password nota.
// =============================================================================

import { CATEGORIES } from './taxonomy.mjs';
import { createPrismaClient } from '../src/lib/prismaClient.js';
import { hashPassword } from 'better-auth/crypto';
import { existsSync, readFileSync } from 'node:fs';
import { THEME_OF_BACKGROUND } from '../src/lib/appearance.js';
import { EXTRA } from './seed-cinque-citta.mjs';
import { DEMO } from './seed-dimostrativi.mjs';

const prisma = createPrismaClient();

// =============================================================================
// Password comune per tutti gli utenti dei dati di prova
// =============================================================================
// Tutti gli utenti seed hanno la stessa password: `Lookup2026!`. Questo
// permette di fare login vero via Better Auth durante lo sviluppo e i test
// end-to-end (curl, browser reali).
//
// L'hash della password e' calcolato con la funzione di Better Auth stessa
// (`hashPassword` da 'better-auth/crypto'), cosi' resta compatibile con la
// versione installata. La versione precedente reimplementava scrypt con i
// parametri di default di Node (r=8), diversi da quelli di Better Auth
// (r=16): gli hash non venivano mai verificati.
//
// Il record Account creato ha:
//   providerId = 'credential'  (il provider email/password di Better Auth)
//   accountId  = id dell'utente (Better Auth >= 1.7 lo richiede: cerca
//                l'account credential con accountId === user.id)
//   password   = hash calcolato da Better Auth
//
// In produzione: OGNI utente ha la sua password + emailVerified via link email.
// =============================================================================

const DEFAULT_SEED_PASSWORD = 'Lookup2026!';

// =============================================================================
// 1. UTENTI (11)
// =============================================================================
// Tradotti da SAMPLE_USERS in apps/web/js/data.js.
// id 1-6: persone, id 7-10: organizzazioni, id 11: admin
const USERS = [
  {
    id: 'usr_chiara',
    username: 'chiara.morandi',
    displayName: 'Chiara Morandi',
    email: 'c.morandi@mail.it',
    accountType: 'person',
    city: 'Napoli, Chiaia',
    lat: 40.8358,
    lng: 14.2351,
    bio: 'Appassionata di letteratura italiana del Novecento e di saggistica filosofica.',
    createdAt: new Date('2024-03-12'),
  },
  {
    id: 'usr_marco',
    username: 'marco.devito',
    displayName: 'Marco De Vito',
    email: 'm.devito@mail.it',
    accountType: 'person',
    city: 'Napoli, Vomero',
    lat: 40.8488,
    lng: 14.2295,
    bio: 'Collezionista di gialli e noir, con particolare attenzione agli autori scandinavi.',
    createdAt: new Date('2024-01-22'),
  },
  {
    id: 'usr_anna',
    username: 'anna.russo',
    displayName: 'Anna Russo',
    email: 'a.russo@mail.it',
    accountType: 'person',
    city: 'Napoli, Posillipo',
    lat: 40.8145,
    lng: 14.2055,
    bio: 'Biblioteca di famiglia con edizioni ottocentesche di classici.',
    createdAt: new Date('2023-11-05'),
  },
  {
    id: 'usr_luca',
    username: 'luca.esposito',
    displayName: 'Luca Esposito',
    email: 'l.esposito@mail.it',
    accountType: 'person',
    city: 'Napoli, Centro Storico',
    lat: 40.8518,
    lng: 14.2681,
    bio: 'Saggi di storia locale e tradizioni campane.',
    createdAt: new Date('2024-05-08'),
  },
  {
    id: 'usr_giulia',
    username: 'giulia.ferrari',
    displayName: 'Giulia Ferrari',
    email: 'g.ferrari@mail.it',
    accountType: 'person',
    city: 'Portici',
    lat: 40.8147,
    lng: 14.3417,
    bio: 'Poesia contemporanea italiana e traduzioni dal tedesco.',
    createdAt: new Date('2024-02-18'),
  },
  {
    id: 'usr_roberto',
    username: 'roberto.mazzone',
    displayName: 'Roberto Mazzone',
    email: 'r.mazzone@mail.it',
    accountType: 'person',
    city: 'Pozzuoli',
    lat: 40.824,
    lng: 14.1204,
    bio: 'Fantascienza classica e distopie.',
    createdAt: new Date('2024-04-01'),
  },

  // Organizzazioni (librerie-ente)
  {
    id: 'usr_biblio_sanita',
    username: 'biblioteca.sanita',
    displayName: 'Biblioteca di Comunità Rione Sanità',
    email: 'info@bibliosanita.org',
    accountType: 'organization',
    city: 'Napoli, Rione Sanità',
    lat: 40.8585,
    lng: 14.2515,
    bio: 'Biblioteca di comunità nata dal basso: un presidio culturale aperto nel cuore del Rione Sanità.',
    createdAt: new Date('2023-09-20'),
  },
  {
    id: 'usr_lettori_erranti',
    username: 'lettori.erranti',
    displayName: 'Associazione I Lettori Erranti',
    email: 'contatti@lettorierranti.it',
    accountType: 'organization',
    city: 'Napoli, Fuorigrotta',
    lat: 40.827,
    lng: 14.192,
    bio: 'Associazione culturale che promuove la lettura condivisa.',
    createdAt: new Date('2024-01-10'),
  },
  {
    id: 'usr_libreria_spacca',
    username: 'libreria.spaccanapoli',
    displayName: 'Libreria Indipendente Spaccanapoli',
    email: 'ciao@libreriaspaccanapoli.it',
    accountType: 'organization',
    city: 'Napoli, Spaccanapoli',
    lat: 40.8497,
    lng: 14.257,
    bio: 'Libreria indipendente del centro storico, specializzata in editoria meridionale.',
    createdAt: new Date('2023-06-14'),
  },
  {
    id: 'usr_centro_mezzo',
    username: 'centro.mezzogiorno',
    displayName: 'Centro Culturale Mezzogiorno',
    email: 'info@centromezzogiorno.it',
    accountType: 'organization',
    city: 'Napoli, Sanità',
    lat: 40.858,
    lng: 14.2535,
    bio: 'Centro culturale che cura un fondo bibliografico dedicato al Mezzogiorno italiano.',
    createdAt: new Date('2024-03-01'),
  },

  // Admin
  {
    id: 'usr_admin',
    username: 'admin',
    displayName: 'Amministratore Lookup',
    email: 'admin@lookup.local',
    accountType: 'person',
    city: 'Napoli',
    lat: 40.8358,
    lng: 14.2488,
    bio: 'Account amministrativo (seed).',
    role: 'admin',
    createdAt: new Date('2023-01-01'),
  },
];

// =============================================================================
// 2. CATEGORIE BISAC: tassonomia completa in prisma/taxonomy.mjs
// =============================================================================

// =============================================================================
// 3. PROFILI ORGANIZZAZIONE (5)
// =============================================================================
const ORG_PROFILES = [
  {
    userId: 'usr_biblio_sanita',
    legalName: 'Biblioteca di Comunità Rione Sanità APS',
    orgCategory: 'biblioteca_comunita',
    contactPerson: 'Mariarosaria Carfora',
    publicEmail: 'info@bibliosanita.org',
    publicPhone: '081 1234567',
    publicAddress: 'Via Sanità 130, 80136 Napoli',
    openingHours: 'Lun–Ven 16:00–20:00 / Sab 10:00–13:00',
  },
  {
    userId: 'usr_lettori_erranti',
    legalName: 'Associazione I Lettori Erranti',
    orgCategory: 'associazione_culturale',
    contactPerson: 'Francesco Borrelli',
    publicEmail: 'contatti@lettorierranti.it',
    website: 'https://lettorierranti.it',
    publicAddress: 'Piazzale Tecchio 80, 80125 Napoli',
    openingHours: 'Mer–Ven 17:00–19:30',
  },
  {
    userId: 'usr_libreria_spacca',
    legalName: 'Libreria Spaccanapoli SAS',
    orgCategory: 'libreria_indipendente',
    contactPerson: 'Antonio Cammarano',
    publicEmail: 'ciao@libreriaspaccanapoli.it',
    website: 'https://libreriaspaccanapoli.it',
    publicAddress: 'Spaccanapoli 22, 80138 Napoli',
    openingHours: 'Mar–Sab 10:00–20:00 / Dom 11:00–14:00',
  },
  {
    userId: 'usr_centro_mezzo',
    legalName: 'Centro Culturale Mezzogiorno APS',
    orgCategory: 'associazione_culturale',
    contactPerson: 'Elena Bruno',
    publicEmail: 'info@centromezzogiorno.it',
    publicAddress: 'Via dei Vergini 14, 80137 Napoli',
    openingHours: 'Lun–Ven 15:00–19:00',
  },
];

// =============================================================================
// 4. LIBRI (20 di esempio)
// =============================================================================
// Selezionati per coprire le macro-aree principali. Ogni volume e' un'edizione
// reale: anno, editore, pagine e ISBN sono della stessa edizione, riscontrati
// nel catalogo del Servizio bibliotecario nazionale (OPAC SBN, dic 2026):
// anno del primo record SBN con quell'ISBN, pagine della numerazione
// principale. Larsson: anno dell'edizione Vintage con questo ISBN (Open
// Library e SBN). L'anno della prima pubblicazione dell'opera, se serve, sta
// nella descrizione. Con l'ISBN la copertina arriva da Open Library o, se li'
// manca, da Google Books.
// -----------------------------------------------------------------------------
// Aspetto delle librerie: ogni libreria con una combinazione diversa di
// sfondo, disposizione e ordine dei volumi, icona del profilo e volumi
// consigliati (con una breve descrizione), come le sceglierebbe chi la cura
// dal pannello «Aspetto» (gli enti con gli sfondi e lo schedario
// riservati a loro). Il colore della copertina viene dallo sfondo.
// -----------------------------------------------------------------------------
const APPEARANCE = {
  usr_chiara: {
    background: 'quaderno',
    viewMode: 'showcase',
    sortBy: 'title',
    avatarIcon: 'occhiali',
    picks: [
      [2, 'Il romanzo che rileggo ogni inverno: Gadda chiede pazienza e la ripaga tutta.'],
      [3, 'Breve e durissimo, la Sicilia vista da un treno: si legge in un pomeriggio.'],
    ],
  },
  usr_marco: {
    background: 'legno',
    viewMode: 'shelf',
    sortBy: 'author',
    avatarIcon: 'lampada',
    picks: [
      [5, 'Il primo Montalbano: Vigàta, il commissario e una Sicilia che si sente in ogni pagina.'],
      [4, "Per chi vuole cominciare con il noir scandinavo: lento all'inizio, poi non si lascia."],
    ],
  },
  usr_anna: {
    background: 'damasco',
    viewMode: 'showcase',
    sortBy: 'year',
    avatarIcon: 'poltrona',
    picks: [[7, "Un'edizione di famiglia, letta a voce alta per generazioni."]],
  },
  usr_luca: {
    background: 'mappa',
    viewMode: 'grid',
    sortBy: 'recent',
    avatarIcon: 'libro',
    picks: [
      [10, 'La Napoli vera raccontata da Matilde Serao: attualissimo.'],
      [9, 'Croce per capire da dove viene il Mezzogiorno.'],
    ],
  },
  usr_giulia: {
    background: 'lino',
    viewMode: 'shelf',
    sortBy: 'title',
    avatarIcon: 'piuma',
    picks: [
      [11, 'Montale giovane, il mare della Liguria in ogni verso.'],
      [12, 'Rilke nella traduzione che preferisco: da leggere piano.'],
    ],
  },
  usr_roberto: {
    background: 'carta',
    viewMode: 'grid',
    sortBy: 'year',
    avatarIcon: 'luna',
    picks: [[14, 'Il classico delle distopie: oggi fa ancora più paura.']],
  },
  usr_biblio_sanita: {
    background: 'marmo',
    viewMode: 'catalog',
    sortBy: 'recent',
    avatarIcon: 'colonnato',
    picks: [
      [15, "La storia del nostro quartiere raccontata da chi l'ha cambiato."],
      [16, 'Il romanzo di Goliarda Sapienza, il più richiesto della biblioteca.'],
    ],
  },
  usr_lettori_erranti: {
    background: 'mattoni',
    viewMode: 'grid',
    sortBy: 'title',
    avatarIcon: 'lanterna',
    picks: [[17, 'Montagna, amicizia e silenzio: il libro che fa girare di più fra i soci.']],
  },
  usr_libreria_spacca: {
    background: 'tufo',
    viewMode: 'shelf',
    sortBy: 'author',
    avatarIcon: 'bottega',
    picks: [
      [19, 'Calvino per chi ama le città: ognuna è un capitolo.'],
      [18, 'Un libro necessario, scritto a pochi passi da qui.'],
    ],
  },
  usr_centro_mezzo: {
    background: 'intonaco',
    viewMode: 'catalog',
    sortBy: 'year',
    avatarIcon: 'scaffale',
    picks: [[20, 'Il grande romanzo del Sud: la famiglia Uzeda e il potere che non cambia.']],
  },
  usr_admin: {
    background: 'carta',
    viewMode: 'grid',
    sortBy: 'recent',
    avatarIcon: null,
    picks: [],
  },
};

// Foto del profilo delle persone (volti generati da thispersondoesnotexist.com,
// 256×256 JPEG): prisma/seed-assets/avatars/<id utente>.jpg. Se il file
// manca resta l'icona del profilo.
const AVATAR_DIR = new URL('./seed-assets/avatars/', import.meta.url);
function seedAvatar(userId) {
  const file = new URL(`${userId}.jpg`, AVATAR_DIR);
  if (!existsSync(file)) return {};
  const data = readFileSync(file).toString('base64');
  return {
    avatarDataUrl: `data:image/jpeg;base64,${data}`,
    avatarUrl: `/api/users/${userId}/avatar?v=seed`,
  };
}

const BOOKS = [
  // Narrativa italiana — Chiara Morandi (1)
  {
    id: 1,
    ownerId: 'usr_chiara',
    title: 'Il Gattopardo',
    author: 'Giuseppe Tomasi di Lampedusa',
    year: 2013,
    pages: 299,
    isbn: '9788807883828',
    description:
      "Romanzo storico ambientato in Sicilia durante l'Unità d'Italia, uscito postumo nel 1958. Edizione Universale Economica.",
    categories: [9, 7],
    primaryCategoryId: 7,
    viewCount: 14,
    requestCount: 2,
  },
  {
    id: 2,
    ownerId: 'usr_chiara',
    title: 'La cognizione del dolore',
    author: 'Carlo Emilio Gadda',
    year: 1971,
    pages: 270,
    isbn: '9788806031640',
    categories: [7],
    primaryCategoryId: 7,
    viewCount: 9,
  },
  {
    id: 3,
    ownerId: 'usr_chiara',
    title: 'Conversazione in Sicilia',
    author: 'Elio Vittorini',
    year: 1986,
    pages: 236,
    isbn: '9788817669207',
    categories: [7],
    primaryCategoryId: 7,
    viewCount: 6,
  },

  // Gialli — Marco De Vito (2)
  {
    id: 4,
    ownerId: 'usr_marco',
    title: 'Uomini che odiano le donne',
    author: 'Stieg Larsson',
    year: 2011,
    pages: 676,
    isbn: '9788831710473',
    language: 'Italiano (tradotto)',
    categories: [5, 8],
    primaryCategoryId: 5,
    viewCount: 28,
    requestCount: 4,
  },
  {
    id: 5,
    ownerId: 'usr_marco',
    title: "La forma dell'acqua",
    author: 'Andrea Camilleri',
    year: 1994,
    pages: 173,
    isbn: '9788838910173',
    categories: [5, 7],
    primaryCategoryId: 5,
    viewCount: 22,
  },
  {
    id: 6,
    ownerId: 'usr_marco',
    title: 'Il cane di terracotta',
    author: 'Andrea Camilleri',
    year: 2007,
    pages: 279,
    isbn: '9788838922299',
    categories: [5, 7],
    primaryCategoryId: 5,
    viewCount: 11,
  },

  // Classici - Anna Russo (3)
  {
    id: 7,
    ownerId: 'usr_anna',
    title: 'I promessi sposi',
    author: 'Alessandro Manzoni',
    year: 1995,
    pages: 746,
    isbn: '9788804394402',
    description: 'Il romanzo nella versione definitiva del 1840.',
    categories: [9, 7],
    primaryCategoryId: 9,
    viewCount: 17,
    requestCount: 1,
  },
  {
    id: 8,
    ownerId: 'usr_anna',
    title: 'Le avventure di Pinocchio',
    author: 'Carlo Collodi',
    year: 2022,
    pages: 331,
    isbn: '9788817158619',
    categories: [9, 4],
    primaryCategoryId: 9,
    viewCount: 12,
  },

  // Storia locale - Luca Esposito (4)
  {
    id: 9,
    ownerId: 'usr_luca',
    title: 'Storia del Regno di Napoli',
    author: 'Benedetto Croce',
    year: 1992,
    pages: 572,
    isbn: '9788845909498',
    categories: [10, 12],
    primaryCategoryId: 12,
    viewCount: 8,
  },
  {
    id: 10,
    ownerId: 'usr_luca',
    title: 'Il ventre di Napoli',
    author: 'Matilde Serao',
    year: 2002,
    pages: 185,
    isbn: '9788883090950',
    categories: [10, 12, 7],
    primaryCategoryId: 12,
    viewCount: 14,
  },

  // Poesia - Giulia Ferrari (5)
  {
    id: 11,
    ownerId: 'usr_giulia',
    title: 'Ossi di seppia',
    author: 'Eugenio Montale',
    year: 1991,
    pages: 137,
    isbn: '9788804343592',
    categories: [3, 14],
    primaryCategoryId: 14,
    viewCount: 19,
  },
  {
    id: 12,
    ownerId: 'usr_giulia',
    title: 'Elegie duinesi',
    author: 'Rainer Maria Rilke',
    year: 1985,
    pages: 151,
    isbn: '9788870180664',
    language: 'Italiano (tradotto)',
    categories: [3, 15],
    primaryCategoryId: 15,
    viewCount: 7,
  },

  // Fantascienza - Roberto Mazzone (6)
  {
    id: 13,
    ownerId: 'usr_roberto',
    title: 'Cronache della galassia',
    author: 'Isaac Asimov',
    year: 1996,
    pages: 207,
    isbn: '9788804395942',
    language: 'Italiano (tradotto)',
    categories: [6, 8],
    primaryCategoryId: 6,
    viewCount: 25,
    requestCount: 3,
  },
  {
    id: 14,
    ownerId: 'usr_roberto',
    title: '1984',
    author: 'George Orwell',
    year: 2013,
    pages: 424,
    isbn: '9788804627821',
    language: 'Italiano (tradotto)',
    categories: [6, 8, 9],
    primaryCategoryId: 6,
    viewCount: 31,
    requestCount: 2,
  },

  // Biblioteca Sanità (7) - storia locale, novecento
  {
    id: 15,
    ownerId: 'usr_biblio_sanita',
    title: 'Noi del rione Sanità',
    author: 'Antonio Loffredo',
    year: 2013,
    pages: 180,
    isbn: '9788804630715',
    categories: [12, 13],
    primaryCategoryId: 12,
    viewCount: 33,
    requestCount: 6,
  },
  {
    id: 16,
    ownerId: 'usr_biblio_sanita',
    title: "L'arte della gioia",
    author: 'Goliarda Sapienza',
    year: 2009,
    pages: 540,
    isbn: '9788806199609',
    categories: [7],
    primaryCategoryId: 7,
    viewCount: 18,
  },

  // Lettori Erranti (8) - contemporanea
  {
    id: 17,
    ownerId: 'usr_lettori_erranti',
    title: 'Le otto montagne',
    author: 'Paolo Cognetti',
    year: 2018,
    pages: 199,
    isbn: '9788806239831',
    categories: [7],
    primaryCategoryId: 7,
    viewCount: 24,
    requestCount: 4,
  },

  // Libreria Spaccanapoli (9) - editoria meridionale, poesia, piccoli editori
  {
    id: 18,
    ownerId: 'usr_libreria_spacca',
    title: 'Gomorra',
    author: 'Roberto Saviano',
    year: 2006,
    pages: 331,
    isbn: '9788804554509',
    categories: [7, 13],
    primaryCategoryId: 7,
    viewCount: 42,
    requestCount: 7,
  },
  {
    id: 19,
    ownerId: 'usr_libreria_spacca',
    title: 'Le città invisibili',
    author: 'Italo Calvino',
    year: 1993,
    pages: 166,
    isbn: '9788804425540',
    categories: [7, 9],
    primaryCategoryId: 7,
    viewCount: 38,
    requestCount: 5,
  },

  // Centro Mezzogiorno (10)
  {
    id: 20,
    ownerId: 'usr_centro_mezzo',
    title: 'I Viceré',
    author: 'Federico De Roberto',
    year: 2017,
    pages: 664,
    isbn: '9788807902802',
    categories: [9, 7],
    primaryCategoryId: 7,
    viewCount: 11,
  },
];

// =============================================================================
// EXECUTION
// =============================================================================

// Post di prova: annunci di librerie e persone, cosi' seguendo qualcuno il
// feed mostra subito qualcosa. Datati a ritroso rispetto al seed (giorni
// fa), parlano dei volumi del seed.
const POSTS = [
  [
    'p_seed_01',
    'usr_biblio_sanita',
    2,
    "Da questa settimana la biblioteca è aperta anche il sabato mattina, dalle 10 alle 13. Nello scaffale all'ingresso trovate «Noi del rione Sanità» di Antonio Loffredo: chi vuole conoscere il quartiere comincia da lì.",
  ],
  [
    'p_seed_02',
    'usr_biblio_sanita',
    12,
    'Grazie a chi ci ha lasciato in dono una ventina di libri per ragazzi: li stiamo catalogando e a breve saranno disponibili al prestito.',
  ],
  [
    'p_seed_03',
    'usr_libreria_spacca',
    1,
    'In libreria trovate «Le città invisibili» di Calvino, edizione Mondadori: è disponibile al prestito, basta chiederlo dalla scheda del volume.',
  ],
  [
    'p_seed_04',
    'usr_libreria_spacca',
    9,
    "Giovedì sera lettura ad alta voce da «Gomorra», a vent'anni dall'uscita: posti limitati, prenotate in libreria.",
  ],
  [
    'p_seed_05',
    'usr_lettori_erranti',
    3,
    "Il gruppo di lettura di dicembre legge «Le otto montagne» di Paolo Cognetti. Ci vediamo l'ultimo mercoledì del mese: la copia dell'associazione è disponibile al prestito.",
  ],
  [
    'p_seed_06',
    'usr_centro_mezzo',
    6,
    "Il fondo sul Mezzogiorno si allarga: «I Viceré» di De Roberto è a disposizione di chi studia la Sicilia dell'Ottocento. Consultazione su appuntamento.",
  ],
  [
    'p_seed_07',
    'usr_chiara',
    4,
    "Riletto «La cognizione del dolore» dopo vent'anni: Gadda pretende pazienza e la ripaga tutta. Se qualcuno vuole provarci, la mia copia è libera.",
  ],
  [
    'p_seed_08',
    'usr_chiara',
    15,
    'Ho aggiunto alla libreria «Conversazione in Sicilia»: il mio Vittorini preferito.',
  ],
  [
    'p_seed_09',
    'usr_marco',
    5,
    "Maratona Montalbano: «La forma dell'acqua» e «Il cane di terracotta» sono di nuovo sullo scaffale, pronti per chi vuole cominciare dall'inizio.",
  ],
  [
    'p_seed_10',
    'usr_luca',
    8,
    'Per chi ama Napoli: «Il ventre di Napoli» della Serao è ancora attualissimo. Lo presto volentieri a chi abita in centro storico.',
  ],
  [
    'p_seed_11',
    'usr_giulia',
    7,
    "Le «Elegie duinesi» di Rilke, edizione Il Melangolo: una lettura da fare piano, un'elegia a sera.",
  ],
  [
    'p_seed_12',
    'usr_roberto',
    10,
    'Chi ha letto «1984» dovrebbe leggere anche le «Cronache della galassia» di Asimov: due futuri opposti, entrambi nella mia libreria a Pozzuoli.',
  ],
  [
    'p_seed_13',
    'usr_anna',
    11,
    'Nella mia libreria ci sono «I promessi sposi» nella versione definitiva del 1840: chi vuole rileggerli me lo chieda.',
  ],
];

// -----------------------------------------------------------------------------
// Bari, Roma, Milano, Pisa (seed-cinque-citta.mjs): stesse strutture di Napoli
// -----------------------------------------------------------------------------
const CATEGORY_ID = new Map(CATEGORIES.map((c) => [c.slug, c.id]));
const DAY = 24 * 60 * 60 * 1000;
const SEED_NOW = new Date();
const daysAgo = (n) => new Date(SEED_NOW.getTime() - n * DAY);

// Account dimostrativi di Bari (seed-dimostrativi.mjs): stesse strutture;
// senza data d'iscrizione = appena iscritto
for (const set of [EXTRA, DEMO]) {
  USERS.push(
    ...set.users.map((u) => ({ ...u, createdAt: u.createdAt ? new Date(u.createdAt) : SEED_NOW }))
  );
  ORG_PROFILES.push(...set.orgProfiles);
  Object.assign(APPEARANCE, set.appearance);
  BOOKS.push(
    ...set.books.map(({ cats, createdDaysAgo, ...b }) => {
      const ids = cats.map((slug) => CATEGORY_ID.get(slug));
      if (ids.some((id) => !id)) throw new Error(`Genere sconosciuto in «${b.title}»: ${cats}`);
      return {
        ...b,
        createdAt: daysAgo(createdDaysAgo),
        categories: ids,
        primaryCategoryId: ids[0],
      };
    })
  );
  POSTS.push(...set.posts);
}
const LOANS = [...EXTRA.loans, ...DEMO.loans];

/** Date di un prestito secondo lo stato raggiunto (days = richiesta, giorni fa) */
function loanData(l) {
  const requestedAt = daysAgo(l.days);
  const at = (d) => new Date(requestedAt.getTime() + d * DAY);
  const data = {
    id: l.id,
    bookId: l.bookId,
    requesterId: l.requesterId,
    lenderId: l.lenderId,
    status: l.status,
    message: l.message ?? null,
    daysRequested: l.dur,
    requestedAt,
  };
  if (l.status === 'requested') return data;
  data.confirmedAt = at(1);
  if (l.status === 'confirmed') return data;
  data.borrowedAt = at(2);
  data.deadline = at(2 + l.dur);
  if (l.status === 'returning') data.returningAt = daysAgo(1);
  if (l.status === 'returned') {
    data.returningAt = at(l.dur);
    data.returnedAt = at(l.dur + 1);
  }
  return data;
}

async function main() {
  console.log('🌱 Seed Lookup');
  console.log('═══════════════════════════════════════════════');

  // 1. Pulizia (in ordine inverso di FK)
  console.log('🗑  Pulizia tabelle...');
  // tabelle Better Auth (session/account/verification) prima delle
  // altre perche' hanno FK verso users.
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.verification.deleteMany();
  // Segnalazioni di contenuti illegali: senza legame con gli account
  await prisma.dsaNotice.deleteMany();
  await prisma.bookCategory.deleteMany();
  await prisma.book.deleteMany();
  await prisma.userPreference.deleteMany();
  await prisma.organizationProfile.deleteMany();
  await prisma.user.deleteMany();
  await prisma.category.deleteMany();

  // 2. Reset sequences (per riavere ID che partono da 1)
  //    users NON ha piu' sequence (id String CUID).
  await prisma.$executeRawUnsafe(`ALTER SEQUENCE books_id_seq RESTART WITH 1`);
  await prisma.$executeRawUnsafe(`ALTER SEQUENCE categories_id_seq RESTART WITH 1`);

  // 3. Categorie (prima, perché i libri le referenziano)
  console.log(`📚 Inserimento ${CATEGORIES.length} categorie BISAC...`);
  for (const c of CATEGORIES) {
    await prisma.category.create({ data: c });
  }

  // 4. Utenti
  console.log(`👤 Inserimento ${USERS.length} utenti...`);
  for (const u of USERS) {
    // setto emailVerified: true di default per i seed users
    // (in produzione arriva via link email dopo signup)
    const look = APPEARANCE[u.id] || {};
    await prisma.user.create({
      data: {
        ...u,
        emailVerified: true,
        avatarIcon: look.avatarIcon ?? null,
        ...(u.accountType === 'person' ? seedAvatar(u.id) : {}),
      },
    });
  }

  // 4b. Account credential per Better Auth (accesso con password)
  // -----------------------------------------------------------------------
  // Per ogni seed user, creo un record Account con providerId='credential'
  // e password hash pre-computato. Cosi' 'usr_chiara', 'usr_marco', ecc.
  // possono fare login con la loro email + password `Lookup2026!`.
  //
  // Esempio login:
  //   POST /api/auth/sign-in/email
  //   { "email": "c.morandi@mail.it", "password": "Lookup2026!" }
  console.log(
    `🔐 Inserimento ${USERS.length} account credential (password: ${DEFAULT_SEED_PASSWORD})...`
  );
  const now = new Date();
  for (const u of USERS) {
    await prisma.account.create({
      data: {
        id: `acc_${u.id}`, // deterministic per seed
        userId: u.id,
        accountId: u.id, // Better Auth: per 'credential' accountId === user.id
        providerId: 'credential',
        password: await hashPassword(DEFAULT_SEED_PASSWORD),
        createdAt: now,
        updatedAt: now,
      },
    });
  }

  // 5. Profili organizzazione
  console.log(`🏛️  Inserimento ${ORG_PROFILES.length} profili organizzazione...`);
  for (const o of ORG_PROFILES) {
    await prisma.organizationProfile.create({ data: o });
  }

  // 6. Preferenze utente: l'aspetto scelto per ciascuna libreria
  console.log(`⚙️  Inserimento preferenze utente...`);
  for (const u of USERS) {
    const look = APPEARANCE[u.id] || { background: 'carta', viewMode: 'grid', sortBy: 'recent' };
    await prisma.userPreference.create({
      data: {
        userId: u.id,
        background: look.background,
        theme: THEME_OF_BACKGROUND[look.background],
        viewMode: look.viewMode,
        sortBy: look.sortBy,
      },
    });
  }

  // 7. Libri
  console.log(`📖 Inserimento ${BOOKS.length} libri...`);
  for (const b of BOOKS) {
    const { categories, primaryCategoryId, ...bookData } = b;
    await prisma.book.create({
      data: {
        ...bookData,
        categories: {
          create: categories.map((catId) => ({
            categoryId: catId,
            isPrimary: catId === primaryCategoryId,
          })),
        },
      },
    });
  }

  // 7a. Volumi consigliati («Consigliati da …»)
  const picks = Object.entries(APPEARANCE).flatMap(([userId, look]) =>
    look.picks.map(([bookId, note], i) => ({ userId, bookId, note, position: i + 1 }))
  );
  console.log(`⭐ Inserimento ${picks.length} volumi consigliati...`);
  await prisma.libraryPick.createMany({ data: picks });

  // 7b. Post
  console.log(`📝 Inserimento ${POSTS.length} post...`);
  for (const [id, authorId, daysAgo, content] of POSTS) {
    const createdAt = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000);
    await prisma.post.create({ data: { id, authorId, content, createdAt } });
  }

  // 7c. Prestiti (in ogni stato), messaggi, recensioni, follow, preferiti,
  // avvisi e notifiche delle altre città e degli account dimostrativi
  console.log(`🔁 Inserimento ${LOANS.length} prestiti...`);
  for (const l of LOANS) {
    await prisma.loanRequest.create({ data: loanData(l) });
  }
  await prisma.loanMessage.createMany({
    data: DEMO.messages.map(([loanId, senderId, d, body]) => ({
      loanId,
      senderId,
      body,
      createdAt: daysAgo(d),
    })),
  });
  const reviews = [...EXTRA.reviews, ...DEMO.reviews];
  console.log(`★ Inserimento ${reviews.length} recensioni...`);
  for (const { daysAgo: d, ...r } of reviews) {
    await prisma.review.create({ data: { ...r, createdAt: daysAgo(d) } });
  }
  const follows = [...EXTRA.follows, ...DEMO.follows];
  console.log(`👥 Inserimento ${follows.length} follow...`);
  await prisma.follow.createMany({
    data: follows.map(([followerId, followedId]) => ({ followerId, followedId })),
    skipDuplicates: true,
  });
  await prisma.like.createMany({
    data: DEMO.likes.map(([userId, bookId]) => ({ userId, bookId })),
  });
  await prisma.bookWatch.createMany({
    data: DEMO.watches.map(([userId, bookId]) => ({ userId, bookId })),
  });
  for (const { daysAgo: d, ...n } of DEMO.notifications) {
    await prisma.notification.create({ data: { ...n, createdAt: daysAgo(d) } });
  }

  // 8. CRITICO: avanza le sequences Postgres a max(id)
  // -----------------------------------------------------------------------
  // Gli INSERT sopra usano ID hardcoded (books/categories 1, 2, ...).
  // Postgres NON aggiorna automaticamente le sequences in questo caso.
  // setval() le allinea a MAX(id) così la prossima nextval() ritorna MAX+1.
  //
  // users NON ha piu' sequence (users.id e' String CUID ora),
  // quindi nessun setval necessario per quella tabella.
  console.log('🔢 Allineamento sequences Postgres a max(id)...');
  await prisma.$executeRawUnsafe(
    `SELECT setval('books_id_seq', (SELECT COALESCE(MAX(id), 1) FROM books))`
  );
  await prisma.$executeRawUnsafe(
    `SELECT setval('categories_id_seq', (SELECT COALESCE(MAX(id), 1) FROM categories))`
  );
  await prisma.$executeRawUnsafe(
    `SELECT setval('loan_requests_id_seq', (SELECT COALESCE(MAX(id), 1) FROM loan_requests))`
  );

  // 9. PostGIS: backfill di users.location
  // -----------------------------------------------------------------------
  // Funzione, trigger e indice GIST sono nella migrazione
  // 20261120090000_postgis_users_location (fino al 20 nov 2026 li creava
  // questo seed, quindi un database con le sole migrazioni ne era privo).
  // Il trigger calcola location a ogni INSERT, ma il backfill resta come
  // garanzia: e' idempotente e non costa nulla.
  console.log('🌍 PostGIS: backfill location utenti...');

  const backfilled = await prisma.$executeRawUnsafe(`
    UPDATE users
    SET location = ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography
    WHERE lat IS NOT NULL AND lng IS NOT NULL
      AND (location IS NULL OR ST_X(location::geometry) <> lng OR ST_Y(location::geometry) <> lat)
  `);
  console.log(`  Backfill: ${backfilled} utenti aggiornati con location PostGIS.`);

  console.log('═══════════════════════════════════════════════');
  console.log('✅ Seed completato.');
  console.log('');
  console.log('Verifica:');
  console.log('  npm run db:shell    (da root)');
  console.log('  Poi nel prompt psql:');
  console.log('    \\dt                       lista tabelle');
  console.log(`    SELECT COUNT(*) FROM users;       → ${USERS.length}`);
  console.log(`    SELECT COUNT(*) FROM books;       → ${BOOKS.length}`);
  console.log('    SELECT COUNT(*) FROM categories;  → 81');
  console.log(`    SELECT COUNT(*) FROM posts;       → ${POSTS.length}`);
  console.log('');
}

// Await di primo livello: chi importa il modulo (setup dei test Vitest)
// riprende solo a seed concluso. Senza, i test partivano a seed in corso e
// trovavano il database parzialmente popolato.
try {
  await main();
} catch (e) {
  console.error('❌ Seed fallito:', e);
  process.exit(1);
} finally {
  await prisma.$disconnect();
}
