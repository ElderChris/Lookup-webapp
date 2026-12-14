// =============================================================================
// tests/routes/moderation.test.js
// =============================================================================
// Moderazione comunitaria, primo passo: segnalazione di una libreria, caso
// unico per libreria, risposta della libreria, decisione dell'amministratore
// e avvertimenti con scadenza a 12 mesi.
// =============================================================================

import { describe, it, expect, afterAll, afterEach } from 'vitest';
import { buildTestApp, authHeaders, createTestPrisma, SEED } from '../helpers.mjs';

const prisma = createTestPrisma();
afterAll(async () => {
  await prisma.$disconnect();
});

afterEach(async () => {
  await prisma.userWarning.deleteMany();
  await prisma.libraryReport.deleteMany();
  await prisma.moderationCase.deleteMany();
  await prisma.notification.deleteMany({ where: { type: { startsWith: 'moderation_' } } });
  await prisma.adminAuditLog.deleteMany({ where: { action: 'moderation.decide' } });
});

const TARGET = SEED.USER_MARCO;

async function report(app, reporterId, payload = { reason: 'spam' }, targetId = TARGET) {
  return app.inject({
    method: 'POST',
    url: `/api/users/${targetId}/report`,
    headers: await authHeaders(reporterId),
    payload,
  });
}

async function myModeration(app, userId = TARGET) {
  const res = await app.inject({
    method: 'GET',
    url: '/api/me/moderation',
    headers: await authHeaders(userId),
  });
  return res.json();
}

async function decide(app, caseId, payload) {
  return app.inject({
    method: 'POST',
    url: `/api/admin/moderation/cases/${caseId}/decision`,
    headers: await authHeaders(SEED.USER_ADMIN),
    payload,
  });
}

/** Chiude la fase di risposta senza aspettare 3 giorni */
async function endDefense(caseId) {
  await prisma.moderationCase.update({
    where: { id: caseId },
    data: { defenseDueAt: new Date(Date.now() - 1000) },
  });
}

describe('Segnalazione di una libreria', () => {
  it('apre un caso: la libreria vede motivi e note, non chi ha segnalato', async () => {
    const app = await buildTestApp();
    const res = await report(app, SEED.USER_CHIARA, {
      reason: 'loan_conduct',
      note: 'Non ha restituito il volume dopo due mesi',
    });
    expect(res.statusCode).toBe(201);

    const notif = await prisma.notification.findFirst({
      where: { userId: TARGET, type: 'moderation_report' },
    });
    expect(notif).not.toBeNull();
    expect(notif.actorId).toBeNull();

    const body = await myModeration(app);
    expect(body.cases).toHaveLength(1);
    const c = body.cases[0];
    expect(c.phase).toBe('defense');
    expect(c.reports[0]).toMatchObject({
      reason: 'loan_conduct',
      label: 'Comportamento scorretto nei prestiti',
      note: 'Non ha restituito il volume dopo due mesi',
    });
    expect(JSON.stringify(c)).not.toContain(SEED.USER_CHIARA);
    // Tre giorni per rispondere
    const days = (new Date(c.defenseDueAt) - new Date(c.createdAt)) / 86400000;
    expect(Math.round(days)).toBe(3);
  });

  it('le segnalazioni successive si aggiungono al caso aperto; la stessa persona una volta sola', async () => {
    const app = await buildTestApp();
    expect((await report(app, SEED.USER_CHIARA)).statusCode).toBe(201);
    const second = await report(app, SEED.USER_ANNA, { reason: 'offensive' });
    expect(second.statusCode).toBe(201);
    const again = await report(app, SEED.USER_CHIARA, { reason: 'offensive' });
    expect(again.statusCode).toBe(409);
    expect(again.json().error.code).toBe('ALREADY_REPORTED');

    const cases = await prisma.moderationCase.findMany({ where: { targetId: TARGET } });
    expect(cases).toHaveLength(1);
    // La libreria e' avvisata una volta, all'apertura del caso
    const notifs = await prisma.notification.count({
      where: { userId: TARGET, type: 'moderation_report' },
    });
    expect(notifs).toBe(1);
    const body = await myModeration(app);
    expect(body.cases[0].reasons.map((r) => r.reason).sort()).toEqual(['offensive', 'spam']);
  });

  it('rifiuta la propria libreria, un amministratore e «Altro» senza nota', async () => {
    const app = await buildTestApp();
    expect((await report(app, TARGET)).json().error.code).toBe('SELF_REPORT');
    expect((await report(app, SEED.USER_CHIARA, undefined, SEED.USER_ADMIN)).statusCode).toBe(404);
    const other = await report(app, SEED.USER_CHIARA, { reason: 'other' });
    expect(other.statusCode).toBe(400);
    expect(other.json().error.code).toBe('NOTE_REQUIRED');
    const anon = await app.inject({
      method: 'POST',
      url: `/api/users/${TARGET}/report`,
      payload: { reason: 'spam' },
    });
    expect(anon.statusCode).toBe(401);
  });

  it("dopo la chiusura, chi ha segnalato non puo' risegnalare per 30 giorni; un altro si", async () => {
    const app = await buildTestApp();
    const caseId = (await report(app, SEED.USER_CHIARA)).json().caseId;
    await endDefense(caseId);
    expect((await decide(app, caseId, { outcome: 'dismiss' })).statusCode).toBe(200);

    const again = await report(app, SEED.USER_CHIARA);
    expect(again.statusCode).toBe(409);
    expect(again.json().error.code).toBe('REPORT_COOLDOWN');
    const fresh = await report(app, SEED.USER_ANNA);
    expect(fresh.statusCode).toBe(201);
    expect(fresh.json().caseId).not.toBe(caseId);
  });
});

