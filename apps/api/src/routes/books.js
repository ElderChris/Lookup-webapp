// =============================================================================
// src/routes/books.js
// =============================================================================
// Endpoint REST per la gestione dei libri.
//
//   GET    /api/books           Lista con filtri + paginazione (liked/following: utente)
//   GET    /api/books/nearby    Volumi entro un raggio (PostGIS, posizione pubblica)
//   GET    /api/books/:id       Dettaglio singolo
//   POST   /api/books           Crea (richiede auth)
//   PATCH  /api/books/:id       Modifica (owner only)
//   DELETE /api/books/:id       Cancella (owner only)
//   POST   /api/books/:id/views Incrementa view (debounce 60s via Redis)
//   POST   /api/books/:id/like  «Mi piace» (auth, idempotente)
//   DELETE /api/books/:id/like  Toglie il «mi piace»
//   PUT    /api/books/:id/cover Carica la copertina (corpo = immagine, owner only)
//   DELETE /api/books/:id/cover Toglie la copertina caricata (owner only)
//   GET    /api/media/covers/:file  File WebP delle copertine (pubblico)
//   POST   /api/books/:id/watch  Avvisami al rientro (una volta, auth)
//   DELETE /api/books/:id/watch  Annulla l'avviso
//
// Validazione: JSON Schema nativo di Fastify (gli schemi Zod di
// @lookup/shared non sono ancora usati qui).
// Auth: sessione Better Auth (cookie), vedi lib/authHelpers.js.
// =============================================================================

import { getCurrentUserId, requireUserId, requireOwner } from '../lib/authHelpers.js';
import { findActiveLoan, bookOnLoanError } from '../lib/loanStatus.js';
import { analyzeQuery } from '../lib/bookSearch.js';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import {
  COVER_CONTENT_TYPES,
  COVER_FILE_PATTERN,
  COVER_MAX_BYTES,
  coverUrls,
  coversDir,
  deleteCoverFiles,
  saveCover,
} from '../lib/covers.js';

// -----------------------------------------------------------------------------
// Helper: trasforma il record Prisma "raw" nel DTO che esponiamo via API
// -----------------------------------------------------------------------------

export function toDto(book) {
  // Prisma ritorna `categories` come array di BookCategory con `category` nested.
  // Lo appiattiamo in [{id, name, slug, isPrimary}]
  const categories = (book.categories || []).map((bc) => ({
    id: bc.category.id,
    name: bc.category.name,
    slug: bc.category.slug,
    isPrimary: bc.isPrimary,
  }));

  const dto = {
    id: book.id,
    title: book.title,
    author: book.author,
    year: book.year,
    language: book.language,
    isbn: book.isbn,
    pages: book.pages,
    description: book.description,
    // Copertina caricata (null se manca: l'interfaccia prova Open Library)
    ...coverUrls(book.coverKey),
    condition: book.condition,
    available: book.available,
    viewCount: book.viewCount,
    requestCount: book.requestCount,
    status: book.status,
    createdAt: book.createdAt,
    updatedAt: book.updatedAt,
    categories,
  };

  if (book.owner) {
    dto.owner = {
      id: book.owner.id,
      displayName: book.owner.displayName,
      city: book.owner.publicCity ?? null,
      accountType: book.owner.accountType,
      avatarUrl: book.owner.avatarUrl,
      avatarIcon: book.owner.avatarIcon ?? null,
    };
    if (book.owner.bio !== undefined) dto.owner.bio = book.owner.bio;
    // Prestiti in pausa (impostazioni del proprietario): nel dettaglio
    if (book.owner.acceptsLoans !== undefined) dto.owner.acceptsLoans = book.owner.acceptsLoans;
    // Posizione pubblica del proprietario (per la mappa), quando richiesta
    if (book.owner.publicLat !== undefined) {
      dto.owner.lat = book.owner.publicLat ?? null;
      dto.owner.lng = book.owner.publicLng ?? null;
    }
  }

  return dto;
}

// -----------------------------------------------------------------------------
// Distanze (PostGIS, posizione pubblica dei proprietari)
// -----------------------------------------------------------------------------

/** Id dei proprietari attivi con posizione pubblica, entro il raggio se dato */
async function ownersNear(prisma, center, radius) {
  const rows = center
    ? await prisma.$queryRaw`
        SELECT id FROM users
        WHERE status = 'active' AND public_location IS NOT NULL
          AND ST_DWithin(
            public_location,
            ST_SetSRID(ST_MakePoint(${center.lng}, ${center.lat}), 4326)::geography,
            ${radius}
          )`
    : await prisma.$queryRaw`
        SELECT id FROM users WHERE status = 'active' AND public_location IS NOT NULL`;
  return rows.map((r) => r.id);
}

/**
 * Id dei proprietari attivi con la posizione pubblica dentro un rettangolo
 * (area visibile della mappa in Esplora). box: { minLng, minLat, maxLng, maxLat }
 */
