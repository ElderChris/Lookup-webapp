// =============================================================================
// tests/routes/jury.test.js
// =============================================================================
// Moderazione comunitaria, terzo passo: candidature dei giurati con i
// requisiti, sorteggio di 5 giurati non coinvolti, voto a maggioranza (3 su
// 5), voto scaduto all'amministrazione, affidabilita' dei giurati, chiusura
// dei prestiti in corso con un account bloccato.
// =============================================================================

import { describe, it, expect, afterAll, afterEach } from 'vitest';
import {
  buildTestApp,
  authHeaders,
  createTestPrisma,
  createReturnedLoan,
  SEED,
} from '../helpers.mjs';
import { advancePendingCases } from '../../src/lib/moderationFlow.js';

const prisma = createTestPrisma();
const ctx = { prisma, log: { info() {}, warn() {}, error() {}, debug() {} } };

const TARGET = SEED.USER_LETTORI_ERRANTI;
const REPORTER = SEED.USER_ROBERTO;
const JURORS = [
  SEED.USER_CHIARA,
  SEED.USER_MARCO,
  SEED.USER_ANNA,
  SEED.USER_LUCA,
  SEED.USER_GIULIA,
];

afterAll(async () => {
  await prisma.$disconnect();
});

afterEach(async () => {
  await prisma.caseJuror.deleteMany();
  await prisma.juror.deleteMany();
  await prisma.userWarning.deleteMany();
  await prisma.libraryReport.deleteMany();
  await prisma.moderationCase.deleteMany();
  await prisma.follow.deleteMany({ where: { followedId: TARGET } });
  await prisma.notification.deleteMany({
    where: {
      OR: [
        { type: { startsWith: 'moderation_' } },
        { type: { startsWith: 'jury_' } },
        { type: { in: ['loan_cancelled', 'loan_party_blocked', 'book_available'] } },
      ],
    },
  });
  await prisma.loanMessage.deleteMany();
  await prisma.loanRequest.deleteMany();
  await prisma.user.updateMany({
    where: { status: 'banned' },
    data: { status: 'active', bannedAt: null, deletionDueAt: null },
  });
  await prisma.adminAuditLog.deleteMany({
    where: { action: { in: ['moderation.decide', 'moderation.appeal', 'juror.update'] } },
  });
});

/** Un prestito concluso per ciascun utente: requisito del giurato */
async function giveCompletedLoans(userIds) {
  const book = await prisma.book.findFirst({ where: { ownerId: SEED.USER_ROBERTO } });
  for (const id of userIds) {
    await createReturnedLoan(prisma, {
      requesterId: id,
      lenderId: SEED.USER_ROBERTO,
      bookId: book.id,
    });
  }
}

/** Giurati gia' approvati (senza passare dalla candidatura) */
async function activeJurors(userIds) {
  await giveCompletedLoans(userIds);
  await prisma.juror.createMany({
    data: userIds.map((userId) => ({ userId, status: 'active', motivation: 'Test' })),
  });
}

/** Segnalazione con la difesa gia' finita; ritorna l'id del caso */
async function openCase(app) {
  const res = await app.inject({
    method: 'POST',
    url: `/api/users/${TARGET}/report`,
    headers: await authHeaders(REPORTER),
    payload: { reason: 'misleading', note: 'Annunci di volumi che non esistono.' },
  });
  const caseId = res.json().caseId;
  await prisma.moderationCase.update({
    where: { id: caseId },
    data: { defenseDueAt: new Date(Date.now() - 1000) },
  });
  return caseId;
}

async function vote(app, userId, caseId, v) {
  return app.inject({
    method: 'POST',
    url: `/api/me/jury/cases/${caseId}/vote`,
    headers: await authHeaders(userId),
    payload: { vote: v, comment: 'Ho letto segnalazioni e risposta.' },
  });
}

