// =============================================================================
// src/routes/moderation.js — Moderazione comunitaria delle librerie
// =============================================================================
// Segnalazione di una libreria, risposta della libreria segnalata,
// decisione dell'amministratore e avvertimenti (validi 12 mesi).
//
// Route:
//   POST /api/users/:id/report                      segnala una libreria
//   GET  /api/me/moderation                         casi sulla propria libreria e avvertimenti
//   POST /api/me/moderation/cases/:id/defense       risposta della libreria (una volta)
//   GET  /api/admin/moderation/cases                elenco dei casi (amministratore)
//   GET  /api/admin/moderation/cases/:id            dettaglio, con chi ha segnalato
//   POST /api/admin/moderation/cases/:id/decision   avvertimento o archiviazione
//
// Chi segnala resta anonimo per la libreria: lei vede motivi e note, non i
// nomi. L'amministratore vede tutto.
// =============================================================================

import { requireUserId, requireAdmin } from '../lib/authHelpers.js';
import { logAdminAction } from '../lib/adminAudit.js';
import {
  REPORT_REASONS,
  casePhase,
  cooldownStart,
  defenseDueFrom,
  warningExpiryFrom,
  activeWarningsWhere,
  summarizeReasons,
} from '../lib/moderation.js';
import { sendCaseOpenedEmail, sendCaseDecidedEmail } from '../lib/moderationEmails.js';
import { notifyModerationReport, notifyModerationOutcome } from '../services/notifications.js';

