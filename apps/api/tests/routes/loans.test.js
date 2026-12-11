// =============================================================================
// tests/routes/loans.test.js
// =============================================================================

import { describe, it, expect, afterAll, beforeEach } from 'vitest';
import { buildTestApp, authHeaders, createTestPrisma, SEED } from '../helpers.mjs';

const prisma = createTestPrisma();
afterAll(async () => {
  await prisma.$disconnect();
});

// Cleanup loans tra ogni test (state machine fa side-effect su book.available)
beforeEach(async () => {
  await prisma.loanMessage.deleteMany();
  await prisma.loanRequest.deleteMany();
  // ripristina book.available=true sui libri usati nei test
  await prisma.book.updateMany({
    where: { id: { in: [SEED.BOOK_GATTOPARDO, SEED.BOOK_GADDA, SEED.BOOK_VITTORINI] } },
    data: { available: true },
  });
});

describe('POST /api/books/:id/loan-requests', () => {
  it('crea richiesta in stato requested', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'POST',
      url: `/api/books/${SEED.BOOK_GATTOPARDO}/loan-requests`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: { message: 'Posso prenderlo?' },
    });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.status).toBe('requested');
    expect(body.role).toBe('requester');
  });

  it('la notifica al prestatore porta il riferimento al prestito', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'POST',
      url: `/api/books/${SEED.BOOK_GATTOPARDO}/loan-requests`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: {},
    });
    const loanId = res.json().id;
    const notifs = await app.inject({
      method: 'GET',
      url: '/api/me/notifications',
      headers: await authHeaders(SEED.USER_CHIARA),
    });
    const mine = notifs.json().data.find((n) => n.loanId === loanId);
    expect(mine).toBeTruthy();
    expect(mine.type).toBe('loan_requested');
  });

  it('rifiuta self-loan (owner del libro)', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'POST',
      url: `/api/books/${SEED.BOOK_GATTOPARDO}/loan-requests`,
      headers: await authHeaders(SEED.USER_CHIARA), // owner del libro
      payload: {},
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('SELF_LOAN');
  });

  it('rifiuta duplicato attivo (409)', async () => {
    const app = await buildTestApp();
    await app.inject({
      method: 'POST',
      url: `/api/books/${SEED.BOOK_GATTOPARDO}/loan-requests`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: {},
    });
    const res = await app.inject({
      method: 'POST',
      url: `/api/books/${SEED.BOOK_GATTOPARDO}/loan-requests`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: {},
    });
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe('LOAN_ALREADY_ACTIVE');
  });
});

describe('GET /api/loans/:id', () => {
  it("participant puo' vedere il prestito", async () => {
    const app = await buildTestApp();
    const created = await app.inject({
      method: 'POST',
      url: `/api/books/${SEED.BOOK_GATTOPARDO}/loan-requests`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: {},
    });
    const id = created.json().id;

    const res = await app.inject({
      method: 'GET',
      url: `/api/loans/${id}`,
      headers: await authHeaders(SEED.USER_MARCO),
    });
    expect(res.statusCode).toBe(200);
  });

  it("estraneo non puo' vedere (403)", async () => {
    const app = await buildTestApp();
    const created = await app.inject({
      method: 'POST',
      url: `/api/books/${SEED.BOOK_GATTOPARDO}/loan-requests`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: {},
    });
    const id = created.json().id;

    const res = await app.inject({
      method: 'GET',
      url: `/api/loans/${id}`,
      headers: await authHeaders(SEED.USER_ANNA),
    });
    expect(res.statusCode).toBe(403);
  });
});

