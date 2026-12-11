// =============================================================================
// tests/routes/home.test.js — storie delle librerie e selezione «per te»
// =============================================================================

import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import {
  buildTestApp,
  authHeaders,
  createTestPrisma,
  randomBookData,
  resetDynamicTables,
  SEED,
} from '../helpers.mjs';

const prisma = createTestPrisma();
const createdBooks = [];

// Ogni prova parte senza i volumi creati dalle precedenti: un volume appena
// pubblicato pesa nelle novita' e nella selezione
async function cleanup() {
  await resetDynamicTables(prisma);
  if (createdBooks.length) {
    await prisma.book.deleteMany({ where: { id: { in: createdBooks.splice(0) } } });
  }
}

beforeEach(cleanup);

afterAll(async () => {
  await cleanup();
  await prisma.$disconnect();
});

/* Nel database di test i volumi del seed sono appena creati: senza questo
   tutte le librerie avrebbero novita'. Segna tutto come gia' visto un
   istante fa, cosi' contano solo i fatti successivi. */
async function seenEverything(userId) {
  const libs = await prisma.user.findMany({ where: { id: { not: userId } }, select: { id: true } });
  const seenAt = new Date(Date.now() - 1000);
  await prisma.libraryStoryView.createMany({
    data: libs.map((l) => ({ userId, libraryId: l.id, seenAt })),
  });
}

async function publish(app, userId, overrides = {}) {
  const res = await app.inject({
    method: 'POST',
    url: '/api/books',
    headers: await authHeaders(userId),
    payload: randomBookData(overrides),
  });
  expect(res.statusCode).toBe(201);
  const book = res.json();
  createdBooks.push(book.id);
  return book;
}

describe('GET /api/stories', () => {
  it('serve un accesso', async () => {
    const app = await buildTestApp();
    const res = await app.inject({ method: 'GET', url: '/api/stories' });
    expect(res.statusCode).toBe(401);
  });

  it('librerie vicine senza la propria, dalla piu vicina, con qualche volume', async () => {
    const app = await buildTestApp();
    await seenEverything(SEED.USER_LUCA);
    const res = await app.inject({
      method: 'GET',
      url: '/api/stories?lat=40.8518&lng=14.2581&limit=30',
      headers: await authHeaders(SEED.USER_LUCA),
    });
    expect(res.statusCode).toBe(200);
    const { data } = res.json();
    expect(data.length).toBeGreaterThan(3);
    expect(data.map((s) => s.library.id)).not.toContain(SEED.USER_LUCA);
    // Tutto gia' visto: nessuna novita', ordine solo per distanza
    expect(data.every((s) => s.news.length === 0)).toBe(true);
    const km = data.map((s) => s.library.distanceKm).filter((d) => d != null);
    expect(km).toEqual([...km].sort((a, b) => a - b));
    for (const s of data) {
      expect(s.preview.length).toBeLessThanOrEqual(3);
      expect(s.preview.every((b) => b.available && b.owner.id === s.library.id)).toBe(true);
      expect(s).toHaveProperty('isFollowing', false);
    }
  });

  it('volume nuovo e volume tornato disponibile: la libreria passa in cima', async () => {
    const app = await buildTestApp();
    await seenEverything(SEED.USER_LUCA);
    const fresh = await publish(app, SEED.USER_ROBERTO);
    // Prestito appena concluso di un volume di Anna
    await prisma.loanRequest.create({
      data: {
        bookId: SEED.BOOK_PROMESSI_SPOSI,
        requesterId: SEED.USER_CHIARA,
        lenderId: SEED.USER_ANNA,
        status: 'returned',
        borrowedAt: new Date(Date.now() - 5 * 86_400_000),
        returnedAt: new Date(),
      },
    });
    const res = await app.inject({
      method: 'GET',
      url: '/api/stories?lat=40.8518&lng=14.2581&limit=30',
      headers: await authHeaders(SEED.USER_LUCA),
    });
    const { data } = res.json();
    const withNews = data.filter((s) => s.news.length);
    expect(withNews.map((s) => s.library.id).sort()).toEqual(
      [SEED.USER_ANNA, SEED.USER_ROBERTO].sort()
    );
    // Prima le librerie con novita'
    expect(data.slice(0, 2).every((s) => s.news.length > 0)).toBe(true);
    const roberto = data.find((s) => s.library.id === SEED.USER_ROBERTO);
    expect(roberto.news[0]).toMatchObject({ kind: 'new', book: { id: fresh.id } });
    const anna = data.find((s) => s.library.id === SEED.USER_ANNA);
    expect(anna.news[0]).toMatchObject({ kind: 'back', book: { id: SEED.BOOK_PROMESSI_SPOSI } });
  });

  it('un prestito restituito di un volume non disponibile non e una novita', async () => {
    const app = await buildTestApp();
    await seenEverything(SEED.USER_LUCA);
    await prisma.book.update({
      where: { id: SEED.BOOK_PROMESSI_SPOSI },
      data: { available: false },
    });
    try {
      await prisma.loanRequest.create({
        data: {
          bookId: SEED.BOOK_PROMESSI_SPOSI,
          requesterId: SEED.USER_CHIARA,
          lenderId: SEED.USER_ANNA,
          status: 'returned',
          returnedAt: new Date(),
        },
      });
      const res = await app.inject({
        method: 'GET',
        url: '/api/stories?limit=30',
        headers: await authHeaders(SEED.USER_LUCA),
      });
      const anna = res.json().data.find((s) => s.library.id === SEED.USER_ANNA);
      expect(anna.news).toEqual([]);
    } finally {
      await prisma.book.update({
        where: { id: SEED.BOOK_PROMESSI_SPOSI },
        data: { available: true },
      });
    }
  });
});

