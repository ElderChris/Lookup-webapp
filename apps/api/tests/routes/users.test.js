// =============================================================================
// tests/routes/users.test.js
// =============================================================================

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  buildTestApp,
  authHeaders,
  createTestPrisma,
  createReturnedLoan,
  randomBookData,
  SEED,
} from '../helpers.mjs';

const prisma = createTestPrisma();
afterAll(async () => {
  await prisma.$disconnect();
});

describe('GET /api/users/:id', () => {
  it('ritorna profilo pubblico con counts', async () => {
    const app = await buildTestApp();
    const res = await app.inject({ method: 'GET', url: `/api/users/${SEED.USER_CHIARA}` });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.displayName).toBe('Chiara Morandi');
    expect(body.accountType).toBe('person');
    expect(body.counts).toMatchObject({
      books: expect.any(Number),
      followers: expect.any(Number),
      following: expect.any(Number),
      reviewsReceived: expect.any(Number),
    });
    expect(body.counts.books).toBeGreaterThan(0);
  });

  it('include organizationProfile per account organization', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'GET',
      url: `/api/users/${SEED.USER_LIBRERIA_SPACCANAPOLI}`,
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.accountType).toBe('organization');
    expect(body.organizationProfile).not.toBeNull();
    expect(body.organizationProfile.legalName).toContain('Spaccanapoli');
  });

  it('include isFollowing=false se chi guarda non segue', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'GET',
      url: `/api/users/${SEED.USER_CHIARA}`,
      headers: await authHeaders(SEED.USER_MARCO),
    });
    expect(res.json().isFollowing).toBe(false);
  });
});

describe('GET /api/users/me', () => {
  it('ritorna profilo privato (con email)', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'GET',
      url: '/api/users/me',
      headers: await authHeaders(SEED.USER_CHIARA),
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.email).toBe('c.morandi@mail.it');
    expect(body.preferences).not.toBeNull();
  });

  it('ritorna 401 senza auth', async () => {
    const app = await buildTestApp();
    const res = await app.inject({ method: 'GET', url: '/api/users/me' });
    expect(res.statusCode).toBe(401);
  });
});

describe('PATCH /api/users/me', () => {
  it('aggiorna bio', async () => {
    const app = await buildTestApp();
    const newBio = `Bio test ${Date.now()}`;
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/users/me',
      headers: await authHeaders(SEED.USER_CHIARA),
      payload: { bio: newBio },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().bio).toBe(newBio);
  });

  it('rifiuta organization su account person (400)', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/users/me',
      headers: await authHeaders(SEED.USER_CHIARA),
      payload: { organization: { legalName: 'X' } },
    });
    expect(res.statusCode).toBe(400);
  });

  it("l'aggiornamento diretto di Better Auth e' chiuso: tipo e nome utente non cambiano", async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/update-user',
      headers: { ...(await authHeaders(SEED.USER_LUCA)), origin: 'http://localhost:8080' },
      payload: { accountType: 'organization', username: 'non valido!!' },
    });
    expect(res.statusCode).toBe(404);
    const luca = await prisma.user.findUnique({
      where: { id: SEED.USER_LUCA },
      select: { accountType: true, username: true },
    });
    expect(luca.accountType).toBe('person');
    expect(luca.username).toMatch(/^[a-z0-9._]{3,30}$/);
  });
});

