// =============================================================================
// src/routes/jury.js — Giuria della comunita'
// =============================================================================
// Route:
//   GET  /api/me/jury                       ruolo, requisiti, casi assegnati
//   POST /api/me/jury/apply                 candidatura { motivation }
//   POST /api/me/jury/withdraw              rinuncia al ruolo o alla candidatura
//   POST /api/me/jury/cases/:id/vote        voto { vote: warn|dismiss, comment? }
//   GET  /api/admin/jurors                  ?status=candidate|active|revoked|rejected|withdrawn
//   POST /api/admin/jurors/:userId/decision { approve: bool, note? } (anche reintegro)
//   POST /api/admin/jurors/:userId/revoke   { note }
// Regole: lib/moderationFlow.js e progetto-moderazione.md (documentazione locale).
// =============================================================================

import { requireUserId, requireAdmin } from '../lib/authHelpers.js';
import { logAdminAction } from '../lib/adminAudit.js';
import {
  jurorRequirements,
  castVote,
  caseDtoForJuror,
  advancePendingCases,
} from '../lib/moderationFlow.js';
import { sendJurorStatusEmail } from '../lib/moderationEmails.js';
import { notifyJurorStatus } from '../services/notifications.js';

function httpError(statusCode, code, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

const iso = (d) => (d ? d.toISOString() : null);
const USER_BRIEF = { id: true, displayName: true, username: true, accountType: true };

const jurorDto = (j) =>
  j && {
    status: j.status,
    motivation: j.motivation,
    appliedAt: iso(j.appliedAt),
    decidedAt: iso(j.decidedAt),
    statusNote: j.statusNote,
  };

export default async function juryRoutes(fastify) {
  const { prisma } = fastify;
  const ctx = { prisma, log: fastify.log };

  // ===========================================================================
  // GET /api/me/jury
  // ===========================================================================
  fastify.get(
    '/api/me/jury',
    { schema: { tags: ['Moderation'], summary: 'Il mio ruolo di giurato e i casi assegnati' } },
    async (request) => {
      const userId = await requireUserId(request);
      const now = new Date();
      // Casi assegnati con il voto scaduto: passano all'amministrazione
      await advancePendingCases(ctx, now, { jurors: { some: { jurorId: userId } } });
      const [juror, eligibility, seats] = await Promise.all([
        prisma.juror.findUnique({ where: { userId } }),
        jurorRequirements(prisma, userId, now),
        prisma.caseJuror.findMany({
          where: { jurorId: userId },
          orderBy: { assignedAt: 'desc' },
          take: 30,
          include: {
            case: {
              include: {
                target: { select: USER_BRIEF },
                reports: {
                  select: { reason: true, note: true, createdAt: true },
                  orderBy: { createdAt: 'asc' },
                },
              },
            },
          },
        }),
      ]);
      const targetIds = [...new Set(seats.map((s) => s.case.targetId))];
      const warnCounts = targetIds.length
        ? await prisma.userWarning.groupBy({
            by: ['userId'],
            where: { userId: { in: targetIds }, revokedAt: null, expiresAt: { gt: now } },
            _count: { _all: true },
          })
        : [];
      const warnBy = new Map(warnCounts.map((w) => [w.userId, w._count._all]));
      return {
        juror: jurorDto(juror),
        eligibility,
        cases: seats.map((s) => caseDtoForJuror(s, warnBy.get(s.case.targetId) || 0, now)),
        stats: {
          assigned: seats.length,
          voted: seats.filter((s) => s.vote).length,
          expired: seats.filter((s) => s.expiredAt).length,
        },
      };
    }
  );

  // ===========================================================================
  // POST /api/me/jury/apply — Candidatura
  // ===========================================================================
  fastify.post(
    '/api/me/jury/apply',
    {
      schema: {
        tags: ['Moderation'],
        summary: 'Candidati come giurato',
        body: {
          type: 'object',
          required: ['motivation'],
          additionalProperties: false,
          properties: { motivation: { type: 'string', minLength: 20, maxLength: 1000 } },
        },
      },
    },
    async (request) => {
      const userId = await requireUserId(request);
      const motivation = request.body.motivation.trim();
      if (motivation.length < 20) {
        throw httpError(400, 'VALIDATION_ERROR', 'Scrivi almeno 20 caratteri');
      }
      const req = await jurorRequirements(prisma, userId);
      if (!req.ok) {
        throw httpError(
          403,
          'JUROR_REQUIREMENTS',
          `Mancano i requisiti: ${req.missing.join('; ')}`
        );
      }
      const existing = await prisma.juror.findUnique({ where: { userId } });
      if (existing && ['candidate', 'active'].includes(existing.status)) {
        throw httpError(409, 'ALREADY_APPLIED', 'Hai già una candidatura o il ruolo di giurato');
      }
      // Revocati e rifiutati possono ricandidarsi: decide di nuovo l'amministratore
      const data = {
        status: 'candidate',
        motivation,
        appliedAt: new Date(),
        decidedAt: null,
        decidedBy: null,
        statusNote: null,
      };
      const juror = await prisma.juror.upsert({
        where: { userId },
        create: { userId, ...data },
        update: data,
      });
      return jurorDto(juror);
    }
  );

  // ===========================================================================
  // POST /api/me/jury/withdraw — Rinuncia
  // ===========================================================================
  fastify.post(
    '/api/me/jury/withdraw',
    { schema: { tags: ['Moderation'], summary: 'Rinuncia al ruolo di giurato' } },
    async (request) => {
      const userId = await requireUserId(request);
      const res = await prisma.juror.updateMany({
        where: { userId, status: { in: ['candidate', 'active'] } },
        data: { status: 'withdrawn', decidedAt: new Date(), decidedBy: userId, statusNote: null },
      });
      if (res.count === 0) throw httpError(404, 'NOT_FOUND', 'Nessuna candidatura o ruolo attivo');
      // I casi gia' assegnati restano: il voto si puo' ancora dare
      return jurorDto(await prisma.juror.findUnique({ where: { userId } }));
    }
  );

  // ===========================================================================
  // POST /api/me/jury/cases/:id/vote — Voto
  // ===========================================================================
  fastify.post(
    '/api/me/jury/cases/:id/vote',
    {
      schema: {
        tags: ['Moderation'],
        summary: 'Vota su un caso assegnato',
        params: {
          type: 'object',
          properties: { id: { type: 'integer', minimum: 1 } },
          required: ['id'],
        },
        body: {
          type: 'object',
          required: ['vote'],
          additionalProperties: false,
          properties: {
            vote: { type: 'string', enum: ['warn', 'dismiss'] },
            comment: { type: 'string', maxLength: 1000 },
          },
        },
      },
    },
    async (request) => {
      const userId = await requireUserId(request);
      const comment = (request.body.comment || '').trim() || null;
      return castVote(ctx, request.params.id, userId, { vote: request.body.vote, comment });
    }
  );

  // ===========================================================================
  // GET /api/admin/jurors — Candidature e giurati
  // ===========================================================================
  fastify.get(
    '/api/admin/jurors',
    {
      schema: {
        tags: ['Moderation'],
        summary: 'Giurati e candidature (amministratore)',
        querystring: {
          type: 'object',
          properties: {
            status: {
              type: 'string',
              enum: ['candidate', 'active', 'revoked', 'rejected', 'withdrawn'],
            },
          },
        },
      },
    },
    async (request) => {
      await requireAdmin(request, fastify);
      const { status = 'candidate' } = request.query;
      const now = new Date();
      const rows = await prisma.juror.findMany({
        where: { status },
        orderBy: { appliedAt: 'asc' },
        take: 200,
        include: {
          user: { select: { ...USER_BRIEF, createdAt: true, status: true } },
          assignments: { select: { vote: true, expiredAt: true } },
        },
      });
      const [counts, requirements] = await Promise.all([
        prisma.juror.groupBy({ by: ['status'], _count: { _all: true } }),
        Promise.all(rows.map((j) => jurorRequirements(prisma, j.userId, now))),
      ]);
      return {
        data: rows.map((j, i) => ({
          ...jurorDto(j),
          user: { ...j.user, createdAt: iso(j.user.createdAt) },
          requirements: requirements[i],
          assigned: j.assignments.length,
          voted: j.assignments.filter((a) => a.vote).length,
          expired: j.assignments.filter((a) => a.expiredAt).length,
        })),
        counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])),
      };
    }
  );

  async function setJurorStatus(request, userId, status, note) {
    const adminId = await requireAdmin(request, fastify);
    const juror = await prisma.juror.findUnique({ where: { userId } });
    if (!juror) throw httpError(404, 'NOT_FOUND', 'Giurato non trovato');
    if (status === 'active') {
      const req = await jurorRequirements(prisma, userId);
      if (!req.ok) {
        throw httpError(
          409,
          'JUROR_REQUIREMENTS',
          `Mancano i requisiti: ${req.missing.join('; ')}`
        );
      }
    }
    const updated = await prisma.juror.update({
      where: { userId },
      data: { status, decidedAt: new Date(), decidedBy: adminId, statusNote: note || null },
    });
    await logAdminAction(fastify, request, {
      adminId,
      action: 'juror.update',
      targetType: 'user',
      targetId: userId,
      payload: { status },
    });
    await notifyJurorStatus(ctx, { userId, status });
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, displayName: true },
    });
    setImmediate(() => {
      sendJurorStatusEmail(user, { status, note }, request.log).catch((err) =>
        request.log.warn({ err: err.message }, '[jury] email failed')
      );
    });
    return jurorDto(updated);
  }

  const userParams = {
    type: 'object',
    properties: { userId: { type: 'string', minLength: 1, maxLength: 40 } },
    required: ['userId'],
  };

  // ===========================================================================
  // POST /api/admin/jurors/:userId/decision — Accetta o rifiuta (anche reintegro)
  // ===========================================================================
  fastify.post(
    '/api/admin/jurors/:userId/decision',
    {
      schema: {
        tags: ['Moderation'],
        summary: 'Accetta o rifiuta un giurato',
        params: userParams,
        body: {
          type: 'object',
          required: ['approve'],
          additionalProperties: false,
          properties: {
            approve: { type: 'boolean' },
            note: { type: 'string', maxLength: 1000 },
          },
        },
      },
    },
    async (request) => {
      const { approve } = request.body;
      const note = (request.body.note || '').trim() || null;
      return setJurorStatus(request, request.params.userId, approve ? 'active' : 'rejected', note);
    }
  );

  // ===========================================================================
  // POST /api/admin/jurors/:userId/revoke — Revoca
  // ===========================================================================
  fastify.post(
    '/api/admin/jurors/:userId/revoke',
    {
      schema: {
        tags: ['Moderation'],
        summary: 'Revoca il ruolo di giurato',
        params: userParams,
        body: {
          type: 'object',
          required: ['note'],
          additionalProperties: false,
          properties: { note: { type: 'string', minLength: 10, maxLength: 1000 } },
        },
      },
    },
    async (request) => setJurorStatus(request, request.params.userId, 'revoked', request.body.note)
  );
}
