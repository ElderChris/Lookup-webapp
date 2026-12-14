// =============================================================================
// src/lib/isbnLookup.js — Dati di un volume a partire dall'ISBN
// =============================================================================
// Chi pubblica un volume (o lo aggiunge all'iscrizione) puo' leggere il codice
// a barre o incollare l'ISBN: il server cerca i dati e la pagina riempie i
// campi. La ricerca parte dal server, cosi' i servizi esterni vedono solo
// l'ISBN e non chi sta cercando.
//
// Fonti, nell'ordine:
//   1. Open Library (Books API, jscmd=data; dati CC0, nessuna chiave). Chiede
//      uno User-Agent che identifichi l'applicazione.
//   2. Google Books, solo se Open Library non ha titolo, autore, anno o
//      pagine. Con GOOGLE_BOOKS_API_KEY usa la quota del progetto; senza
//      chiave prova lo stesso (quota condivisa, spesso esaurita).
//
// Ogni campo torna con uno stato: 'found' (trovato), 'check' (c'e' ma
// sembra scritto male: tutto maiuscolo, autore «Cognome, Nome», anno fuori
// dall'intervallo) o 'missing' (da inserire a mano). I valori non vengono
// corretti: un suggerimento, se c'e', e' a parte (le condizioni di Google
// Books chiedono di non alterare i risultati). La descrizione non si prende:
// i testi delle schede editoriali sono protetti e la descrizione e' quella
// del proprietario.
// =============================================================================

const OL_URL = 'https://openlibrary.org/api/books';
const GOOGLE_URL = 'https://www.googleapis.com/books/v1/volumes';
const USER_AGENT = 'Lookup (https://github.com/ElderChris/Lookup-webapp)';
const TIMEOUT_MS = 6000;

/** Lingue del modulo «Pubblica un volume» */
const LANGUAGES = {
  it: 'Italiano',
  ita: 'Italiano',
  en: 'Inglese',
  eng: 'Inglese',
  fr: 'Francese',
  fre: 'Francese',
  fra: 'Francese',
  de: 'Tedesco',
  ger: 'Tedesco',
  deu: 'Tedesco',
  es: 'Spagnolo',
  spa: 'Spagnolo',
};

/**
 * Area linguistica dal prefisso dell'ISBN (gruppo di registrazione): 88 e'
 * l'area di lingua italiana, 0 e 1 inglese, 2 francese, 3 tedesca, 84
 * spagnola. Vale per i 978; i 979 hanno gruppi diversi (979-12 = Italia).
 */
function languageFromIsbn(isbn13) {
  if (isbn13.startsWith('97888') || isbn13.startsWith('97912')) return 'Italiano';
  if (isbn13.startsWith('9780') || isbn13.startsWith('9781')) return 'Inglese';
  if (isbn13.startsWith('9782')) return 'Francese';
  if (isbn13.startsWith('9783')) return 'Tedesco';
  if (isbn13.startsWith('97884')) return 'Spagnolo';
  return null;
}

// -----------------------------------------------------------------------------
// ISBN
// -----------------------------------------------------------------------------

function check13(twelve) {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(twelve[i]) * (i % 2 ? 3 : 1);
  return String((10 - (sum % 10)) % 10);
}

function check10(nine) {
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(nine[i]) * (10 - i);
  const d = (11 - (sum % 11)) % 11;
  return d === 10 ? 'X' : String(d);
}

/**
 * ISBN a 13 cifre da un testo (con o senza trattini e spazi, 10 o 13
 * cifre), con la cifra di controllo verificata. null se non e' un ISBN.
 * Un ISBN a 10 cifre diventa il 978 equivalente (con la nuova cifra di
 * controllo).
 */
export function normalizeIsbn(text) {
  const s = String(text ?? '')
    .replace(/[\s-]/g, '')
    .toUpperCase();
  if (/^97[89]\d{10}$/.test(s)) return check13(s.slice(0, 12)) === s[12] ? s : null;
  if (/^\d{9}[\dX]$/.test(s)) {
    if (check10(s.slice(0, 9)) !== s[9]) return null;
    const twelve = `978${s.slice(0, 9)}`;
    return twelve + check13(twelve);
  }
  return null;
}

/** ISBN a 10 cifre equivalente (solo per i 978), per confrontare i risultati */
function isbn10Of(isbn13) {
  if (!isbn13.startsWith('978')) return null;
  const nine = isbn13.slice(3, 12);
  return nine + check10(nine);
}

// -----------------------------------------------------------------------------
// Fonti
// -----------------------------------------------------------------------------

class SourceError extends Error {}