describe('Icona del profilo (avatarIcon)', () => {
  afterAll(async () => {
    await prisma.user.updateMany({
      where: { id: { in: [SEED.USER_CHIARA, SEED.USER_BIBLIOTECA_SANITA] } },
      data: { avatarIcon: null },
    });
  });

  async function setIcon(userId, avatarIcon) {
    const app = await buildTestApp();
    return app.inject({
      method: 'PATCH',
      url: '/api/users/me',
      headers: await authHeaders(userId),
      payload: { avatarIcon },
    });
  }

  it('una persona sceglie dal set delle persone, un ente da quello degli enti', async () => {
    expect((await setIcon(SEED.USER_CHIARA, 'gatto')).json().avatarIcon).toBe('gatto');
    expect((await setIcon(SEED.USER_BIBLIOTECA_SANITA, 'colonnato')).json().avatarIcon).toBe(
      'colonnato'
    );
    // Visibile agli altri: profilo pubblico e volumi (segnaposti della mappa)
    const app = await buildTestApp();
    const pub = (await app.inject({ method: 'GET', url: `/api/users/${SEED.USER_CHIARA}` })).json();
    expect(pub.avatarIcon).toBe('gatto');
    const books = (
      await app.inject({ method: 'GET', url: `/api/books?ownerId=${SEED.USER_CHIARA}` })
    ).json();
    expect(books.data[0].owner.avatarIcon).toBe('gatto');
  });

  it("icona dell'altro set o inesistente: 400; null torna all'iniziale", async () => {
    const wrong = await setIcon(SEED.USER_CHIARA, 'colonnato');
    expect(wrong.statusCode).toBe(400);
    expect(wrong.json().error.code).toBe('INVALID_ICON');
    expect((await setIcon(SEED.USER_BIBLIOTECA_SANITA, 'gatto')).statusCode).toBe(400);
    expect((await setIcon(SEED.USER_CHIARA, 'drago')).statusCode).toBe(400);
    const reset = await setIcon(SEED.USER_CHIARA, null);
    expect(reset.statusCode).toBe(200);
    expect(reset.json().avatarIcon).toBeNull();
  });
});

