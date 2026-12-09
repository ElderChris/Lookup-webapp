// =============================================================================
// src/routes/home.js — Home dell'utente autenticato
// =============================================================================
//   GET  /api/stories                    Librerie vicine come «storie», con le
//                                        novita' dall'ultima volta che le hai viste
//   POST /api/stories/:libraryId/seen    Storia vista: l'anello torna grigio
//   GET  /api/books/for-you              Selezione di volumi «per te» (lib/forYou.js)
//
// Novita' di una libreria: un volume aggiunto, o un suo volume tornato
// disponibile alla fine di un prestito, dopo l'ultima visita alla storia e
// al massimo negli ultimi 14 giorni.
// =============================================================================

import { requireUserId } from '../lib/authHelpers.js';
import { listLibraries } from '../lib/libraries.js';
import { diversify, genreProfile, scoreBooks } from '../lib/forYou.js';
import { toDto } from './books.js';

const NEWS_WINDOW_DAYS = 14;
const NEWS_PER_LIBRARY = 10;
const PREVIEW_PER_LIBRARY = 3;
const FOR_YOU_CANDIDATES = 600;

const BOOK_INCLUDE = {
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
};

const locationQuery = {
  lat: { type: 'number', minimum: -90, maximum: 90 },
  lng: { type: 'number', minimum: -180, maximum: 180 },
};

/** Punto di riferimento: quello indicato, altrimenti la propria posizione */
async function referencePoint(prisma, meId, { lat, lng }) {
  if (lat != null && lng != null) return { lat, lng };
  const me = await prisma.user.findUnique({
    where: { id: meId },
    select: { lat: true, lng: true },
  });
  return me?.lat != null && me?.lng != null ? { lat: me.lat, lng: me.lng } : null;
}

function invalidLocation(reply) {
  return reply.status(400).send({
    error: { code: 'INVALID_LOCATION', message: 'Indicare sia lat sia lng' },
  });
}

