// =============================================================================
// tests/routes/dsa.test.js
// =============================================================================
// Regolamento UE 2022/2065: segnalazioni di contenuti illegali aperte a
// chiunque (art. 16) e media mensile dei destinatari attivi (art. 24).
// =============================================================================

import { describe, it, expect, afterAll, afterEach } from 'vitest';
import { buildTestApp, authHeaders, createTestPrisma, SEED } from '../helpers.mjs';
import { activeRecipients, monthStart, resetActiveMonthCache } from '../../src/lib/dsa.js';

const prisma = createTestPrisma();
afterAll(async () => {
  await prisma.dsaNotice.deleteMany();
  await prisma.$disconnect();
});

afterEach(async () => {
  await prisma.dsaNotice.deleteMany();
  await prisma.adminAuditLog.deleteMany({ where: { action: 'dsa_notice.decide' } });
});

const VALID = {
  contentUrl: 'http://localhost:8080/book-detail.html?id=1',
  category: 'copyright',
  explanation: 'La descrizione copia integralmente la quarta di copertina di un altro editore.',
  notifierName: 'Mario Rossi',
  notifierEmail: 'mario.rossi@example.com',
  goodFaith: true,
};

function notify(app, payload, headers = {}) {
  return app.inject({ method: 'POST', url: '/api/dsa/notices', payload, headers });
}

describe('POST /api/dsa/notices', () => {
  it('accetta una segnalazione senza account e la registra in esame', async () => {
    const app = await buildTestApp();
    const res = await notify(app, VALID);
    expect(res.statusCode).toBe(201);
    const row = await prisma.dsaNotice.findUnique({ where: { id: res.json().id } });
    expect(row).toMatchObject({
      status: 'received',
      category: 'copyright',
      notifierEmail: 'mario.rossi@example.com',
    });
  });

  it('richiede nome ed email, tranne per gli abusi su minori', async () => {
    const app = await buildTestApp();
    const { notifierName: _n, notifierEmail: _e, ...anon } = VALID;
    const missing = await notify(app, anon);
    expect(missing.statusCode).toBe(400);
    expect(missing.json().error.code).toBe('NOTIFIER_REQUIRED');

    const minors = await notify(app, { ...anon, category: 'minors' });
    expect(minors.statusCode).toBe(201);
  });

  it('richiede la dichiarazione di buona fede, una spiegazione e un indirizzo web', async () => {
    const app = await buildTestApp();
    expect((await notify(app, { ...VALID, goodFaith: false })).statusCode).toBe(400);
    expect((await notify(app, { ...VALID, explanation: 'troppo corta' })).statusCode).toBe(400);
    expect((await notify(app, { ...VALID, contentUrl: 'javascript:alert(1)' })).statusCode).toBe(
      400
    );
    expect((await notify(app, { ...VALID, category: 'spam' })).statusCode).toBe(400);
  });
});

describe('Segnalazioni: amministrazione', () => {
  it("l'elenco e la decisione sono solo per gli amministratori", async () => {
    const app = await buildTestApp();
    const created = (await notify(app, VALID)).json();
    const anon = await app.inject({ method: 'GET', url: '/api/admin/dsa/notices' });
    expect(anon.statusCode).toBe(401);
    const user = await app.inject({
      method: 'PATCH',
      url: `/api/admin/dsa/notices/${created.id}`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: { status: 'rejected', decisionNote: 'Nessuna violazione riscontrata.' },
    });
    expect(user.statusCode).toBe(403);
  });

  it('decisione con motivazione, registrata nel log e non ripetibile', async () => {
    const app = await buildTestApp();
    const created = (await notify(app, VALID)).json();
    const headers = await authHeaders(SEED.USER_ADMIN);

    const list = await app.inject({ method: 'GET', url: '/api/admin/dsa/notices', headers });
    expect(list.statusCode).toBe(200);
    expect(list.json().open).toBe(1);
    expect(list.json().data[0]).toMatchObject({
      id: created.id,
      categoryLabel: expect.any(String),
    });

    const decided = await app.inject({
      method: 'PATCH',
      url: `/api/admin/dsa/notices/${created.id}`,
      headers,
      payload: { status: 'removed', decisionNote: 'Descrizione sostituita: era copiata.' },
    });
    expect(decided.statusCode).toBe(200);
    expect(decided.json()).toMatchObject({ status: 'removed', decidedAt: expect.any(String) });

    const audit = await prisma.adminAuditLog.findFirst({
      where: { action: 'dsa_notice.decide', targetId: created.id },
    });
    expect(audit?.payload).toEqual({ status: 'removed' });

    const again = await app.inject({
      method: 'PATCH',
      url: `/api/admin/dsa/notices/${created.id}`,
      headers,
      payload: { status: 'rejected', decisionNote: 'Seconda decisione non ammessa.' },
    });
    expect(again.statusCode).toBe(409);
  });
});

describe('Destinatari attivi (art. 24)', () => {
  const FIXED = new Date(Date.UTC(2031, 6, 15)); // luglio 2031: mesi senza altri dati

  afterEach(async () => {
    await prisma.userActiveMonth.deleteMany({ where: { month: { gte: new Date('2031-01-01') } } });
  });

  it('media sui sei mesi conclusi; il mese in corso è a parte', async () => {
    const users = [SEED.USER_MARCO, SEED.USER_ADMIN];
    const data = [
      { userId: users[0], month: new Date('2031-04-01') },
      { userId: users[1], month: new Date('2031-04-01') },
      { userId: users[0], month: new Date('2031-05-01') },
      { userId: users[0], month: new Date('2031-07-01') },
    ];
    await prisma.userActiveMonth.createMany({ data });
    const res = await activeRecipients(prisma, FIXED);
    const labels = res.months.map((m) => m.month);
    expect(labels.at(-1)).toBe('2031-06');
    expect(res.months.find((m) => m.month === '2031-04')?.count).toBe(2);
    expect(res.months.find((m) => m.month === '2031-06')?.count).toBe(0);
    expect(res.currentMonth).toEqual({ month: '2031-07', count: 1, partial: true });
    expect(res.months).toHaveLength(6);
    // (0 + 0 + 0 + 2 + 1 + 0) / 6, arrotondato
    expect(res.average).toBe(1);
  });

  it("un accesso con sessione registra il mese dell'account", async () => {
    resetActiveMonthCache();
    const app = await buildTestApp();
    await app.inject({
      method: 'GET',
      url: '/api/me',
      headers: await authHeaders(SEED.USER_MARCO),
    });
    // La scrittura non blocca la richiesta: attende che arrivi
    const month = monthStart();
    let row = null;
    for (let i = 0; i < 20 && !row; i++) {
      row = await prisma.userActiveMonth.findUnique({
        where: { userId_month: { userId: SEED.USER_MARCO, month } },
      });
      if (!row) await new Promise((r) => setTimeout(r, 50));
    }
    expect(row).not.toBeNull();
  });

  it('GET /api/stats/active-recipients è pubblico', async () => {
    const app = await buildTestApp();
    const res = await app.inject({ method: 'GET', url: '/api/stats/active-recipients' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toHaveProperty('currentMonth.partial', true);
  });
});