describe('Recensioni: /api/users/:id/reviews', () => {
  const TEXT = 'Libreria curata, prestito puntuale e cortese.';
  let loanId;

  beforeAll(async () => {
    // Marco ha preso in prestito un libro di Chiara e l'ha restituito
    loanId = await createReturnedLoan(prisma, {
      requesterId: SEED.USER_MARCO,
      lenderId: SEED.USER_CHIARA,
      bookId: SEED.BOOK_GATTOPARDO,
    });
  });
  afterAll(async () => {
    await prisma.loanRequest.delete({ where: { id: loanId } });
  });
  beforeEach(async () => {
    await prisma.review.deleteMany({ where: { targetUserId: SEED.USER_CHIARA } });
    await prisma.review.deleteMany({ where: { targetUserId: SEED.USER_MARCO } });
  });

  it('crea recensione (upsert) dopo un prestito concluso', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'POST',
      url: `/api/users/${SEED.USER_CHIARA}/reviews`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: { rating: 5, text: TEXT },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().rating).toBe(5);
    expect(res.json().target.id).toBe(SEED.USER_CHIARA);
  });

  it("anche il prestatore puo' recensire chi ha preso in prestito", async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'POST',
      url: `/api/users/${SEED.USER_MARCO}/reviews`,
      headers: await authHeaders(SEED.USER_CHIARA),
      payload: { rating: 4, text: TEXT },
    });
    expect(res.statusCode).toBe(201);
  });

  it('upsert non duplica: secondo POST ha stessa id', async () => {
    const app = await buildTestApp();
    const r1 = await app.inject({
      method: 'POST',
      url: `/api/users/${SEED.USER_CHIARA}/reviews`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: { rating: 5, text: TEXT },
    });
    const r2 = await app.inject({
      method: 'POST',
      url: `/api/users/${SEED.USER_CHIARA}/reviews`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: { rating: 3, text: `${TEXT} Aggiornata.` },
    });
    expect(r1.json().id).toBe(r2.json().id);
    expect(r2.json().rating).toBe(3);
  });

  it('rifiuta senza prestito concluso (403)', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'POST',
      url: `/api/users/${SEED.USER_CHIARA}/reviews`,
      headers: await authHeaders(SEED.USER_ANNA),
      payload: { rating: 5, text: TEXT },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe('NO_COMPLETED_LOAN');
  });

  it('rifiuta testo sotto i 20 caratteri, spazi esclusi (400)', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'POST',
      url: `/api/users/${SEED.USER_CHIARA}/reviews`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: { rating: 5, text: '   Troppo breve     ' },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('TEXT_TOO_SHORT');
  });

  it('rifiuta self-review (400)', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'POST',
      url: `/api/users/${SEED.USER_CHIARA}/reviews`,
      headers: await authHeaders(SEED.USER_CHIARA),
      payload: { rating: 5, text: TEXT },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('SELF_REVIEW');
  });

  it('GET reviews/me: permesso e recensione esistente', async () => {
    const app = await buildTestApp();
    const before = await app.inject({
      method: 'GET',
      url: `/api/users/${SEED.USER_CHIARA}/reviews/me`,
      headers: await authHeaders(SEED.USER_MARCO),
    });
    expect(before.json()).toMatchObject({ review: null, canReview: true, reason: null });

    await app.inject({
      method: 'POST',
      url: `/api/users/${SEED.USER_CHIARA}/reviews`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: { rating: 4, text: TEXT },
    });
    const after = await app.inject({
      method: 'GET',
      url: `/api/users/${SEED.USER_CHIARA}/reviews/me`,
      headers: await authHeaders(SEED.USER_MARCO),
    });
    expect(after.json().review).toMatchObject({ rating: 4, text: TEXT });

    const received = await app.inject({
      method: 'GET',
      url: `/api/users/${SEED.USER_CHIARA}/reviews`,
    });
    expect(received.json().distribution).toEqual({ 1: 0, 2: 0, 3: 0, 4: 1, 5: 0 });

    const other = await app.inject({
      method: 'GET',
      url: `/api/users/${SEED.USER_CHIARA}/reviews/me`,
      headers: await authHeaders(SEED.USER_ANNA),
    });
    expect(other.json()).toMatchObject({ canReview: false, reason: 'no-completed-loan' });

    const self = await app.inject({
      method: 'GET',
      url: `/api/users/${SEED.USER_CHIARA}/reviews/me`,
      headers: await authHeaders(SEED.USER_CHIARA),
    });
    expect(self.json()).toMatchObject({ canReview: false, reason: 'self' });
  });

  it('recensioni scritte riportano il destinatario', async () => {
    const app = await buildTestApp();
    await app.inject({
      method: 'POST',
      url: `/api/users/${SEED.USER_CHIARA}/reviews`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: { rating: 5, text: TEXT },
    });
    const res = await app.inject({
      method: 'GET',
      url: `/api/users/${SEED.USER_MARCO}/reviews?role=written`,
    });
    expect(res.json().distribution).toMatchObject({ 5: expect.any(Number) });
    const mine = res.json().data.find((r) => r.target?.id === SEED.USER_CHIARA);
    expect(mine).toBeTruthy();
    expect(mine.target.displayName).toBe('Chiara Morandi');
  });
});