async function ownersInBox(prisma, box) {
  const rows = await prisma.$queryRaw`
    SELECT id FROM users
    WHERE status = 'active' AND public_location IS NOT NULL
      AND ST_Intersects(
        public_location::geometry,
        ST_MakeEnvelope(${box.minLng}, ${box.minLat}, ${box.maxLng}, ${box.maxLat}, 4326)
      )`;
  return rows.map((r) => r.id);
}

/** "minLng,minLat,maxLng,maxLat" → box, o null se non valido */
export function parseBbox(value) {
  const [minLng, minLat, maxLng, maxLat] = value.split(',').map(Number);
  const ok =
    [minLng, minLat, maxLng, maxLat].every(Number.isFinite) &&
    minLng >= -180 &&
    maxLng <= 180 &&
    minLat >= -90 &&
    maxLat <= 90 &&
    minLng < maxLng &&
    minLat < maxLat;
  return ok ? { minLng, minLat, maxLng, maxLat } : null;
}

// Oltre questo numero di risultati l'ordinamento per distanza considera solo
// i piu' recenti (l'app ne mostra al massimo 500)
const DISTANCE_SORT_MAX = 2000;

/**
 * Pagina di risultati ordinata per distanza del proprietario dal centro
 * (chi non ha posizione pubblica in fondo). I volumi in `firstIds` vengono
 * prima (es. titolo o autore uguale al testo cercato).
 */
async function findByDistance(prisma, { where, center, firstIds, include, limit, offset }) {
  const [candidates, total] = await Promise.all([
    prisma.book.findMany({
      where,
      select: { id: true, ownerId: true },
      orderBy: { createdAt: 'desc' },
      take: DISTANCE_SORT_MAX,
    }),
    prisma.book.count({ where }),
  ]);

  const ownerIds = [...new Set(candidates.map((b) => b.ownerId))];
  const distances = new Map();
  if (ownerIds.length) {
    const rows = await prisma.$queryRaw`
      SELECT id, ROUND(ST_Distance(
        public_location,
        ST_SetSRID(ST_MakePoint(${center.lng}, ${center.lat}), 4326)::geography
      )::numeric, 0)::int AS distance
      FROM users
      WHERE id = ANY(${ownerIds}) AND public_location IS NOT NULL`;
    rows.forEach((r) => distances.set(r.id, r.distance));
  }

  const first = new Set(firstIds || []);
  const rank = (b) => [
    first.has(b.id) ? 0 : 1,
    distances.has(b.ownerId) ? distances.get(b.ownerId) : Infinity,
  ];
  // sort stabile: a parita' restano i piu' recenti
  const ordered = candidates
    .map((b, i) => ({ b, r: rank(b), i }))
    .sort((x, y) => x.r[0] - y.r[0] || x.r[1] - y.r[1] || x.i - y.i)
    .map((x) => x.b.id);

  const pageIds = ordered.slice(offset, offset + limit);
  const pageBooks = pageIds.length
    ? await prisma.book.findMany({ where: { id: { in: pageIds } }, include })
    : [];
  const byId = new Map(pageBooks.map((b) => [b.id, b]));
  return {
    books: pageIds.map((id) => byId.get(id)).filter(Boolean),
    total,
    distances,
  };
}

// -----------------------------------------------------------------------------
// Plugin Fastify
// -----------------------------------------------------------------------------

