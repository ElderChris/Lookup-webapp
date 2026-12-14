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
//   POST /api/me/moderation/warnings/:id/appeal     ricorso contro un avvertimento (una volta)
//   GET  /api/admin/moderation/appeals              ricorsi da decidere / decisi
//   POST /api/admin/moderation/warnings/:id/appeal-decision  conferma o annulla
//
// Dopo la difesa decide una giuria di 5 utenti estratti a sorte
// (lib/moderationFlow.js, route dei giurati in routes/jury.js); se mancano
// giurati o la maggioranza allo scadere del voto, decide l'amministratore.
// Al terzo avvertimento in corso l'account viene bloccato (lib/accountBan.js);
// un avvertimento annullato in ricorso che riporta sotto la soglia lo sblocca.
//
// Chi segnala resta anonimo per la libreria: lei vede motivi e note, non i
// nomi. L'amministratore vede tutto.
// =============================================================================

import { requireUserId, requireAdmin } from '../lib/authHelpers.js';
import { logAdminAction } from '../lib/adminAudit.js';
import {
  REPORT_REASONS,
  BAN_THRESHOLD,
  phaseWhere,
  canAppeal,
  appealDueFrom,
  casePhase,
  cooldownStart,
  defenseDueFrom,
  activeWarningsWhere,
  summarizeReasons,
} from '../lib/moderation.js';
import { sendCaseOpenedEmail, sendAppealDecidedEmail } from '../lib/moderationEmails.js';
import { notifyModerationReport, notifyAppealOutcome } from '../services/notifications.js';
import { unbanUser } from '../lib/accountBan.js';
import {
  advanceCase,
  advancePendingCases,
  closeCase,
  checkJurorsAfterAppeal,
} from '../lib/moderationFlow.js';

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

const iso = (d) => (d ? d.toISOString() : null);

export const warningDto = (w, now = new Date()) => ({
  id: w.id,
  caseId: w.caseId,
  createdAt: w.createdAt.toISOString(),
  expiresAt: w.expiresAt.toISOString(),
  revokedAt: iso(w.revokedAt),
  // Ricorso: una volta, entro 14 giorni
  canAppeal: canAppeal(w, now),
  appealDueAt: appealDueFrom(w.createdAt).toISOString(),
  appealText: w.appealText ?? null,
  appealAt: iso(w.appealAt),
  appealDecidedAt: iso(w.appealDecidedAt),
  appealOutcome: w.appealOutcome ?? null,
  appealNote: w.appealNote ?? null,
});

/**
 * Ricorso contro un avvertimento (dal profilo o, per un account bloccato,
 * dal link personale). Lancia errori HTTP se non e' possibile.
 */