describe('Foto profilo e ruolo', () => {
  // PNG 1x1 trasparente
  const PNG_B64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

  afterAll(async () => {
    await prisma.user.update({
      where: { id: SEED.USER_LUCA },
      data: { avatarDataUrl: null, avatarUrl: null },
    });
  });

  it('salva la foto e la serve da /api/users/:id/avatar', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/users/me',
      headers: await authHeaders(SEED.USER_LUCA),
      payload: { avatarDataUrl: `data:image/png;base64,${PNG_B64}` },
    });
    expect(res.statusCode).toBe(200);
    const url = res.json().avatarUrl;
    expect(url).toMatch(new RegExp(`^/api/users/${SEED.USER_LUCA}/avatar\\?v=\\d+$`));

    const img = await app.inject({ method: 'GET', url });
    expect(img.statusCode).toBe(200);
    expect(img.headers['content-type']).toBe('image/png');
    expect(img.headers['cache-control']).toContain('immutable');
    expect(img.rawPayload.equals(Buffer.from(PNG_B64, 'base64'))).toBe(true);
  });

  it("null rimuove la foto (404 sull'immagine)", async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/users/me',
      headers: await authHeaders(SEED.USER_LUCA),
      payload: { avatarDataUrl: null },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().avatarUrl).toBeNull();
    // null resta null nel database (non stringa vuota)
    const row = await prisma.user.findUnique({ where: { id: SEED.USER_LUCA } });
    expect(row.avatarDataUrl).toBeNull();
    const img = await app.inject({ method: 'GET', url: `/api/users/${SEED.USER_LUCA}/avatar` });
    expect(img.statusCode).toBe(404);
  });

  it('rifiuta un formato non immagine (400)', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/users/me',
      headers: await authHeaders(SEED.USER_LUCA),
      payload: { avatarDataUrl: 'data:text/html;base64,PGgxPng8L2gxPg==' },
    });
    expect(res.statusCode).toBe(400);
  });

  it("libraryRole non esiste piu': il campo inviato viene scartato", async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/users/me',
      headers: await authHeaders(SEED.USER_ADMIN),
      payload: { libraryRole: 'borrower' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).not.toHaveProperty('libraryRole');
    const agg = await app.inject({ method: 'GET', url: `/api/users/${SEED.USER_ADMIN}/library` });
    expect(agg.json().user).not.toHaveProperty('libraryRole');
  });

  it('una persona senza volumi pubblica subito il primo (nessuna libreria da aprire)', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'POST',
      url: '/api/books',
      headers: await authHeaders(SEED.USER_ADMIN),
      payload: randomBookData(),
    });
    expect(res.statusCode).toBe(201);
    await prisma.book.delete({ where: { id: res.json().id } });
  });
});

describe('POST/DELETE /api/users/:id/follow', () => {
  beforeEach(async () => {
    await prisma.follow.deleteMany({
      where: { followerId: SEED.USER_MARCO, followedId: SEED.USER_CHIARA },
    });
  });

  it('POST follow ritorna 204 + lista followers aggiornata', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'POST',
      url: `/api/users/${SEED.USER_CHIARA}/follow`,
      headers: await authHeaders(SEED.USER_MARCO),
    });
    expect(res.statusCode).toBe(204);

    const followers = await app.inject({
      method: 'GET',
      url: `/api/users/${SEED.USER_CHIARA}/followers`,
    });
    const ids = followers.json().data.map((u) => u.id);
    expect(ids).toContain(SEED.USER_MARCO);
  });

  it("POST follow e' idempotente (multipla chiamata OK)", async () => {
    const app = await buildTestApp();
    await app.inject({
      method: 'POST',
      url: `/api/users/${SEED.USER_CHIARA}/follow`,
      headers: await authHeaders(SEED.USER_MARCO),
    });
    const r2 = await app.inject({
      method: 'POST',
      url: `/api/users/${SEED.USER_CHIARA}/follow`,
      headers: await authHeaders(SEED.USER_MARCO),
    });
    expect(r2.statusCode).toBe(204);
  });

  it('rifiuta self-follow (400)', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'POST',
      url: `/api/users/${SEED.USER_CHIARA}/follow`,
      headers: await authHeaders(SEED.USER_CHIARA),
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('SELF_FOLLOW');
  });

  it('DELETE follow rimuove relazione', async () => {
    const app = await buildTestApp();
    await app.inject({
      method: 'POST',
      url: `/api/users/${SEED.USER_CHIARA}/follow`,
      headers: await authHeaders(SEED.USER_MARCO),
    });
    const res = await app.inject({
      method: 'DELETE',
      url: `/api/users/${SEED.USER_CHIARA}/follow`,
      headers: await authHeaders(SEED.USER_MARCO),
    });
    expect(res.statusCode).toBe(204);
  });
});

