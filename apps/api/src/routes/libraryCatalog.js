// =============================================================================
// src/routes/libraryCatalog.js — Catalogo scaricabile di una libreria
// =============================================================================
// I "download" delle statistiche richieste dal cliente (voce 7 del piano
// delle migliorie): chiunque puo' scaricare il catalogo di una libreria.
//
//   GET /api/users/:id/catalog.csv   file CSV per fogli di calcolo
//   GET /api/users/:id/catalog       stessi dati in JSON; con ?print=1 e' la
//                                    versione da stampare (catalog.html) e
//                                    conta come download
//   GET /api/me/library-stats        andamento della propria libreria:
//                                    visualizzazioni, richieste, download
//
// Conteggio (catalog_download_days): per giorno e formato, anonimo come le
// visualizzazioni dei volumi. Non conta il proprietario; per chi ha fatto
// l'accesso una sola volta al minuto per libreria e formato (Redis).
// =============================================================================

import { getCurrentUserId, requireUserId } from '../lib/authHelpers.js';
import { DEFAULT_WEB_ORIGIN } from '../lib/authLinks.js';

const idParams = {
  type: 'object',
  properties: { id: { type: 'string', minLength: 1, maxLength: 40 } },
  required: ['id'],
};

/**
 * Campo CSV: tra virgolette se serve; i testi che iniziano con = + - @ o un
 * carattere di controllo vengono preceduti da un apostrofo, perche' un
 * foglio di calcolo li leggerebbe come formule (CSV injection).
 */
