// =============================================================================
// src/routes/accountBan.js — Pagina dell'account bloccato
// =============================================================================
// Un account bloccato al terzo avvertimento non puo' piu' accedere. Fino
// all'eliminazione (30 giorni) l'email del blocco contiene un link personale
// (account-bloccato.html?token=...) per:
//   GET  /api/account/banned?token=            stato, avvertimenti, scadenza
//   GET  /api/account/banned/export?token=     i propri dati (art. 20 GDPR)
//   POST /api/account/banned/appeal            riesame di un avvertimento { token, warningId, text }
// Il token e' conservato solo come impronta (tabella verification) e scade
// con l'eliminazione; sbloccando l'account viene cancellato.
// =============================================================================

import { userFromAccessToken } from '../lib/accountBan.js';
import { REPORT_REASONS } from '../lib/moderation.js';
import { buildUserExport } from './dataExport.js';
import { warningDto, submitAppeal } from './moderation.js';

const tokenSchema = { type: 'string', minLength: 64, maxLength: 64, pattern: '^[a-f0-9]{64}$' };

function invalidLink(reply) {
  return reply.status(404).send({
    error: {
      code: 'INVALID_LINK',
      message:
        "Link non valido o scaduto: l'account potrebbe essere già stato eliminato o sbloccato",
    },
  });
}

export default async function accountBanRoutes(fastify) {
  const { prisma } = fastify;

  fastify.get(
    '/api/account/banned',
    {
      schema: {
        tags: ['Moderation'],
        summary: 'Stato di un account bloccato (link personale)',
        querystring: { type: 'object', required: ['token'], properties: { token: tokenSchema } },
      },
    },
    async (request, reply) => {
      const user = await userFromAccessToken(prisma, request.query.token);
      if (!user) return invalidLink(reply);
      const now = new Date();
      const warnings = await prisma.userWarning.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'asc' },
        include: { case: { include: { reports: { select: { reason: true, note: true } } } } },
      });
      return {
        displayName: user.displayName,
        bannedAt: user.bannedAt.toISOString(),
        deletionDueAt: user.deletionDueAt.toISOString(),
        warnings: warnings.map((w) => ({
          ...warningDto(w, now),
          decisionNote: w.case.decisionNote,
          reports: w.case.reports.map((r) => ({
            label: REPORT_REASONS[r.reason] || r.reason,
            note: r.note,
          })),
        })),
      };
    }
  );

  fastify.get(
    '/api/account/banned/export',
    {
      schema: {
        tags: ['Moderation'],
        summary: 'Dati di un account bloccato (link personale)',
        querystring: { type: 'object', required: ['token'], properties: { token: tokenSchema } },
      },
    },
    async (request, reply) => {
      const user = await userFromAccessToken(prisma, request.query.token);
      if (!user) return invalidLink(reply);
      const payload = await buildUserExport(prisma, user.id);
      const safeUsername = (user.username || 'user').replace(/[^a-z0-9_-]/gi, '_');
      reply.header('Content-Type', 'application/json');
      reply.header(
        'Content-Disposition',
        `attachment; filename="lookup-export-${safeUsername}-${Date.now()}.json"`
      );
      return payload;
    }
  );

  fastify.post(
    '/api/account/banned/appeal',
    {
      schema: {
        tags: ['Moderation'],
        summary: 'Riesame di un avvertimento da un account bloccato',
        body: {
          type: 'object',
          required: ['token', 'warningId', 'text'],
          additionalProperties: false,
          properties: {
            token: tokenSchema,
            warningId: { type: 'integer', minimum: 1 },
            text: { type: 'string', minLength: 10, maxLength: 2000 },
          },
        },
      },
    },
    async (request, reply) => {
      const user = await userFromAccessToken(prisma, request.body.token);
      if (!user) return invalidLink(reply);
      return submitAppeal(prisma, user.id, request.body.warningId, request.body.text);
    }
  );
}
