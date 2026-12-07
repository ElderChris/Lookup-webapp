// =============================================================================
// src/routes/users.js
// =============================================================================
// Endpoint REST per utenti, recensioni e follow.
//
//   GET    /api/users/me                      Profilo completo current user
//   GET    /api/users/:id                     Profilo pubblico
//   PATCH  /api/users/me                      Aggiorna profilo (incl. OrgProfile)
//   POST   /api/me/organization               Trasforma l'account Persona in Ente
//   GET    /api/users/:id/avatar              Foto profilo (immagine)
//
//   GET    /api/users/:id/reviews             Recensioni ricevute o scritte (paginated)
//   GET    /api/users/:id/reviews/me          Propria recensione + se si puo' recensire
//   POST   /api/users/:id/reviews             Crea/aggiorna recensione (upsert)
//   DELETE /api/users/:targetId/reviews/me    Cancella propria recensione
//
//   POST   /api/users/:id/follow              Follow
//   DELETE /api/users/:id/follow              Unfollow
//   GET    /api/users/:id/followers           Lista follower (summary)
//   GET    /api/users/:id/following           Lista following (summary)
// =============================================================================

import { getCurrentUserId, requireUserId } from '../lib/authHelpers.js';
import {
  notifyAccountOrganization,
  notifyNewFollower,
  notifyNewReview,
} from '../services/notifications.js';
import { sendOrganizationConvertedEmail } from '../lib/accountEmails.js';
import { isProfileIconFor } from '../lib/profileIcons.js';

// -----------------------------------------------------------------------------
// Helper: DTO
// -----------------------------------------------------------------------------

/**
 * DTO summary di un utente (per liste, follower, following, ecc).
 * Esclude bio, email, preferences. Ottimizzato per response veloci.
 */
function userSummaryDto(u) {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    // Citta' come la vedono gli altri (assente se la posizione e' nascosta)
    city: u.publicCity ?? null,
    accountType: u.accountType,
    avatarUrl: u.avatarUrl,
    avatarIcon: u.avatarIcon ?? null,
  };
}

/**
 * DTO completo di un utente per profilo pubblico.
 * Include counts e organizationProfile se applicabile.
 */
function userPublicDto(u, counts = {}) {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    bio: u.bio,
    // Posizione pubblica secondo la privacy scelta (vedi location_precision)
    city: u.publicCity ?? null,
    lat: u.publicLat ?? null,
    lng: u.publicLng ?? null,
    accountType: u.accountType,
    avatarUrl: u.avatarUrl,
    avatarIcon: u.avatarIcon ?? null,
    libraryRole: u.libraryRole,
    publicProfile: u.publicProfile,
    createdAt: u.createdAt,
    counts: {
      books: counts.books ?? 0,
      followers: counts.followers ?? 0,
      following: counts.following ?? 0,
      reviewsReceived: counts.reviewsReceived ?? 0,
    },
    averageRating: counts.averageRating ?? null,
    organizationProfile: u.organizationProfile || null,
  };
}

/**
 * DTO privato (per /api/users/me): include email, preferenze.
 */
function userPrivateDto(u, counts = {}) {
  return {
    ...userPublicDto(u, counts),
    // Al proprietario: posizione reale e livello di privacy scelto
    city: u.city,
    lat: u.lat,
    lng: u.lng,
    locationPrecision: u.locationPrecision,
    // "Accetto richieste di prestito" (impostazioni del profilo)
    acceptsLoans: u.acceptsLoans,
    email: u.email,
    emailVerified: u.emailVerified,
    role: u.role,
    status: u.status,
    welcomeIndex: u.welcomeIndex,
    lastLoginAt: u.lastLoginAt,
    preferences: u.preferences || null,
  };
}

/**
 * DTO di una review con reviewer summary.
 */