export default async function homeRoutes(fastify) {
  const prisma = fastify.prisma;

  // ===========================================================================
  // GET /api/stories — librerie vicine con le novita'
  // ===========================================================================
  // Prima le librerie con novita', poi le altre; in ciascun gruppo dalla piu'
  // vicina (senza distanza: per attivita', in fondo).
  fastify.get(
    '/api/stories',
    {
      schema: {
        tags: ['Home'],
        summary: "Librerie vicine come storie, con le novita' dall'ultima visita",
        querystring: {
          type: 'object',
          properties: {
            ...locationQuery,
            limit: { type: 'integer', minimum: 1, maximum: 30, default: 15 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const meId = await requireUserId(request);
      const { lat, lng, limit } = request.query;
      if ((lat == null) !== (lng == null)) return invalidLocation(reply);
      const point = await referencePoint(prisma, meId, { lat, lng });

      const all = await listLibraries(prisma, { ...point, currentUserId: meId });
      const libraries = [...all]
        .sort((a, b) => {
          if ((a.distanceKm == null) !== (b.distanceKm == null))
            return a.distanceKm == null ? 1 : -1;
          if (a.distanceKm != null) return a.distanceKm - b.distanceKm;
          return b.activityIndex - a.activityIndex;
        })
        .slice(0, limit);
      const ids = libraries.map((l) => l.id);
      if (!ids.length) return { reference: point, data: [] };

      const windowStart = new Date(Date.now() - NEWS_WINDOW_DAYS * 86_400_000);
      const [views, follows, added, returned, available] = await Promise.all([
        prisma.libraryStoryView.findMany({
          where: { userId: meId, libraryId: { in: ids } },
          select: { libraryId: true, seenAt: true },
        }),
        prisma.follow.findMany({
          where: { followerId: meId, followedId: { in: ids } },
          select: { followedId: true },
        }),
        prisma.book.findMany({
          where: { ownerId: { in: ids }, status: 'active', createdAt: { gt: windowStart } },
          include: BOOK_INCLUDE,
          orderBy: { createdAt: 'desc' },
        }),
        prisma.loanRequest.findMany({
          where: {
            lenderId: { in: ids },
            status: 'returned',
            returnedAt: { gt: windowStart },
            book: { status: 'active', available: true },
          },
          select: { returnedAt: true, book: { include: BOOK_INCLUDE } },
          orderBy: { returnedAt: 'desc' },
        }),
        prisma.book.findMany({
          where: { ownerId: { in: ids }, status: 'active', available: true },
          include: BOOK_INCLUDE,
          orderBy: { createdAt: 'desc' },
          take: 400,
        }),
      ]);

      const seenAt = new Map(views.map((v) => [v.libraryId, v.seenAt]));
      const followed = new Set(follows.map((f) => f.followedId));
      const since = (libId) => {
        const seen = seenAt.get(libId);
        return seen && seen > windowStart ? seen : windowStart;
      };

      // Novita' per libreria: un volume compare una volta sola, con
      // l'evento piu' recente (aggiunto o tornato disponibile)
      const news = new Map(ids.map((id) => [id, new Map()]));
      const push = (book, kind, at) => {
        if (at <= since(book.ownerId)) return;
        const byBook = news.get(book.ownerId);
        const prev = byBook.get(book.id);
        if (!prev || prev.at < at) byBook.set(book.id, { kind, at, book });
      };
      for (const b of added) push(b, 'new', b.createdAt);
      for (const r of returned) push(r.book, 'back', r.returnedAt);

      const preview = new Map(ids.map((id) => [id, []]));
      for (const b of available) {
        const list = preview.get(b.ownerId);
        if (list.length < PREVIEW_PER_LIBRARY) list.push(b);
      }

      // «Mi piace» dell'utente sui volumi mostrati
      const shownIds = [
        ...[...news.values()].flatMap((m) => [...m.keys()]),
        ...[...preview.values()].flat().map((b) => b.id),
      ];
      const likes = shownIds.length
        ? await prisma.like.findMany({
            where: { userId: meId, bookId: { in: shownIds } },
            select: { bookId: true },
          })
        : [];
      const liked = new Set(likes.map((l) => l.bookId));
      const bookOut = (b) => ({ ...toDto(b), likedByMe: liked.has(b.id) });

      const data = libraries.map((l) => {
        const items = [...news.get(l.id).values()]
          .sort((a, b) => b.at - a.at)
          .slice(0, NEWS_PER_LIBRARY)
          .map((n) => ({ kind: n.kind, at: n.at, book: bookOut(n.book) }));
        return {
          library: {
            id: l.id,
            displayName: l.displayName,
            accountType: l.accountType,
            city: l.city,
            bio: l.bio,
            orgCategory: l.orgCategory,
            theme: l.theme,
            booksCount: l.booksCount,
            availableCount: l.availableCount,
            distanceKm: l.distanceKm,
          },
          isFollowing: followed.has(l.id),
          seenAt: seenAt.get(l.id) ?? null,
          news: items,
          preview: preview.get(l.id).map(bookOut),
        };
      });
      // Prima chi ha novita' (ordine per distanza mantenuto)
      data.sort((a, b) => (b.news.length > 0) - (a.news.length > 0));
      return { reference: point, data };
    }
  );

  // ===========================================================================
  // POST /api/stories/:libraryId/seen — storia vista
  // ===========================================================================
  fastify.post(
    '/api/stories/:libraryId/seen',
    {
      schema: {
        tags: ['Home'],
        summary: 'Segna come viste le novita di una libreria',
        params: {
          type: 'object',
          properties: { libraryId: { type: 'string', minLength: 1, maxLength: 40 } },
          required: ['libraryId'],
        },
      },
    },
    async (request, reply) => {
      const meId = await requireUserId(request);
      const { libraryId } = request.params;
      const library = await prisma.user.findFirst({
        where: { id: libraryId, status: 'active' },
        select: { id: true },
      });
      if (!library || libraryId === meId) {
        return reply.status(404).send({
          error: { code: 'NOT_FOUND', message: 'Libreria non trovata' },
        });
      }
      const now = new Date();
      await prisma.libraryStoryView.upsert({
        where: { userId_libraryId: { userId: meId, libraryId } },
        create: { userId: meId, libraryId, seenAt: now },
        update: { seenAt: now },
      });
      return { seenAt: now };
    }
  );

  // ===========================================================================
  // GET /api/books/for-you — selezione «per te»
  // ===========================================================================
  // Volumi disponibili di altre librerie che prestano, senza quelli che hanno
  // gia' il tuo «mi piace» (stanno nella pagina dei preferiti).
  fastify.get(
    '/api/books/for-you',
    {
      schema: {
        tags: ['Home'],
        summary: 'Selezione di volumi per te',
        querystring: {
          type: 'object',
          properties: {
            ...locationQuery,
            limit: { type: 'integer', minimum: 1, maximum: 60, default: 24 },
            offset: { type: 'integer', minimum: 0, default: 0 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const meId = await requireUserId(request);
      const { lat, lng, limit, offset } = request.query;
      if ((lat == null) !== (lng == null)) return invalidLocation(reply);
      const point = await referencePoint(prisma, meId, { lat, lng });

      const [candidates, likedBooks, ownBooks, follows, categories] = await Promise.all([
        prisma.book.findMany({
          where: {
            status: 'active',
            available: true,
            ownerId: { not: meId },
            owner: { status: 'active', acceptsLoans: true },
            likes: { none: { userId: meId } },
          },
          include: { ...BOOK_INCLUDE, _count: { select: { likes: true } } },
          orderBy: { createdAt: 'desc' },
          take: FOR_YOU_CANDIDATES,
        }),
        prisma.book.findMany({
          where: { likes: { some: { userId: meId } } },
          select: { categories: { select: { categoryId: true } } },
        }),
        prisma.book.findMany({
          where: { ownerId: meId, status: 'active' },
          select: { categories: { select: { categoryId: true } } },
        }),
        prisma.follow.findMany({ where: { followerId: meId }, select: { followedId: true } }),
        prisma.category.findMany({ select: { id: true, parentId: true } }),
      ]);

      const parentOf = new Map(categories.map((c) => [c.id, c.parentId]));
      const catIds = (b) => b.categories.map((c) => c.categoryId ?? c.category?.id);
      const profile = genreProfile(
        [
          ...likedBooks.map((b) => ({ categoryIds: catIds(b), weight: 2 })),
          ...ownBooks.map((b) => ({ categoryIds: catIds(b), weight: 1 })),
        ],
        parentOf
      );

      // Distanze dalla posizione pubblica dei proprietari
      const ownerIds = [...new Set(candidates.map((b) => b.ownerId))];
      const distanceKm = new Map();
      if (point && ownerIds.length) {
        const rows = await prisma.$queryRaw`
          SELECT id, ST_Distance(
              public_location,
              ST_SetSRID(ST_MakePoint(${point.lng}, ${point.lat}), 4326)::geography
            ) / 1000.0 AS km
          FROM users WHERE id = ANY(${ownerIds}) AND public_location IS NOT NULL`;
        for (const r of rows) distanceKm.set(r.id, Number(r.km));
      }

      const scored = scoreBooks(
        candidates.map((b) => ({
          id: b.id,
          ownerId: b.ownerId,
          categoryIds: catIds(b),
          createdAt: b.createdAt,
          viewCount: b.viewCount,
          likesCount: b._count.likes,
          requestCount: b.requestCount,
        })),
        { profile, parentOf, distanceKm, followed: new Set(follows.map((f) => f.followedId)) }
      );
      const byId = new Map(candidates.map((b) => [b.id, b]));
      const primaryGenre = (b) =>
        (b.categories.find((c) => c.isPrimary) || b.categories[0])?.categoryId ?? null;
      const order = diversify(
        scored.map((s) => {
          const b = byId.get(s.id);
          return { ...s, ownerId: b.ownerId, genreId: primaryGenre(b) };
        })
      );

      const page = order.slice(offset, offset + limit).map((id) => byId.get(id));
      return {
        reference: point,
        data: page.map((b) => {
          const km = distanceKm.get(b.ownerId);
          return {
            ...toDto(b),
            distanceMeters: km == null ? null : Math.round(km * 1000),
            likedByMe: false,
          };
        }),
        pagination: { total: order.length, limit, offset },
      };
    }
  );
}