describe('PATCH /api/me/prefs: aspetto della libreria', () => {
  afterAll(async () => {
    await prisma.userPreference.updateMany({
      where: { userId: SEED.USER_LUCA },
      data: { theme: 'classic', background: 'carta', viewMode: 'grid' },
    });
  });

  it('sfondo e disposizione; il colore della copertina viene dallo sfondo', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/me/prefs',
      headers: await authHeaders(SEED.USER_LUCA),
      payload: { background: 'mappa', viewMode: 'showcase' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ background: 'mappa', theme: 'sage', viewMode: 'showcase' });
    const agg = await app.inject({ method: 'GET', url: `/api/users/${SEED.USER_LUCA}/library` });
    expect(agg.json().prefs).toMatchObject({
      background: 'mappa',
      theme: 'sage',
      viewMode: 'showcase',
    });
    const list = await app.inject({ method: 'GET', url: '/api/libraries?limit=50' });
    const luca = list.json().data.find((l) => l.id === SEED.USER_LUCA);
    expect(luca).toMatchObject({ theme: 'sage', accountType: 'person' });
    const pub = await app.inject({ method: 'GET', url: `/api/users/${SEED.USER_LUCA}/prefs` });
    expect(pub.json()).toMatchObject({ theme: 'sage', background: 'mappa' });
    expect(pub.json()).not.toHaveProperty('viewMode');
  });

  it('rifiuta sfondi e disposizioni sconosciuti, anche Notte, elenco e cronologia (400)', async () => {
    const app = await buildTestApp();
    const headers = await authHeaders(SEED.USER_LUCA);
    for (const payload of [
      { background: 'verde' },
      { background: 'notte' },
      { viewMode: 'list' },
      { viewMode: 'timeline' },
    ]) {
      const res = await app.inject({ method: 'PATCH', url: '/api/me/prefs', headers, payload });
      expect(res.statusCode).toBe(400);
    }
  });

  it('sfondi Tufo, Marmo, Mattoni, Intonaco e schedario: solo per gli enti', async () => {
    const app = await buildTestApp();
    const person = await authHeaders(SEED.USER_LUCA);
    for (const payload of [{ background: 'tufo' }, { viewMode: 'catalog' }]) {
      const res = await app.inject({
        method: 'PATCH',
        url: '/api/me/prefs',
        headers: person,
        payload,
      });
      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe('ORG_ONLY');
    }
    const org = await authHeaders(SEED.USER_BIBLIOTECA_SANITA);
    const before = await prisma.userPreference.findUnique({
      where: { userId: SEED.USER_BIBLIOTECA_SANITA },
    });
    try {
      const res = await app.inject({
        method: 'PATCH',
        url: '/api/me/prefs',
        headers: org,
        payload: { background: 'mattoni', viewMode: 'catalog' },
      });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({
        background: 'mattoni',
        theme: 'bordeaux',
        viewMode: 'catalog',
      });
    } finally {
      if (before) {
        await prisma.userPreference.update({
          where: { userId: SEED.USER_BIBLIOTECA_SANITA },
          data: { background: before.background, theme: before.theme, viewMode: before.viewMode },
        });
      }
    }
  });

  it("il colore non si sceglie: theme da un client di una versione precedente e' ignorato", async () => {
    const app = await buildTestApp();
    const headers = await authHeaders(SEED.USER_LUCA);
    await app.inject({
      method: 'PATCH',
      url: '/api/me/prefs',
      headers,
      payload: { background: 'legno' },
    });
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/me/prefs',
      headers,
      payload: { theme: 'midnight', coverDesign: 'g-section', avatarStyle: 'symbol' },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toMatchObject({ theme: 'bordeaux', background: 'legno' });
    expect(body).not.toHaveProperty('coverDesign');
    expect(body).not.toHaveProperty('avatarStyle');
  });
});