function reviewDto(r) {
  return {
    id: r.id,
    targetUserId: r.targetUserId,
    reviewer: r.reviewer ? userSummaryDto(r.reviewer) : null,
    target: r.target ? userSummaryDto(r.target) : null,
    rating: r.rating,
    text: r.text,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

// Categorie di ente (come in register.js e orgProfile.js)
const ORG_CATEGORIES = [
  'biblioteca_pubblica',
  'biblioteca_comunita',
  'libreria_indipendente',
  'associazione_culturale',
  'centro_studi',
  'scuola',
  'altro',
];

// Foto profilo: data URL accettati (immagine gia' ritagliata dal client)
const AVATAR_DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;

// Recensioni: testo minimo (dopo trim)
const REVIEW_MIN_TEXT = 20;

/**
 * Si puo' recensire un utente solo dopo almeno un prestito concluso
 * (stato `returned`) con lui, in una qualsiasi delle due direzioni.
 */
async function hasCompletedLoan(prisma, a, b) {
  const n = await prisma.loanRequest.count({
    where: {
      status: 'returned',
      OR: [
        { requesterId: a, lenderId: b },
        { requesterId: b, lenderId: a },
      ],
    },
  });
  return n > 0;
}

const REVIEW_USER_SELECT = {
  id: true,
  username: true,
  displayName: true,
  publicCity: true,
  accountType: true,
  avatarUrl: true,
  avatarIcon: true,
};

// -----------------------------------------------------------------------------
// Helper: query counts + averageRating in parallelo per un user
// -----------------------------------------------------------------------------

async function fetchUserCounts(prisma, userId) {
  const [books, followers, following, reviewsAgg] = await Promise.all([
    prisma.book.count({ where: { ownerId: userId, status: 'active' } }),
    prisma.follow.count({ where: { followedId: userId, follower: { status: 'active' } } }),
    prisma.follow.count({ where: { followerId: userId, followed: { status: 'active' } } }),
    prisma.review.aggregate({
      where: { targetUserId: userId, reviewer: { status: 'active' } },
      _count: { _all: true },
      _avg: { rating: true },
    }),
  ]);

  return {
    books,
    followers,
    following,
    reviewsReceived: reviewsAgg._count._all,
    averageRating:
      reviewsAgg._avg.rating != null
        ? Math.round(reviewsAgg._avg.rating * 10) / 10 // 1 decimal
        : null,
  };
}

// -----------------------------------------------------------------------------
// Plugin Fastify
// -----------------------------------------------------------------------------

export default async function usersRoutes(fastify) {
  // ===========================================================================
  // GET /api/users/me — Profilo completo current user
  // ===========================================================================
  fastify.get('/api/users/me', async (request, reply) => {
    const userId = await requireUserId(request);

    const user = await fastify.prisma.user.findUnique({
      where: { id: userId },
      include: {
        preferences: true,
        organizationProfile: true,
      },
    });

    if (!user) {
      return reply.status(404).send({
        error: { code: 'NOT_FOUND', message: 'Utente non trovato' },
      });
    }

    const counts = await fetchUserCounts(fastify.prisma, userId);
    return userPrivateDto(user, counts);
  });

  // ===========================================================================
  // GET /api/users/:id — Profilo pubblico (+ isFollowing se auth)
  // ===========================================================================
  fastify.get(
    '/api/users/:id',
    {
      schema: {
        params: {
          type: 'object',
          properties: { id: { type: 'string', minLength: 1, maxLength: 40 } },
          required: ['id'],
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params;
      const currentUserId = await getCurrentUserId(request);

      const user = await fastify.prisma.user.findUnique({
        where: { id },
        include: { organizationProfile: true },
      });

      if (!user || user.status === 'deleted') {
        return reply.status(404).send({
          error: { code: 'NOT_FOUND', message: `Utente con id ${id} non trovato` },
        });
      }

      if (!user.publicProfile && currentUserId !== id) {
        return reply.status(403).send({
          error: { code: 'PROFILE_PRIVATE', message: 'Profilo privato' },
        });
      }

      const counts = await fetchUserCounts(fastify.prisma, id);
      const dto = userPublicDto(user, counts);

      // Se auth, indica se current user segue questo profilo
      if (currentUserId && currentUserId !== id) {
        const follow = await fastify.prisma.follow.findUnique({
          where: { followerId_followedId: { followerId: currentUserId, followedId: id } },
        });
        dto.isFollowing = follow !== null;
      } else {
        dto.isFollowing = currentUserId === id ? null : false;
      }

      return dto;
    }
  );

  // ===========================================================================
  // PATCH /api/users/me — Aggiorna profilo (incl. OrgProfile se org)
  // ===========================================================================
  fastify.patch(
    '/api/users/me',
    {
      schema: {
        body: {
          type: 'object',
          properties: {
            // Campi User base
            displayName: { type: 'string', minLength: 1, maxLength: 100 },
            bio: { type: 'string', maxLength: 5000 },
            city: { type: 'string', maxLength: 150 },
            // Posizione: lat e lng insieme; null su entrambe la rimuove
            // Tipi multipli e non anyOf: con la coercizione di Fastify, anyOf
            // trasformerebbe null in 0 (o in stringa vuota)
            lat: { type: ['number', 'null'], minimum: -90, maximum: 90 },
            lng: { type: ['number', 'null'], minimum: -180, maximum: 180 },
            // Privacy della posizione: 0 nascosta, 1 citta', 2 zona, 3 esatta
            locationPrecision: { type: 'integer', minimum: 0, maximum: 3 },
            avatarUrl: { type: 'string', format: 'uri', maxLength: 500 },
            // Foto profilo come data URL (JPEG/PNG/WebP); null la rimuove
            avatarDataUrl: {
              type: ['string', 'null'],
              maxLength: 1_000_000,
              pattern: AVATAR_DATA_URL.source,
            },
            // Icona del profilo (persone ed enti hanno set diversi); null
            // torna all'iniziale del nome
            avatarIcon: { type: ['string', 'null'], maxLength: 30 },
            // Lettore (borrower) o curatore della propria libreria. Si torna
            // lettore solo da persona senza volumi (vedi sotto)
            libraryRole: { type: 'string', enum: ['borrower', 'curator'] },
            publicProfile: { type: 'boolean' },
            // false: volumi fuori da ricerche, mappa ed elenchi e nessuna
            // nuova richiesta di prestito (restano nella pagina della libreria)
            acceptsLoans: { type: 'boolean' },
            // Campi OrganizationProfile (validi solo se accountType=='organization')
            organization: {
              type: 'object',
              properties: {
                legalName: { type: 'string', maxLength: 200 },
                orgCategory: {
                  type: 'string',
                  enum: [
                    'biblioteca_pubblica',
                    'biblioteca_comunita',
                    'libreria_indipendente',
                    'associazione_culturale',
                    'centro_studi',
                    'scuola',
                    'altro',
                  ],
                },
                contactPerson: { type: 'string', maxLength: 120 },
                // Facoltativi: null li cancella
                website: { type: ['string', 'null'], format: 'uri', maxLength: 300 },
                publicEmail: { type: ['string', 'null'], format: 'email', maxLength: 255 },
                publicPhone: { type: ['string', 'null'], maxLength: 30 },
                publicAddress: { type: 'string', maxLength: 200 },
                openingHours: { type: 'string', maxLength: 5000 },
              },
              additionalProperties: false,
            },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const userId = await requireUserId(request);
      const { organization, ...userPatch } = request.body;

      const hasLat = 'lat' in userPatch;
      const hasLng = 'lng' in userPatch;
      if (hasLat !== hasLng || (userPatch.lat === null) !== (userPatch.lng === null)) {
        return reply.status(400).send({
          error: {
            code: 'INVALID_LOCATION',
            message: 'Latitudine e longitudine vanno indicate insieme',
          },
        });
      }

      // La foto e' salvata nel database e servita da /api/users/:id/avatar:
      // avatarUrl punta a quell'indirizzo, con una versione per la cache.
      if ('avatarDataUrl' in userPatch) {
        userPatch.avatarUrl = userPatch.avatarDataUrl
          ? `/api/users/${userId}/avatar?v=${Date.now()}`
          : null;
      }

      const current = await fastify.prisma.user.findUnique({
        where: { id: userId },
        select: { accountType: true, organizationProfile: { select: { userId: true } } },
      });

      if (!current) {
        return reply.status(404).send({
          error: { code: 'NOT_FOUND', message: 'Utente non trovato' },
        });
      }

      // Lettore = persona senza volumi (stessa regola dell'iscrizione,
      // libraryRoleFor in register.js): un ente cura sempre la propria
      // libreria e chi ha volumi pubblicati non torna lettore
      if (userPatch.libraryRole === 'borrower') {
        if (current.accountType === 'organization') {
          return reply.status(400).send({
            error: {
              code: 'INVALID_LIBRARY_ROLE',
              message: 'Un ente cura sempre la propria libreria',
            },
          });
        }
        const books = await fastify.prisma.book.count({
          where: { ownerId: userId, status: { not: 'removed' } },
        });
        if (books > 0) {
          return reply.status(409).send({
            error: {
              code: 'LIBRARY_HAS_BOOKS',
              message: 'La libreria ha dei volumi: per tornare lettore vanno prima tolti',
            },
          });
        }
      }

      if (userPatch.avatarIcon && !isProfileIconFor(userPatch.avatarIcon, current.accountType)) {
        return reply.status(400).send({
          error: {
            code: 'INVALID_ICON',
            message: 'Icona non disponibile per questo tipo di account',
          },
        });
      }

      if (organization && current.accountType !== 'organization') {
        return reply.status(400).send({
          error: {
            code: 'INVALID_FIELD',
            message: 'Il campo "organization" è valido solo per account type "organization"',
          },
        });
      }

      // Transazione: update User + upsert OrganizationProfile atomici
      const updated = await fastify.prisma.$transaction(async (tx) => {
        const u = await tx.user.update({
          where: { id: userId },
          data: userPatch,
          include: {
            preferences: true,
            organizationProfile: true,
          },
        });

        if (organization) {
          // upsert: aggiorna se esiste, crea se manca (es. legalName obbligatorio al create)
          if (u.organizationProfile) {
            await tx.organizationProfile.update({
              where: { userId },
              data: organization,
            });
          } else {
            if (!organization.legalName) {
              throw Object.assign(
                new Error('legalName è obbligatorio per creare un profilo organizzazione'),
                { statusCode: 400, code: 'MISSING_FIELD' }
              );
            }
            await tx.organizationProfile.create({
              data: { userId, ...organization },
            });
          }
          // ricarica con orgProfile aggiornato
          return tx.user.findUnique({
            where: { id: userId },
            include: { preferences: true, organizationProfile: true },
          });
        }

        return u;
      });

      const counts = await fetchUserCounts(fastify.prisma, userId);
      return userPrivateDto(updated, counts);
    }
  );

  // ===========================================================================
  // POST /api/me/organization — Trasforma l'account Persona in Ente
  // ===========================================================================
  // In autonomia, senza approvazione: come all'iscrizione, gli enti non sono
  // verificati. Restano volumi, prestiti, recensioni, follower e post; da qui
  // in poi compaiono con il nome dell'ente. Si torna persona solo
  // dall'amministrazione. Bloccata durante un caso di moderazione aperto sulla
  // libreria: chi giudica deve vedere la stessa identita' segnalata.
  fastify.post(
    '/api/me/organization',
    {
      // Riuscita una sola volta per account: il limite ferma solo i tentativi
      // ripetuti (10 ogni 15 minuti per indirizzo)
      config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
      schema: {
        tags: ['Users'],
        summary: "Trasforma l'account Persona in Ente",
        body: {
          type: 'object',
          additionalProperties: false,
          required: ['organization', 'confirmRepresentative'],
          properties: {
            organization: {
              type: 'object',
              additionalProperties: false,
              required: ['legalName', 'orgCategory'],
              properties: {
                legalName: { type: 'string', minLength: 1, maxLength: 200 },
                orgCategory: { type: 'string', enum: ORG_CATEGORIES },
                contactPerson: { type: 'string', maxLength: 120 },
                website: { type: 'string', format: 'uri', maxLength: 300 },
                publicEmail: { type: 'string', format: 'email', maxLength: 255 },
                publicPhone: { type: 'string', maxLength: 30 },
                publicAddress: { type: 'string', maxLength: 200 },
                openingHours: { type: 'string', maxLength: 2000 },
              },
            },
            // Nome mostrato sul sito; se manca resta quello di oggi
            displayName: { type: 'string', minLength: 1, maxLength: 100 },
            bio: { type: 'string', maxLength: 5000 },
            city: { type: 'string', maxLength: 150 },
            // Posizione della sede: lat e lng insieme
            lat: { type: 'number', minimum: -90, maximum: 90 },
            lng: { type: 'number', minimum: -180, maximum: 180 },
            // Se manca resta la privacy scelta da persona
            locationPrecision: { type: 'integer', minimum: 0, maximum: 3 },
            // Chi gestisce l'account dichiara di rappresentare l'ente
            confirmRepresentative: { type: 'boolean', const: true },
          },
        },
      },
    },
    async (request, reply) => {
      const userId = await requireUserId(request);
      const b = request.body;
      const fail = (status, code, message) =>
        reply.status(status).send({ error: { code, message } });

      if ('lat' in b !== 'lng' in b) {
        return fail(400, 'INVALID_LOCATION', 'Latitudine e longitudine vanno indicate insieme');
      }

      const user = await fastify.prisma.user.findUnique({
        where: { id: userId },
        select: { accountType: true, status: true, emailVerified: true },
      });
      if (!user) return fail(404, 'NOT_FOUND', 'Utente non trovato');
      if (user.accountType === 'organization') {
        return fail(409, 'ALREADY_ORGANIZATION', "L'account è già un ente");
      }
      if (user.status !== 'active' || !user.emailVerified) {
        return fail(
          403,
          'ACCOUNT_NOT_ACTIVE',
          "L'account deve essere attivo e con l'email confermata"
        );
      }
      const openCases = await fastify.prisma.moderationCase.count({
        where: { targetId: userId, status: 'open' },
      });
      if (openCases > 0) {
        return fail(
          409,
          'MODERATION_CASE_OPEN',
          'Durante una segnalazione in corso sulla tua libreria il tipo di account non cambia'
        );
      }

      const clean = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
      const o = b.organization;
      const legalName = o.legalName.trim();
      if (!legalName) return fail(400, 'MISSING_LEGAL_NAME', "Indica la denominazione dell'ente");
      const now = new Date();
      const org = {
        legalName,
        orgCategory: o.orgCategory,
        contactPerson: clean(o.contactPerson),
        website: clean(o.website),
        publicEmail: clean(o.publicEmail),
        publicPhone: clean(o.publicPhone),
        publicAddress: clean(o.publicAddress),
        openingHours: clean(o.openingHours),
        representationDeclaredAt: now,
      };

      const updated = await fastify.prisma.$transaction(async (tx) => {
        // Solo se e' ancora persona: due richieste insieme non passano entrambe
        const changed = await tx.user.updateMany({
          where: { id: userId, accountType: 'person' },
          data: {
            accountType: 'organization',
            // Un ente cura sempre la propria libreria (vedi libraryRoleFor)
            libraryRole: 'curator',
            organizationSince: now,
            // Le icone delle persone non valgono per gli enti: torna l'iniziale
            avatarIcon: null,
            ...(clean(b.displayName) && { displayName: clean(b.displayName) }),
            ...('bio' in b && { bio: clean(b.bio) }),
            ...('city' in b && { city: clean(b.city) }),
            ...('lat' in b && { lat: b.lat, lng: b.lng }),
            ...('locationPrecision' in b && { locationPrecision: b.locationPrecision }),
          },
        });
        if (changed.count === 0) return null;
        // Un profilo d'ente rimasto da prima (non dovrebbe esserci) si sovrascrive
        await tx.organizationProfile.upsert({
          where: { userId },
          create: { userId, ...org },
          update: org,
        });
        return tx.user.findUnique({
          where: { id: userId },
          include: { preferences: true, organizationProfile: true },
        });
      });
      if (!updated) return fail(409, 'ALREADY_ORGANIZATION', "L'account è già un ente");

      request.log.info({ userId }, '[account] persona trasformata in ente');
      // Avviso per email (sicurezza) e notifica: non bloccano la risposta
      sendOrganizationConvertedEmail(updated, legalName).catch((err) =>
        request.log.warn({ err: err.message }, '[account] email trasformazione non inviata')
      );
      await notifyAccountOrganization(
        { prisma: fastify.prisma, log: request.log },
        { userId, legalName }
      );

      const counts = await fetchUserCounts(fastify.prisma, userId);
      return userPrivateDto(updated, counts);
    }
  );

  // ===========================================================================
  // GET /api/users/:id/avatar — Foto profilo
  // ===========================================================================
  // L'indirizzo con ?v= cambia a ogni nuova foto: la risposta e' immutabile.
  fastify.get(
    '/api/users/:id/avatar',
    {
      schema: {
        params: {
          type: 'object',
          properties: { id: { type: 'string', minLength: 1, maxLength: 40 } },
          required: ['id'],
        },
        querystring: {
          type: 'object',
          properties: { v: { type: 'string', maxLength: 20 } },
        },
      },
    },
    async (request, reply) => {
      const user = await fastify.prisma.user.findUnique({
        where: { id: request.params.id },
        select: { avatarDataUrl: true, status: true },
      });
      const match =
        user && user.status !== 'deleted' ? AVATAR_DATA_URL.exec(user.avatarDataUrl || '') : null;
      if (!match) {
        return reply.status(404).send({
          error: { code: 'NOT_FOUND', message: 'Foto profilo non presente' },
        });
      }
      return reply
        .type(match[1])
        .header(
          'Cache-Control',
          request.query.v ? 'public, max-age=31536000, immutable' : 'no-cache'
        )
        .header('X-Content-Type-Options', 'nosniff')
        .send(Buffer.from(match[2], 'base64'));
    }
  );

  // ===========================================================================
  // GET /api/users/:id/reviews — Recensioni ricevute (paginated)
  // ===========================================================================
  fastify.get(
    '/api/users/:id/reviews',
    {
      schema: {
        params: {
          type: 'object',
          properties: { id: { type: 'string', minLength: 1, maxLength: 40 } },
          required: ['id'],
        },
        querystring: {
          type: 'object',
          properties: {
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            offset: { type: 'integer', minimum: 0, default: 0 },
            role: { type: 'string', enum: ['received', 'written'], default: 'received' },
          },
          additionalProperties: false,
        },
      },
    },
    async (request) => {
      const { id } = request.params;
      const { limit, offset, role } = request.query;

      // role='received' → reviews su questo utente (default)
      //                     role='written'  → reviews scritte da questo utente
      // Solo recensioni con l'altra parte attiva (non sospesa)
      const whereClause =
        role === 'written'
          ? { reviewerId: id, target: { status: 'active' } }
          : { targetUserId: id, reviewer: { status: 'active' } };

      const [reviews, total, agg, byRating] = await Promise.all([
        fastify.prisma.review.findMany({
          where: whereClause,
          skip: offset,
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: {
            reviewer: { select: REVIEW_USER_SELECT },
            target: { select: REVIEW_USER_SELECT },
          },
        }),
        fastify.prisma.review.count({ where: whereClause }),
        fastify.prisma.review.aggregate({
          where: whereClause,
          _avg: { rating: true },
        }),
        fastify.prisma.review.groupBy({
          by: ['rating'],
          where: whereClause,
          _count: { _all: true },
        }),
      ]);

      // Numero di recensioni per voto (1..5), su tutte e non solo sulla pagina
      const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      for (const row of byRating) distribution[row.rating] = row._count._all;

      return {
        data: reviews.map(reviewDto),
        pagination: { total, limit, offset },
        averageRating: agg._avg.rating != null ? Math.round(agg._avg.rating * 10) / 10 : null,
        distribution,
      };
    }
  );

  // ===========================================================================
  // POST /api/users/:id/reviews — Crea/aggiorna recensione (upsert)
  // ===========================================================================
  fastify.post(
    '/api/users/:id/reviews',
    {
      schema: {
        params: {
          type: 'object',
          properties: { id: { type: 'string', minLength: 1, maxLength: 40 } },
          required: ['id'],
        },
        body: {
          type: 'object',
          required: ['rating', 'text'],
          properties: {
            rating: { type: 'integer', minimum: 1, maximum: 5 },
            text: { type: 'string', minLength: 1, maxLength: 2000 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const targetUserId = request.params.id;
      const reviewerId = await requireUserId(request);
      const { rating } = request.body;
      const text = request.body.text.trim();

      if (reviewerId === targetUserId) {
        return reply.status(400).send({
          error: { code: 'SELF_REVIEW', message: 'Non puoi recensire te stesso' },
        });
      }

      const target = await fastify.prisma.user.findUnique({
        where: { id: targetUserId },
        select: { id: true, status: true },
      });
      if (!target || target.status === 'deleted') {
        return reply.status(404).send({
          error: { code: 'NOT_FOUND', message: `Utente con id ${targetUserId} non trovato` },
        });
      }

      if (text.length < REVIEW_MIN_TEXT) {
        return reply.status(400).send({
          error: {
            code: 'TEXT_TOO_SHORT',
            message: `La recensione deve contenere almeno ${REVIEW_MIN_TEXT} caratteri`,
          },
        });
      }

      // Le recensioni sono ancorate a uno scambio reale
      if (!(await hasCompletedLoan(fastify.prisma, reviewerId, targetUserId))) {
        return reply.status(403).send({
          error: {
            code: 'NO_COMPLETED_LOAN',
            message: 'Puoi recensire solo dopo aver concluso un prestito con questo utente',
          },
        });
      }

      // Upsert: crea o aggiorna basandosi su unique (targetUserId, reviewerId)
      const review = await fastify.prisma.review.upsert({
        where: { targetUserId_reviewerId: { targetUserId, reviewerId } },
        create: { targetUserId, reviewerId, rating, text },
        update: { rating, text },
        include: {
          reviewer: { select: REVIEW_USER_SELECT },
          target: { select: REVIEW_USER_SELECT },
        },
      });

      // Notifica al target (non-blocking)
      await notifyNewReview(
        { prisma: fastify.prisma, log: request.log },
        {
          reviewerId,
          targetUserId,
          rating,
          reviewerDisplayName: review.reviewer.displayName,
        }
      );

      return reply.status(201).send(reviewDto(review));
    }
  );

  // ===========================================================================
  // GET /api/users/:id/reviews/me — Propria recensione e permesso
  // ===========================================================================
  // canReview: false con reason 'self' (propria libreria) o
  // 'no-completed-loan' (nessun prestito concluso con l'utente).
  fastify.get(
    '/api/users/:id/reviews/me',
    {
      schema: {
        params: {
          type: 'object',
          properties: { id: { type: 'string', minLength: 1, maxLength: 40 } },
          required: ['id'],
        },
      },
    },
    async (request) => {
      const targetUserId = request.params.id;
      const reviewerId = await requireUserId(request);

      if (reviewerId === targetUserId) {
        return { review: null, canReview: false, reason: 'self' };
      }
      const [review, completed] = await Promise.all([
        fastify.prisma.review.findUnique({
          where: { targetUserId_reviewerId: { targetUserId, reviewerId } },
          include: {
            reviewer: { select: REVIEW_USER_SELECT },
            target: { select: REVIEW_USER_SELECT },
          },
        }),
        hasCompletedLoan(fastify.prisma, reviewerId, targetUserId),
      ]);
      return {
        review: review ? reviewDto(review) : null,
        canReview: completed,
        reason: completed ? null : 'no-completed-loan',
      };
    }
  );

  // ===========================================================================
  // DELETE /api/users/:targetId/reviews/me — Cancella propria recensione
  // ===========================================================================
  fastify.delete(
    '/api/users/:targetId/reviews/me',
    {
      schema: {
        params: {
          type: 'object',
          properties: { targetId: { type: 'string', minLength: 1, maxLength: 40 } },
          required: ['targetId'],
        },
      },
    },
    async (request, reply) => {
      const targetUserId = request.params.targetId;
      const reviewerId = await requireUserId(request);

      try {
        await fastify.prisma.review.delete({
          where: { targetUserId_reviewerId: { targetUserId, reviewerId } },
        });
        return reply.status(204).send();
      } catch (err) {
        if (err.code === 'P2025') {
          return reply.status(404).send({
            error: { code: 'NOT_FOUND', message: 'Nessuna recensione tua su questo utente' },
          });
        }
        throw err;
      }
    }
  );

  // ===========================================================================
  // POST /api/users/:id/follow — Follow
  // ===========================================================================
  fastify.post(
    '/api/users/:id/follow',
    {
      schema: {
        params: {
          type: 'object',
          properties: { id: { type: 'string', minLength: 1, maxLength: 40 } },
          required: ['id'],
        },
      },
    },
    async (request, reply) => {
      const followedId = request.params.id;
      const followerId = await requireUserId(request);

      if (followerId === followedId) {
        return reply.status(400).send({
          error: { code: 'SELF_FOLLOW', message: 'Non puoi seguire te stesso' },
        });
      }

      const target = await fastify.prisma.user.findUnique({
        where: { id: followedId },
        select: { id: true, status: true },
      });
      if (!target || target.status === 'deleted') {
        return reply.status(404).send({
          error: { code: 'NOT_FOUND', message: `Utente con id ${followedId} non trovato` },
        });
      }

      // Idempotente: se esiste già, non errore
      const result = await fastify.prisma.follow.upsert({
        where: { followerId_followedId: { followerId, followedId } },
        create: { followerId, followedId },
        update: {},
      });

      // Notifica al followed (solo se follow NUOVO: createdAt = now)
      // Heuristic: se createdAt e updatedAt-equivalent sono nei 2s, è nuovo
      const isNew = Date.now() - new Date(result.createdAt).getTime() < 2000;
      if (isNew) {
        const follower = await fastify.prisma.user.findUnique({
          where: { id: followerId },
          select: { displayName: true },
        });
        await notifyNewFollower(
          { prisma: fastify.prisma, log: request.log },
          {
            actorId: followerId,
            followedId,
            actorDisplayName: follower.displayName,
          }
        );
      }

      return reply.status(204).send();
    }
  );

  // ===========================================================================
  // DELETE /api/users/:id/follow — Unfollow
  // ===========================================================================
  fastify.delete(
    '/api/users/:id/follow',
    {
      schema: {
        params: {
          type: 'object',
          properties: { id: { type: 'string', minLength: 1, maxLength: 40 } },
          required: ['id'],
        },
      },
    },
    async (request, reply) => {
      const followedId = request.params.id;
      const followerId = await requireUserId(request);

      try {
        await fastify.prisma.follow.delete({
          where: { followerId_followedId: { followerId, followedId } },
        });
      } catch (err) {
        if (err.code !== 'P2025') throw err;
        // se non c'era già, idempotente: 204 lo stesso
      }
      return reply.status(204).send();
    }
  );

  // ===========================================================================
  // GET /api/users/:id/followers — Lista follower (summary)
  // ===========================================================================
  fastify.get(
    '/api/users/:id/followers',
    {
      schema: {
        params: {
          type: 'object',
          properties: { id: { type: 'string', minLength: 1, maxLength: 40 } },
          required: ['id'],
        },
        querystring: {
          type: 'object',
          properties: {
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            offset: { type: 'integer', minimum: 0, default: 0 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request) => {
      const { id } = request.params;
      const { limit, offset } = request.query;

      const [follows, total] = await Promise.all([
        fastify.prisma.follow.findMany({
          where: { followedId: id, follower: { status: 'active' } },
          skip: offset,
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: {
            follower: {
              select: {
                id: true,
                username: true,
                displayName: true,
                publicCity: true,
                accountType: true,
                avatarUrl: true,
                avatarIcon: true,
              },
            },
          },
        }),
        fastify.prisma.follow.count({ where: { followedId: id, follower: { status: 'active' } } }),
      ]);

      return {
        data: follows.map((f) => ({ ...userSummaryDto(f.follower), followedAt: f.createdAt })),
        pagination: { total, limit, offset },
      };
    }
  );

  // ===========================================================================
  // GET /api/users/:id/following — Lista following (summary)
  // ===========================================================================
  fastify.get(
    '/api/users/:id/following',
    {
      schema: {
        params: {
          type: 'object',
          properties: { id: { type: 'string', minLength: 1, maxLength: 40 } },
          required: ['id'],
        },
        querystring: {
          type: 'object',
          properties: {
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            offset: { type: 'integer', minimum: 0, default: 0 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request) => {
      const { id } = request.params;
      const { limit, offset } = request.query;

      const [follows, total] = await Promise.all([
        fastify.prisma.follow.findMany({
          where: { followerId: id, followed: { status: 'active' } },
          skip: offset,
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: {
            followed: {
              select: {
                id: true,
                username: true,
                displayName: true,
                publicCity: true,
                accountType: true,
                avatarUrl: true,
                avatarIcon: true,
              },
            },
          },
        }),
        fastify.prisma.follow.count({ where: { followerId: id, followed: { status: 'active' } } }),
      ]);

      return {
        data: follows.map((f) => ({ ...userSummaryDto(f.followed), followedAt: f.createdAt })),
        pagination: { total, limit, offset },
      };
    }
  );
}
