// =============================================================================
// tests/routes/organizationConversion.test.js
// =============================================================================
// POST /api/me/organization: un account Persona diventa Ente in autonomia,
// senza perdere volumi e follower; bloccato durante un caso di moderazione
// aperto sulla libreria.
// =============================================================================

import { describe, it, expect, afterAll, afterEach, beforeAll } from 'vitest';
import { buildTestApp, authHeaders, createTestPrisma, SEED } from '../helpers.mjs';

const prisma = createTestPrisma();
const ID = SEED.USER_GIULIA;
const FIELDS = {
  accountType: true,
  libraryRole: true,
  displayName: true,
  bio: true,
  city: true,
  lat: true,
  lng: true,
  locationPrecision: true,
  organizationSince: true,
  avatarIcon: true,
};
let before;

const BODY = {
  organization: {
    legalName: 'Biblioteca di Portici APS',
    orgCategory: 'biblioteca_comunita',
    contactPerson: 'Giulia Ferrari',
    website: 'https://example.org/biblioteca',
    publicAddress: 'Via Università 100, Portici',
    openingHours: 'mar-ven 16-19',
  },
  displayName: 'Biblioteca di Portici',
  bio: 'Biblioteca di comunità nata dalla collezione di Giulia.',
  confirmRepresentative: true,
};

async function convert(app, payload = BODY, userId = ID) {
  return app.inject({
    method: 'POST',
    url: '/api/me/organization',
    headers: await authHeaders(userId),
    payload,
  });
}

beforeAll(async () => {
  before = await prisma.user.findUnique({ where: { id: ID }, select: FIELDS });
});
afterEach(async () => {
  await prisma.organizationProfile.deleteMany({ where: { userId: ID } });
  await prisma.user.update({ where: { id: ID }, data: before });
  await prisma.notification.deleteMany({ where: { type: 'account_organization' } });
  await prisma.moderationCase.deleteMany({ where: { targetId: ID } });
});
afterAll(async () => {
  await prisma.$disconnect();
});

describe('POST /api/me/organization', () => {
  it('trasforma la persona in ente: dati, ruolo e volumi', async () => {
    const app = await buildTestApp();
    const books = await prisma.book.count({ where: { ownerId: ID } });
    await prisma.user.update({
      where: { id: ID },
      data: { libraryRole: 'borrower', avatarIcon: 'gatto' },
    });

    const res = await convert(app);
    expect(res.statusCode).toBe(200);
    const me = res.json();
    expect(me.accountType).toBe('organization');
    expect(me.displayName).toBe('Biblioteca di Portici');
    expect(me.organizationProfile.legalName).toBe('Biblioteca di Portici APS');
    expect(me.organizationProfile.orgCategory).toBe('biblioteca_comunita');

    const row = await prisma.user.findUnique({
      where: { id: ID },
      select: { libraryRole: true, organizationSince: true, organizationProfile: true },
    });
    expect(row.libraryRole).toBe('curator');
    // L'icona da persona non vale per un ente: torna l'iniziale
    expect((await prisma.user.findUnique({ where: { id: ID } })).avatarIcon).toBeNull();
    expect(row.organizationSince).toBeInstanceOf(Date);
    expect(row.organizationProfile.representationDeclaredAt).toBeInstanceOf(Date);
    expect(await prisma.book.count({ where: { ownerId: ID } })).toBe(books);

    const notif = await prisma.notification.findFirst({
      where: { userId: ID, type: 'account_organization' },
    });
    expect(notif.message).toContain('Biblioteca di Portici APS');

    // Profilo pubblico con i dati dell'ente
    const pub = (await app.inject({ method: 'GET', url: `/api/users/${ID}` })).json();
    expect(pub.accountType).toBe('organization');
    expect(pub.organizationProfile.publicAddress).toBe('Via Università 100, Portici');
  });

  it('posizione: resta la privacy da persona, o quella scelta per la sede', async () => {
    const app = await buildTestApp();
    expect((await convert(app)).statusCode).toBe(200);
    let row = await prisma.user.findUnique({ where: { id: ID } });
    expect(row.locationPrecision).toBe(2);
    expect(row.publicLat).not.toBe(row.lat);

    await prisma.organizationProfile.deleteMany({ where: { userId: ID } });
    await prisma.user.update({ where: { id: ID }, data: before });
    const sede = { lat: 40.8191, lng: 14.3412 };
    const res = await convert(app, { ...BODY, ...sede, locationPrecision: 3 });
    expect(res.statusCode).toBe(200);
    row = await prisma.user.findUnique({ where: { id: ID } });
    expect(row.locationPrecision).toBe(3);
    expect(row.publicLat).toBe(sede.lat);
    expect(row.publicLng).toBe(sede.lng);
  });

  it('richiede dichiarazione, denominazione e categoria valida', async () => {
    const app = await buildTestApp();
    const { confirmRepresentative: _, ...noConfirm } = BODY;
    const cases = [
      noConfirm,
      { ...BODY, confirmRepresentative: false },
      { ...BODY, organization: { orgCategory: 'scuola' } },
      { ...BODY, organization: { ...BODY.organization, legalName: '   ' } },
      { ...BODY, organization: { ...BODY.organization, orgCategory: 'negozio' } },
      { ...BODY, organization: { ...BODY.organization, website: 'non un indirizzo' } },
      { ...BODY, lat: 40.8 },
    ];
    for (const payload of cases) {
      const res = await convert(app, payload);
      expect(res.statusCode, JSON.stringify(payload)).toBe(400);
    }
    const row = await prisma.user.findUnique({ where: { id: ID }, select: FIELDS });
    expect(row.accountType).toBe('person');
    expect(await prisma.organizationProfile.count({ where: { userId: ID } })).toBe(0);
  });

  it('un ente non si trasforma di nuovo (409) e senza accesso non si entra (401)', async () => {
    const app = await buildTestApp();
    const res = await convert(app, BODY, SEED.USER_BIBLIOTECA_SANITA);
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe('ALREADY_ORGANIZATION');

    expect((await convert(app)).statusCode).toBe(200);
    const again = await convert(app);
    expect(again.statusCode).toBe(409);
    expect(again.json().error.code).toBe('ALREADY_ORGANIZATION');

    const anon = await app.inject({ method: 'POST', url: '/api/me/organization', payload: BODY });
    expect(anon.statusCode).toBe(401);
  });

  it('bloccata durante un caso di moderazione aperto (409)', async () => {
    const app = await buildTestApp();
    await prisma.moderationCase.create({
      data: { targetId: ID, defenseDueAt: new Date(Date.now() + 86_400_000) },
    });
    const res = await convert(app);
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe('MODERATION_CASE_OPEN');
    const row = await prisma.user.findUnique({ where: { id: ID }, select: FIELDS });
    expect(row.accountType).toBe('person');

    // Caso chiuso: si puo'
    await prisma.moderationCase.updateMany({
      where: { targetId: ID },
      data: { status: 'dismissed', decidedAt: new Date() },
    });
    expect((await convert(app)).statusCode).toBe(200);
  });
});