describe('Risposta della libreria', () => {
  it('una volta sola, poi il caso passa alla decisione', async () => {
    const app = await buildTestApp();
    const caseId = (await report(app, SEED.USER_CHIARA)).json().caseId;
    const headers = await authHeaders(TARGET);
    const url = `/api/me/moderation/cases/${caseId}/defense`;

    const early = await decide(app, caseId, { outcome: 'dismiss' });
    expect(early.statusCode).toBe(409);
    expect(early.json().error.code).toBe('DEFENSE_OPEN');

    const res = await app.inject({
      method: 'POST',
      url,
      headers,
      payload: { text: 'Il volume è stato restituito, ecco i dettagli.' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().phase).toBe('review');
    const twice = await app.inject({
      method: 'POST',
      url,
      headers,
      payload: { text: 'Aggiungo un altro dettaglio importante.' },
    });
    expect(twice.statusCode).toBe(409);
    expect(twice.json().error.code).toBe('DEFENSE_CLOSED');
  });

  it("allo scadere dei 3 giorni non si risponde piu'; solo la libreria segnalata puo' rispondere", async () => {
    const app = await buildTestApp();
    const caseId = (await report(app, SEED.USER_CHIARA)).json().caseId;
    const other = await app.inject({
      method: 'POST',
      url: `/api/me/moderation/cases/${caseId}/defense`,
      headers: await authHeaders(SEED.USER_ANNA),
      payload: { text: 'Non sono io la libreria segnalata.' },
    });
    expect(other.statusCode).toBe(404);

    await endDefense(caseId);
    const late = await app.inject({
      method: 'POST',
      url: `/api/me/moderation/cases/${caseId}/defense`,
      headers: await authHeaders(TARGET),
      payload: { text: 'Rispondo in ritardo, scusate.' },
    });
    expect(late.statusCode).toBe(409);
    expect((await myModeration(app)).cases[0].phase).toBe('review');
  });
});

describe("Decisione dell'amministratore", () => {
  it('avvertimento: motivazione obbligatoria, scadenza a 12 mesi, esito a libreria e segnalanti', async () => {
    const app = await buildTestApp();
    const caseId = (await report(app, SEED.USER_CHIARA)).json().caseId;
    await report(app, SEED.USER_ANNA, { reason: 'offensive' });
    await endDefense(caseId);

    const noNote = await decide(app, caseId, { outcome: 'warn' });
    expect(noNote.statusCode).toBe(400);
    expect(noNote.json().error.code).toBe('NOTE_REQUIRED');

    const res = await decide(app, caseId, {
      outcome: 'warn',
      note: 'Annunci ripetuti fuori tema nella libreria.',
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe('warned');
    expect(body.targetActiveWarnings).toBe(1);
    const months =
      (new Date(body.warning.expiresAt) - new Date(body.warning.createdAt)) / (30.44 * 86400000);
    expect(Math.round(months)).toBe(12);

    const toTarget = await prisma.notification.count({
      where: { userId: TARGET, type: 'moderation_warning' },
    });
    const toReporters = await prisma.notification.findMany({
      where: { type: 'moderation_outcome' },
      select: { userId: true, actorId: true },
    });
    expect(toTarget).toBe(1);
    expect(toReporters.map((n) => n.userId).sort()).toEqual(
      [SEED.USER_ANNA, SEED.USER_CHIARA].sort()
    );
    expect(toReporters.every((n) => n.actorId === TARGET)).toBe(true);

    const mine = await myModeration(app);
    expect(mine.activeWarnings).toHaveLength(1);
    expect(mine.cases[0]).toMatchObject({
      status: 'warned',
      decisionNote: 'Annunci ripetuti fuori tema nella libreria.',
    });

    const again = await decide(app, caseId, { outcome: 'dismiss' });
    expect(again.statusCode).toBe(409);
    expect(
      await prisma.adminAuditLog.count({
        where: { action: 'moderation.decide', targetId: TARGET },
      })
    ).toBe(1);
  });

  it("l'amministratore vede chi ha segnalato; gli altri utenti no", async () => {
    const app = await buildTestApp();
    const caseId = (await report(app, SEED.USER_CHIARA)).json().caseId;

    const list = await app.inject({
      method: 'GET',
      url: '/api/admin/moderation/cases?state=defense',
      headers: await authHeaders(SEED.USER_ADMIN),
    });
    expect(list.statusCode).toBe(200);
    expect(list.json().data[0]).toMatchObject({ id: caseId, reportsCount: 1 });
    expect(list.json().counts.defense).toBe(1);

    const detail = await app.inject({
      method: 'GET',
      url: `/api/admin/moderation/cases/${caseId}`,
      headers: await authHeaders(SEED.USER_ADMIN),
    });
    expect(detail.json().reports[0].reporter.id).toBe(SEED.USER_CHIARA);

    const forbidden = await app.inject({
      method: 'GET',
      url: `/api/admin/moderation/cases/${caseId}`,
      headers: await authHeaders(SEED.USER_ANNA),
    });
    expect(forbidden.statusCode).toBe(403);
  });

  it('gli avvertimenti scaduti o annullati non contano', async () => {
    const app = await buildTestApp();
    const caseId = (await report(app, SEED.USER_CHIARA)).json().caseId;
    await endDefense(caseId);
    await decide(app, caseId, { outcome: 'warn', note: 'Motivazione di prova abbastanza lunga.' });
    await prisma.userWarning.updateMany({
      where: { userId: TARGET },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect((await myModeration(app)).activeWarnings).toHaveLength(0);
  });
});

describe('Esportazione dei dati', () => {
  it('contiene segnalazioni fatte, casi sulla propria libreria e avvertimenti', async () => {
    const app = await buildTestApp();
    const caseId = (
      await report(app, SEED.USER_CHIARA, { reason: 'spam', note: 'Pubblicità' })
    ).json().caseId;
    await endDefense(caseId);
    await decide(app, caseId, { outcome: 'warn', note: 'Motivazione di prova abbastanza lunga.' });

    const mine = await app.inject({
      method: 'GET',
      url: '/api/me/export',
      headers: await authHeaders(SEED.USER_CHIARA),
    });
    expect(mine.json().moderation.reportsFiled[0]).toMatchObject({
      reason: 'spam',
      targetId: TARGET,
    });
    const theirs = await app.inject({
      method: 'GET',
      url: '/api/me/export',
      headers: await authHeaders(TARGET),
    });
    const mod = theirs.json().moderation;
    expect(mod.casesOnMyLibrary[0].reports[0]).not.toHaveProperty('reporterId');
    expect(mod.warnings).toHaveLength(1);
  });
});