describe('PUT /api/me/picks: consigliati da…', () => {
  afterAll(async () => {
    await prisma.libraryPick.deleteMany({ where: { userId: SEED.USER_CHIARA } });
  });

  it("fino a 3 volumi propri con una breve descrizione, nell'ordine scelto", async () => {
    const app = await buildTestApp();
    const headers = await authHeaders(SEED.USER_CHIARA);
    const res = await app.inject({
      method: 'PUT',
      url: '/api/me/picks',
      headers,
      payload: {
        picks: [
          { bookId: SEED.BOOK_GADDA, note: '  Il romanzo che rileggo ogni inverno.  ' },
          { bookId: SEED.BOOK_GATTOPARDO, note: '' },
        ],
      },
    });
    expect(res.statusCode).toBe(200);
    const picks = res.json().picks;
    expect(picks.map((p) => [p.position, p.book.id, p.note])).toEqual([
      [1, SEED.BOOK_GADDA, 'Il romanzo che rileggo ogni inverno.'],
      [2, SEED.BOOK_GATTOPARDO, null],
    ]);
    // Visibili a tutti nella pagina della libreria
    const agg = await app.inject({ method: 'GET', url: `/api/users/${SEED.USER_CHIARA}/library` });
    expect(agg.json().picks.map((p) => p.book.title)).toEqual([
      'La cognizione del dolore',
      'Il Gattopardo',
    ]);
    // Una nuova scelta sostituisce la precedente
    const again = await app.inject({
      method: 'PUT',
      url: '/api/me/picks',
      headers,
      payload: { picks: [{ bookId: SEED.BOOK_VITTORINI }] },
    });
    expect(again.json().picks.map((p) => p.book.id)).toEqual([SEED.BOOK_VITTORINI]);
    const none = await app.inject({
      method: 'PUT',
      url: '/api/me/picks',
      headers,
      payload: { picks: [] },
    });
    expect(none.json().picks).toEqual([]);
  });

  it("rifiuta volumi di altri, doppioni, piu' di 3 volumi e descrizioni troppo lunghe", async () => {
    const app = await buildTestApp();
    const headers = await authHeaders(SEED.USER_CHIARA);
    const put = (picks) =>
      app.inject({ method: 'PUT', url: '/api/me/picks', headers, payload: { picks } });
    const other = await put([{ bookId: SEED.BOOK_LARSSON }]);
    expect(other.statusCode).toBe(400);
    expect(other.json().error.code).toBe('INVALID_PICKS');
    const dup = await put([{ bookId: SEED.BOOK_GADDA }, { bookId: SEED.BOOK_GADDA }]);
    expect(dup.json().error.code).toBe('INVALID_PICKS');
    const many = await put([
      { bookId: SEED.BOOK_GADDA },
      { bookId: SEED.BOOK_GATTOPARDO },
      { bookId: SEED.BOOK_VITTORINI },
      { bookId: SEED.BOOK_LARSSON },
    ]);
    expect(many.statusCode).toBe(400);
    const long = await put([{ bookId: SEED.BOOK_GADDA, note: 'x'.repeat(161) }]);
    expect(long.statusCode).toBe(400);
    const anon = await app.inject({ method: 'PUT', url: '/api/me/picks', payload: { picks: [] } });
    expect(anon.statusCode).toBe(401);
  });
});

describe('GET /api/users/:id/library', () => {
  afterAll(async () => {
    await prisma.follow.deleteMany({
      where: { followerId: SEED.USER_MARCO, followedId: SEED.USER_ANNA },
    });
  });

  it('visitatore autenticato: risponde con isFollowing', async () => {
    const app = await buildTestApp();
    const headers = await authHeaders(SEED.USER_MARCO);
    const before = await app.inject({
      method: 'GET',
      url: `/api/users/${SEED.USER_ANNA}/library`,
      headers,
    });
    expect(before.statusCode).toBe(200);
    expect(before.json().isFollowing).toBe(false);

    await app.inject({ method: 'POST', url: `/api/users/${SEED.USER_ANNA}/follow`, headers });
    const after = await app.inject({
      method: 'GET',
      url: `/api/users/${SEED.USER_ANNA}/library`,
      headers,
    });
    expect(after.json().isFollowing).toBe(true);
    expect(after.json().stats.followersCount).toBeGreaterThan(0);
  });
});