export default async function booksRoutes(fastify) {
  // ===========================================================================
  // GET /api/books/nearby — Libri vicino a coordinata (PostGIS)
  // ===========================================================================
  // Variante PostGIS dell'esistente filtro geo su /api/books. Usa
  // ST_DWithin per match esatto su sfera (vs bounding box approssimato), e
  // ordina per distanza ascendente. Usa users.public_location (posizione
  // secondo la privacy scelta, con indice GIST): la distanza non rivela mai
  // la posizione reale.
  //
  // La distanza e' restituita in metri come campo extra `distanceMeters`
  // per ogni libro.
  fastify.get(
    '/api/books/nearby',
    {
      schema: {
        querystring: {
          type: 'object',
          required: ['lat', 'lng', 'radius'],
          properties: {
            lat: { type: 'number', minimum: -90, maximum: 90 },
            lng: { type: 'number', minimum: -180, maximum: 180 },
            radius: { type: 'number', minimum: 100, maximum: 100000 }, // metri (100m-100km)
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            offset: { type: 'integer', minimum: 0, default: 0 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request) => {
      const { lat, lng, radius, limit, offset } = request.query;

      // Query raw con ST_DWithin (filtro) + ST_Distance (per ordering + output).
      // L'indice GIST su users.public_location rende ST_DWithin molto veloce.
      const rows = await fastify.prisma.$queryRawUnsafe(
        `
        SELECT
          b.id,
          b.title,
          b.author,
          b.year,
          b.language,
          b.cover_key AS "coverKey",
          b.available,
          b.view_count AS "viewCount",
          b.request_count AS "requestCount",
          b.created_at AS "createdAt",
          u.id AS "ownerId",
          u.username AS "ownerUsername",
          u.display_name AS "ownerDisplayName",
          u.public_city AS "ownerCity",
          u.account_type AS "ownerAccountType",
          u.avatar_url AS "ownerAvatarUrl",
          u.avatar_icon AS "ownerAvatarIcon",
          ROUND(ST_Distance(
            u.public_location,
            ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
          )::numeric, 0)::int AS "distanceMeters"
        FROM books b
        JOIN users u ON u.id = b.owner_id
        WHERE b.status = 'active'
          AND u.status = 'active'
          AND u.accepts_loans
          AND u.public_location IS NOT NULL
          AND ST_DWithin(
            u.public_location,
            ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
            $3
          )
        ORDER BY "distanceMeters" ASC
        LIMIT $4 OFFSET $5
      `,
        lng,
        lat,
        radius,
        limit,
        offset
      );

      const totalRow = await fastify.prisma.$queryRawUnsafe(
        `
        SELECT COUNT(*)::int AS total
        FROM books b
        JOIN users u ON u.id = b.owner_id
        WHERE b.status = 'active'
          AND u.status = 'active'
          AND u.accepts_loans
          AND u.public_location IS NOT NULL
          AND ST_DWithin(
            u.public_location,
            ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
            $3
          )
      `,
        lng,
        lat,
        radius
      );

      // Trasforma in shape DTO (uniforme col GET /api/books)
      const data = rows.map((r) => ({
        id: Number(r.id),
        title: r.title,
        author: r.author,
        year: r.year,
        language: r.language,
        ...coverUrls(r.coverKey),
        available: r.available,
        viewCount: r.viewCount,
        requestCount: r.requestCount,
        createdAt: r.createdAt,
        distanceMeters: r.distanceMeters,
        owner: {
          id: r.ownerId,
          username: r.ownerUsername,
          displayName: r.ownerDisplayName,
          city: r.ownerCity,
          accountType: r.ownerAccountType,
          avatarUrl: r.ownerAvatarUrl,
          avatarIcon: r.ownerAvatarIcon ?? null,
        },
      }));

      return {
        center: { lat, lng },
        radius,
        data,
        pagination: { total: totalRow[0].total, limit, offset },
      };
    }
  );

  // ===========================================================================
  // GET /api/books — Lista con filtri + paginazione
  // ===========================================================================
  fastify.get(
    '/api/books',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            q: { type: 'string', minLength: 1, maxLength: 200 },
            category: { type: 'integer', minimum: 1 },
            // Piu' generi separati da virgola: libri con almeno uno di essi;
            // una macro-area include i suoi sottogeneri
            categories: { type: 'string', pattern: '^[0-9]+(,[0-9]+)*$', maxLength: 300 },
            ownerId: { type: 'string', minLength: 1, maxLength: 40 },
            available: { type: 'boolean' },
            // Solo per l'utente autenticato: volumi con il suo "mi piace" e
            // volumi delle librerie che segue (home personalizzata)
            liked: { type: 'boolean' },
            following: { type: 'boolean' },
            lat: { type: 'number', minimum: -90, maximum: 90 },
            lng: { type: 'number', minimum: -180, maximum: 180 },
            radius: { type: 'number', minimum: 100, maximum: 100000 },
            // Area visibile della mappa: "ovest,sud,est,nord" (gradi)
            bbox: {
              type: 'string',
              maxLength: 120,
              pattern: '^-?[0-9.]+,-?[0-9.]+,-?[0-9.]+,-?[0-9.]+$',
            },
            // false: il testo non viene interpretato come luogo
            place: { type: 'boolean', default: true },
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            offset: { type: 'integer', minimum: 0, default: 0 },
            // Senza sort: per distanza se c'e' un punto di riferimento
            // (luogo cercato o lat/lng), altrimenti i piu' recenti
            sort: {
              type: 'string',
              enum: ['recent', 'title', 'author', 'year', 'requested', 'distance'],
            },
          },
          additionalProperties: false,
        },
      },
    },
    async (request) => {
      const {
        q,
        category,
        categories,
        ownerId,
        available,
        liked,
        following,
        lat,
        lng,
        radius,
        bbox,
        place: placeSearch,
        limit,
        offset,
        sort,
      } = request.query;
      // 401 se si chiedono i propri preferiti o seguiti senza accesso
      const meId = liked || following ? await requireUserId(request) : null;
      const box = bbox ? parseBbox(bbox) : null;
      if (bbox && !box) {
        const err = new Error('Area della mappa non valida (ovest,sud,est,nord in gradi)');
        err.statusCode = 400;
        err.code = 'VALIDATION_ERROR';
        throw err;
      }

      // --- Costruzione WHERE clause ---
      // Solo volumi pubblicati di account attivi
      const where = { status: 'active', owner: { status: 'active' } };
      // Chi ha messo in pausa i prestiti esce da ricerche, mappa ed elenchi;
      // i suoi volumi restano nella pagina della libreria (ownerId) e nei
      // preferiti di chi li ha gia' segnati
      if (!ownerId && !liked) where.owner.acceptsLoans = true;

      // Testo (lib/bookSearch.js): titolo, autore, ISBN, citta' pubblica del
      // proprietario e indirizzo pubblico degli enti, senza distinguere
      // maiuscole e accenti, con piccoli errori di battitura su titolo e
      // autore. Riconosce anche un comune ("Napoli") o testo + comune
      // ("Saviano Pozzuoli"): distanze e raggio dal centro del comune.
      let search = null;
      let place = null;
      if (q) {
        search = await analyzeQuery(fastify.prisma, q, { placeSearch: placeSearch !== false });
        place = search.place;
        where.OR = [{ id: { in: search.ids } }];
      }
      const and = [];
      if (typeof available === 'boolean') where.available = available;
      if (ownerId) where.ownerId = ownerId;
      if (category) where.categories = { some: { categoryId: category } };
      if (categories) {
        const ids = categories.split(',').map(Number);
        const withChildren = await fastify.prisma.category.findMany({
          where: { OR: [{ id: { in: ids } }, { parentId: { in: ids } }] },
          select: { id: true },
        });
        and.push({
          categories: { some: { categoryId: { in: withChildren.map((c) => c.id) } } },
        });
      }

      // Punto di riferimento: il luogo cercato, altrimenti lat/lng,
      // altrimenti il centro dell'area della mappa
      const center = place
        ? { lat: place.lat, lng: place.lng }
        : lat != null && lng != null
          ? { lat, lng }
          : box
            ? { lat: (box.minLat + box.maxLat) / 2, lng: (box.minLng + box.maxLng) / 2 }
            : null;

      // Raggio: PostGIS sulla posizione pubblica dei proprietari. Chi ha la
      // posizione nascosta o solo la citta' non compare.
      const near =
        center && radius != null ? await ownersNear(fastify.prisma, center, radius) : null;
      if (near) and.push({ ownerId: { in: near } });
      // Area della mappa: solo librerie con la posizione pubblica nel rettangolo
      const inBox = box ? await ownersInBox(fastify.prisma, box) : null;
      if (inBox) and.push({ ownerId: { in: inBox } });
      // Solo un comune: oltre al testo, tutte le librerie con posizione
      // pubblica (entro il raggio, se impostato)
      if (search?.mode === 'place') {
        where.OR.push({
          ownerId: { in: near ?? inBox ?? (await ownersNear(fastify.prisma, null, null)) },
        });
      }
      if (and.length) where.AND = and;

      if (liked) where.likes = { some: { userId: meId } };
      if (following) {
        where.owner = { ...where.owner, followedBy: { some: { followerId: meId } } };
      }

      const include = {
        owner: {
          select: {
            id: true,
            displayName: true,
            publicCity: true,
            publicLat: true,
            publicLng: true,
            accountType: true,
            avatarUrl: true,
            avatarIcon: true,
          },
        },
        categories: {
          include: { category: { select: { id: true, name: true, slug: true } } },
        },
      };

      // --- Ordinamento ---
      const effectiveSort = sort ?? (center ? 'distance' : 'recent');
      let books;
      let total;
      let distances = null;
      if (effectiveSort === 'distance' && center) {
        ({ books, total, distances } = await findByDistance(fastify.prisma, {
          where,
          center,
          // Con un comune cercato, i titoli e gli autori corrispondenti
          // vengono prima, poi le altre librerie per distanza
          firstIds: search?.mode === 'place' ? search.firstIds : null,
          include,
          limit,
          offset,
        }));
      } else {
        const orderBy = {
          recent: { createdAt: 'desc' },
          distance: { createdAt: 'desc' },
          title: { title: 'asc' },
          author: { author: 'asc' },
          year: { year: 'desc' },
          requested: [{ requestCount: 'desc' }, { viewCount: 'desc' }],
        }[effectiveSort];

        // --- Query + count in parallelo ---
        [books, total] = await Promise.all([
          fastify.prisma.book.findMany({ where, skip: offset, take: limit, orderBy, include }),
          fastify.prisma.book.count({ where }),
        ]);
      }

      // "Mi piace" dell'utente autenticato sui libri della pagina
      const currentUserId = meId || (await getCurrentUserId(request));
      let likedIds = new Set();
      if (currentUserId && books.length) {
        const likes = await fastify.prisma.like.findMany({
          where: { userId: currentUserId, bookId: { in: books.map((b) => b.id) } },
          select: { bookId: true },
        });
        likedIds = new Set(likes.map((l) => l.bookId));
      }

      return {
        data: books.map((b) => ({
          ...toDto(b),
          ...(distances ? { distanceMeters: distances.get(b.ownerId) ?? null } : {}),
          ...(currentUserId ? { likedByMe: likedIds.has(b.id) } : {}),
        })),
        pagination: { total, limit, offset },
        // Luogo riconosciuto nella ricerca (null se il testo non e' un comune)
        ...(q ? { place } : {}),
      };
    }
  );

  // ===========================================================================
  // GET /api/books/:id — Dettaglio singolo
  // ===========================================================================
  fastify.get(
    '/api/books/:id',
    {
      schema: {
        params: {
          type: 'object',
          properties: { id: { type: 'integer', minimum: 1 } },
          required: ['id'],
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params;

      const book = await fastify.prisma.book.findUnique({
        where: { id },
        include: {
          owner: {
            select: {
              id: true,
              status: true,
              displayName: true,
              username: true,
              publicCity: true,
              accountType: true,
              avatarUrl: true,
              avatarIcon: true,
              bio: true,
              acceptsLoans: true,
            },
          },
          categories: {
            include: { category: { select: { id: true, name: true, slug: true } } },
          },
          _count: { select: { likes: true } },
        },
      });

      const notFound = () =>
        reply.status(404).send({
          error: { code: 'NOT_FOUND', message: `Libro con id ${id} non trovato` },
        });
      if (!book) return notFound();

      // Un volume non pubblicato (in attesa della conferma email del
      // proprietario, nascosto o rimosso) o di un account sospeso lo vedono
      // solo il proprietario e gli amministratori
      const userId = await getCurrentUserId(request);
      const isOwner = !!userId && userId === book.ownerId;
      let isAdmin = false;
      if (!isOwner && userId && (book.status !== 'active' || book.owner.status !== 'active')) {
        const viewer = await fastify.prisma.user.findUnique({
          where: { id: userId },
          select: { role: true },
        });
        isAdmin = viewer?.role === 'admin';
      }
      if ((book.status !== 'active' || book.owner.status !== 'active') && !isOwner && !isAdmin) {
        return notFound();
      }

      const dto = toDto(book);
      // Al proprietario serve sapere se un prestito blocca l'eliminazione
      if (isOwner) dto.activeLoan = await findActiveLoan(fastify.prisma, id);
      dto.likesCount = book._count?.likes ?? 0;
      // Stato del "mi piace" per l'utente autenticato (false per gli ospiti)
      dto.likedByMe = userId
        ? (await fastify.prisma.like.count({ where: { userId, bookId: id } })) > 0
        : false;
      // Avviso al prossimo rientro chiesto dal box «Avvisami»
      dto.watchedByMe = userId
        ? (await fastify.prisma.bookWatch.count({ where: { userId, bookId: id } })) > 0
        : false;
      return dto;
    }
  );

  // ===========================================================================
  // POST /api/books — Crea (auth required, owner = current user)
  // ===========================================================================
  fastify.post(
    '/api/books',
    {
      schema: {
        body: {
          type: 'object',
          required: ['title', 'author', 'categoryIds'],
          properties: {
            title: { type: 'string', minLength: 1, maxLength: 500 },
            author: { type: 'string', minLength: 1, maxLength: 300 },
            year: { type: 'integer', minimum: 1400, maximum: 2100 },
            language: { type: 'string', maxLength: 50 },
            isbn: { type: 'string', maxLength: 13 },
            pages: { type: 'integer', minimum: 1 },
            description: { type: 'string', maxLength: 5000 },
            condition: {
              type: 'string',
              enum: [
                'come nuovo',
                'ottime condizioni',
                'buone condizioni',
                'discrete',
                'da restauro',
              ],
            },
            available: { type: 'boolean', default: true },
            categoryIds: {
              type: 'array',
              items: { type: 'integer', minimum: 1 },
              minItems: 1,
              maxItems: 5,
            },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const ownerId = await requireUserId(request);
      const { categoryIds, ...bookData } = request.body;

      // categoryIds[0] e' la categoria primaria
      const [primaryId, ...secondaryIds] = categoryIds;

      const book = await fastify.prisma.book.create({
        data: {
          ...bookData,
          ownerId,
          categories: {
            create: [
              { categoryId: primaryId, isPrimary: true },
              ...secondaryIds.map((cid) => ({ categoryId: cid, isPrimary: false })),
            ],
          },
        },
        include: {
          owner: {
            select: {
              id: true,
              displayName: true,
              publicCity: true,
              accountType: true,
              avatarUrl: true,
              avatarIcon: true,
            },
          },
          categories: { include: { category: { select: { id: true, name: true, slug: true } } } },
        },
      });

      return reply.status(201).send(toDto(book));
    }
  );

  // ===========================================================================
  // PATCH /api/books/:id — Modifica (owner only)
  // ===========================================================================
  fastify.patch(
    '/api/books/:id',
    {
      schema: {
        params: {
          type: 'object',
          properties: { id: { type: 'integer', minimum: 1 } },
          required: ['id'],
        },
        body: {
          type: 'object',
          properties: {
            title: { type: 'string', minLength: 1, maxLength: 500 },
            author: { type: 'string', minLength: 1, maxLength: 300 },
            year: { type: 'integer', minimum: 1400, maximum: 2100 },
            language: { type: 'string', maxLength: 50 },
            // null svuota i campi facoltativi (modifica dal proprietario)
            isbn: { type: ['string', 'null'], pattern: '^(\\d{10}|\\d{13})?$' },
            pages: { type: ['integer', 'null'], minimum: 1 },
            description: { type: ['string', 'null'], maxLength: 5000 },
            condition: {
              type: 'string',
              enum: [
                'come nuovo',
                'ottime condizioni',
                'buone condizioni',
                'discrete',
                'da restauro',
              ],
            },
            categoryIds: {
              type: 'array',
              items: { type: 'integer', minimum: 1 },
              minItems: 1,
              maxItems: 5,
            },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params;
      const { categoryIds, ...patchData } = request.body;

      // Verifica esistenza + ownership (un volume ritirato non si modifica).
      // La disponibilita' la decidono i prestiti, non si cambia da qui.
      const existing = await fastify.prisma.book.findUnique({
        where: { id },
        select: { ownerId: true, status: true },
      });
      if (!existing || existing.status === 'removed') {
        return reply.status(404).send({
          error: { code: 'NOT_FOUND', message: `Libro con id ${id} non trovato` },
        });
      }
      await requireOwner(request, existing.ownerId);

      // Se categoryIds e' incluso, sostituisci tutte le categorie atomicamente
      const updated = await fastify.prisma.$transaction(async (tx) => {
        if (categoryIds) {
          await tx.bookCategory.deleteMany({ where: { bookId: id } });
          const [primaryId, ...secondaryIds] = categoryIds;
          await tx.bookCategory.createMany({
            data: [
              { bookId: id, categoryId: primaryId, isPrimary: true },
              ...secondaryIds.map((cid) => ({ bookId: id, categoryId: cid, isPrimary: false })),
            ],
          });
        }

        return tx.book.update({
          where: { id },
          data: patchData,
          include: {
            owner: {
              select: {
                id: true,
                displayName: true,
                publicCity: true,
                accountType: true,
                avatarUrl: true,
                avatarIcon: true,
              },
            },
            categories: { include: { category: { select: { id: true, name: true, slug: true } } } },
          },
        });
      });

      return toDto(updated);
    }
  );

  // ===========================================================================
  // DELETE /api/books/:id — Elimina (solo il proprietario)
  // ===========================================================================
  // - con un prestito in corso: 409 BOOK_ON_LOAN (si conclude, rifiuta o
  //   annulla prima il prestito);
  // - con soli prestiti conclusi: il volume viene ritirato (status
  //   'removed'), sparisce dalle parti pubbliche ma resta nei prestiti di chi
  //   l'ha preso, con chat e possibilita' di recensire;
  // - senza prestiti: eliminazione definitiva.
  fastify.delete(
    '/api/books/:id',
    {
      schema: {
        params: {
          type: 'object',
          properties: { id: { type: 'integer', minimum: 1 } },
          required: ['id'],
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params;

      const existing = await fastify.prisma.book.findUnique({
        where: { id },
        select: { ownerId: true, status: true, coverKey: true },
      });
      if (!existing || existing.status === 'removed') {
        return reply.status(404).send({
          error: { code: 'NOT_FOUND', message: `Libro con id ${id} non trovato` },
        });
      }
      await requireOwner(request, existing.ownerId);

      const activeLoan = await findActiveLoan(fastify.prisma, id);
      if (activeLoan) return reply.status(409).send(bookOnLoanError(activeLoan));

      const hasHistory = (await fastify.prisma.loanRequest.count({ where: { bookId: id } })) > 0;
      if (hasHistory) {
        await fastify.prisma.book.update({
          where: { id },
          data: { status: 'removed', available: false },
        });
      } else {
        await fastify.prisma.book.delete({ where: { id } });
        // Il volume ritirato tiene la copertina (resta nei prestiti di chi
        // l'ha preso); quello eliminato no
        await deleteCoverFiles(existing.coverKey).catch((err) =>
          request.log.warn({ err: err.message, bookId: id }, '[covers] delete failed')
        );
      }
      return reply.status(204).send();
    }
  );

  // ===========================================================================
  // Copertine caricate
  // ===========================================================================
  // Il corpo della richiesta e' il file stesso (Content-Type image/jpeg,
  // image/png o image/webp): un solo file per volta, niente multipart.
  // Fastify rifiuta da solo i tipi non elencati (415) e i corpi oltre 5 MB
  // (413); il formato reale lo controlla sharp (lib/covers.js).
  fastify.addContentTypeParser(
    COVER_CONTENT_TYPES,
    { parseAs: 'buffer', bodyLimit: COVER_MAX_BYTES },
    (request, body, done) => done(null, body)
  );

  const idParams = {
    type: 'object',
    properties: { id: { type: 'integer', minimum: 1 } },
    required: ['id'],
  };

  /** Volume attivo del richiedente, o errore (404 / 403) */
  async function ownBookForCover(request, id) {
    const book = await fastify.prisma.book.findUnique({
      where: { id },
      select: { ownerId: true, status: true, coverKey: true },
    });
    if (!book || book.status === 'removed') {
      const err = new Error(`Libro con id ${id} non trovato`);
      err.statusCode = 404;
      err.code = 'NOT_FOUND';
      throw err;
    }
    await requireOwner(request, book.ownerId);
    return book;
  }

  // PUT /api/books/:id/cover — carica o sostituisce la copertina
  fastify.put(
    '/api/books/:id/cover',
    {
      bodyLimit: COVER_MAX_BYTES,
      config: { rateLimit: { max: 30, timeWindow: '1 hour' } },
      schema: {
        tags: ['Books'],
        summary: 'Carica la copertina di un proprio volume (JPEG, PNG o WebP, max 5 MB)',
        params: idParams,
      },
    },
    async (request) => {
      const { id } = request.params;
      const book = await ownBookForCover(request, id);
      if (!Buffer.isBuffer(request.body) || request.body.length === 0) {
        // Content-Type diverso dai tre ammessi: il parser generico dell'app
        // lascia il corpo vuoto
        const type = String(request.headers['content-type'] || '')
          .split(';')[0]
          .trim();
        const err = new Error(
          type && !COVER_CONTENT_TYPES.includes(type)
            ? 'Formato non ammesso: carica una foto JPEG, PNG o WebP'
            : 'Nessuna immagine nel corpo della richiesta'
        );
        err.statusCode = type && !COVER_CONTENT_TYPES.includes(type) ? 415 : 400;
        err.code = err.statusCode === 415 ? 'COVER_INVALID' : 'COVER_MISSING';
        throw err;
      }
      const key = await saveCover(id, request.body);
      try {
        await fastify.prisma.book.update({ where: { id }, data: { coverKey: key } });
      } catch (err) {
        await deleteCoverFiles(key).catch(() => {});
        throw err;
      }
      await deleteCoverFiles(book.coverKey).catch((err) =>
        request.log.warn({ err: err.message, bookId: id }, '[covers] delete failed')
      );
      return coverUrls(key);
    }
  );

  // DELETE /api/books/:id/cover — toglie la copertina caricata
  fastify.delete(
    '/api/books/:id/cover',
    {
      schema: {
        tags: ['Books'],
        summary: 'Togli la copertina caricata di un proprio volume',
        params: idParams,
      },
    },
    async (request, reply) => {
      const { id } = request.params;
      const book = await ownBookForCover(request, id);
      if (book.coverKey) {
        await fastify.prisma.book.update({ where: { id }, data: { coverKey: null } });
        await deleteCoverFiles(book.coverKey).catch((err) =>
          request.log.warn({ err: err.message, bookId: id }, '[covers] delete failed')
        );
      }
      return reply.status(204).send();
    }
  );

  // GET /api/media/covers/:file — file WebP (pubblici: chi vede il volume
  // vede la copertina). Il nome contiene una parte casuale che cambia a ogni
  // caricamento, quindi la risposta si puo' tenere in cache per un anno.
  fastify.get(
    '/api/media/covers/:file',
    {
      config: { rateLimit: false },
      schema: {
        tags: ['Books'],
        summary: 'Immagine di una copertina caricata',
        params: {
          type: 'object',
          properties: { file: { type: 'string', maxLength: 80 } },
          required: ['file'],
        },
      },
    },
    async (request, reply) => {
      const { file } = request.params;
      if (!COVER_FILE_PATTERN.test(file)) {
        return reply
          .status(404)
          .send({ error: { code: 'NOT_FOUND', message: 'Immagine non trovata' } });
      }
      const full = path.join(coversDir(), file);
      const stream = createReadStream(full);
      try {
        await new Promise((resolve, reject) => {
          stream.once('open', resolve);
          stream.once('error', reject);
        });
      } catch (_) {
        return reply
          .status(404)
          .send({ error: { code: 'NOT_FOUND', message: 'Immagine non trovata' } });
      }
      return reply
        .header('Content-Type', 'image/webp')
        .header('Cache-Control', 'public, max-age=31536000, immutable')
        .header('X-Content-Type-Options', 'nosniff')
        .send(stream);
    }
  );

  // ===========================================================================
  // POST /api/books/:id/views — Incrementa view (debounce 60s/user via Redis)
  // ===========================================================================
  // Anonimo: nessun debounce (incremento ogni volta — accettabile per Alpha).
  // Autenticato: debounce per-user via chiave Redis con TTL 60s.
  fastify.post(
    '/api/books/:id/views',
    {
      schema: {
        params: {
          type: 'object',
          properties: { id: { type: 'integer', minimum: 1 } },
          required: ['id'],
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params;
      const userId = await getCurrentUserId(request);

      // --- Debounce per autenticati ---
      if (userId) {
        const debounceKey = `book:views:${id}:${userId}`;
        try {
          const set = await fastify.redis.set(debounceKey, '1', 'EX', 60, 'NX');
          if (!set) {
            // Chiave gia' presente: l'utente ha visto questo libro negli ultimi 60s
            return { incremented: false, reason: 'debounced' };
          }
        } catch (err) {
          // Se Redis e' giu', incrementiamo comunque (degraded mode)
          request.log.warn({ err: err.message }, 'redis down: skipping view debounce');
        }
      }

      // --- Incremento atomico: totale + conteggio del giorno (anonimo) ---
      try {
        const [updated] = await fastify.prisma.$transaction([
          fastify.prisma.book.update({
            where: { id },
            data: { viewCount: { increment: 1 } },
            select: { id: true, viewCount: true },
          }),
          fastify.prisma.$executeRaw`
            INSERT INTO book_view_days (book_id, day, count) VALUES (${id}, CURRENT_DATE, 1)
            ON CONFLICT (book_id, day) DO UPDATE SET count = book_view_days.count + 1`,
        ]);
        return { incremented: true, bookId: updated.id, viewCount: updated.viewCount };
      } catch (err) {
        if (err.code === 'P2025') {
          return reply.status(404).send({
            error: { code: 'NOT_FOUND', message: `Libro con id ${id} non trovato` },
          });
        }
        throw err;
      }
    }
  );

  // ===========================================================================
  // POST /api/books/:id/like — Like (auth required, idempotente)
  // ===========================================================================
  fastify.post(
    '/api/books/:id/like',
    {
      schema: {
        params: {
          type: 'object',
          properties: { id: { type: 'integer', minimum: 1 } },
          required: ['id'],
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params;
      const userId = await requireUserId(request);

      // Verifica esistenza libro
      const book = await fastify.prisma.book.findUnique({
        where: { id },
        select: { id: true, status: true },
      });
      if (!book || book.status === 'removed') {
        return reply.status(404).send({
          error: { code: 'NOT_FOUND', message: `Libro con id ${id} non trovato` },
        });
      }

      // Idempotente via upsert
      await fastify.prisma.like.upsert({
        where: { userId_bookId: { userId, bookId: id } },
        create: { userId, bookId: id },
        update: {},
      });

      const likesCount = await fastify.prisma.like.count({ where: { bookId: id } });
      return { liked: true, bookId: id, likesCount };
    }
  );

  // ===========================================================================
  // DELETE /api/books/:id/like — Unlike (idempotente)
  // ===========================================================================
  fastify.delete(
    '/api/books/:id/like',
    {
      schema: {
        params: {
          type: 'object',
          properties: { id: { type: 'integer', minimum: 1 } },
          required: ['id'],
        },
      },
    },
    async (request) => {
      const { id } = request.params;
      const userId = await requireUserId(request);

      try {
        await fastify.prisma.like.delete({
          where: { userId_bookId: { userId, bookId: id } },
        });
      } catch (err) {
        if (err.code !== 'P2025') throw err;
        // se non c'era già, idempotente
      }

      const likesCount = await fastify.prisma.like.count({ where: { bookId: id } });
      return { liked: false, bookId: id, likesCount };
    }
  );

  // ===========================================================================
  // POST /api/books/:id/watch — Avvisami quando torna disponibile
  // ===========================================================================
  // Per chi non ha il volume tra i preferiti: una email al prossimo rientro,
  // poi l'avviso si chiude da solo. Solo per volumi in prestito di altri.
  const watchParams = {
    params: {
      type: 'object',
      properties: { id: { type: 'integer', minimum: 1 } },
      required: ['id'],
    },
  };
  fastify.post('/api/books/:id/watch', { schema: watchParams }, async (request, reply) => {
    const { id } = request.params;
    const userId = await requireUserId(request);
    const book = await fastify.prisma.book.findUnique({
      where: { id },
      select: { id: true, status: true, available: true, ownerId: true },
    });
    if (!book || book.status !== 'active') {
      return reply.status(404).send({
        error: { code: 'NOT_FOUND', message: `Libro con id ${id} non trovato` },
      });
    }
    if (book.ownerId === userId) {
      return reply.status(400).send({
        error: { code: 'OWN_BOOK', message: 'È un tuo volume: non serve un avviso' },
      });
    }
    if (book.available) {
      return reply.status(409).send({
        error: { code: 'ALREADY_AVAILABLE', message: 'Il volume è già disponibile' },
      });
    }
    await fastify.prisma.bookWatch.upsert({
      where: { userId_bookId: { userId, bookId: id } },
      create: { userId, bookId: id },
      update: {},
    });
    return { watching: true, bookId: id };
  });

  // ===========================================================================
  // DELETE /api/books/:id/watch — Annulla l'avviso (idempotente)
  // ===========================================================================
  fastify.delete('/api/books/:id/watch', { schema: watchParams }, async (request) => {
    const { id } = request.params;
    const userId = await requireUserId(request);
    await fastify.prisma.bookWatch.deleteMany({ where: { userId, bookId: id } });
    return { watching: false, bookId: id };
  });
}