export async function submitAppeal(prisma, userId, warningId, rawText, now = new Date()) {
  const text = String(rawText ?? '').trim();
  if (text.length < 10) throw httpError(400, 'VALIDATION_ERROR', 'Scrivi almeno 10 caratteri');
  const w = await prisma.userWarning.findUnique({ where: { id: warningId } });
  if (!w || w.userId !== userId) throw httpError(404, 'NOT_FOUND', 'Avvertimento non trovato');
  if (w.appealAt) throw httpError(409, 'ALREADY_APPEALED', 'Hai già chiesto il riesame');
  if (!canAppeal(w, now)) {
    throw httpError(409, 'APPEAL_CLOSED', 'Il riesame si può chiedere entro 14 giorni');
  }
  const updated = await prisma.userWarning.update({
    where: { id: w.id },
    data: { appealText: text, appealAt: now },
  });
  return warningDto(updated, now);
}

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
    decidedBy: c.decidedBy,
    votingDueAt: c.votingDueAt ? c.votingDueAt.toISOString() : null,
    reasons: summarizeReasons(c.reports),
    reports: c.reports.map((r) => ({
      reason: r.reason,
      label: REPORT_REASONS[r.reason] || r.reason,
      note: r.note,
      createdAt: r.createdAt.toISOString(),
    })),
    warning: c.warning ? warningDto(c.warning, now) : null,
  };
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
      await advancePendingCases(ctx, now, { targetId: userId });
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
        activeWarnings: warnings.map((w) => warningDto(w, now)),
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
      await prisma.moderationCase.update({
        where: { id: c.id },
        data: { defense: text, defenseAt: new Date() },
      });
      // La risposta chiude la difesa: si estrae subito la giuria
      await advanceCase(ctx, c.id);
      const updated = await prisma.moderationCase.findUnique({
        where: { id: c.id },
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
            state: { type: 'string', enum: ['review', 'voting', 'defense', 'closed', 'all'] },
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
      await advancePendingCases(ctx, now);
      const where = phaseWhere(state, now);
      const [rows, total, review, voting, defense, appeals] = await Promise.all([
        prisma.moderationCase.findMany({
          where,
          orderBy: { createdAt: state === 'closed' ? 'desc' : 'asc' },
          take: limit,
          skip: offset,
          include: {
            target: { select: USER_BRIEF },
            reports: { select: { reason: true } },
            jurors: { select: { vote: true } },
          },
        }),
        prisma.moderationCase.count({ where }),
        prisma.moderationCase.count({ where: phaseWhere('review', now) }),
        prisma.moderationCase.count({ where: phaseWhere('voting', now) }),
        prisma.moderationCase.count({ where: phaseWhere('defense', now) }),
        prisma.userWarning.count({ where: { appealAt: { not: null }, appealDecidedAt: null } }),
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
          adminReason: c.adminReason,
          decidedBy: c.decidedBy,
          votingDueAt: c.votingDueAt ? c.votingDueAt.toISOString() : null,
          votes: c.jurors.length ? c.jurors.filter((j) => j.vote).length : null,
        })),
        total,
        counts: { review, voting, defense, appeals },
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
      await advanceCase(ctx, request.params.id, now);
      const c = await prisma.moderationCase.findUnique({
        where: { id: request.params.id },
        include: {
          target: { select: { ...USER_BRIEF, createdAt: true } },
          jurors: {
            orderBy: { assignedAt: 'asc' },
            include: { juror: { select: { user: { select: USER_BRIEF } } } },
          },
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
        targetActiveWarnings: activeWarnings.map((w) => warningDto(w, now)),
        targetPreviousCases: previousCases,
        adminReason: c.adminReason,
        // Voti e motivazioni dei giurati: solo per l'amministrazione
        jurors: c.jurors.map((j) => ({
          user: j.juror.user,
          vote: j.vote,
          comment: j.comment,
          votedAt: j.votedAt ? j.votedAt.toISOString() : null,
          expired: !!j.expiredAt,
        })),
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
      const caseId = request.params.id;
      const phase = await advanceCase(ctx, caseId, now);
      if (!phase) throw httpError(404, 'NOT_FOUND', 'Caso non trovato');
      if (phase === 'defense') {
        throw httpError(
          409,
          'DEFENSE_OPEN',
          'La libreria può ancora rispondere: si decide dopo la risposta o alla scadenza'
        );
      }
      if (phase === 'voting') {
        throw httpError(
          409,
          'JURY_VOTING',
          "Sta decidendo la giuria: il caso passa all'amministrazione solo se allo scadere manca la maggioranza"
        );
      }
      if (phase !== 'review') throw httpError(409, 'ALREADY_DECIDED', 'Caso già deciso');

      const { status, warning, activeWarnings, banned } = await closeCase(
        ctx,
        caseId,
        { outcome, decidedBy: 'admin', note },
        now
      );
      const target = await prisma.moderationCase.findUnique({
        where: { id: caseId },
        select: { targetId: true },
      });

      await logAdminAction(fastify, request, {
        adminId,
        action: 'moderation.decide',
        targetType: 'user',
        targetId: target.targetId,
        payload: { caseId, outcome: status, banned },
      });

      return {
        id: caseId,
        status,
        decidedAt: now.toISOString(),
        warning: warning ? warningDto(warning, now) : null,
        targetActiveWarnings: activeWarnings,
        targetBanned: banned,
      };
    }
  );

  // ===========================================================================
  // POST /api/me/moderation/warnings/:id/appeal — Ricorso (una volta, 14 giorni)
  // ===========================================================================
  fastify.post(
    '/api/me/moderation/warnings/:id/appeal',
    {
      schema: {
        tags: ['Moderation'],
        summary: 'Chiedi il riesame di un avvertimento',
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
      return submitAppeal(prisma, userId, request.params.id, request.body.text);
    }
  );

  // ===========================================================================
  // GET /api/admin/moderation/appeals — Ricorsi
  // ===========================================================================
  fastify.get(
    '/api/admin/moderation/appeals',
    {
      schema: {
        tags: ['Moderation'],
        summary: 'Ricorsi contro gli avvertimenti (amministratore)',
        querystring: {
          type: 'object',
          properties: {
            state: { type: 'string', enum: ['pending', 'decided'] },
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
          },
        },
      },
    },
    async (request) => {
      await requireAdmin(request, fastify);
      const { state = 'pending', limit } = request.query;
      const now = new Date();
      const rows = await prisma.userWarning.findMany({
        where: {
          appealAt: { not: null },
          appealDecidedAt: state === 'pending' ? null : { not: null },
        },
        orderBy: { appealAt: state === 'pending' ? 'asc' : 'desc' },
        take: limit,
        include: {
          user: { select: { ...USER_BRIEF, status: true } },
          case: {
            include: { reports: { select: { reason: true, note: true, createdAt: true } } },
          },
        },
      });
      return {
        data: rows.map((w) => ({
          ...warningDto(w, now),
          user: w.user,
          case: {
            id: w.case.id,
            createdAt: w.case.createdAt.toISOString(),
            decidedAt: iso(w.case.decidedAt),
            decisionNote: w.case.decisionNote,
            defense: w.case.defense,
            reasons: summarizeReasons(w.case.reports),
            reports: w.case.reports.map((r) => ({
              label: REPORT_REASONS[r.reason] || r.reason,
              note: r.note,
            })),
          },
        })),
      };
    }
  );

  // ===========================================================================
  // POST /api/admin/moderation/warnings/:id/appeal-decision — Esito del ricorso
  // ===========================================================================
  fastify.post(
    '/api/admin/moderation/warnings/:id/appeal-decision',
    {
      schema: {
        tags: ['Moderation'],
        summary: 'Conferma o annulla un avvertimento contestato',
        params: idParams,
        body: {
          type: 'object',
          required: ['outcome'],
          additionalProperties: false,
          properties: {
            outcome: { type: 'string', enum: ['upheld', 'annulled'] },
            note: { type: 'string', maxLength: 1000 },
          },
        },
      },
    },
    async (request) => {
      const adminId = await requireAdmin(request, fastify);
      const { outcome } = request.body;
      const note = (request.body.note || '').trim() || null;
      if (!note || note.length < 10) {
        throw httpError(
          400,
          'NOTE_REQUIRED',
          'Scrivi la motivazione (almeno 10 caratteri): la legge chi ha chiesto il riesame'
        );
      }
      const now = new Date();
      const w = await prisma.userWarning.findUnique({
        where: { id: request.params.id },
        include: { user: { select: { id: true, email: true, displayName: true, status: true } } },
      });
      if (!w || !w.appealAt) throw httpError(404, 'NOT_FOUND', 'Ricorso non trovato');
      const res = await prisma.userWarning.updateMany({
        where: { id: w.id, appealDecidedAt: null },
        data: {
          appealDecidedAt: now,
          appealOutcome: outcome,
          appealNote: note,
          ...(outcome === 'annulled' && { revokedAt: now }),
        },
      });
      if (res.count === 0) throw httpError(409, 'ALREADY_DECIDED', 'Ricorso già deciso');

      // Annullato: se l'account era bloccato e scende sotto la soglia, si sblocca
      let unbanned = false;
      if (outcome === 'annulled' && w.user.status === 'banned') {
        const active = await prisma.userWarning.count({
          where: activeWarningsWhere(w.userId, now),
        });
        if (active < BAN_THRESHOLD) unbanned = await unbanUser(ctx, w.userId);
      }

      // Avvertimento deciso dalla giuria e annullato: affidabilita' dei giurati
      if (outcome === 'annulled') await checkJurorsAfterAppeal(ctx, w.caseId, now);

      await logAdminAction(fastify, request, {
        adminId,
        action: 'moderation.appeal',
        targetType: 'user',
        targetId: w.userId,
        payload: { warningId: w.id, outcome, unbanned },
      });
      await notifyAppealOutcome(ctx, { userId: w.userId, outcome });
      setImmediate(() => {
        sendAppealDecidedEmail(w.user, { outcome, note }, request.log).catch((err) =>
          request.log.warn({ err: err.message }, '[moderation] email failed')
        );
      });
      return { id: w.id, appealOutcome: outcome, revoked: outcome === 'annulled', unbanned };
    }
  );
}
