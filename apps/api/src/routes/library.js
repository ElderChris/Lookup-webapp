// =============================================================================
// src/routes/library.js — Aggregato per profile page
// =============================================================================
// Endpoint pesante che restituisce in un'unica request tutto cio' che serve
// per la pagina della libreria e le impostazioni: user + org profile + prefs + stats.
//
// Sostituisce il legacy API.getLibraryData (localStorage).
// Route:
//   GET /api/users/:id/library  → aggregato pubblico
//   GET /api/libraries          → librerie ordinate per vicinanza e attivita'
// =============================================================================

import { getCurrentUserId } from '../lib/authHelpers.js';
import { listLibraries } from '../lib/libraries.js';
import { listPicks } from './prefs.js';

export default async function libraryRoutes(fastify) {
  fastify.get(
    '/api/users/:id/library',
    {
      schema: {
        tags: ['Users'],
        summary: 'Aggregato profilo utente (per profile page)',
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

      // 8 query paralleli — indicizzate, veloci
      const [
        user,
        orgProfile,
        prefs,
        booksCount,
        booksAvailable,
        loansAgg,
        followsAgg,
        reviewsAgg,
        isFollowingRow,
      ] = await Promise.all([
        fastify.prisma.user.findUnique({
          where: { id },
          select: {
            id: true,
            username: true,
            displayName: true,
            accountType: true,
            bio: true,
            city: true,
            avatarUrl: true,
            avatarIcon: true,
            acceptsLoans: true,
            lat: true,
            lng: true,
            locationPrecision: true,
            publicCity: true,
            publicLat: true,
            publicLng: true,
            role: true,
            status: true,
            createdAt: true,
          },
        }),
        fastify.prisma.organizationProfile.findUnique({ where: { userId: id } }),
        fastify.prisma.userPreference.findUnique({ where: { userId: id } }),
        fastify.prisma.book.count({ where: { ownerId: id, status: 'active' } }),
        fastify.prisma.book.count({ where: { ownerId: id, status: 'active', available: true } }),
        // Aggregate loans as either lender (owner) or requester
        fastify.prisma.$queryRawUnsafe(
          `
          SELECT
            SUM(CASE WHEN status = 'returned' THEN 1 ELSE 0 END)::int AS completed,
            SUM(CASE WHEN status IN ('requested','confirmed','borrowed','returning') THEN 1 ELSE 0 END)::int AS active
          FROM loan_requests WHERE lender_id = $1 OR requester_id = $1
        `,
          id
        ),
        Promise.all([
          fastify.prisma.follow.count({
            where: { followedId: id, follower: { status: 'active' } },
          }),
          fastify.prisma.follow.count({
            where: { followerId: id, followed: { status: 'active' } },
          }),
        ]),
        fastify.prisma.$queryRawUnsafe(
          `
          SELECT COUNT(*)::int AS cnt, AVG(rating)::float AS avg_rating
          FROM reviews r JOIN users w ON w.id = r.reviewer_id AND w.status = 'active'
          WHERE r.target_user_id = $1
        `,
          id
        ),
        currentUserId && currentUserId !== id
          ? fastify.prisma.follow.findFirst({
              where: { followerId: currentUserId, followedId: id },
              // Follow ha chiave composta (followerId, followedId): niente id
              select: { followerId: true },
            })
          : Promise.resolve(null),
      ]);

      if (!user)
        return reply
          .code(404)
          .send({ error: { code: 'NOT_FOUND', message: 'Utente non trovato' } });

      const [followersCount, followingCount] = followsAgg;
      const loanRow = loansAgg[0] || { completed: 0, active: 0 };
      const reviewRow = reviewsAgg[0] || { cnt: 0, avg_rating: null };

      // Il proprietario vede la propria posizione reale; gli altri quella
      // pubblica, secondo la privacy scelta
      const isOwner = currentUserId === id;
      const dtoUser = {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        accountType: user.accountType,
        bio: user.bio,
        city: isOwner ? user.city : user.publicCity,
        avatarUrl: user.avatarUrl,
        avatarIcon: user.avatarIcon ?? null,
        // Prestiti in pausa (Impostazioni, «Preferenze»): visibile a tutti,
        // spiega perche' i volumi non si possono chiedere
        acceptsLoans: user.acceptsLoans,
        lat: isOwner ? user.lat : user.publicLat,
        lng: isOwner ? user.lng : user.publicLng,
        ...(isOwner ? { locationPrecision: user.locationPrecision } : {}),
        role: user.role,
        status: user.status,
        createdAt: user.createdAt.toISOString(),
      };

      const dtoOrg = orgProfile
        ? {
            userId: orgProfile.userId,
            legalName: orgProfile.legalName,
            orgCategory: orgProfile.orgCategory,
            contactPerson: orgProfile.contactPerson,
            website: orgProfile.website,
            publicEmail: orgProfile.publicEmail,
            publicPhone: orgProfile.publicPhone,
            publicAddress: orgProfile.publicAddress,
            openingHours: orgProfile.openingHours,
            createdAt: orgProfile.createdAt.toISOString(),
            updatedAt: orgProfile.updatedAt.toISOString(),
          }
        : null;

      const dtoPrefs = prefs
        ? {
            userId: prefs.userId,
            viewMode: prefs.viewMode,
            theme: prefs.theme,
            background: prefs.background,
            sortBy: prefs.sortBy,
            updatedAt: prefs.updatedAt.toISOString(),
          }
        : null;

      // «Consigliati da…» (fino a 3 volumi con una breve descrizione)
      const picks = await listPicks(fastify.prisma, id);

      return {
        user: dtoUser,
        orgProfile: dtoOrg,
        prefs: dtoPrefs,
        picks,
        stats: {
          booksCount,
          booksAvailable,
          completedLoansCount: loanRow.completed || 0,
          activeLoansCount: loanRow.active || 0,
          followersCount,
          followingCount,
          reviewsReceivedCount: reviewRow.cnt || 0,
          avgRatingReceived: reviewRow.avg_rating,
        },
        isFollowing: currentUserId ? Boolean(isFollowingRow) : null,
      };
    }
  );

  // ===========================================================================
  // GET /api/libraries — "Librerie vicino a te"
  // ===========================================================================
  // Librerie con almeno un volume, ordinate per un punteggio di vicinanza e
  // attivita' (formula in lib/libraries.js).
  fastify.get(
    '/api/libraries',
    {
      schema: {
        tags: ['Users'],
        summary: "Librerie ordinate per vicinanza e attivita'",
        querystring: {
          type: 'object',
          properties: {
            lat: { type: 'number', minimum: -90, maximum: 90 },
            lng: { type: 'number', minimum: -180, maximum: 180 },
            limit: { type: 'integer', minimum: 1, maximum: 50, default: 24 },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const { lat, lng, limit } = request.query;
      if ((lat == null) !== (lng == null)) {
        return reply.status(400).send({
          error: { code: 'INVALID_LOCATION', message: 'Indicare sia lat sia lng' },
        });
      }
      const currentUserId = await getCurrentUserId(request);
      const hasPoint = lat != null;
      const libraries = await listLibraries(fastify.prisma, { lat, lng, currentUserId });

      return {
        reference: hasPoint ? { lat, lng } : null,
        data: libraries.slice(0, limit),
      };
    }
  );
}