function httpError(statusCode, code, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

const idParams = {
  type: 'object',
  properties: { id: { type: 'integer', minimum: 1 } },
  required: ['id'],
};

const warningDto = (w) => ({
  id: w.id,
  caseId: w.caseId,
  createdAt: w.createdAt.toISOString(),
  expiresAt: w.expiresAt.toISOString(),
  revokedAt: w.revokedAt ? w.revokedAt.toISOString() : null,
});

/** Caso visto dalla libreria segnalata: motivi e note, senza i nomi */
function caseDtoForTarget(c, now = new Date()) {
  return {
    id: c.id,
    status: c.status,
    phase: casePhase(c, now),
    createdAt: c.createdAt.toISOString(),
    defenseDueAt: c.defenseDueAt.toISOString(),
    defense: c.defense,
    defenseAt: c.defenseAt ? c.defenseAt.toISOString() : null,
    decidedAt: c.decidedAt ? c.decidedAt.toISOString() : null,
    decisionNote: c.decisionNote,
    reasons: summarizeReasons(c.reports),
    reports: c.reports.map((r) => ({
      reason: r.reason,
      label: REPORT_REASONS[r.reason] || r.reason,
      note: r.note,
      createdAt: r.createdAt.toISOString(),
    })),
    warning: c.warning ? warningDto(c.warning) : null,
  };
}

/** Filtro Prisma per fase (le fasi "defense" e "review" dipendono dall'ora) */
function phaseWhere(state, now) {
  if (state === 'defense') return { status: 'open', defenseAt: null, defenseDueAt: { gt: now } };
  if (state === 'review') {
    return { status: 'open', OR: [{ defenseAt: { not: null } }, { defenseDueAt: { lte: now } }] };
  }
  if (state === 'closed') return { status: { in: ['warned', 'dismissed'] } };
  return {};
}

const USER_BRIEF = { id: true, displayName: true, username: true, accountType: true };

export default async function moderationRoutes(fastify) {
  const { prisma } = fastify;
  const ctx = { prisma, log: fastify.log };

  // ===========================================================================
  // POST /api/users/:id/report — Segnala una libreria
  // ===========================================================================
  fastify.post(
    '/api/users/:id/report',
    {
      schema: {
        tags: ['Moderation'],
        summary: 'Segnala una libreria',
        params: {
          type: 'object',
          properties: { id: { type: 'string', minLength: 1, maxLength: 40 } },
          required: ['id'],
        },
        body: {
          type: 'object',
          required: ['reason'],
          additionalProperties: false,
          properties: {
            reason: { type: 'string', enum: Object.keys(REPORT_REASONS) },
            note: { type: 'string', maxLength: 2000 },
          },
        },
      },
    },
    async (request, reply) => {
      const reporterId = await requireUserId(request);
      const { id: targetId } = request.params;
      const reason = request.body.reason;
      const note = (request.body.note || '').trim() || null;

      if (reason === 'other' && !note) {
        throw httpError(400, 'NOTE_REQUIRED', 'Con il motivo «Altro» spiega cosa non va');
      }
      if (targetId === reporterId) {
        throw httpError(400, 'SELF_REPORT', 'Non puoi segnalare la tua libreria');
      }
      const [reporter, target] = await Promise.all([
        prisma.user.findUnique({ where: { id: reporterId }, select: { emailVerified: true } }),
        prisma.user.findUnique({
          where: { id: targetId },
          select: { id: true, status: true, role: true, email: true, displayName: true },
        }),
      ]);
      if (!reporter?.emailVerified) {
        throw httpError(403, 'EMAIL_NOT_VERIFIED', "Conferma l'email prima di segnalare");
      }
      if (!target || target.status !== 'active' || target.role === 'admin') {
        throw httpError(404, 'NOT_FOUND', 'Libreria non trovata');
      }

      const now = new Date();
      const result = await prisma.$transaction(async (tx) => {
        // Un solo caso aperto per libreria anche con segnalazioni simultanee
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`moderation:${targetId}`}))`;

        let openCase = await tx.moderationCase.findFirst({
          where: { targetId, status: 'open' },
        });
        if (openCase) {
          const mine = await tx.libraryReport.findUnique({
            where: { caseId_reporterId: { caseId: openCase.id, reporterId } },
          });
          if (mine) {
            throw httpError(409, 'ALREADY_REPORTED', 'Hai già segnalato questa libreria');
          }
        }
        const recent = await tx.libraryReport.findFirst({
          where: { reporterId, case: { targetId }, createdAt: { gte: cooldownStart(now) } },
          select: { id: true },
        });
        if (recent) {
          throw httpError(
            409,
            'REPORT_COOLDOWN',
            'Hai già segnalato questa libreria negli ultimi 30 giorni'
          );
        }

        let created = false;
        if (!openCase) {
          openCase = await tx.moderationCase.create({
            data: { targetId, defenseDueAt: defenseDueFrom(now) },
          });
          created = true;
        }
        await tx.libraryReport.create({
          data: { caseId: openCase.id, reporterId, reason, note },
        });
        return { caseId: openCase.id, created, defenseDueAt: openCase.defenseDueAt };
      });

      // Alla libreria solo all'apertura del caso: le segnalazioni successive
      // le trova nel profilo
      if (result.created) {
        const labels = [REPORT_REASONS[reason]];
        await notifyModerationReport(ctx, {
          targetId,
          labels,
          defenseDueAt: result.defenseDueAt,
        });
        setImmediate(() => {
          sendCaseOpenedEmail(
            target,
            { labels, defenseDueAt: result.defenseDueAt },
            request.log
          ).catch((err) => request.log.warn({ err: err.message }, '[moderation] email failed'));
        });
      }

      return reply.status(201).send({ caseId: result.caseId, reason });
    }
  );

  // ===========================================================================
  // GET /api/me/moderation — Casi sulla propria libreria e avvertimenti
  // ===========================================================================
  fastify.get(
    '/api/me/moderation',
    { schema: { tags: ['Moderation'], summary: 'Segnalazioni ricevute e avvertimenti' } },
    async (request) => {
      const userId = await requireUserId(request);
      const now = new Date();
      const [cases, warnings] = await Promise.all([
        prisma.moderationCase.findMany({
          where: { targetId: userId },
          orderBy: { createdAt: 'desc' },
          take: 20,
          include: {
            reports: {
              select: { reason: true, note: true, createdAt: true },
              orderBy: { createdAt: 'asc' },
            },
            warning: true,
          },
        }),
        prisma.userWarning.findMany({
          where: activeWarningsWhere(userId, now),
          orderBy: { createdAt: 'asc' },
        }),
      ]);
      return {
        cases: cases.map((c) => caseDtoForTarget(c, now)),
        activeWarnings: warnings.map(warningDto),
      };
    }
  );

  // ===========================================================================
  // POST /api/me/moderation/cases/:id/defense — Risposta della libreria
  // ===========================================================================
  fastify.post(
    '/api/me/moderation/cases/:id/defense',
    {
      schema: {
        tags: ['Moderation'],
        summary: 'Rispondi a una segnalazione (una volta)',
        params: idParams,
        body: {
          type: 'object',
          required: ['text'],
          additionalProperties: false,
          properties: { text: { type: 'string', minLength: 10, maxLength: 2000 } },
        },
      },
    },
    async (request) => {
      const userId = await requireUserId(request);
      const text = request.body.text.trim();
      if (text.length < 10) {
        throw httpError(400, 'VALIDATION_ERROR', 'Scrivi almeno 10 caratteri');
      }
      const c = await prisma.moderationCase.findUnique({ where: { id: request.params.id } });
      if (!c || c.targetId !== userId) throw httpError(404, 'NOT_FOUND', 'Caso non trovato');
      if (casePhase(c) !== 'defense') {
        throw httpError(409, 'DEFENSE_CLOSED', 'Il tempo per rispondere è finito');
      }
      const updated = await prisma.moderationCase.update({
        where: { id: c.id },
        data: { defense: text, defenseAt: new Date() },
        include: {
          reports: { select: { reason: true, note: true, createdAt: true } },
          warning: true,
        },
      });
      return caseDtoForTarget(updated);
    }
  );

  // ===========================================================================
  // GET /api/admin/moderation/cases — Elenco dei casi
  // ===========================================================================
  fastify.get(
    '/api/admin/moderation/cases',
    {
      schema: {
        tags: ['Moderation'],
        summary: 'Casi di moderazione (amministratore)',
        querystring: {
          type: 'object',
          properties: {
            state: { type: 'string', enum: ['review', 'defense', 'closed', 'all'] },
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
            offset: { type: 'integer', minimum: 0, default: 0 },
          },
        },
      },
    },
    async (request) => {
      await requireAdmin(request, fastify);
      const { state = 'review', limit, offset } = request.query;
      const now = new Date();
      const where = phaseWhere(state, now);
      const [rows, total, review, defense] = await Promise.all([
        prisma.moderationCase.findMany({
          where,
          orderBy: { createdAt: state === 'closed' ? 'desc' : 'asc' },
          take: limit,
          skip: offset,
          include: {
            target: { select: USER_BRIEF },
            reports: { select: { reason: true } },
          },
        }),
        prisma.moderationCase.count({ where }),
        prisma.moderationCase.count({ where: phaseWhere('review', now) }),
        prisma.moderationCase.count({ where: phaseWhere('defense', now) }),
      ]);
      const targetIds = [...new Set(rows.map((r) => r.targetId))];
      const warnCounts = targetIds.length
        ? await prisma.userWarning.groupBy({
            by: ['userId'],
            where: { userId: { in: targetIds }, revokedAt: null, expiresAt: { gt: now } },
            _count: { _all: true },
          })
        : [];
      const warnBy = new Map(warnCounts.map((w) => [w.userId, w._count._all]));
      return {
        data: rows.map((c) => ({
          id: c.id,
          status: c.status,
          phase: casePhase(c, now),
          createdAt: c.createdAt.toISOString(),
          defenseDueAt: c.defenseDueAt.toISOString(),
          hasDefense: !!c.defenseAt,
          decidedAt: c.decidedAt ? c.decidedAt.toISOString() : null,
          target: c.target,
          reportsCount: c.reports.length,
          reasons: summarizeReasons(c.reports),
          targetActiveWarnings: warnBy.get(c.targetId) || 0,
        })),
        total,
        counts: { review, defense },
      };
    }
  );

  // ===========================================================================
  // GET /api/admin/moderation/cases/:id — Dettaglio del caso
  // ===========================================================================
  fastify.get(
    '/api/admin/moderation/cases/:id',
    { schema: { tags: ['Moderation'], summary: 'Dettaglio di un caso', params: idParams } },
    async (request) => {
      await requireAdmin(request, fastify);
      const now = new Date();
      const c = await prisma.moderationCase.findUnique({
        where: { id: request.params.id },
        include: {
          target: { select: { ...USER_BRIEF, createdAt: true } },
          reports: {
            orderBy: { createdAt: 'asc' },
            include: { reporter: { select: USER_BRIEF } },
          },
          warning: true,
        },
      });
      if (!c) throw httpError(404, 'NOT_FOUND', 'Caso non trovato');
      const [activeWarnings, previousCases] = await Promise.all([
        prisma.userWarning.findMany({
          where: activeWarningsWhere(c.targetId, now),
          orderBy: { createdAt: 'asc' },
        }),
        prisma.moderationCase.count({ where: { targetId: c.targetId, id: { not: c.id } } }),
      ]);
      return {
        ...caseDtoForTarget(c, now),
        decidedBy: c.decidedBy,
        target: { ...c.target, createdAt: c.target.createdAt.toISOString() },
        reports: c.reports.map((r) => ({
          id: r.id,
          reason: r.reason,
          label: REPORT_REASONS[r.reason] || r.reason,
          note: r.note,
          createdAt: r.createdAt.toISOString(),
          reporter: r.reporter,
        })),
        targetActiveWarnings: activeWarnings.map(warningDto),
        targetPreviousCases: previousCases,
      };
    }
  );

  // ===========================================================================
  // POST /api/admin/moderation/cases/:id/decision — Avvertimento o archiviazione
  // ===========================================================================
  fastify.post(
    '/api/admin/moderation/cases/:id/decision',
    {
      schema: {
        tags: ['Moderation'],
        summary: 'Decidi un caso',
        params: idParams,
        body: {
          type: 'object',
          required: ['outcome'],
          additionalProperties: false,
          properties: {
            outcome: { type: 'string', enum: ['warn', 'dismiss'] },
            note: { type: 'string', maxLength: 1000 },
          },
        },
      },
    },
    async (request) => {
      const adminId = await requireAdmin(request, fastify);
      const { outcome } = request.body;
      const note = (request.body.note || '').trim() || null;
      if (outcome === 'warn' && (!note || note.length < 10)) {
        throw httpError(
          400,
          'NOTE_REQUIRED',
          'Per un avvertimento scrivi la motivazione (almeno 10 caratteri): la legge la libreria'
        );
      }
      const now = new Date();
      const c = await prisma.moderationCase.findUnique({
        where: { id: request.params.id },
        include: {
          target: { select: { id: true, email: true, displayName: true } },
          reports: { select: { reporterId: true } },
        },
      });
      if (!c) throw httpError(404, 'NOT_FOUND', 'Caso non trovato');
      const phase = casePhase(c, now);
      if (phase === 'defense') {
        throw httpError(
          409,
          'DEFENSE_OPEN',
          'La libreria può ancora rispondere: si decide dopo la risposta o alla scadenza'
        );
      }
      if (phase !== 'review') throw httpError(409, 'ALREADY_DECIDED', 'Caso già deciso');

      const status = outcome === 'warn' ? 'warned' : 'dismissed';
      const warning = await prisma.$transaction(async (tx) => {
        const res = await tx.moderationCase.updateMany({
          where: { id: c.id, status: 'open' },
          data: { status, decidedAt: now, decidedBy: 'admin', decisionNote: note },
        });
        if (res.count === 0) throw httpError(409, 'ALREADY_DECIDED', 'Caso già deciso');
        if (outcome !== 'warn') return null;
        return tx.userWarning.create({
          data: { userId: c.targetId, caseId: c.id, expiresAt: warningExpiryFrom(now) },
        });
      });
      const activeWarnings = await prisma.userWarning.count({
        where: activeWarningsWhere(c.targetId, now),
      });

      await logAdminAction(fastify, request, {
        adminId,
        action: 'moderation.decide',
        targetType: 'user',
        targetId: c.targetId,
        payload: { caseId: c.id, outcome: status },
      });
      await notifyModerationOutcome(ctx, {
        targetId: c.targetId,
        targetDisplayName: c.target.displayName,
        outcome: status,
        reporterIds: c.reports.map((r) => r.reporterId),
      });
      setImmediate(() => {
        sendCaseDecidedEmail(
          c.target,
          { outcome: status, note, expiresAt: warning?.expiresAt, activeWarnings },
          request.log
        ).catch((err) => request.log.warn({ err: err.message }, '[moderation] email failed'));
      });

      return {
        id: c.id,
        status,
        decidedAt: now.toISOString(),
        warning: warning ? warningDto(warning) : null,
        targetActiveWarnings: activeWarnings,
      };
    }
  );
}