async function getJson(url, fetchImpl) {
  let res;
  try {
    res = await fetchImpl(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    throw new SourceError(err.message);
  }
  if (!res.ok) throw new SourceError(`HTTP ${res.status}`);
  try {
    return await res.json();
  } catch (err) {
    throw new SourceError(`risposta non valida: ${err.message}`);
  }
}

/** Primo anno plausibile in una data scritta in qualsiasi modo ("May 2016") */
function yearOf(date) {
  const m = String(date ?? '').match(/\b(1[4-9]\d\d|20\d\d)\b/);
  return m ? Number(m[1]) : null;
}

async function fromOpenLibrary(isbn13, fetchImpl) {
  const url = `${OL_URL}?bibkeys=ISBN:${isbn13}&format=json&jscmd=data`;
  const json = await getJson(url, fetchImpl);
  const b = json[`ISBN:${isbn13}`];
  if (!b) return null;
  return {
    source: { name: 'Open Library', url: b.url || `https://openlibrary.org/isbn/${isbn13}` },
    title: b.title || null,
    authors: (b.authors || []).map((a) => a.name).filter(Boolean),
    year: yearOf(b.publish_date),
    pages: Number.isInteger(b.number_of_pages) ? b.number_of_pages : null,
    language: null,
  };
}

async function fromGoogleBooks(isbn13, fetchImpl, key) {
  const url = `${GOOGLE_URL}?q=isbn:${isbn13}${key ? `&key=${encodeURIComponent(key)}` : ''}`;
  const json = await getJson(url, fetchImpl);
  // La ricerca puo' restituire volumi simili: vale solo quello con l'ISBN
  const isbn10 = isbn10Of(isbn13);
  const item = (json.items || []).find((it) =>
    (it.volumeInfo?.industryIdentifiers || []).some(
      (id) => id.identifier === isbn13 || (isbn10 && id.identifier === isbn10)
    )
  );
  if (!item) return null;
  const v = item.volumeInfo;
  return {
    source: { name: 'Google Books', url: v.canonicalVolumeLink || v.infoLink || null },
    title: v.title || null,
    authors: v.authors || [],
    year: yearOf(v.publishedDate),
    pages: Number.isInteger(v.pageCount) && v.pageCount > 0 ? v.pageCount : null,
    language: LANGUAGES[String(v.language || '').toLowerCase()] || null,
  };
}

// -----------------------------------------------------------------------------
// Stato dei campi
// -----------------------------------------------------------------------------

/** Tutto maiuscolo (almeno 4 lettere): spesso viene da un catalogo vecchio */
function allCaps(text) {
  const letters = text.replace(/[^\p{L}]/gu, '');
  return letters.length >= 4 && letters === letters.toUpperCase();
}

function titleField(title) {
  if (!title) return { status: 'missing' };
  const value = title.trim().slice(0, 500);
  if (allCaps(value))
    return { value, status: 'check', note: 'Tutto maiuscolo: controlla come va scritto' };
  return { value, status: 'found' };
}

function authorField(authors) {
  const list = authors.map((a) => String(a).trim()).filter(Boolean);
  if (!list.length) return { status: 'missing' };
  const value = list.join(', ').slice(0, 300);
  // Un solo autore scritto «Cognome, Nome»: si suggerisce «Nome Cognome»
  const reversed = list.length === 1 && list[0].match(/^([^,]+),\s*([^,]+)$/);
  if (reversed) {
    return {
      value,
      status: 'check',
      note: 'Scritto «Cognome, Nome»',
      suggestion: `${reversed[2].trim()} ${reversed[1].trim()}`,
    };
  }
  if (allCaps(value))
    return { value, status: 'check', note: 'Tutto maiuscolo: controlla come va scritto' };
  return { value, status: 'found' };
}

function yearField(year) {
  if (!year) return { status: 'missing' };
  if (year > new Date().getFullYear()) {
    return { value: year, status: 'check', note: 'Anno nel futuro: controlla' };
  }
  return { value: year, status: 'found', note: 'Anno di questa edizione' };
}

function pagesField(pages) {
  if (!pages || pages > 10000) return { status: 'missing' };
  return { value: pages, status: 'found' };
}

/**
 * Cerca i dati dell'ISBN (gia' normalizzato a 13 cifre).
 * @returns {Promise<{found: boolean, unavailable?: boolean, isbn: string,
 *   sources?: object[], fields?: object}>}
 */
export async function lookupIsbn(isbn13, { fetchImpl = fetch, googleKey, log } = {}) {
  const key = googleKey ?? process.env.GOOGLE_BOOKS_API_KEY;
  const results = [];
  let failures = 0;
  let ol = null;
  try {
    ol = await fromOpenLibrary(isbn13, fetchImpl);
    if (ol) results.push(ol);
  } catch (err) {
    failures++;
    log?.warn({ err: err.message, isbn: isbn13 }, '[isbn] Open Library non raggiungibile');
  }
  const incomplete = !ol || !ol.title || !ol.authors.length || !ol.year || !ol.pages;
  if (incomplete) {
    try {
      const g = await fromGoogleBooks(isbn13, fetchImpl, key);
      if (g) results.push(g);
    } catch (err) {
      failures++;
      log?.warn({ err: err.message, isbn: isbn13 }, '[isbn] Google Books non raggiungibile');
    }
  }
  if (!results.length) {
    // Nessun dato: se una fonte non ha risposto non si puo' dire che manchi
    return { found: false, unavailable: failures > 0, isbn: isbn13 };
  }

  // Per ogni campo la prima fonte che lo ha (Open Library, poi Google Books)
  const pick = (k) => results.map((r) => r[k]).find((v) => (Array.isArray(v) ? v.length : v));
  const language = pick('language') || languageFromIsbn(isbn13);
  return {
    found: true,
    isbn: isbn13,
    sources: results.map((r) => r.source),
    fields: {
      title: titleField(pick('title')),
      author: authorField(pick('authors') || []),
      year: yearField(pick('year')),
      pages: pagesField(pick('pages')),
      language: language ? { value: language, status: 'found' } : { status: 'missing' },
    },
  };
}