describe('Candidature dei giurati', () => {
  it("servono i requisiti; poi la candidatura attende l'amministratore", async () => {
    const app = await buildTestApp();
    const headers = await authHeaders(SEED.USER_ANNA);
    const motivation = 'Uso Lookup da tempo e vorrei aiutare la comunità.';

    const missing = await app.inject({ method: 'GET', url: '/api/me/jury', headers });
    expect(missing.json().eligibility.ok).toBe(false);
    expect(missing.json().eligibility.missing.join(' ')).toContain('prestito concluso');
    const refused = await app.inject({
      method: 'POST',
      url: '/api/me/jury/apply',
      headers,
      payload: { motivation },
    });
    expect(refused.statusCode).toBe(403);

    await giveCompletedLoans([SEED.USER_ANNA]);
    const applied = await app.inject({
      method: 'POST',
      url: '/api/me/jury/apply',
      headers,
      payload: { motivation },
    });
    expect(applied.statusCode).toBe(200);
    expect(applied.json().status).toBe('candidate');
    const again = await app.inject({
      method: 'POST',
      url: '/api/me/jury/apply',
      headers,
      payload: { motivation },
    });
    expect(again.json().error.code).toBe('ALREADY_APPLIED');

    const admin = await authHeaders(SEED.USER_ADMIN);
    const list = await app.inject({ method: 'GET', url: '/api/admin/jurors', headers: admin });
    expect(list.json().data[0]).toMatchObject({ user: { id: SEED.USER_ANNA } });
    const ok = await app.inject({
      method: 'POST',
      url: `/api/admin/jurors/${SEED.USER_ANNA}/decision`,
      headers: admin,
      payload: { approve: true },
    });
    expect(ok.json().status).toBe('active');
    expect(
      await prisma.notification.count({ where: { userId: SEED.USER_ANNA, type: 'jury_status' } })
    ).toBe(1);
  });
});

