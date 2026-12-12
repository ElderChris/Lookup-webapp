// =============================================================================
// src/routes/dsa.js — Regolamento UE 2022/2065 (Digital Services Act)
// =============================================================================
//   POST  /api/dsa/notices                Segnalazione di contenuto illegale
//                                         (chiunque, anche senza account)
//   GET   /api/admin/dsa/notices          [ADMIN] Elenco delle segnalazioni
//   PATCH /api/admin/dsa/notices/:id      [ADMIN] Decisione, comunicata a chi
//                                         ha segnalato
//   GET   /api/stats/active-recipients    Media mensile dei destinatari attivi
// =============================================================================

import { requireAdmin } from '../lib/authHelpers.js';
import { logAdminAction } from '../lib/adminAudit.js';
import {
  DSA_CATEGORIES,
  ANONYMOUS_CATEGORIES,
  sendNoticeReceivedEmail,
  sendNoticeAdminAlert,
  sendNoticeDecidedEmail,
  activeRecipients,
} from '../lib/dsa.js';

const CATEGORY_KEYS = Object.keys(DSA_CATEGORIES);

function noticeDto(n) {
  return {
    id: n.id,
    contentUrl: n.contentUrl,
    category: n.category,
    categoryLabel: DSA_CATEGORIES[n.category] || n.category,
    explanation: n.explanation,
    notifierName: n.notifierName,
    notifierEmail: n.notifierEmail,
    status: n.status,
    decisionNote: n.decisionNote,
    decidedAt: n.decidedAt?.toISOString() || null,
    createdAt: n.createdAt.toISOString(),
  };
}

function badRequest(message, code = 'VALIDATION_ERROR') {
  const err = new Error(message);
  err.statusCode = 400;
  err.code = code;
  return err;
}

export default async function dsaRoutes(fastify) {
  // ===========================================================================
  // POST /api/dsa/notices — Segnalazione (art. 16)
  // ===========================================================================
  fastify.post(
    '/api/dsa/notices',
    {
      config: { rateLimit: { max: 5, timeWindow: '15 minutes' } },
      schema: {
        tags: ['DSA'],
        summary: 'Segnala un contenuto illegale (anche senza account)',
        body: {
          type: 'object',
          required: ['contentUrl', 'category', 'explanation', 'goodFaith'],
          additionalProperties: false,
          properties: {
            contentUrl: {
              type: 'string',
              minLength: 8,
              maxLength: 500,
              pattern: '^https?://\\S+$',
            },
            category: { type: 'string', enum: CATEGORY_KEYS },
            explanation: { type: 'string', minLength: 20, maxLength: 4000 },
            notifierName: { type: 'string', maxLength: 120 },
            notifierEmail: { type: 'string', maxLength: 254, format: 'email' },
            goodFaith: { type: 'boolean', const: true },
          },
        },
      },
    },
    async (request, reply) => {
      const body = request.body;
      const name = body.notifierName?.trim() || null;
      const email = body.notifierEmail?.trim().toLowerCase() || null;
      if (!ANONYMOUS_CATEGORIES.includes(body.category) && (!name || !email)) {
        throw badRequest(
          'Nome ed email sono obbligatori, tranne per le segnalazioni di abusi su minori',
          'NOTIFIER_REQUIRED'
        );
      }
      const notice = await fastify.prisma.dsaNotice.create({
        data: {
          contentUrl: body.contentUrl.trim(),
          category: body.category,
          explanation: body.explanation.trim(),
          notifierName: name,
          notifierEmail: email,
        },
      });
      // Email best-effort: la segnalazione e' registrata comunque
      sendNoticeReceivedEmail(notice, request.log).catch(() => {});
      fastify.prisma.user
        .findMany({ where: { role: 'admin', status: 'active' }, select: { email: true } })
        .then((admins) => sendNoticeAdminAlert(admins, notice, request.log))
        .catch(() => {});
      return reply.code(201).send({ id: notice.id, status: notice.status });
    }
  );

  // ===========================================================================
  // GET /api/admin/dsa/notices
  // ===========================================================================
  fastify.get(
    '/api/admin/dsa/notices',
    {
      schema: {
        tags: ['DSA'],
        summary: '[ADMIN] Segnalazioni di contenuti illegali',
        querystring: {
          type: 'object',
          properties: {
            status: { type: 'string', enum: ['received', 'removed', 'rejected'] },
            limit: { type: 'integer', minimum: 1, maximum: 200, default: 50 },
            offset: { type: 'integer', minimum: 0, default: 0 },
          },
        },
      },
    },
    async (request) => {
      await requireAdmin(request, fastify);
      const { status, limit = 50, offset = 0 } = request.query;
      const where = status ? { status } : {};
      const [rows, total, open] = await Promise.all([
        fastify.prisma.dsaNotice.findMany({
          where,
          take: limit,
          skip: offset,
          orderBy: { createdAt: 'desc' },
        }),
        fastify.prisma.dsaNotice.count({ where }),
        fastify.prisma.dsaNotice.count({ where: { status: 'received' } }),
      ]);
      return { data: rows.map(noticeDto), pagination: { total, limit, offset }, open };
    }
  );

  // ===========================================================================
  // PATCH /api/admin/dsa/notices/:id — Decisione
  // ===========================================================================
  // La rimozione del contenuto si fa con gli strumenti di amministrazione
  // (volumi, utenti, post): qui si registra l'esito e lo si comunica.
  fastify.patch(
    '/api/admin/dsa/notices/:id',
    {
      schema: {
        tags: ['DSA'],
        summary: '[ADMIN] Decisione su una segnalazione',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', maxLength: 40 } },
        },
        body: {
          type: 'object',
          required: ['status', 'decisionNote'],
          additionalProperties: false,
          properties: {
            status: { type: 'string', enum: ['removed', 'rejected'] },
            decisionNote: { type: 'string', minLength: 10, maxLength: 2000 },
          },
        },
      },
    },
    async (request) => {
      const adminId = await requireAdmin(request, fastify);
      const existing = await fastify.prisma.dsaNotice.findUnique({
        where: { id: request.params.id },
      });
      if (!existing) {
        const err = new Error('Segnalazione non trovata');
        err.statusCode = 404;
        err.code = 'NOT_FOUND';
        throw err;
      }
      if (existing.status !== 'received') {
        const err = new Error('Sulla segnalazione è già stata presa una decisione');
        err.statusCode = 409;
        err.code = 'ALREADY_DECIDED';
        throw err;
      }
      const notice = await fastify.prisma.dsaNotice.update({
        where: { id: existing.id },
        data: {
          status: request.body.status,
          decisionNote: request.body.decisionNote.trim(),
          decidedAt: new Date(),
          decidedBy: adminId,
        },
      });
      await logAdminAction(fastify, request, {
        adminId,
        action: 'dsa_notice.decide',
        targetType: 'dsa_notice',
        targetId: notice.id,
        payload: { status: notice.status },
      });
      sendNoticeDecidedEmail(notice, request.log).catch(() => {});
      return noticeDto(notice);
    }
  );

  // ===========================================================================
  // GET /api/stats/active-recipients — Destinatari attivi (art. 24)
  // ===========================================================================
  fastify.get(
    '/api/stats/active-recipients',
    {
      schema: {
        tags: ['DSA'],
        summary: 'Media mensile dei destinatari attivi negli ultimi sei mesi',
      },
    },
    async () => activeRecipients(fastify.prisma)
  );
}