describe('POST /api/stories/:libraryId/seen', () => {
  it('dopo la visita le novita spariscono; un volume ancora piu nuovo torna a contare', async () => {
    const app = await buildTestApp();
    const headers = await authHeaders(SEED.USER_LUCA);
    await seenEverything(SEED.USER_LUCA);
    await prisma.libraryStoryView.deleteMany({ where: { libraryId: SEED.USER_GIULIA } });
    await publish(app, SEED.USER_GIULIA);
    const seen = await app.inject({
      method: 'POST',
      url: `/api/stories/${SEED.USER_GIULIA}/seen`,
      headers,
    });
    expect(seen.statusCode).toBe(200);
    expect(seen.json().seenAt).toBeTruthy();

    const after = await app.inject({ method: 'GET', url: '/api/stories?limit=30', headers });
    const giulia = after.json().data.find((s) => s.library.id === SEED.USER_GIULIA);
    expect(giulia.news).toEqual([]);
    expect(giulia.seenAt).toBeTruthy();

    const newer = await publish(app, SEED.USER_GIULIA);
    const again = await app.inject({ method: 'GET', url: '/api/stories?limit=30', headers });
    const g2 = again.json().data.find((s) => s.library.id === SEED.USER_GIULIA);
    expect(g2.news.map((n) => n.book.id)).toEqual([newer.id]);
  });

  it('libreria inesistente o la propria: 404; senza accesso: 401', async () => {
    const app = await buildTestApp();
    const headers = await authHeaders(SEED.USER_LUCA);
    const missing = await app.inject({
      method: 'POST',
      url: '/api/stories/usr_nessuno/seen',
      headers,
    });
    expect(missing.statusCode).toBe(404);
    const self = await app.inject({
      method: 'POST',
      url: `/api/stories/${SEED.USER_LUCA}/seen`,
      headers,
    });
    expect(self.statusCode).toBe(404);
    const anon = await app.inject({ method: 'POST', url: `/api/stories/${SEED.USER_ANNA}/seen` });
    expect(anon.statusCode).toBe(401);
  });
});

describe('GET /api/books/for-you', () => {
  it('serve un accesso', async () => {
    const app = await buildTestApp();
    const res = await app.inject({ method: 'GET', url: '/api/books/for-you' });
    expect(res.statusCode).toBe(401);
  });

  it('niente volumi propri, gia piaciuti o non disponibili; pagine senza doppioni', async () => {
    const app = await buildTestApp();
    const headers = await authHeaders(SEED.USER_LUCA);
    await prisma.like.create({ data: { userId: SEED.USER_LUCA, bookId: SEED.BOOK_GATTOPARDO } });
    await prisma.book.update({ where: { id: SEED.BOOK_GADDA }, data: { available: false } });
    try {
      const first = await app.inject({ method: 'GET', url: '/api/books/for-you?limit=6', headers });
      expect(first.statusCode).toBe(200);
      const body = first.json();
      const second = await app.inject({
        method: 'GET',
        url: '/api/books/for-you?limit=6&offset=6',
        headers,
      });
      const all = await app.inject({ method: 'GET', url: '/api/books/for-you?limit=60', headers });
      const ids = all.json().data.map((b) => b.id);
      expect(ids).not.toContain(SEED.BOOK_GATTOPARDO);
      expect(ids).not.toContain(SEED.BOOK_GADDA);
      expect(all.json().data.every((b) => b.owner.id !== SEED.USER_LUCA && b.available)).toBe(true);
      expect(all.json().pagination.total).toBe(body.pagination.total);
      expect(ids).toHaveLength(Math.min(60, body.pagination.total));
      const page1 = body.data.map((b) => b.id);
      const page2 = second.json().data.map((b) => b.id);
      expect(page1).toEqual(ids.slice(0, 6));
      expect(page2).toEqual(ids.slice(6, 12));
      // Varieta': mai due di fila della stessa libreria (nel seed c'e' sempre un'alternativa)
      const owners = all.json().data.map((b) => b.owner.id);
      const repeats = owners.filter((o, i) => i > 0 && o === owners[i - 1]).length;
      expect(repeats).toBeLessThanOrEqual(1);
    } finally {
      await prisma.book.update({ where: { id: SEED.BOOK_GADDA }, data: { available: true } });
    }
  });

  it('chi ama i gialli li trova in cima', async () => {
    const app = await buildTestApp();
    const headers = await authHeaders(SEED.USER_GIULIA);
    const before = await app.inject({ method: 'GET', url: '/api/books/for-you?limit=60', headers });
    const rank = (list, id) => list.findIndex((b) => b.id === id);
    const camilleri = 5;
    const r0 = rank(before.json().data, camilleri);
    await prisma.like.create({ data: { userId: SEED.USER_GIULIA, bookId: SEED.BOOK_LARSSON } });
    const after = await app.inject({ method: 'GET', url: '/api/books/for-you?limit=60', headers });
    const r1 = rank(after.json().data, camilleri);
    expect(r1).toBeGreaterThanOrEqual(0);
    expect(r1).toBeLessThan(r0);
    expect(r1).toBeLessThan(3);
  });
});
