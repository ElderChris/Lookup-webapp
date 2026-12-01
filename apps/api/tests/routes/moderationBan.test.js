// =============================================================================
// tests/routes/moderationBan.test.js
// =============================================================================
// Moderazione comunitaria, secondo passo: ricorso contro un avvertimento,
// blocco al terzo avvertimento in corso, pagina dell'account bloccato (link
// personale), sblocco, eliminazione dopo 30 giorni e blocco della reiscrizione.
// =============================================================================

import { createHash } from 'node:crypto';
import { describe, it, expect, afterAll, afterEach } from 'vitest';
import { buildTestApp, authHeaders, createTestPrisma, SEED } from '../helpers.mjs';
import { clearAuthCache } from '../authTestHelpers.mjs';
import { BANNED_ACCESS_PREFIX, deleteExpiredBans, emailHash } from '../../src/lib/accountBan.js';

const prisma = createTestPrisma();
const TARGET = SEED.USER_ROBERTO;
const PASSWORD = 'Lookup2026!';
const logger = { info() {}, warn() {}, error() {}, debug() {} };

afterAll(async () => {
  await prisma.$disconnect();
});

afterEach(async () => {
  await prisma.userWarning.deleteMany();
  await prisma.libraryReport.deleteMany();
  await prisma.moderationCase.deleteMany();
  await prisma.notification.deleteMany({
    where: { type: { in: ['moderation_appeal', 'loan_cancelled', 'loan_party_blocked'] } },
  });
  await prisma.notification.deleteMany({ where: { type: { startsWith: 'moderation_' } } });
  await prisma.loanMessage.deleteMany();
  await prisma.loanRequest.deleteMany();
  await prisma.verification.deleteMany({
    where: { identifier: { startsWith: BANNED_ACCESS_PREFIX } },
  });
  await prisma.user.update({
    where: { id: TARGET },
    data: { status: 'active', bannedAt: null, deletionDueAt: null },
  });
  await prisma.adminAuditLog.deleteMany({
    where: { action: { in: ['moderation.decide', 'moderation.appeal', 'user.update'] } },
  });
  clearAuthCache(await buildTestApp(), TARGET);
});

/** Caso deciso con avvertimento, creato direttamente (createdAt indietro di `daysAgo`) */
async function warningFor(userId, daysAgo = 0) {
  const at = new Date(Date.now() - daysAgo * 86400000);
  const c = await prisma.moderationCase.create({
    data: {
      targetId: userId,
      status: 'warned',
      defenseDueAt: at,
      decidedAt: at,
      decidedBy: 'admin',
      decisionNote: 'Motivazione di prova abbastanza lunga.',
      createdAt: at,
    },
  });
  const expires = new Date(at);
  expires.setMonth(expires.getMonth() + 12);
  return prisma.userWarning.create({
    data: { userId, caseId: c.id, createdAt: at, expiresAt: expires },
  });
}

/** Terzo avvertimento dato dall'amministratore su una segnalazione vera */
async function thirdWarningByAdmin(app) {
  await warningFor(TARGET, 40);
  await warningFor(TARGET, 20);
  const rep = await app.inject({
    method: 'POST',
    url: `/api/users/${TARGET}/report`,
    headers: await authHeaders(SEED.USER_CHIARA),
    payload: { reason: 'spam' },
  });
  const caseId = rep.json().caseId;
  await prisma.moderationCase.update({
    where: { id: caseId },
    data: { defenseDueAt: new Date(Date.now() - 1000) },
  });
  return app.inject({
    method: 'POST',
    url: `/api/admin/moderation/cases/${caseId}/decision`,
    headers: await authHeaders(SEED.USER_ADMIN),
    payload: { outcome: 'warn', note: 'Terzo avvertimento per spam ripetuto.' },
  });
}

async function appealDecision(app, warningId, outcome) {
  return app.inject({
    method: 'POST',
    url: `/api/admin/moderation/warnings/${warningId}/appeal-decision`,
    headers: await authHeaders(SEED.USER_ADMIN),
    payload: { outcome, note: 'Motivazione della decisione sul riesame.' },
  });
}

/** Token di accesso dell'account bloccato, come lo crea banUser */
async function accessToken(userId) {
  const token = 'ab'.repeat(32);
  await prisma.verification.create({
    data: {
      id: `test-${Date.now()}`,
      identifier: BANNED_ACCESS_PREFIX + createHash('sha256').update(token).digest('hex'),
      value: userId,
      expiresAt: new Date(Date.now() + 86400000),
    },
  });
  return token;
}