describe('PATCH /api/loans/:id (state machine)', () => {
  let loanId;
  beforeEach(async () => {
    const app = await buildTestApp();
    const r = await app.inject({
      method: 'POST',
      url: `/api/books/${SEED.BOOK_GATTOPARDO}/loan-requests`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: {},
    });
    loanId = r.json().id;
  });

  it('accept (lender) → confirmed', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/loans/${loanId}`,
      headers: await authHeaders(SEED.USER_CHIARA), // lender (owner libro)
      payload: { action: 'accept' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().status).toBe('confirmed');
  });

  it('accept come requester ritorna 403 WRONG_ROLE', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/loans/${loanId}`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: { action: 'accept' },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe('WRONG_ROLE');
  });

  it('mark_borrowed → book.available = false', async () => {
    const app = await buildTestApp();
    await app.inject({
      method: 'PATCH',
      url: `/api/loans/${loanId}`,
      headers: await authHeaders(SEED.USER_CHIARA),
      payload: { action: 'accept' },
    });
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/loans/${loanId}`,
      headers: await authHeaders(SEED.USER_CHIARA),
      payload: { action: 'mark_borrowed' },
    });
    expect(res.json().status).toBe('borrowed');
    const book = await prisma.book.findUnique({ where: { id: SEED.BOOK_GATTOPARDO } });
    expect(book.available).toBe(false);
  });

  it('mark_borrowed: la scadenza usa i giorni richiesti, non il default di 14', async () => {
    const app = await buildTestApp();
    const lender = await authHeaders(SEED.USER_CHIARA);
    // Nuova richiesta con 21 giorni (quella del beforeEach non li indica)
    await app.inject({
      method: 'PATCH',
      url: `/api/loans/${loanId}`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: { action: 'cancel' },
    });
    const created = await app.inject({
      method: 'POST',
      url: `/api/books/${SEED.BOOK_GATTOPARDO}/loan-requests`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: { daysRequested: 21 },
    });
    const id = created.json().id;
    await app.inject({
      method: 'PATCH',
      url: `/api/loans/${id}`,
      headers: lender,
      payload: { action: 'accept' },
    });
    const before = Date.now();
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/loans/${id}`,
      headers: lender,
      payload: { action: 'mark_borrowed' },
    });
    const days = (new Date(res.json().deadline).getTime() - before) / 86_400_000;
    expect(days).toBeGreaterThan(20.9);
    expect(days).toBeLessThan(21.1);
  });

  it('ciclo completo: accept → borrowed → returning → returned (book disponibile di nuovo)', async () => {
    const app = await buildTestApp();
    const transitions = [
      { action: 'accept', actor: SEED.USER_CHIARA, expectStatus: 'confirmed' },
      { action: 'mark_borrowed', actor: SEED.USER_CHIARA, expectStatus: 'borrowed' },
      { action: 'mark_returning', actor: SEED.USER_MARCO, expectStatus: 'returning' },
      { action: 'mark_returned', actor: SEED.USER_CHIARA, expectStatus: 'returned' },
    ];
    for (const t of transitions) {
      const r = await app.inject({
        method: 'PATCH',
        url: `/api/loans/${loanId}`,
        headers: await authHeaders(t.actor),
        payload: { action: t.action },
      });
      expect(r.statusCode, `transizione ${t.action}`).toBe(200);
      expect(r.json().status, `dopo ${t.action}`).toBe(t.expectStatus);
    }
    const book = await prisma.book.findUnique({ where: { id: SEED.BOOK_GATTOPARDO } });
    expect(book.available).toBe(true); // tornato disponibile
  });

  it('INVALID_TRANSITION: mark_returning da stato requested', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/loans/${loanId}`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: { action: 'mark_returning' },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('INVALID_TRANSITION');
  });
});

// =============================================================================
// rejectReason
// =============================================================================
describe('PATCH /api/loans/:id with action=reject + reason', () => {
  let loanId;
  beforeEach(async () => {
    const app = await buildTestApp();
    const r = await app.inject({
      method: 'POST',
      url: `/api/books/${SEED.BOOK_GATTOPARDO}/loan-requests`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: {},
    });
    loanId = r.json().id;
  });

  it('reject senza reason: ok, rejectReason resta null', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/loans/${loanId}`,
      headers: await authHeaders(SEED.USER_CHIARA), // lender
      payload: { action: 'reject' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().status).toBe('rejected');
    expect(res.json().rejectReason).toBeNull();

    const loanInDb = await prisma.loanRequest.findUnique({ where: { id: loanId } });
    expect(loanInDb.rejectReason).toBeNull();
  });

  it('reject con reason: salva la motivazione in DB', async () => {
    const app = await buildTestApp();
    const motivo = "Volume gia' impegnato per un altro prestito imminente";
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/loans/${loanId}`,
      headers: await authHeaders(SEED.USER_CHIARA),
      payload: { action: 'reject', reason: motivo },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().status).toBe('rejected');
    expect(res.json().rejectReason).toBe(motivo);

    const loanInDb = await prisma.loanRequest.findUnique({ where: { id: loanId } });
    expect(loanInDb.rejectReason).toBe(motivo);
  });

  it('reason trimmata: spazi extra rimossi', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/loans/${loanId}`,
      headers: await authHeaders(SEED.USER_CHIARA),
      payload: { action: 'reject', reason: "   gia' prestato   " },
    });
    expect(res.json().rejectReason).toBe("gia' prestato");
  });

  it('reason fornita ma action=accept: NON salvata (ignorata)', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/loans/${loanId}`,
      headers: await authHeaders(SEED.USER_CHIARA),
      payload: { action: 'accept', reason: 'dovrebbe essere ignorata' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().status).toBe('confirmed');
    expect(res.json().rejectReason).toBeNull();
  });

  it('reason troppo lunga (> 1000 char): ritorna 400 validation error', async () => {
    const app = await buildTestApp();
    const tooLong = 'a'.repeat(1001);
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/loans/${loanId}`,
      headers: await authHeaders(SEED.USER_CHIARA),
      payload: { action: 'reject', reason: tooLong },
    });
    expect(res.statusCode).toBe(400);
  });

  it('reason vuota dopo trim: NON salvata (rejectReason resta null)', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/loans/${loanId}`,
      headers: await authHeaders(SEED.USER_CHIARA),
      payload: { action: 'reject', reason: '    ' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().rejectReason).toBeNull();
  });
});

describe('POST /api/loans/:id/messages', () => {
  it("participant scrive, l'altro legge", async () => {
    const app = await buildTestApp();
    const created = await app.inject({
      method: 'POST',
      url: `/api/books/${SEED.BOOK_GATTOPARDO}/loan-requests`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: {},
    });
    const loanId = created.json().id;

    const r1 = await app.inject({
      method: 'POST',
      url: `/api/loans/${loanId}/messages`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: { body: 'Ciao!' },
    });
    expect(r1.statusCode).toBe(201);
    expect(r1.json().body).toBe('Ciao!');

    const msgs = await app.inject({
      method: 'GET',
      url: `/api/loans/${loanId}/messages`,
      headers: await authHeaders(SEED.USER_CHIARA), // lender
    });
    expect(msgs.json().data.length).toBe(1);
  });
});

describe('Messaggi non letti (unreadCount + POST /api/loans/:id/read)', () => {
  it("conta i messaggi dell'altro partecipante e si azzera con la lettura", async () => {
    const app = await buildTestApp();
    const marco = await authHeaders(SEED.USER_MARCO); // requester
    const chiara = await authHeaders(SEED.USER_CHIARA); // lender
    const created = await app.inject({
      method: 'POST',
      url: `/api/books/${SEED.BOOK_GATTOPARDO}/loan-requests`,
      headers: marco,
      payload: {},
    });
    const loanId = created.json().id;
    const send = (headers, body) =>
      app.inject({
        method: 'POST',
        url: `/api/loans/${loanId}/messages`,
        headers,
        payload: { body },
      });
    const unreadOf = async (headers, list) => {
      const res = await app.inject({ method: 'GET', url: `/api/me/loans/${list}`, headers });
      return res.json().data.find((l) => l.id === loanId).unreadCount;
    };

    await send(marco, 'Primo');
    await send(marco, 'Secondo');
    expect(await unreadOf(chiara, 'received')).toBe(2);
    expect(await unreadOf(marco, 'sent')).toBe(0); // i propri messaggi non contano

    const read = await app.inject({
      method: 'POST',
      url: `/api/loans/${loanId}/read`,
      headers: chiara,
    });
    expect(read.statusCode).toBe(200);
    const detail = await app.inject({
      method: 'GET',
      url: `/api/loans/${loanId}`,
      headers: chiara,
    });
    expect(detail.json().unreadCount).toBe(0);

    await send(marco, 'Terzo');
    expect(await unreadOf(chiara, 'received')).toBe(1);
    await send(chiara, 'Risposta');
    expect(await unreadOf(marco, 'sent')).toBe(1);
  });

  it('solo i partecipanti possono segnare come letto', async () => {
    const app = await buildTestApp();
    const created = await app.inject({
      method: 'POST',
      url: `/api/books/${SEED.BOOK_GATTOPARDO}/loan-requests`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: {},
    });
    const res = await app.inject({
      method: 'POST',
      url: `/api/loans/${created.json().id}/read`,
      headers: await authHeaders(SEED.USER_LUCA),
    });
    expect(res.statusCode).toBe(403);
  });
});

describe('POST /api/loans/:id/debug-advance (pulsante di debug)', () => {
  let loanId;
  beforeEach(async () => {
    delete process.env.LOAN_DEBUG;
    await prisma.notification.deleteMany({ where: { loanId: { not: null } } });
    const app = await buildTestApp();
    const r = await app.inject({
      method: 'POST',
      url: `/api/books/${SEED.BOOK_GATTOPARDO}/loan-requests`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: { daysRequested: 21 },
    });
    loanId = r.json().id;
  });

  async function advance(userId = SEED.USER_MARCO) {
    const app = await buildTestApp();
    return app.inject({
      method: 'POST',
      url: `/api/loans/${loanId}/debug-advance`,
      headers: await authHeaders(userId),
    });
  }

  it('chi ha chiesto il prestito lo porta fino alla fine, con la logica vera', async () => {
    const steps = [];
    for (let i = 0; i < 4; i++) {
      const res = await advance();
      expect(res.statusCode).toBe(200);
      steps.push(res.json().status);
      if (res.json().status === 'borrowed') {
        // Consegna: volume non disponibile, scadenza a 21 giorni
        const book = await prisma.book.findUnique({ where: { id: SEED.BOOK_GATTOPARDO } });
        expect(book.available).toBe(false);
        expect(new Date(res.json().deadline).getTime()).toBeGreaterThan(
          Date.now() + 20 * 86_400_000
        );
      }
    }
    expect(steps).toEqual(['confirmed', 'borrowed', 'returning', 'returned']);
    const book = await prisma.book.findUnique({ where: { id: SEED.BOOK_GATTOPARDO } });
    expect(book.available).toBe(true);
    // Notifiche all'altra persona, come se il passo l'avesse fatto chi doveva
    const notMessage = { not: 'loan_message' };
    const toMarco = await prisma.notification.count({
      where: { loanId, userId: SEED.USER_MARCO, actorId: SEED.USER_CHIARA, type: notMessage },
    });
    const toChiara = await prisma.notification.count({
      where: { loanId, userId: SEED.USER_CHIARA, actorId: SEED.USER_MARCO, type: notMessage },
    });
    expect(toMarco).toBe(3); // accettato, consegnato, restituzione confermata
    expect(toChiara).toBe(2); // richiesta, restituzione avviata
    // A ogni passo l'altra persona (qui la prestatrice) scrive in chat un
    // messaggio adatto al nuovo stato, notificato a chi sta provando
    const messages = await prisma.loanMessage.findMany({
      where: { loanId },
      orderBy: { id: 'asc' },
    });
    expect(messages).toHaveLength(4);
    expect(messages.every((m) => m.senderId === SEED.USER_CHIARA)).toBe(true);
    expect(messages[0].body).toMatch(/accettat/i);
    expect(messages[3].body).toMatch(/tornato|restituzione|ricevuto/i);
    const messageNotices = await prisma.notification.count({
      where: { loanId, userId: SEED.USER_MARCO, type: 'loan_message' },
    });
    expect(messageNotices).toBe(4);
    // Concluso: niente passi successivi, niente pulsante
    const end = await advance();
    expect(end.statusCode).toBe(400);
    expect(end.json().error.code).toBe('LOAN_FINISHED');
  });

  it('il pulsante compare nei prestiti in corso; LOAN_DEBUG=false lo spegne', async () => {
    const app = await buildTestApp();
    const get = async () =>
      (
        await app.inject({
          method: 'GET',
          url: `/api/loans/${loanId}`,
          headers: await authHeaders(SEED.USER_MARCO),
        })
      ).json();
    expect((await get()).debugAdvance).toBe(true);
    process.env.LOAN_DEBUG = 'false';
    try {
      expect((await get()).debugAdvance).toBe(false);
      const res = await advance();
      expect(res.statusCode).toBe(403);
      expect(res.json().error.code).toBe('LOAN_DEBUG_DISABLED');
    } finally {
      delete process.env.LOAN_DEBUG;
    }
  });

  it('se avanza la prestatrice, in chat scrive chi ha chiesto il volume', async () => {
    const res = await advance(SEED.USER_CHIARA);
    expect(res.json().status).toBe('confirmed');
    const [msg] = await prisma.loanMessage.findMany({ where: { loanId } });
    expect(msg.senderId).toBe(SEED.USER_MARCO);
    expect(msg.body).toMatch(/grazie/i);
  });

  it('solo chi partecipa al prestito', async () => {
    const res = await advance(SEED.USER_ANNA);
    expect([403, 404]).toContain(res.statusCode);
    const loan = await prisma.loanRequest.findUnique({ where: { id: loanId } });
    expect(loan.status).toBe('requested');
  });
});