describe('Sorteggio e voto', () => {
  it('estrae 5 giurati non coinvolti; con 3 voti decide la giuria', async () => {
    const app = await buildTestApp();
    await activeJurors([...JURORS, SEED.USER_BIBLIOTECA_SANITA]);
    // Chi segue la libreria segnalata non puo' essere estratto
    await prisma.follow.create({
      data: { followerId: SEED.USER_BIBLIOTECA_SANITA, followedId: TARGET },
    });
    const caseId = await openCase(app);
    await advancePendingCases(ctx);

    const seats = await prisma.caseJuror.findMany({ where: { caseId } });
    expect(seats.map((s) => s.jurorId).sort()).toEqual([...JURORS].sort());
    const c = await prisma.moderationCase.findUnique({ where: { id: caseId } });
    expect(c.reviewMode).toBe('jury');
    expect(Math.round((c.votingDueAt - c.juryDrawnAt) / 86400000)).toBe(7);
    expect(await prisma.notification.count({ where: { type: 'jury_case' } })).toBe(5);

    // Il giurato vede motivi e note, non chi ha segnalato
    const mine = await app.inject({
      method: 'GET',
      url: '/api/me/jury',
      headers: await authHeaders(SEED.USER_CHIARA),
    });
    const seen = mine.json().cases[0];
    expect(seen).toMatchObject({ id: caseId, phase: 'voting', myVote: null });
    expect(JSON.stringify(seen)).not.toContain(REPORTER);

    // L'amministratore non decide mentre vota la giuria
    const early = await app.inject({
      method: 'POST',
      url: `/api/admin/moderation/cases/${caseId}/decision`,
      headers: await authHeaders(SEED.USER_ADMIN),
      payload: { outcome: 'dismiss' },
    });
    expect(early.json().error.code).toBe('JURY_VOTING');

    expect((await vote(app, JURORS[0], caseId, 'warn')).json().closed).toBe(false);
    expect((await vote(app, JURORS[0], caseId, 'warn')).json().error.code).toBe('ALREADY_VOTED');
    await vote(app, JURORS[1], caseId, 'dismiss');
    await vote(app, JURORS[2], caseId, 'warn');
    const third = await vote(app, JURORS[3], caseId, 'warn');
    expect(third.json()).toMatchObject({ closed: true, outcome: 'warned' });

    const closed = await prisma.moderationCase.findUnique({ where: { id: caseId } });
    expect(closed).toMatchObject({ status: 'warned', decidedBy: 'jury' });
    expect(closed.decisionNote).toContain('3 giurati su 5');
    expect(await prisma.userWarning.count({ where: { userId: TARGET } })).toBe(1);
    expect((await vote(app, JURORS[4], caseId, 'dismiss')).json().error.code).toBe('VOTING_CLOSED');
    // Chi non e' nella giuria non vota
    expect((await vote(app, SEED.USER_ADMIN, caseId, 'warn')).statusCode).toBe(404);
  });

  it("con meno di 5 giurati disponibili decide l'amministratore", async () => {
    const app = await buildTestApp();
    await activeJurors(JURORS.slice(0, 3));
    const caseId = await openCase(app);
    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/moderation/cases/${caseId}/decision`,
      headers: await authHeaders(SEED.USER_ADMIN),
      payload: { outcome: 'dismiss' },
    });
    expect(res.statusCode).toBe(200);
    const c = await prisma.moderationCase.findUnique({ where: { id: caseId } });
    expect(c).toMatchObject({ adminReason: 'no_jurors', decidedBy: 'admin', status: 'dismissed' });
  });

  it("voto scaduto senza maggioranza: decide l'amministratore, chi non ha votato conta", async () => {
    const app = await buildTestApp();
    await activeJurors(JURORS);
    const caseId = await openCase(app);
    await advancePendingCases(ctx);
    await vote(app, JURORS[0], caseId, 'warn');
    await vote(app, JURORS[1], caseId, 'dismiss');
    await prisma.moderationCase.update({
      where: { id: caseId },
      data: { votingDueAt: new Date(Date.now() - 1000) },
    });
    await advancePendingCases(ctx);
    const c = await prisma.moderationCase.findUnique({ where: { id: caseId } });
    expect(c).toMatchObject({ reviewMode: 'admin', adminReason: 'no_majority', status: 'open' });
    expect(await prisma.caseJuror.count({ where: { caseId, expiredAt: { not: null } } })).toBe(3);
  });
});

describe("Affidabilita' dei giurati", () => {
  it('3 casi scaduti sugli ultimi 10: ruolo revocato', async () => {
    const app = await buildTestApp();
    await activeJurors(JURORS);
    // Due casi gia' scaduti per Chiara
    for (let i = 0; i < 2; i++) {
      const old = await prisma.moderationCase.create({
        data: {
          targetId: SEED.USER_CENTRO_MEZZOGIORNO,
          status: 'dismissed',
          defenseDueAt: new Date(),
          decidedAt: new Date(),
        },
      });
      await prisma.caseJuror.create({
        data: { caseId: old.id, jurorId: SEED.USER_CHIARA, expiredAt: new Date() },
      });
    }
    const caseId = await openCase(app);
    await advancePendingCases(ctx);
    await prisma.moderationCase.update({
      where: { id: caseId },
      data: { votingDueAt: new Date(Date.now() - 1000) },
    });
    await advancePendingCases(ctx);
    const juror = await prisma.juror.findUnique({ where: { userId: SEED.USER_CHIARA } });
    expect(juror).toMatchObject({ status: 'revoked', decidedBy: 'system' });
    expect(
      await prisma.notification.count({ where: { userId: SEED.USER_CHIARA, type: 'jury_status' } })
    ).toBe(1);
  });

  it('2 avvertimenti votati e annullati in ricorso in un anno: ruolo revocato', async () => {
    const app = await buildTestApp();
    await activeJurors(JURORS);
    // Un verdetto di Marco gia' annullato in passato
    const old = await prisma.moderationCase.create({
      data: {
        targetId: SEED.USER_CENTRO_MEZZOGIORNO,
        status: 'warned',
        decidedBy: 'jury',
        defenseDueAt: new Date(),
        decidedAt: new Date(),
      },
    });
    await prisma.caseJuror.create({
      data: { caseId: old.id, jurorId: SEED.USER_MARCO, vote: 'warn', votedAt: new Date() },
    });
    await prisma.userWarning.create({
      data: {
        userId: SEED.USER_CENTRO_MEZZOGIORNO,
        caseId: old.id,
        expiresAt: new Date(Date.now() + 86400000),
        revokedAt: new Date(),
        appealAt: new Date(),
        appealDecidedAt: new Date(),
        appealOutcome: 'annulled',
      },
    });
    // Nuovo caso deciso dalla giuria, poi annullato in ricorso
    const caseId = await openCase(app);
    await advancePendingCases(ctx);
    for (const j of JURORS.slice(0, 3)) await vote(app, j, caseId, 'warn');
    const w = await prisma.userWarning.findFirst({ where: { caseId } });
    await app.inject({
      method: 'POST',
      url: `/api/me/moderation/warnings/${w.id}/appeal`,
      headers: await authHeaders(TARGET),
      payload: { text: 'I volumi esistono, ecco le foto.' },
    });
    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/moderation/warnings/${w.id}/appeal-decision`,
      headers: await authHeaders(SEED.USER_ADMIN),
      payload: { outcome: 'annulled', note: 'Le foto mostrano che i volumi esistono.' },
    });
    expect(res.statusCode).toBe(200);
    expect((await prisma.juror.findUnique({ where: { userId: SEED.USER_MARCO } })).status).toBe(
      'revoked'
    );
    // Chi aveva un solo verdetto annullato resta giurato
    expect((await prisma.juror.findUnique({ where: { userId: SEED.USER_CHIARA } })).status).toBe(
      'active'
    );
  });
});

