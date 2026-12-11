// =============================================================================
// src/routes/prefs.js — User preferences
// =============================================================================
// Aspetto della pagina della libreria (lib/appearance.js): sfondo,
// disposizione e ordine dei volumi, volumi consigliati. Il colore della
// copertina (theme) non si sceglie: lo decide lo sfondo. Il disegno della
// copertina dipende dal tipo di libreria.
//
// Route:
//   GET  /api/me/prefs           → ritorna le proprie preferenze
//   PATCH /api/me/prefs          → aggiorna una o piu' preferenze
//   PUT  /api/me/picks           → volumi consigliati (fino a 3)
//   GET  /api/users/:id/prefs    → preferenze pubbliche di un altro utente
//                                  (subset: theme, background)
// =============================================================================

import { requireUserId } from '../lib/authHelpers.js';
import {
  BACKGROUNDS,
  ORG_BACKGROUNDS,
  ORG_VIEW_MODES,
  MAX_PICKS,
  PICK_NOTE_MAX,
  SORT_OPTIONS,
  THEME_OF_BACKGROUND,
  VIEW_MODES,
} from '../lib/appearance.js';
import { toDto as bookToDto } from './books.js';

const PUBLIC_PREF_FIELDS = ['theme', 'background'];

/** Default record se l'utente non ha ancora una riga UserPreference */
const DEFAULT_PREFS = {
  viewMode: 'grid',
  theme: 'classic',
  background: 'carta',
  sortBy: 'recent',
};

function toDto(row, userId) {
  return {
    userId,
    viewMode: row?.viewMode ?? DEFAULT_PREFS.viewMode,
    theme: row?.theme ?? DEFAULT_PREFS.theme,
    background: row?.background ?? DEFAULT_PREFS.background,
    sortBy: row?.sortBy ?? DEFAULT_PREFS.sortBy,
    updatedAt: (row?.updatedAt ?? new Date()).toISOString(),
  };
}

export default async function prefsRoutes(fastify) {
  // ===========================================================================
  // GET /api/me/prefs — Preferenze dell'utente corrente
  // ===========================================================================
  fastify.get(
    '/api/me/prefs',
    { schema: { tags: ['Users'], summary: 'Le mie preferenze' } },
    async (request) => {
      const userId = await requireUserId(request);
      const row = await fastify.prisma.userPreference.findUnique({ where: { userId } });
      return toDto(row, userId);
    }
  );

  // ===========================================================================
  // PATCH /api/me/prefs — Aggiorna proprie preferenze (upsert)
  // ===========================================================================
  fastify.patch(
    '/api/me/prefs',
    {
      schema: {
        tags: ['Users'],
        summary: 'Aggiorna proprie preferenze',
        body: {
          type: 'object',
          additionalProperties: false,
          // Il colore (theme) non si sceglie: lo decide lo sfondo
          properties: {
            viewMode: { type: 'string', enum: [...VIEW_MODES] },
            background: { type: 'string', enum: [...BACKGROUNDS] },
            sortBy: { type: 'string', enum: [...SORT_OPTIONS] },
          },
        },
      },
    },
    async (request, reply) => {
      const userId = await requireUserId(request);
      const patch = { ...request.body };
      // Sfondi e schedario riservati agli enti
      if (ORG_BACKGROUNDS.includes(patch.background) || ORG_VIEW_MODES.includes(patch.viewMode)) {
        const me = await fastify.prisma.user.findUnique({
          where: { id: userId },
          select: { accountType: true },
        });
        if (me?.accountType !== 'organization') {
          return reply.status(400).send({
            error: {
              code: 'ORG_ONLY',
              message: 'Questo sfondo o questa disposizione sono riservati agli enti',
            },
          });
        }
      }
      if (patch.background) patch.theme = THEME_OF_BACKGROUND[patch.background];

      // Upsert: crea il record se manca, altrimenti aggiorna solo i campi passati
      const row = await fastify.prisma.userPreference.upsert({
        where: { userId },
        create: { userId, ...patch },
        update: patch,
      });
      return toDto(row, userId);
    }
  );

  // ===========================================================================
  // PUT /api/me/picks — «Consigliati da…»
  // ===========================================================================
  // Fino a 3 volumi propri, ciascuno con una breve descrizione facoltativa.
  // Sostituisce la scelta precedente; l'ordine e' quello dell'elenco; []
  // toglie la sezione.
  fastify.put(
    '/api/me/picks',
    {
      schema: {
        tags: ['Users'],
        summary: 'Volumi consigliati nella propria libreria',
        body: {
          type: 'object',
          additionalProperties: false,
          required: ['picks'],
          properties: {
            picks: {
              type: 'array',
              maxItems: MAX_PICKS,
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['bookId'],
                properties: {
                  bookId: { type: 'integer', minimum: 1 },
                  note: { type: ['string', 'null'], maxLength: PICK_NOTE_MAX },
                },
              },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const userId = await requireUserId(request);
      const picks = request.body.picks.map((p) => ({
        bookId: p.bookId,
        note: p.note?.trim() || null,
      }));
      const ids = picks.map((p) => p.bookId);
      if (new Set(ids).size !== ids.length) {
        return reply.code(400).send({
          error: { code: 'INVALID_PICKS', message: 'Lo stesso volume compare due volte' },
        });
      }
      const own = await fastify.prisma.book.count({
        where: { id: { in: ids }, ownerId: userId, status: 'active' },
      });
      if (own !== ids.length) {
        return reply.code(400).send({
          error: {
            code: 'INVALID_PICKS',
            message: 'Si possono consigliare solo volumi pubblicati della propria libreria',
          },
        });
      }
      await fastify.prisma.$transaction([
        fastify.prisma.libraryPick.deleteMany({ where: { userId } }),
        fastify.prisma.libraryPick.createMany({
          data: picks.map((p, i) => ({ userId, bookId: p.bookId, note: p.note, position: i + 1 })),
        }),
      ]);
      return { picks: await listPicks(fastify.prisma, userId) };
    }
  );

  // ===========================================================================
  // GET /api/users/:id/prefs — Preferenze pubbliche di un altro utente
  // ===========================================================================
  // Ritorna solo il subset "visibile" (colore e sfondo); viewMode e sortBy
  // si leggono dall'aggregato della libreria.
  fastify.get(
    '/api/users/:id/prefs',
    {
      schema: {
        tags: ['Users'],
        summary: 'Preferenze pubbliche di un utente',
        params: {
          type: 'object',
          properties: { id: { type: 'string', minLength: 1, maxLength: 40 } },
          required: ['id'],
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params;
      const user = await fastify.prisma.user.findUnique({ where: { id }, select: { id: true } });
      if (!user)
        return reply
          .code(404)
          .send({ error: { code: 'NOT_FOUND', message: 'Utente non trovato' } });

      const row = await fastify.prisma.userPreference.findUnique({ where: { userId: id } });
      const full = toDto(row, id);
      // Espone solo i campi pubblici
      const publicOnly = { userId: id, updatedAt: full.updatedAt };
      for (const f of PUBLIC_PREF_FIELDS) publicOnly[f] = full[f];
      return publicOnly;
    }
  );
}

/** Consigliati di una libreria, in ordine, solo volumi pubblicati */
export async function listPicks(prisma, userId) {
  const rows = await prisma.libraryPick.findMany({
    where: { userId, book: { status: 'active' } },
    orderBy: { position: 'asc' },
    include: {
      book: {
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
      },
    },
  });
  return rows.map((r) => ({ position: r.position, note: r.note, book: bookToDto(r.book) }));
}
