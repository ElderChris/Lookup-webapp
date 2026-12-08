// =============================================================================
// tests/routes/restrictions.test.js — motivazione delle decisioni dell'admin
// =============================================================================
// Sospensione ed eliminazione dell'account, volume nascosto o eliminato,
// post eliminato: senza regola e fatti 400 REASON_REQUIRED; con la
// motivazione l'interessato la riceve per email (e nell'app, se puo'
// entrare); chi ha segnalato un post riceve l'esito (BUG-118, DSA art. 17).
// =============================================================================

import { describe, it, expect, afterAll, beforeAll, beforeEach, vi } from 'vitest';

// Email catturate al posto dell'invio
const sent = [];
vi.mock('../../src/lib/mailer.js', async (orig) => ({
  ...(await orig()),
  sendEmail: async (mail) => {
    sent.push(mail);
    return { ok: true };
  },
}));

const { buildTestApp, createTestPrisma, authHeaders, SEED } = await import('../helpers.mjs');

const prisma = createTestPrisma();
const PREFIX = 'rstest';
const WHY = {
  rule: 'volumi',
  reason: 'Il volume indicato non esiste: la foto è di un altro libro.',
};
let categoryId;

beforeAll(async () => {
  await prisma.user.deleteMany({ where: { username: { startsWith: PREFIX } } });
  const cat = await prisma.category.findFirst({ where: { isActive: true }, select: { id: true } });
  categoryId = cat.id;
});
beforeEach(() => {
  sent.length = 0;
});
afterAll(async () => {
  await prisma.user.deleteMany({ where: { username: { startsWith: PREFIX } } });
  await prisma.notification.deleteMany({
    where: { userId: SEED.USER_MARCO, type: 'report_outcome' },
  });
  await prisma.$disconnect();
});

let n = 0;
/** Utente attivo con un volume pubblicato, creato direttamente nel database */
async function newUser() {
  n += 1;
  const id = `${PREFIX}_${Date.now().toString(36)}${n}`;
  const user = await prisma.user.create({
    data: {
      id,
      email: `${id}@example.com`,
      username: `${PREFIX}.${Date.now().toString(36)}${n}`,
      displayName: 'Utente di prova',
      emailVerified: true,
      status: 'active',
    },
  });
  const book = await prisma.book.create({
    data: {
      ownerId: user.id,
      title: 'Volume di prova',
      author: 'Autore',
      status: 'active',
      categories: { create: { categoryId, isPrimary: true } },
    },
  });
  return { ...user, bookId: book.id };
}

async function admin(app, method, url, payload) {
  return app.inject({
    method,
    url,
    headers: await authHeaders(SEED.USER_ADMIN),
    ...(payload !== undefined && { payload }),
  });
}

const mailTo = (email) => sent.filter((m) => m.to === email);

describe('motivazione obbligatoria', () => {
  it('senza regola o con fatti troppo corti: 400 REASON_REQUIRED, niente cambia', async () => {
    const app = await buildTestApp();
    const u = await newUser();
    const cases = [
      ['PATCH', `/api/admin/users/${u.id}`, { status: 'suspended' }],
      [
        'PATCH',
        `/api/admin/users/${u.id}`,
        { status: 'suspended', rule: 'volumi', reason: 'corto' },
      ],
      ['PATCH', `/api/admin/books/${u.bookId}`, { status: 'hidden', reason: WHY.reason }],
      ['DELETE', `/api/admin/books/${u.bookId}`, undefined],
      ['DELETE', `/api/admin/books/${u.bookId}/cover`, {}],
      ['DELETE', `/api/admin/users/${u.id}`, { rule: 'account' }],
    ];
    for (const [method, url, payload] of cases) {
      const res = await admin(app, method, url, payload);
      expect(res.statusCode, `${method} ${url}`).toBe(400);
      expect(res.json().error.code).toBe('REASON_REQUIRED');
    }
    const row = await prisma.user.findUnique({ where: { id: u.id }, include: { books: true } });
    expect(row.status).toBe('active');
    expect(row.books[0].status).toBe('active');
    expect(sent).toHaveLength(0);
  });

  it('una regola che non esiste: 400', async () => {
    const app = await buildTestApp();
    const u = await newUser();
    const res = await admin(app, 'PATCH', `/api/admin/users/${u.id}`, {
      status: 'suspended',
      rule: 'antipatia',
      reason: WHY.reason,
    });
    expect(res.statusCode).toBe(400);
  });
});

