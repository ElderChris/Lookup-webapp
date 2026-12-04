// =============================================================================
// tests/routes/catalogDownload.test.js — Catalogo scaricabile e download (voce 7)
// =============================================================================

import { describe, it, expect, afterAll, beforeEach } from 'vitest';
import { buildTestApp, authHeaders, createTestPrisma, SEED } from '../helpers.mjs';
import { csvField } from '../../src/routes/libraryCatalog.js';

const prisma = createTestPrisma();

beforeEach(async () => {
  await prisma.catalogDownloadDay.deleteMany({});
  const app = await buildTestApp();
  await app.redis.flushdb();
});

afterAll(async () => {
  await prisma.catalogDownloadDay.deleteMany({});
  await prisma.$disconnect();
});

const downloads = async (ownerId, format) =>
  (
    await prisma.catalogDownloadDay.aggregate({
      where: { ownerId, ...(format ? { format } : {}) },
      _sum: { count: true },
    })
  )._sum.count || 0;

describe('csvField', () => {
  it('mette tra virgolette i campi con separatore, virgolette o a capo', () => {
    expect(csvField('Il Gattopardo')).toBe('Il Gattopardo');
    expect(csvField('Uno; due')).toBe('"Uno; due"');
    expect(csvField('Il "nome"')).toBe('"Il ""nome"""');
    expect(csvField('riga\nnuova')).toBe('"riga\nnuova"');
    expect(csvField(null)).toBe('');
    expect(csvField(1958)).toBe('1958');
  });

  it('neutralizza le formule per i fogli di calcolo', () => {
    expect(csvField('=HYPERLINK("http://x")')).toBe('"\'=HYPERLINK(""http://x"")"');
    expect(csvField('+39 081')).toBe("'+39 081");
    expect(csvField('-3')).toBe("'-3");
    expect(csvField('@somma')).toBe("'@somma");
  });
});

describe('GET /api/users/:id/catalog.csv', () => {
  it('restituisce il catalogo ordinato per autore, con BOM e separatore ;', async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: 'GET',
      url: `/api/users/${SEED.USER_CHIARA}/catalog.csv`,
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(res.headers['content-disposition']).toMatch(
      /^attachment; filename="catalogo-chiara\.morandi-\d{4}-\d{2}-\d{2}\.csv"$/
    );
    expect(res.body.charCodeAt(0)).toBe(0xfeff);
    const lines = res.body.slice(1).trimEnd().split('\r\n');
    expect(lines[0]).toBe(
      'Titolo;Autore;Anno;Editore;Lingua;ISBN;Pagine;Generi;Stato di conservazione;Disponibilità;Pagina del volume'
    );
    const active = await prisma.book.count({
      where: { ownerId: SEED.USER_CHIARA, status: 'active' },
    });
    expect(lines).toHaveLength(active + 1);
    const authors = lines.slice(1).map((l) => l.split(';')[1]);
    expect(authors).toEqual(
      [...authors].sort((a, b) => a.localeCompare(b, 'it', { sensitivity: 'base' }))
    );
    expect(res.body).toContain('Il Gattopardo;Giuseppe Tomasi di Lampedusa;2013;Feltrinelli');
    expect(res.body).toMatch(/\/book-detail\.html\?id=\d+\r\n/);
  });

  it('conta i download: ospiti ogni volta, utenti una volta al minuto, mai il proprietario', async () => {
    const app = await buildTestApp();
    const url = `/api/users/${SEED.USER_CHIARA}/catalog.csv`;
    await app.inject({ method: 'GET', url });
    await app.inject({ method: 'GET', url });
    expect(await downloads(SEED.USER_CHIARA, 'csv')).toBe(2);

    const marco = await authHeaders(SEED.USER_MARCO);
    await app.inject({ method: 'GET', url, headers: marco });
    await app.inject({ method: 'GET', url, headers: marco });
    expect(await downloads(SEED.USER_CHIARA, 'csv')).toBe(3);

    await app.inject({ method: 'GET', url, headers: await authHeaders(SEED.USER_CHIARA) });
    expect(await downloads(SEED.USER_CHIARA, 'csv')).toBe(3);
  });

  it('404 per un utente che non esiste o non attivo', async () => {
    const app = await buildTestApp();
    expect(
      (await app.inject({ method: 'GET', url: '/api/users/usr_nessuno/catalog.csv' })).statusCode
    ).toBe(404);
    await prisma.user.update({ where: { id: SEED.USER_GIULIA }, data: { status: 'suspended' } });
    try {
      const res = await app.inject({
        method: 'GET',
        url: `/api/users/${SEED.USER_GIULIA}/catalog.csv`,
      });
      expect(res.statusCode).toBe(404);
    } finally {
      await prisma.user.update({ where: { id: SEED.USER_GIULIA }, data: { status: 'active' } });
    }
  });
});

describe('GET /api/users/:id/catalog', () => {
  it('dati della versione da stampare; conta solo con print=1', async () => {
    const app = await buildTestApp();
    const base = `/api/users/${SEED.USER_BIBLIOTECA_SANITA}/catalog`;
    const plain = await app.inject({ method: 'GET', url: base });
    expect(plain.statusCode).toBe(200);
    const body = plain.json();
    expect(body.library.accountType).toBe('organization');
    expect(body.library.organization).toHaveProperty('openingHours');
    expect(body.books.length).toBeGreaterThan(0);
    expect(body.books[0]).toHaveProperty('categories');
    expect(await downloads(SEED.USER_BIBLIOTECA_SANITA)).toBe(0);

    await app.inject({ method: 'GET', url: `${base}?print=true` });
    expect(await downloads(SEED.USER_BIBLIOTECA_SANITA, 'print')).toBe(1);
  });
});

describe('GET /api/me/library-stats', () => {
  it("serve l'accesso; serie giornaliera con visualizzazioni, richieste e download", async () => {
    const app = await buildTestApp();
    expect((await app.inject({ method: 'GET', url: '/api/me/library-stats' })).statusCode).toBe(
      401
    );

    await app.inject({ method: 'GET', url: `/api/users/${SEED.USER_CHIARA}/catalog.csv` });
    await app.inject({ method: 'GET', url: `/api/users/${SEED.USER_CHIARA}/catalog?print=true` });

    const res = await app.inject({
      method: 'GET',
      url: '/api/me/library-stats?days=7',
      headers: await authHeaders(SEED.USER_CHIARA),
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.series).toHaveLength(7);
    const today = body.series.at(-1);
    expect(today).toMatchObject({ downloadsCsv: 1, downloadsPrint: 1, downloads: 2 });
    expect(body.windowTotals.downloads).toBe(2);
    expect(body.allTime.downloads).toBe(2);
    expect(body.allTime).toHaveProperty('views');
    expect(body.allTime).toHaveProperty('loanRequests');
  });
});

describe('download nelle statistiche pubbliche e dell’amministrazione', () => {
  it('overview e global contano i cataloghi scaricati', async () => {
    const app = await buildTestApp();
    await app.inject({ method: 'GET', url: `/api/users/${SEED.USER_MARCO}/catalog.csv` });
    const overview = (await app.inject({ method: 'GET', url: '/api/stats/overview' })).json();
    expect(overview.kpi.totalDownloads).toBe(1);
    expect(overview.activity.at(-1).downloads).toBe(1);
    const global = (await app.inject({ method: 'GET', url: '/api/stats/global' })).json();
    expect(global.totalDownloads).toBe(1);
  });
});