export function csvField(value) {
  if (value === null || value === undefined) return '';
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const collator = new Intl.Collator('it', { sensitivity: 'base' });

export default async function libraryCatalogRoutes(fastify) {
  const { prisma } = fastify;

  /** Libreria attiva con i volumi pubblicati, o null */
  async function loadCatalog(id) {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        displayName: true,
        accountType: true,
        publicCity: true,
        status: true,
        acceptsLoans: true,
        organizationProfile: {
          select: {
            legalName: true,
            orgCategory: true,
            website: true,
            publicEmail: true,
            publicPhone: true,
            publicAddress: true,
            openingHours: true,
          },
        },
      },
    });
    if (!user || user.status !== 'active') return null;
    const books = await prisma.book.findMany({
      where: { ownerId: id, status: 'active' },
      select: {
        id: true,
        title: true,
        author: true,
        year: true,
        publisher: true,
        language: true,
        isbn: true,
        pages: true,
        condition: true,
        available: true,
        categories: {
          select: { isPrimary: true, category: { select: { name: true } } },
        },
      },
    });
    books.sort(
      (a, b) => collator.compare(a.author, b.author) || collator.compare(a.title, b.title)
    );
    return {
      user,
      books: books.map(({ categories, ...b }) => ({
        ...b,
        // il genere principale per primo
        categories: [...categories]
          .sort((x, y) => Number(y.isPrimary) - Number(x.isPrimary))
          .map((c) => c.category.name),
      })),
    };
  }

  /** Conta un download (vedi intestazione). Errori di Redis: si conta comunque. */
  async function countDownload(request, ownerId, format) {
    const userId = await getCurrentUserId(request);
    if (userId === ownerId) return false;
    if (userId) {
      try {
        const set = await fastify.redis.set(
          `catalog:dl:${ownerId}:${format}:${userId}`,
          '1',
          'EX',
          60,
          'NX'
        );
        if (!set) return false;
      } catch (err) {
        request.log.warn({ err: err.message }, 'redis down: skipping catalog debounce');
      }
    }
    await prisma.$executeRaw`
      INSERT INTO catalog_download_days (owner_id, day, format, count)
      VALUES (${ownerId}, CURRENT_DATE, ${format}, 1)
      ON CONFLICT (owner_id, day, format)
      DO UPDATE SET count = catalog_download_days.count + 1`;
    return true;
  }

  const notFound = (reply) =>
    reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Libreria non trovata' } });

  // ===========================================================================
  // GET /api/users/:id/catalog.csv
  // ===========================================================================
  fastify.get(
    '/api/users/:id/catalog.csv',
    {
      schema: {
        tags: ['Users'],
        summary: 'Catalogo della libreria in CSV (separatore ;, UTF-8)',
        params: idParams,
      },
    },
    async (request, reply) => {
      const catalog = await loadCatalog(request.params.id);
      if (!catalog) return notFound(reply);
      const { user, books } = catalog;
      const header = [
        'Titolo',
        'Autore',
        'Anno',
        'Editore',
        'Lingua',
        'ISBN',
        'Pagine',
        'Generi',
        'Stato di conservazione',
        'Disponibilità',
        'Pagina del volume',
      ];
      const rows = books.map((b) => [
        b.title,
        b.author,
        b.year,
        b.publisher,
        b.language,
        b.isbn,
        b.pages,
        b.categories.join(', '),
        b.condition,
        b.available ? 'disponibile' : 'in prestito',
        new URL(`/book-detail.html?id=${b.id}`, DEFAULT_WEB_ORIGIN).toString(),
      ]);
      // Separatore ";" e BOM: Excel in italiano apre il file con le colonne
      // giuste e gli accenti corretti; righe CRLF come da RFC 4180
      const csv =
        '﻿' + [header, ...rows].map((r) => r.map(csvField).join(';')).join('\r\n') + '\r\n';
      await countDownload(request, user.id, 'csv');
      const day = new Date().toISOString().slice(0, 10);
      return reply
        .header('Content-Type', 'text/csv; charset=utf-8')
        .header(
          'Content-Disposition',
          `attachment; filename="catalogo-${user.username.replace(/[^a-z0-9._-]/gi, '_')}-${day}.csv"`
        )
        .header('Cache-Control', 'no-store')
        .send(csv);
    }
  );

  // ===========================================================================
  // GET /api/users/:id/catalog — JSON (versione da stampare con ?print=1)
  // ===========================================================================
  fastify.get(
    '/api/users/:id/catalog',
    {
      schema: {
        tags: ['Users'],
        summary: 'Catalogo della libreria (dati della versione da stampare)',
        params: idParams,
        querystring: {
          type: 'object',
          properties: { print: { type: 'boolean', default: false } },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const catalog = await loadCatalog(request.params.id);
      if (!catalog) return notFound(reply);
      const { user, books } = catalog;
      if (request.query.print) await countDownload(request, user.id, 'print');
      const org = user.organizationProfile;
      return {
        library: {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          accountType: user.accountType,
          city: user.publicCity,
          acceptsLoans: user.acceptsLoans,
          organization: org || null,
        },
        books,
        generatedAt: new Date().toISOString(),
      };
    }
  );

  // ===========================================================================
  // GET /api/me/library-stats — Andamento della propria libreria
  // ===========================================================================
  fastify.get(
    '/api/me/library-stats',
    {
      schema: {
        tags: ['Stats'],
        summary: 'Visualizzazioni, richieste di prestito e download del catalogo (proprietario)',
        querystring: {
          type: 'object',
          properties: { days: { type: 'integer', minimum: 7, maximum: 90, default: 30 } },
          additionalProperties: false,
        },
      },
    },
    async (request) => {
      const userId = await requireUserId(request);
      const { days } = request.query;
      const to = new Date();
      to.setUTCHours(0, 0, 0, 0);
      const from = new Date(to);
      from.setUTCDate(from.getUTCDate() - (days - 1));

      const q = (sql, ...params) => prisma.$queryRawUnsafe(sql, ...params);
      const [views, requests, downloads, totals] = await Promise.all([
        q(
          `SELECT to_char(v.day, 'YYYY-MM-DD') AS d, SUM(v.count)::int AS cnt
             FROM book_view_days v JOIN books b ON b.id = v.book_id
            WHERE b.owner_id = $1 AND v.day >= $2::date GROUP BY d`,
          userId,
          from
        ),
        q(
          `SELECT to_char(DATE_TRUNC('day', requested_at), 'YYYY-MM-DD') AS d, COUNT(*)::int AS cnt
             FROM loan_requests WHERE lender_id = $1 AND requested_at >= $2 GROUP BY d`,
          userId,
          from
        ),
        q(
          `SELECT to_char(day, 'YYYY-MM-DD') AS d, format, SUM(count)::int AS cnt
             FROM catalog_download_days WHERE owner_id = $1 AND day >= $2::date
            GROUP BY d, format`,
          userId,
          from
        ),
        q(
          `SELECT
             (SELECT COALESCE(SUM(view_count), 0) FROM books WHERE owner_id = $1)::int AS views,
             (SELECT COUNT(*) FROM loan_requests WHERE lender_id = $1)::int AS "loanRequests",
             (SELECT COALESCE(SUM(count), 0) FROM catalog_download_days WHERE owner_id = $1)::int AS downloads`,
          userId
        ),
      ]);

      const empty = (date) => ({
        date,
        views: 0,
        loanRequests: 0,
        downloadsCsv: 0,
        downloadsPrint: 0,
      });
      const bucket = new Map();
      const at = (d) => {
        if (!bucket.has(d)) bucket.set(d, empty(d));
        return bucket.get(d);
      };
      views.forEach((r) => (at(r.d).views = r.cnt));
      requests.forEach((r) => (at(r.d).loanRequests = r.cnt));
      downloads.forEach(
        (r) => (at(r.d)[r.format === 'csv' ? 'downloadsCsv' : 'downloadsPrint'] += r.cnt)
      );

      const series = [];
      const windowTotals = { views: 0, loanRequests: 0, downloads: 0 };
      for (let d = new Date(from); d <= to; d.setUTCDate(d.getUTCDate() + 1)) {
        const key = d.toISOString().slice(0, 10);
        const p = bucket.get(key) || empty(key);
        p.downloads = p.downloadsCsv + p.downloadsPrint;
        series.push(p);
        windowTotals.views += p.views;
        windowTotals.loanRequests += p.loanRequests;
        windowTotals.downloads += p.downloads;
      }
      return { days, series, windowTotals, allTime: totals[0] };
    }
  );
}