describe("l'interessato riceve la motivazione", () => {
  it('sospensione: email con fatti, regola e come contestare; riattivazione: email', async () => {
    const app = await buildTestApp();
    const u = await newUser();
    const res = await admin(app, 'PATCH', `/api/admin/users/${u.id}`, {
      status: 'suspended',
      rule: 'comportamenti',
      reason: 'Messaggi offensivi nella chat di due prestiti.',
    });
    expect(res.statusCode).toBe(200);
    const [mail] = mailTo(u.email);
    expect(mail.subject).toBe('Lookup — Il tuo account è stato sospeso');
    expect(mail.text).toContain('Motivo: Messaggi offensivi nella chat di due prestiti.');
    expect(mail.text).toContain('punto 6 dei termini di utilizzo');
    expect(mail.text).toContain('terms.html#comportamenti');
    expect(mail.text).toContain('riesame');
    expect(mail.text).toContain('non in modo automatico');
    const log = await prisma.adminAuditLog.findFirst({
      where: { action: 'user.update', targetId: u.id },
      orderBy: { createdAt: 'desc' },
    });
    expect(log.payload.reason).toBe('Messaggi offensivi nella chat di due prestiti.');

    // Gia' sospeso: un'altra modifica non chiede di nuovo il motivo
    expect(
      (await admin(app, 'PATCH', `/api/admin/users/${u.id}`, { city: 'Napoli' })).statusCode
    ).toBe(200);

    sent.length = 0;
    expect(
      (await admin(app, 'PATCH', `/api/admin/users/${u.id}`, { status: 'active' })).statusCode
    ).toBe(200);
    expect(mailTo(u.email)[0].subject).toBe('Lookup — Il tuo account è di nuovo attivo');
  });

  it("volume nascosto: notifica nell'app ed email; ripubblicarlo non chiede motivo", async () => {
    const app = await buildTestApp();
    const u = await newUser();
    const res = await admin(app, 'PATCH', `/api/admin/books/${u.bookId}`, {
      status: 'hidden',
      ...WHY,
    });
    expect(res.statusCode).toBe(200);
    const notif = await prisma.notification.findFirst({
      where: { userId: u.id, type: 'content_removed' },
    });
    expect(notif.bookId).toBe(u.bookId);
    expect(notif.message).toContain('«Volume di prova» è stato nascosto');
    expect(notif.message).toContain(WHY.reason);
    expect(mailTo(u.email)[0].subject).toBe('Lookup — Un tuo volume è stato nascosto');
    expect(
      (await admin(app, 'PATCH', `/api/admin/books/${u.bookId}`, { status: 'active' })).statusCode
    ).toBe(200);
  });

  it('volume eliminato: notifica senza il volume (che non esiste più) ed email', async () => {
    const app = await buildTestApp();
    const u = await newUser();
    const res = await admin(app, 'DELETE', `/api/admin/books/${u.bookId}`, WHY);
    expect(res.statusCode).toBe(204);
    const notif = await prisma.notification.findFirst({
      where: { userId: u.id, type: 'content_removed' },
    });
    expect(notif.bookId).toBeNull();
    expect(notif.message).toContain('«Volume di prova» è stato eliminato');
    expect(mailTo(u.email)[0].text).toContain(WHY.reason);
  });

  it("account eliminato dall'amministrazione: email con la motivazione", async () => {
    const app = await buildTestApp();
    const u = await newUser();
    const res = await admin(app, 'DELETE', `/api/admin/users/${u.id}`, {
      rule: 'legge',
      reason: 'Annunci di vendita di volumi rubati.',
    });
    expect(res.statusCode).toBe(204);
    expect(await prisma.user.count({ where: { id: u.id } })).toBe(0);
    const [mail] = mailTo(u.email);
    expect(mail.subject).toBe('Lookup — Il tuo account è stato eliminato');
    expect(mail.text).toContain('contenuto illegale');
  });
});

describe('post eliminato o mantenuto: autore e chi ha segnalato', () => {
  async function reportedPost(author) {
    const id = `p_${PREFIX}_${Date.now().toString(36)}${(n += 1)}`;
    await prisma.post.create({
      data: {
        id,
        authorId: author.id,
        content: 'Vendo   tutta la collezione a buon prezzo, scrivetemi in privato',
      },
    });
    await prisma.postReport.create({
      data: { postId: id, reporterId: SEED.USER_MARCO, reason: 'spam' },
    });
    return id;
  }

  it("eliminato: all'autore notifica ed email, a chi ha segnalato l'esito", async () => {
    const app = await buildTestApp();
    const u = await newUser();
    const id = await reportedPost(u);
    expect((await admin(app, 'DELETE', `/api/admin/posts/${id}`)).statusCode).toBe(400);
    const res = await admin(app, 'DELETE', `/api/admin/posts/${id}`, {
      rule: 'comportamenti',
      reason: 'Il post propone la vendita dei volumi.',
    });
    expect(res.statusCode).toBe(204);
    const notif = await prisma.notification.findFirst({
      where: { userId: u.id, type: 'content_removed' },
    });
    // Inizio del post, spazi ridotti, al massimo 60 caratteri
    expect(notif.message).toContain('«Vendo tutta la collezione a buon prezzo, scrivetemi in pr…»');
    expect(mailTo(u.email)[0].subject).toBe('Lookup — Un tuo post è stato rimosso');
    const outcome = await prisma.notification.findFirst({
      where: { userId: SEED.USER_MARCO, type: 'report_outcome' },
      orderBy: { createdAt: 'desc' },
    });
    expect(outcome.message).toContain('è stato rimosso');
  });

  it('segnalazioni archiviate: chi ha segnalato sa che il post resta online', async () => {
    const app = await buildTestApp();
    const u = await newUser();
    const id = await reportedPost(u);
    const res = await admin(app, 'POST', `/api/admin/posts/${id}/clear-reports`);
    expect(res.statusCode).toBe(200);
    const outcome = await prisma.notification.findFirst({
      where: { userId: SEED.USER_MARCO, type: 'report_outcome' },
      orderBy: { createdAt: 'desc' },
    });
    expect(outcome.message).toContain('resta online');
    expect(mailTo(u.email)).toHaveLength(0);
  });
});