describe('Ricorso contro un avvertimento', () => {
  it("una volta, entro 14 giorni; l'amministratore annulla e l'avvertimento non conta piu'", async () => {
    const app = await buildTestApp();
    const w = await warningFor(TARGET);
    const headers = await authHeaders(TARGET);
    const url = `/api/me/moderation/warnings/${w.id}/appeal`;

    const mine = await app.inject({ method: 'GET', url: '/api/me/moderation', headers });
    expect(mine.json().activeWarnings[0].canAppeal).toBe(true);

    const res = await app.inject({
      method: 'POST',
      url,
      headers,
      payload: { text: 'Non ho mai pubblicato pubblicità, verificate.' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().canAppeal).toBe(false);
    const twice = await app.inject({
      method: 'POST',
      url,
      headers,
      payload: { text: 'Lo chiedo di nuovo, per favore.' },
    });
    expect(twice.json().error.code).toBe('ALREADY_APPEALED');

    const list = await app.inject({
      method: 'GET',
      url: '/api/admin/moderation/appeals',
      headers: await authHeaders(SEED.USER_ADMIN),
    });
    expect(list.json().data.map((a) => a.id)).toContain(w.id);

    const decided = await appealDecision(app, w.id, 'annulled');
    expect(decided.statusCode).toBe(200);
    expect(decided.json()).toMatchObject({ revoked: true, unbanned: false });
    const after = await app.inject({ method: 'GET', url: '/api/me/moderation', headers });
    expect(after.json().activeWarnings).toHaveLength(0);
    expect(
      await prisma.notification.count({ where: { userId: TARGET, type: 'moderation_appeal' } })
    ).toBe(1);
    expect((await appealDecision(app, w.id, 'upheld')).statusCode).toBe(409);
  });

  it("dopo 14 giorni non si puo' piu' chiedere; solo il proprio avvertimento", async () => {
    const app = await buildTestApp();
    const old = await warningFor(TARGET, 15);
    const late = await app.inject({
      method: 'POST',
      url: `/api/me/moderation/warnings/${old.id}/appeal`,
      headers: await authHeaders(TARGET),
      payload: { text: 'Chiedo il riesame in ritardo.' },
    });
    expect(late.json().error.code).toBe('APPEAL_CLOSED');
    const other = await app.inject({
      method: 'POST',
      url: `/api/me/moderation/warnings/${old.id}/appeal`,
      headers: await authHeaders(SEED.USER_ANNA),
      payload: { text: 'Non è il mio avvertimento.' },
    });
    expect(other.statusCode).toBe(404);
  });
});

describe('Blocco al terzo avvertimento in corso', () => {
  it("blocca account, sessioni e richieste di prestito; avvisa l'altra persona", async () => {
    const app = await buildTestApp();
    const book = await prisma.book.findFirst({ where: { ownerId: TARGET } });
    const loan = await prisma.loanRequest.create({
      data: { bookId: book.id, requesterId: SEED.USER_CHIARA, lenderId: TARGET },
    });
    await authHeaders(TARGET); // una sessione aperta

    const res = await thirdWarningByAdmin(app);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ targetActiveWarnings: 3, targetBanned: true });

    const user = await prisma.user.findUnique({ where: { id: TARGET } });
    expect(user.status).toBe('banned');
    const days = (user.deletionDueAt - user.bannedAt) / 86400000;
    expect(Math.round(days)).toBe(30);
    expect(await prisma.session.count({ where: { userId: TARGET } })).toBe(0);
    expect((await prisma.loanRequest.findUnique({ where: { id: loan.id } })).status).toBe(
      'cancelled'
    );
    expect(
      await prisma.notification.count({
        where: { userId: SEED.USER_CHIARA, type: 'loan_cancelled', loanId: loan.id },
      })
    ).toBe(1);
    expect(
      await prisma.verification.count({
        where: { value: TARGET, identifier: { startsWith: BANNED_ACCESS_PREFIX } },
      })
    ).toBe(1);

    // Niente accesso, libreria non visibile
    const signIn = await app.inject({
      method: 'POST',
      url: '/api/auth/sign-in/email',
      payload: { email: 'r.mazzone@mail.it', password: PASSWORD },
    });
    expect(signIn.statusCode).toBe(403);
    expect(signIn.json().code).toBe('ACCOUNT_BANNED');
    const page = await app.inject({ method: 'GET', url: `/api/users/${TARGET}/library` });
    expect(page.statusCode).toBe(404);
  });

  it('il link personale mostra gli avvertimenti, scarica i dati e permette il riesame', async () => {
    const app = await buildTestApp();
    await thirdWarningByAdmin(app);
    const token = await accessToken(TARGET);

    const info = await app.inject({ method: 'GET', url: `/api/account/banned?token=${token}` });
    expect(info.statusCode).toBe(200);
    const warnings = info.json().warnings;
    expect(warnings).toHaveLength(3);
    const last = warnings.find((w) => w.canAppeal);
    expect(last).toBeTruthy();

    const exp = await app.inject({
      method: 'GET',
      url: `/api/account/banned/export?token=${token}`,
    });
    expect(exp.statusCode).toBe(200);
    expect(exp.json().user.status).toBe('banned');
    expect(exp.headers['content-disposition']).toContain('attachment');

    const appeal = await app.inject({
      method: 'POST',
      url: '/api/account/banned/appeal',
      payload: { token, warningId: last.id, text: 'Il terzo avvertimento è un errore.' },
    });
    expect(appeal.statusCode).toBe(200);

    // Riesame accolto: sotto la soglia, l'account si sblocca e il link non vale piu'
    const decided = await appealDecision(app, last.id, 'annulled');
    expect(decided.json()).toMatchObject({ revoked: true, unbanned: true });
    const user = await prisma.user.findUnique({ where: { id: TARGET } });
    expect(user).toMatchObject({ status: 'active', bannedAt: null, deletionDueAt: null });
    const gone = await app.inject({ method: 'GET', url: `/api/account/banned?token=${token}` });
    expect(gone.statusCode).toBe(404);
  });

  it("l'amministratore puo' togliere il blocco dall'elenco utenti", async () => {
    const app = await buildTestApp();
    await thirdWarningByAdmin(app);
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/admin/users/${TARGET}`,
      headers: await authHeaders(SEED.USER_ADMIN),
      payload: { status: 'active' },
    });
    expect(res.statusCode).toBe(200);
    const user = await prisma.user.findUnique({ where: { id: TARGET } });
    expect(user).toMatchObject({ status: 'active', deletionDueAt: null });
  });

  it('un token sconosciuto o malformato non apre nulla', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'GET',
      url: `/api/account/banned?token=${'cd'.repeat(32)}`,
    });
    expect(res.statusCode).toBe(404);
    const bad = await app.inject({ method: 'GET', url: '/api/account/banned?token=x' });
    expect(bad.statusCode).toBe(400);
  });
});

describe('Eliminazione dopo 30 giorni e reiscrizione', () => {
  const email = `bannato.${Date.now()}@example.com`;
  afterAll(async () => {
    await prisma.bannedEmail.deleteMany({ where: { emailHash: emailHash(email) } });
  });

  it("elimina l'account, conserva solo l'impronta e rifiuta una nuova iscrizione", async () => {
    const app = await buildTestApp();
    const id = `usr_ban_${Date.now()}`;
    await prisma.user.create({
      data: {
        id,
        username: `ban.${Date.now()}`,
        email,
        displayName: 'Account bloccato',
        status: 'banned',
        emailVerified: true,
        bannedAt: new Date(Date.now() - 31 * 86400000),
        deletionDueAt: new Date(Date.now() - 86400000),
      },
    });
    expect(await deleteExpiredBans(prisma, logger)).toBe(1);
    expect(await prisma.user.count({ where: { id } })).toBe(0);
    const row = await prisma.bannedEmail.findUnique({ where: { emailHash: emailHash(email) } });
    expect(row).not.toBeNull();
    expect(Math.round((row.expiresAt - row.bannedAt) / (365.25 * 86400000))).toBe(3);

    const cat = await prisma.category.findFirst({ where: { isActive: true } });
    const reg = await app.inject({
      method: 'POST',
      url: '/api/register',
      payload: {
        email: email.toUpperCase(),
        password: 'Password2026!',
        name: 'Di nuovo io',
        username: `ritorno.${Date.now()}`,
        accountType: 'person',
        acceptTerms: true,
        confirmAge: true,
        books: [{ title: 'Prova', author: 'Autore', categoryId: cat.id }],
      },
    });
    expect(reg.statusCode).toBe(403);
    expect(reg.json().error.code).toBe('EMAIL_BLOCKED');
  });
});
