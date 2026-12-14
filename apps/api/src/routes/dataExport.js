// =============================================================================
// src/routes/dataExport.js — GDPR data portability export
// =============================================================================
// GET /api/me/export → dump JSON completo dei dati personali dell'utente
// corrente (art. 20 GDPR — data portability). Il client scarica il file
// e puo' importarlo altrove o conservarlo.
// =============================================================================

import { requireUserId } from '../lib/authHelpers.js';
import { coverUrls } from '../lib/covers.js';

/**
 * Tutti i dati personali di un utente (art. 20 GDPR), o null se non esiste.
 * Usato da GET /api/me/export e dal link inviato a un account bloccato
 * (routes/accountBan.js), che non puo' piu' accedere.
 */
export async function buildUserExport(prisma, userId) {
  // Query in parallelo per raccogliere tutto
  const [
    user,
    orgProfile,
    prefs,
    books,
    loansAsRequester,
    loansAsLender,
    posts,
    reviewsWritten,
    reviewsReceived,
    following,
    followers,
    likes,
    watches,
    postReactions,
    notifications,
    reportsFiled,
    moderationCases,
    warnings,
    juror,
    juryVotes,
    picks,
  ] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.organizationProfile.findUnique({ where: { userId } }),
    prisma.userPreference.findUnique({ where: { userId } }),
    prisma.book.findMany({
      where: { ownerId: userId },
      include: { categories: { include: { category: true } } },
    }),
    prisma.loanRequest.findMany({
      where: { requesterId: userId },
      include: { messages: true },
    }),
    prisma.loanRequest.findMany({
      where: { lenderId: userId },
      include: { messages: true },
    }),
    prisma.post.findMany({ where: { authorId: userId } }),
    prisma.review.findMany({ where: { reviewerId: userId } }),
    prisma.review.findMany({ where: { targetUserId: userId } }),
    prisma.follow.findMany({
      where: { followerId: userId },
      include: {
        followed: {
          select: {
            id: true,
            username: true,
            displayName: true,
            city: true,
            accountType: true,
            avatarUrl: true,
            avatarIcon: true,
          },
        },
      },
    }),
    prisma.follow.findMany({
      where: { followedId: userId },
      include: {
        follower: {
          select: {
            id: true,
            username: true,
            displayName: true,
            city: true,
            accountType: true,
            avatarUrl: true,
            avatarIcon: true,
          },
        },
      },
    }),
    prisma.like.findMany({ where: { userId }, select: { bookId: true } }),
    prisma.bookWatch.findMany({ where: { userId }, select: { bookId: true, createdAt: true } }),
    prisma.postReaction.findMany({
      where: { userId },
      select: { postId: true, emoji: true, createdAt: true },
    }),
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        type: true,
        message: true,
        bookId: true,
        loanId: true,
        createdAt: true,
        readAt: true,
      },
    }),
    // Moderazione: segnalazioni fatte, casi sulla propria libreria (senza
    // i nomi di chi ha segnalato), avvertimenti
    prisma.libraryReport.findMany({
      where: { reporterId: userId },
      select: {
        reason: true,
        note: true,
        createdAt: true,
        case: { select: { targetId: true } },
      },
    }),
    prisma.moderationCase.findMany({
      where: { targetId: userId },
      select: {
        id: true,
        status: true,
        createdAt: true,
        defense: true,
        defenseAt: true,
        decidedAt: true,
        decisionNote: true,
        reports: { select: { reason: true, note: true, createdAt: true } },
      },
    }),
    prisma.userWarning.findMany({
      where: { userId },
      select: {
        caseId: true,
        createdAt: true,
        expiresAt: true,
        revokedAt: true,
        appealText: true,
        appealAt: true,
        appealOutcome: true,
        appealNote: true,
      },
    }),
    // Giuria: candidatura e voti (visibili solo all'amministrazione)
    prisma.juror.findUnique({
      where: { userId },
      select: {
        status: true,
        motivation: true,
        appliedAt: true,
        decidedAt: true,
        statusNote: true,
      },
    }),
    prisma.caseJuror.findMany({
      where: { jurorId: userId },
      select: {
        caseId: true,
        vote: true,
        comment: true,
        assignedAt: true,
        votedAt: true,
        expiredAt: true,
      },
    }),
    // «Consigliati da…» della propria libreria
    prisma.libraryPick.findMany({ where: { userId }, orderBy: { position: 'asc' } }),
  ]);

  if (!user) return null;

  const dtoUser = {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    accountType: user.accountType,
    bio: user.bio,
    city: user.city,
    avatarUrl: user.avatarUrl,
    avatarIcon: user.avatarIcon ?? null,
    lat: user.lat,
    lng: user.lng,
    locationPrecision: user.locationPrecision,
    role: user.role,
    status: user.status,
    bannedAt: user.bannedAt ? user.bannedAt.toISOString() : null,
    deletionDueAt: user.deletionDueAt ? user.deletionDueAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
    organizationSince: user.organizationSince ? user.organizationSince.toISOString() : null,
  };

  return {
    exportedAt: new Date().toISOString(),
    format: 'json',
    version: '1',
    user: dtoUser,
    email: user.email, // presente solo nell'export owner-only
    orgProfile: orgProfile
      ? {
          ...orgProfile,
          createdAt: orgProfile.createdAt.toISOString(),
          updatedAt: orgProfile.updatedAt.toISOString(),
        }
      : null,
    prefs: prefs ? { ...prefs, updatedAt: prefs.updatedAt.toISOString() } : null,
    picks: picks.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() })),
    books: books.map(({ coverKey, ...b }) => ({
      ...b,
      // Copertina caricata: indirizzi dei file (scaricabili finche' l'account esiste)
      ...coverUrls(coverKey),
      createdAt: b.createdAt?.toISOString(),
      updatedAt: b.updatedAt?.toISOString(),
      categories: b.categories.map((bc) => ({ id: bc.category.id, name: bc.category.name })),
    })),
    loansAsRequester,
    loansAsLender,
    posts,
    reviewsWritten,
    reviewsReceived,
    follows: {
      following: following.map((f) => f.followed),
      followers: followers.map((f) => f.follower),
    },
    likes: likes.map((l) => l.bookId),
    // Avvisi «Avvisami» ancora attivi (volume e data della richiesta)
    availabilityAlerts: watches,
    postReactions,
    notifications,
    moderation: {
      reportsFiled: reportsFiled.map(({ case: c, ...r }) => ({ ...r, targetId: c.targetId })),
      casesOnMyLibrary: moderationCases,
      warnings,
      juror,
      juryVotes,
    },
  };
}

export default async function dataExportRoutes(fastify) {
  fastify.get(
    '/api/me/export',
    {
      schema: {
        tags: ['Users'],
        summary: 'Export completo dei propri dati (GDPR)',
      },
    },
    async (request, reply) => {
      const userId = await requireUserId(request);

      const payload = await buildUserExport(fastify.prisma, userId);
      if (!payload) {
        return reply
          .code(404)
          .send({ error: { code: 'NOT_FOUND', message: 'Utente non trovato' } });
      }

      // Filename friendly (fallback se username ha caratteri strani)
      const safeUsername = (payload.user.username || 'user').replace(/[^a-z0-9_-]/gi, '_');
      reply.header('Content-Type', 'application/json');
      reply.header(
        'Content-Disposition',
        `attachment; filename="lookup-export-${safeUsername}-${Date.now()}.json"`
      );
      return payload;
    }
  );
}
