// =============================================================================
// tests/routes/isbn.test.js — GET /api/isbn/:isbn
// =============================================================================
// Le fonti esterne (Open Library, Google Books) sono sostituite da un fetch
// finto: nessuna richiesta esce dai test.
// =============================================================================

import { describe, it, expect, afterAll, afterEach, vi } from 'vitest';
import { buildTestApp } from '../helpers.mjs';
import { redis } from '../../src/lib/redis.js';
import { normalizeIsbn } from '../../src/lib/isbnLookup.js';

/** ISBN-13 valido dalle prime 12 cifre */
function isbn13(twelve) {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(twelve[i]) * (i % 2 ? 3 : 1);
  return twelve + ((10 - (sum % 10)) % 10);
}

const used = [];
let seq = 0;
/** Un ISBN nuovo per ogni prova (la cache non si mescola fra le prove) */
function freshIsbn(prefix = '97888') {
  seq += 1;
  const body = `${Date.now()}${seq}`.slice(-(12 - prefix.length)).padStart(12 - prefix.length, '0');
  const isbn = isbn13(prefix + body);
  used.push(isbn);
  return isbn;
}

/** Risposte finte per URL: { ol, google } (oggetti JSON, Error o status) */
function fakeFetch({ ol, google }) {
  const calls = [];
  const fn = vi.fn(async (url) => {
    calls.push(String(url));
    const which = String(url).includes('openlibrary.org') ? ol : google;
    if (which instanceof Error) throw which;
    if (typeof which === 'number') return new Response('{}', { status: which });
    return new Response(JSON.stringify(which ?? {}), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  fn.calls = calls;
  vi.stubGlobal('fetch', fn);
  return fn;
}

async function get(isbn) {
  const app = await buildTestApp();
  return app.inject({ method: 'GET', url: `/api/isbn/${isbn}` });
}

afterEach(() => vi.unstubAllGlobals());
afterAll(async () => {
  if (used.length) await redis.del(...used.map((i) => `isbn:v1:${i}`));
});

describe('normalizeIsbn', () => {
  it('accetta trattini e spazi, verifica la cifra di controllo, porta i 10 a 13', () => {
    const i = isbn13('978880466823');
    expect(normalizeIsbn(`${i.slice(0, 3)}-${i.slice(3, 5)} ${i.slice(5)}`)).toBe(i);
    expect(normalizeIsbn(i.slice(0, 12) + ((Number(i[12]) + 1) % 10))).toBeNull();
    // 0-306-40615-2 (ISBN-10 valido) -> 9780306406157
    expect(normalizeIsbn('0-306-40615-2')).toBe('9780306406157');
    expect(normalizeIsbn('0306406153')).toBeNull();
    expect(normalizeIsbn('abc')).toBeNull();
  });
});

describe('GET /api/isbn/:isbn', () => {
  it('ISBN non valido: 400 senza chiamare le fonti', async () => {
    const fetch = fakeFetch({});
    const res = await get('9788804668231');
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('INVALID_ISBN');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('Open Library completa: campi trovati, Google non serve, lingua dal prefisso 88', async () => {
    const isbn = freshIsbn();
    const fetch = fakeFetch({
      ol: {
        [`ISBN:${isbn}`]: {
          title: 'Il nome della rosa',
          authors: [{ name: 'Umberto Eco' }],
          publish_date: 'May 2016',
          number_of_pages: 503,
          url: `https://openlibrary.org/books/OL1M/x`,
        },
      },
    });
    const res = await get(isbn);
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.isbn).toBe(isbn);
    expect(body.sources).toEqual([
      { name: 'Open Library', url: 'https://openlibrary.org/books/OL1M/x' },
    ]);
    expect(body.fields.title).toEqual({ value: 'Il nome della rosa', status: 'found' });
    expect(body.fields.author).toEqual({ value: 'Umberto Eco', status: 'found' });
    expect(body.fields.year).toMatchObject({ value: 2016, status: 'found' });
    expect(body.fields.pages).toEqual({ value: 503, status: 'found' });
    expect(body.fields.language).toEqual({ value: 'Italiano', status: 'found' });
    expect(fetch.calls).toHaveLength(1);
    // Lo User-Agent identifica l'applicazione (lo chiede Open Library)
    expect(fetch.mock.calls[0][1].headers['User-Agent']).toMatch(/^Lookup/);

    // Dalla cache: nessuna nuova richiesta
    const again = await get(isbn);
    expect(again.json()).toEqual(body);
    expect(fetch.calls).toHaveLength(1);
  });

  it('dati da controllare: maiuscolo, «Cognome, Nome», anno nel futuro; il valore non si corregge', async () => {
    const isbn = freshIsbn();
    fakeFetch({
      ol: {
        [`ISBN:${isbn}`]: {
          title: 'LE CITTÀ INVISIBILI',
          authors: [{ name: 'Calvino, Italo' }],
          publish_date: String(new Date().getFullYear() + 2),
          number_of_pages: 20000,
        },
      },
      google: { items: [] },
    });
    const { fields } = (await get(isbn)).json();
    expect(fields.title).toMatchObject({ value: 'LE CITTÀ INVISIBILI', status: 'check' });
    expect(fields.author).toMatchObject({
      value: 'Calvino, Italo',
      status: 'check',
      suggestion: 'Italo Calvino',
    });
    expect(fields.year.status).toBe('check');
    // Pagine fuori misura: da inserire a mano
    expect(fields.pages).toEqual({ status: 'missing' });
  });

  it('Open Library incompleta: Google Books completa (solo il volume con lo stesso ISBN)', async () => {
    const isbn = freshIsbn('97912');
    const fetch = fakeFetch({
      ol: {
        [`ISBN:${isbn}`]: { title: 'Lessico famigliare', authors: [] },
      },
      google: {
        items: [
          {
            volumeInfo: {
              title: 'Altro libro',
              authors: ['Qualcun altro'],
              industryIdentifiers: [{ type: 'ISBN_13', identifier: '9780000000002' }],
            },
          },
          {
            volumeInfo: {
              title: 'Lessico famigliare',
              authors: ['Natalia Ginzburg'],
              publishedDate: '2014-03-11',
              pageCount: 240,
              language: 'it',
              canonicalVolumeLink: 'https://books.google.com/books/about/x',
              industryIdentifiers: [{ type: 'ISBN_13', identifier: isbn }],
            },
          },
        ],
      },
    });
    const body = (await get(isbn)).json();
    expect(body.sources.map((s) => s.name)).toEqual(['Open Library', 'Google Books']);
    expect(body.fields.title.value).toBe('Lessico famigliare');
    expect(body.fields.author.value).toBe('Natalia Ginzburg');
    expect(body.fields.year.value).toBe(2014);
    expect(body.fields.pages.value).toBe(240);
    expect(body.fields.language.value).toBe('Italiano');
    expect(fetch.calls[1]).toContain(`q=isbn:${isbn}`);
  });

  it('nessuna fonte lo conosce: 404 (in cache); le fonti non rispondono: 503 (non in cache)', async () => {
    const missing = freshIsbn();
    let fetch = fakeFetch({ ol: {}, google: { totalItems: 0 } });
    const res = await get(missing);
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('ISBN_NOT_FOUND');
    await get(missing);
    expect(fetch.calls).toHaveLength(2);

    const down = freshIsbn();
    fetch = fakeFetch({ ol: new Error('timeout'), google: 429 });
    const unavailable = await get(down);
    expect(unavailable.statusCode).toBe(503);
    expect(unavailable.json().error.code).toBe('LOOKUP_UNAVAILABLE');
    await get(down);
    expect(fetch.calls).toHaveLength(4);
  });

  it('un ISBN a 10 cifre si cerca come 978 equivalente', async () => {
    used.push('9780306406157');
    await redis.del('isbn:v1:9780306406157');
    const fetch = fakeFetch({
      ol: {
        'ISBN:9780306406157': {
          title: 'Prova',
          authors: [{ name: 'A. Autore' }],
          publish_date: '1985',
          number_of_pages: 12,
        },
      },
    });
    const res = await get('0-306-40615-2');
    expect(res.statusCode).toBe(200);
    expect(res.json().isbn).toBe('9780306406157');
    expect(res.json().fields.language.value).toBe('Inglese');
    expect(fetch.calls[0]).toContain('ISBN:9780306406157');
  });
});