describe('Prestito in corso con un account bloccato', () => {
  it('chi resta chiude il prestito; il proprietario ritrova il volume disponibile', async () => {
    const app = await buildTestApp();
    const book = await prisma.book.findFirst({ where: { ownerId: SEED.USER_CHIARA } });
    await prisma.book.update({ where: { id: book.id }, data: { available: false } });
    const loan = await prisma.loanRequest.create({
      data: {
        bookId: book.id,
        requesterId: SEED.USER_ANNA,
        lenderId: SEED.USER_CHIARA,
        status: 'borrowed',
        borrowedAt: new Date(),
      },
    });
    const headers = await authHeaders(SEED.USER_CHIARA);
    const url = `/api/loans/${loan.id}/close-blocked`;

    const notBanned = await app.inject({
      method: 'POST',
      url,
      headers,
      payload: { returned: true },
    });
    expect(notBanned.json().error.code).toBe('OTHER_PARTY_ACTIVE');

    await prisma.user.update({ where: { id: SEED.USER_ANNA }, data: { status: 'banned' } });
    const list = await app.inject({ method: 'GET', url: `/api/loans/${loan.id}`, headers });
    expect(list.json().requester.blocked).toBe(true);

    const res = await app.inject({ method: 'POST', url, headers, payload: { returned: true } });
    expect(res.statusCode).toBe(200);
    expect(res.json().status).toBe('returned');
    expect((await prisma.book.findUnique({ where: { id: book.id } })).available).toBe(true);
    const twice = await app.inject({ method: 'POST', url, headers, payload: { returned: false } });
    expect(twice.statusCode).toBe(409);
  });

  it('non restituito: il prestito si chiude e il volume resta non disponibile', async () => {
    const app = await buildTestApp();
    const book = await prisma.book.findFirst({ where: { ownerId: SEED.USER_MARCO } });
    await prisma.book.update({ where: { id: book.id }, data: { available: false } });
    const loan = await prisma.loanRequest.create({
      data: {
        bookId: book.id,
        requesterId: SEED.USER_LUCA,
        lenderId: SEED.USER_MARCO,
        status: 'returning',
        borrowedAt: new Date(),
        returningAt: new Date(),
      },
    });
    await prisma.user.update({ where: { id: SEED.USER_LUCA }, data: { status: 'banned' } });
    const res = await app.inject({
      method: 'POST',
      url: `/api/loans/${loan.id}/close-blocked`,
      headers: await authHeaders(SEED.USER_MARCO),
      payload: { returned: false },
    });
    expect(res.json()).toMatchObject({ status: 'closed' });
    expect(res.json().timestamps.closed).toBeTruthy();
    expect((await prisma.book.findUnique({ where: { id: book.id } })).available).toBe(false);
    await prisma.book.update({ where: { id: book.id }, data: { available: true } });
  });
});
