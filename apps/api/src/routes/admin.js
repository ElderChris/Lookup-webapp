// =============================================================================
// src/routes/admin.js — Pannello di amministrazione
// =============================================================================
// Route riservate al ruolo 'admin': utenti (modifica, sospensione,
// conferma email, eliminazione definitiva), volumi (elenco completo,
// modifica, nascondi/pubblica, copertina tolta, eliminazione), segnalazioni dei post,
// registro delle azioni e job in background.
//
// Autorizzazione: middleware `requireAdmin` verifica session + role.
// =============================================================================

import { requireAdmin } from '../lib/authHelpers.js';
import { unbanUser } from '../lib/accountBan.js';
import { logAdminAction } from '../lib/adminAudit.js';
import {
  activateVerifiedAccount,
  revokeSessions,
  deleteAccount,
  UNCONFIRMED_WHERE,
} from '../lib/accountStatus.js';
import {
  RESTRICTION_PROPS,
  readRestriction,
  reasonRequired,
  restrictionLine,
  sendRestrictionEmail,
  sendAccountReactivatedEmail,
} from '../lib/restrictions.js';
import { notifyContentRemoved, notifyReportOutcome } from '../services/notifications.js';
import { findActiveLoan, bookOnLoanError } from '../lib/loanStatus.js';
import { coverUrls, deleteCoverFiles } from '../lib/covers.js';

/** Inizio di un post per le notifiche e le email (al massimo 60 caratteri) */
function excerptOf(text) {
  const t = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  return t.length > 60 ? `${t.slice(0, 57)}…` : t;
}

/** Proprietario di un volume, per notifica ed email della motivazione */
const OWNER_SELECT = { select: { id: true, email: true, displayName: true } };

export default async function adminRoutes(fastify) {
  // ===========================================================================
  // GET /api/admin/users — Lista utenti (paginated) con filtri
  // ===========================================================================
  fastify.get(
    '/api/admin/users',
    {
      schema: {
        tags: ['Users'],
        summary: '[ADMIN] Lista utenti con filtri',
        querystring: {
          type: 'object',
          properties: {
            q: { type: 'string', maxLength: 100 },
            accountType: { type: 'string', enum: ['person', 'organization'] },
            status: { type: 'string', enum: ['active', 'pending', 'suspended', 'banned'] },
            role: { type: 'string', enum: ['user', 'moderator', 'admin'] },
            limit: { type: 'integer', minimum: 1, maximum: 200, default: 100 },
            offset: { type: 'integer', minimum: 0, default: 0 },
          },
        },
      },
    },
    async (request) => {
      await requireAdmin(request, fastify);
      const { q, accountType, status, role, limit = 100, offset = 0 } = request.query;
      const where = {};
      if (accountType) where.accountType = accountType;
      // "Email da confermare" comprende anche gli account attivi mai
      // confermati delle versioni precedenti; "attivi" solo i confermati
      // (stessi criteri degli indicatori del pannello)
      if (status === 'pending') Object.assign(where, UNCONFIRMED_WHERE);
      else if (status === 'active') Object.assign(where, { status: 'active', emailVerified: true });
      else if (status) where.status = status;
      if (role) where.role = role;
      if (q) {
        where.OR = [
          { username: { contains: q, mode: 'insensitive' } },
          { displayName: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
          { city: { contains: q, mode: 'insensitive' } },
        ];
      }
      const [rows, total] = await Promise.all([
        fastify.prisma.user.findMany({
          where,
          take: limit,
          skip: offset,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            username: true,
            displayName: true,
            email: true,
            city: true,
            bio: true,
            avatarUrl: true,
            avatarIcon: true,
            accountType: true,
            libraryRole: true,
            role: true,
            status: true,
            emailVerified: true,
            createdAt: true,
            lastLoginAt: true,
            _count: { select: { books: true } },
          },
        }),
        fastify.prisma.user.count({ where }),
      ]);
      return {
        data: rows.map(({ _count, ...r }) => ({
          ...r,
          booksCount: _count.books,
          createdAt: r.createdAt.toISOString(),
          lastLoginAt: r.lastLoginAt?.toISOString() || null,
        })),
        pagination: { total, limit, offset },
      };
    }
  );

  // ===========================================================================
  // PATCH /api/admin/users/:id — Update user (admin override)
  // ===========================================================================
  fastify.patch(
    '/api/admin/users/:id',
    {
      schema: {
        tags: ['Users'],
        summary: '[ADMIN] Aggiorna utente (cross-user)',
        params: {
          type: 'object',
          properties: { id: { type: 'string', minLength: 1, maxLength: 40 } },
          required: ['id'],
        },
        body: {
          type: 'object',
          additionalProperties: false,
          properties: {
            displayName: { type: 'string', minLength: 1, maxLength: 100 },
            bio: { type: ['string', 'null'] },
            city: { type: ['string', 'null'], maxLength: 150 },
            role: { type: 'string', enum: ['user', 'moderator', 'admin'] },
            // active | pending (email da confermare) | suspended. Un account
            // bloccato per avvertimenti (banned) si sblocca con status active
            status: { type: 'string', enum: ['active', 'pending', 'suspended'] },
            emailVerified: { type: 'boolean' },
            // Sospensione: regola violata e fatti, che l'utente riceve per email
            ...RESTRICTION_PROPS,
          },
        },
      },
    },
    async (request, reply) => {
      const adminId = await requireAdmin(request, fastify);
      const { id } = request.params;
      const { rule: _rule, reason: _reason, ...patch } = request.body;
      const existing = await fastify.prisma.user.findUnique({
        where: { id },
        select: { id: true, status: true, emailVerified: true, email: true, displayName: true },
      });
      if (!existing)
        return reply
          .code(404)
          .send({ error: { code: 'NOT_FOUND', message: 'Utente non trovato' } });
      // Un amministratore non puo' sospendere se stesso ne' togliersi il ruolo
      if (
        id === adminId &&
        ((patch.status && patch.status !== 'active') || (patch.role && patch.role !== 'admin'))
      ) {
        return reply.code(400).send({
          error: {
            code: 'CANNOT_CHANGE_SELF',
            message: 'Non puoi sospendere il tuo account né toglierti il ruolo di amministratore',
          },
        });
      }
      // Una sospensione nuova va motivata (l'utente riceve regola e fatti)
      const suspending = patch.status === 'suspended' && existing.status !== 'suspended';
      const restriction = readRestriction(request.body);
      if (suspending && !restriction) return reasonRequired(reply);
      const reactivating = existing.status === 'suspended' && patch.status === 'active';
      // Conferma dell'email fatta dall'amministratore: come se l'utente
      // avesse aperto il link (account attivo, volumi pubblicati)
      const confirming = patch.emailVerified === true && !existing.emailVerified;
      // Sblocco di un account bloccato per avvertimenti: niente piu'
      // eliminazione programmata ne' link personale
      const unbanning = existing.status === 'banned' && patch.status === 'active';
      if (unbanning) {
        await unbanUser({ prisma: fastify.prisma, log: request.log }, id);
      }
      const updated = await fastify.prisma.user.update({
        where: { id },
        data: patch,
        select: {
          id: true,
          username: true,
          displayName: true,
          email: true,
          city: true,
          bio: true,
          accountType: true,
          role: true,
          status: true,
          emailVerified: true,
        },
      });
      if (confirming) {
        await activateVerifiedAccount(fastify.prisma, id);
        updated.status = (
          await fastify.prisma.user.findUnique({ where: { id }, select: { status: true } })
        ).status;
      }
      // Sospensione: le sessioni aperte si chiudono subito; l'utente non puo'
      // piu' entrare, quindi la motivazione arriva per email
      if (patch.status === 'suspended') await revokeSessions(fastify.prisma, id);
      if (suspending) {
        await sendRestrictionEmail(
          existing,
          {
            subject: 'Il tuo account è stato sospeso',
            what: "Il tuo account Lookup è stato sospeso dall'amministrazione: non puoi accedere e il profilo, i volumi e i post non sono visibili finché la sospensione non viene revocata.",
            ...restriction,
          },
          request.log
        );
      }
      if (reactivating) await sendAccountReactivatedEmail(existing, request.log);
      await logAdminAction(fastify, request, {
        adminId,
        action: 'user.update',
        targetType: 'user',
        targetId: id,
        payload: suspending ? { ...patch, ...restriction } : patch,
      });
      return updated;
    }
  );

  // ===========================================================================
  // DELETE /api/admin/users/:id — Delete user (admin override)
  // ===========================================================================
  fastify.delete(
    '/api/admin/users/:id',
    {
      schema: {
        tags: ['Users'],
        summary: '[ADMIN] Elimina definitivamente un utente e i suoi dati',
        params: {
          type: 'object',
          properties: { id: { type: 'string', minLength: 1, maxLength: 40 } },
          required: ['id'],
        },
      },
    },
    async (request, reply) => {
      const adminId = await requireAdmin(request, fastify);
      const { id } = request.params;
      if (id === adminId) {
        return reply.code(400).send({
          error: {
            code: 'CANNOT_DELETE_SELF',
            message: 'Non puoi eliminare il tuo stesso account admin',
          },
        });
      }
      const restriction = readRestriction(request.body);
      if (!restriction) return reasonRequired(reply);
      // Cancellazione definitiva: account e dati collegati (vedi
      // lib/accountStatus.js). Per sospendere si usa PATCH con status.
      const deleted = await deleteAccount(fastify.prisma, id);
      if (!deleted)
        return reply
          .code(404)
          .send({ error: { code: 'NOT_FOUND', message: 'Utente non trovato' } });
      await sendRestrictionEmail(
        deleted,
        {
          subject: 'Il tuo account è stato eliminato',
          what: "Il tuo account Lookup è stato eliminato dall'amministrazione, insieme ai dati collegati: profilo, volumi, prestiti e messaggi, recensioni e post.",
          ...restriction,
        },
        request.log
      );
      await logAdminAction(fastify, request, {
        adminId,
        action: 'user.delete',
        targetType: 'user',
        targetId: id,
        payload: restriction,
      });
      return reply.code(204).send();
    }
  );

  // ===========================================================================
  // GET /api/admin/reports — Lista posts con report attivi
  // ===========================================================================
  fastify.get(
    '/api/admin/reports',
    {
      schema: {
        tags: ['Posts'],
        summary: '[ADMIN] Posts con report attivi (moderation queue)',
        querystring: {
          type: 'object',
          properties: {
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
            offset: { type: 'integer', minimum: 0, default: 0 },
          },
        },
      },
    },
    async (request) => {
      await requireAdmin(request, fastify);
      const { limit = 50, offset = 0 } = request.query;

      // Raggruppa i report per post, includendo il conteggio per motivo
      const rows = await fastify.prisma.$queryRawUnsafe(
        `
        SELECT
          p.id AS post_id,
          p.content,
          p.author_id,
          p.created_at,
          u.username AS author_username,
          u.display_name AS author_display_name,
          COUNT(pr.id)::int AS reports_count,
          json_agg(json_build_object(
            'reason', pr.reason,
            'note', pr.note,
            'reporterId', pr.reporter_id,
            'reporterName', ru.display_name,
            'createdAt', pr.created_at
          ) ORDER BY pr.created_at DESC) AS reports
        FROM post_reports pr
        JOIN posts p ON p.id = pr.post_id AND p.status <> 'removed'
        JOIN users u ON u.id = p.author_id
        JOIN users ru ON ru.id = pr.reporter_id
        GROUP BY p.id, u.username, u.display_name
        ORDER BY reports_count DESC, MAX(pr.created_at) DESC
        LIMIT $1 OFFSET $2
      `,
        limit,
        offset
      );

      const total = await fastify.prisma.post.count({
        where: { reports: { some: {} }, status: { not: 'removed' } },
      });

      return {
        data: rows.map((r) => ({
          post: {
            id: r.post_id,
            content: r.content,
            authorId: r.author_id,
            authorUsername: r.author_username,
            authorDisplayName: r.author_display_name,
            createdAt: r.created_at?.toISOString?.() || r.created_at,
          },
          reportsCount: r.reports_count,
          reports: r.reports,
        })),
        pagination: { total, limit, offset },
      };
    }
  );

  // ===========================================================================
  // POST /api/admin/posts/:id/clear-reports — Pulisci report di un post
  // ===========================================================================
  fastify.post(
    '/api/admin/posts/:id/clear-reports',
    {
      schema: {
        tags: ['Posts'],
        summary: '[ADMIN] Pulisci tutti i report di un post (dismiss)',
        params: {
          type: 'object',
          properties: { id: { type: 'string', maxLength: 40 } },
          required: ['id'],
        },
      },
    },
    async (request, reply) => {
      const adminId = await requireAdmin(request, fastify);
      const { id } = request.params;
      const existing = await fastify.prisma.post.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing)
        return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Post non trovato' } });
      // Chi ha segnalato riceve l'esito: il post resta online
      const reporters = await fastify.prisma.postReport.findMany({
        where: { postId: id },
        select: { reporterId: true },
      });
      const result = await fastify.prisma.postReport.deleteMany({ where: { postId: id } });
      for (const r of reporters) {
        await notifyReportOutcome(fastify, { userId: r.reporterId, removed: false });
      }
      await logAdminAction(fastify, request, {
        adminId,
        action: 'post.clear_reports',
        targetType: 'post',
        targetId: id,
        payload: { cleared: result.count },
      });
      return { cleared: result.count };
    }
  );

  // ===========================================================================
  // DELETE /api/admin/posts/:id — Cancella post (admin override)
  // ===========================================================================
  fastify.delete(
    '/api/admin/posts/:id',
    {
      schema: {
        tags: ['Posts'],
        summary: '[ADMIN] Elimina post (override author)',
        params: {
          type: 'object',
          properties: { id: { type: 'string', maxLength: 40 } },
          required: ['id'],
        },
      },
    },
    async (request, reply) => {
      const adminId = await requireAdmin(request, fastify);
      const { id } = request.params;
      const restriction = readRestriction(request.body);
      if (!restriction) return reasonRequired(reply);
      const existing = await fastify.prisma.post.findUnique({
        where: { id },
        select: {
          id: true,
          content: true,
          author: { select: { id: true, email: true, displayName: true } },
          reports: { select: { reporterId: true } },
        },
      });
      if (!existing)
        return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Post non trovato' } });
      // Cascade: postReactions, postReports cancellati automaticamente
      await fastify.prisma.post.delete({ where: { id } });
      // All'autore: motivazione nell'app e per email; a chi l'ha segnalato: l'esito
      const excerpt = excerptOf(existing.content);
      await notifyContentRemoved(fastify, {
        userId: existing.author.id,
        message: `Il tuo post «${excerpt}» è stato rimosso dall'amministrazione. ${restrictionLine(restriction)}`,
      });
      await sendRestrictionEmail(
        existing.author,
        {
          subject: 'Un tuo post è stato rimosso',
          what: `Il tuo post «${excerpt}» è stato rimosso dall'amministrazione di Lookup.`,
          ...restriction,
        },
        request.log
      );
      for (const r of existing.reports) {
        await notifyReportOutcome(fastify, { userId: r.reporterId, removed: true });
      }
      await logAdminAction(fastify, request, {
        adminId,
        action: 'post.delete',
        targetType: 'post',
        targetId: id,
        payload: restriction,
      });
      return reply.code(204).send();
    }
  );

  // ===========================================================================
  // GET /api/admin/books — Tutti i volumi, qualunque stato
  // ===========================================================================
  // Il catalogo pubblico mostra solo i volumi pubblicati di account attivi;
  // qui l'amministratore vede anche quelli nascosti, in attesa della
  // conferma email del proprietario o di account sospesi.
  fastify.get(
    '/api/admin/books',
    {
      schema: {
        tags: ['Books'],
        summary: '[ADMIN] Tutti i volumi, con filtri',
        querystring: {
          type: 'object',
          properties: {
            q: { type: 'string', maxLength: 100 },
            status: { type: 'string', enum: ['active', 'pending_email', 'hidden'] },
            limit: { type: 'integer', minimum: 1, maximum: 200, default: 50 },
            offset: { type: 'integer', minimum: 0, default: 0 },
          },
        },
      },
    },
    async (request) => {
      await requireAdmin(request, fastify);
      const { q, status, limit = 50, offset = 0 } = request.query;
      const where = {};
      if (status) where.status = status;
      if (q) {
        where.OR = [
          { title: { contains: q, mode: 'insensitive' } },
          { author: { contains: q, mode: 'insensitive' } },
          { isbn: { contains: q } },
          { owner: { displayName: { contains: q, mode: 'insensitive' } } },
          { owner: { username: { contains: q, mode: 'insensitive' } } },
        ];
      }
      const [rows, total] = await Promise.all([
        fastify.prisma.book.findMany({
          where,
          take: limit,
          skip: offset,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            title: true,
            author: true,
            year: true,
            language: true,
            isbn: true,
            description: true,
            available: true,
            status: true,
            coverKey: true,
            createdAt: true,
            owner: { select: { id: true, displayName: true, username: true, status: true } },
            categories: {
              where: { isPrimary: true },
              select: { category: { select: { id: true, name: true } } },
            },
          },
        }),
        fastify.prisma.book.count({ where }),
      ]);
      return {
        data: rows.map(({ categories, coverKey, ...b }) => ({
          ...b,
          ...coverUrls(coverKey),
          category: categories[0]?.category ?? null,
          createdAt: b.createdAt.toISOString(),
        })),
        pagination: { total, limit, offset },
      };
    }
  );

  // ===========================================================================
  // PATCH /api/admin/books/:id — Update book (admin override)
  // ===========================================================================
  // A differenza di PATCH /api/books/:id (owner-only), l'admin puo' modificare
  // qualsiasi libro. Utile per correzioni catalogo o interventi di moderation.
  fastify.patch(
    '/api/admin/books/:id',
    {
      schema: {
        tags: ['Books'],
        summary: '[ADMIN] Modifica libro (override owner)',
        params: {
          type: 'object',
          properties: { id: { type: 'integer', minimum: 1 } },
          required: ['id'],
        },
        body: {
          type: 'object',
          additionalProperties: false,
          properties: {
            title: { type: 'string', minLength: 1, maxLength: 300 },
            author: { type: 'string', minLength: 1, maxLength: 200 },
            year: { type: ['integer', 'null'], minimum: 1000, maximum: 2100 },
            isbn: { type: ['string', 'null'], maxLength: 20 },
            pages: { type: ['integer', 'null'], minimum: 1 },
            language: { type: 'string', maxLength: 50 },
            condition: { type: 'string', maxLength: 50 },
            description: { type: 'string', maxLength: 5000 },
            available: { type: 'boolean' },
            // Moderazione: pubblicato o nascosto
            status: { type: 'string', enum: ['active', 'hidden'] },
            categoryIds: { type: 'array', items: { type: 'integer', minimum: 1 } },
            // Nascondere: regola violata e fatti, che il proprietario riceve
            ...RESTRICTION_PROPS,
          },
        },
      },
    },
    async (request, reply) => {
      const adminId = await requireAdmin(request, fastify);
      const { id } = request.params;
      const { categoryIds, rule: _rule, reason: _reason, ...patch } = request.body;

      const existing = await fastify.prisma.book.findUnique({
        where: { id },
        select: { id: true, status: true, title: true, owner: OWNER_SELECT },
      });
      if (!existing)
        return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Libro non trovato' } });
      // Un volume in attesa della conferma email del proprietario si
      // pubblica solo con la conferma
      if (patch.status && existing.status === 'pending_email') {
        return reply.code(400).send({
          error: {
            code: 'BOOK_PENDING_EMAIL',
            message: "Il volume si pubblica quando il proprietario conferma l'email",
          },
        });
      }

      // Nascondere un volume pubblicato va motivato
      const hiding = patch.status === 'hidden' && existing.status === 'active';
      const restriction = readRestriction(request.body);
      if (hiding && !restriction) return reasonRequired(reply);

      // Se admin passa categoryIds, sostituisce interamente le categorie collegate
      if (Array.isArray(categoryIds)) {
        await fastify.prisma.bookCategory.deleteMany({ where: { bookId: id } });
        if (categoryIds.length > 0) {
          // Il primo genere e' quello principale, come per i proprietari
          await fastify.prisma.bookCategory.createMany({
            data: categoryIds.map((cId, i) => ({
              bookId: id,
              categoryId: cId,
              isPrimary: i === 0,
            })),
          });
        }
      }

      const book = await fastify.prisma.book.update({
        where: { id },
        data: patch,
        include: { categories: { include: { category: true } } },
      });

      if (hiding) {
        await notifyContentRemoved(fastify, {
          userId: existing.owner.id,
          bookId: id,
          message: `Il tuo volume «${existing.title}» è stato nascosto dall'amministrazione. ${restrictionLine(restriction)}`,
        });
        await sendRestrictionEmail(
          existing.owner,
          {
            subject: 'Un tuo volume è stato nascosto',
            what: `Il tuo volume «${existing.title}» è stato nascosto dall'amministrazione di Lookup: non compare più nel catalogo, sulla mappa e nelle ricerche finché non viene pubblicato di nuovo.`,
            ...restriction,
          },
          request.log
        );
      }
      await logAdminAction(fastify, request, {
        adminId,
        action: 'book.update',
        targetType: 'book',
        targetId: id,
        payload: { ...patch, categoryIds, ...(hiding ? restriction : {}) },
      });

      return {
        id: book.id,
        ownerId: book.ownerId,
        title: book.title,
        author: book.author,
        year: book.year,
        isbn: book.isbn,
        pages: book.pages,
        language: book.language,
        condition: book.condition,
        description: book.description,
        available: book.available,
        status: book.status,
        categories: book.categories.map((bc) => ({ id: bc.category.id, name: bc.category.name })),
        updatedAt: book.updatedAt.toISOString(),
      };
    }
  );

  // ===========================================================================
  // DELETE /api/admin/books/:id — Delete book (admin override)
  // ===========================================================================
  fastify.delete(
    '/api/admin/books/:id',
    {
      schema: {
        tags: ['Books'],
        summary: '[ADMIN] Elimina libro (override owner)',
        params: {
          type: 'object',
          properties: { id: { type: 'integer', minimum: 1 } },
          required: ['id'],
        },
      },
    },
    async (request, reply) => {
      const adminId = await requireAdmin(request, fastify);
      const { id } = request.params;
      const restriction = readRestriction(request.body);
      if (!restriction) return reasonRequired(reply);
      const existing = await fastify.prisma.book.findUnique({
        where: { id },
        select: { id: true, coverKey: true, title: true, owner: OWNER_SELECT },
      });
      if (!existing)
        return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Libro non trovato' } });
      // Con un prestito in corso no (chi l'ha chiesto o lo ha in mano lo
      // perderebbe): l'amministratore puo' nasconderlo. Altrimenti eliminazione
      // definitiva, a cascata su generi, prestiti conclusi, mi piace, ecc.
      const activeLoan = await findActiveLoan(fastify.prisma, id);
      if (activeLoan) return reply.code(409).send(bookOnLoanError(activeLoan));
      await fastify.prisma.book.delete({ where: { id } });
      await deleteCoverFiles(existing.coverKey).catch(() => {});
      // Notifica senza il volume (non esiste piu'): il titolo e' nel testo
      await notifyContentRemoved(fastify, {
        userId: existing.owner.id,
        message: `Il tuo volume «${existing.title}» è stato eliminato dall'amministrazione. ${restrictionLine(restriction)}`,
      });
      await sendRestrictionEmail(
        existing.owner,
        {
          subject: 'Un tuo volume è stato eliminato',
          what: `Il tuo volume «${existing.title}» è stato eliminato dall'amministrazione di Lookup, insieme alle richieste di prestito concluse e ai «mi piace» collegati.`,
          ...restriction,
        },
        request.log
      );
      await logAdminAction(fastify, request, {
        adminId,
        action: 'book.delete',
        targetType: 'book',
        targetId: id,
        payload: restriction,
      });
      return reply.code(204).send();
    }
  );

  // ===========================================================================
  // DELETE /api/admin/books/:id/cover — Toglie una copertina non adatta
  // ===========================================================================
  // La copertina caricata e' una foto scelta dal proprietario: se non
  // rispetta i termini (non e' la copertina, contiene persone o contenuti
  // offensivi) l'amministratore la toglie; il volume resta.
  fastify.delete(
    '/api/admin/books/:id/cover',
    {
      schema: {
        tags: ['Books'],
        summary: '[ADMIN] Togli la copertina caricata di un volume',
        params: {
          type: 'object',
          properties: { id: { type: 'integer', minimum: 1 } },
          required: ['id'],
        },
      },
    },
    async (request, reply) => {
      const adminId = await requireAdmin(request, fastify);
      const { id } = request.params;
      const restriction = readRestriction(request.body);
      if (!restriction) return reasonRequired(reply);
      const existing = await fastify.prisma.book.findUnique({
        where: { id },
        select: { coverKey: true, title: true, owner: OWNER_SELECT },
      });
      if (!existing)
        return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Libro non trovato' } });
      if (existing.coverKey) {
        await fastify.prisma.book.update({ where: { id }, data: { coverKey: null } });
        await deleteCoverFiles(existing.coverKey).catch(() => {});
        await notifyContentRemoved(fastify, {
          userId: existing.owner.id,
          bookId: id,
          message: `La foto della copertina di «${existing.title}» è stata tolta dall'amministrazione. ${restrictionLine(restriction)}`,
        });
        await sendRestrictionEmail(
          existing.owner,
          {
            subject: 'La foto di una copertina è stata tolta',
            what: `La foto della copertina che hai caricato per «${existing.title}» è stata tolta dall'amministrazione di Lookup. Il volume resta pubblicato; puoi caricare un'altra foto che rispetti i termini.`,
            ...restriction,
          },
          request.log
        );
        await logAdminAction(fastify, request, {
          adminId,
          action: 'book.cover_remove',
          targetType: 'book',
          targetId: id,
          payload: restriction,
        });
      }
      return reply.code(204).send();
    }
  );

  // ===========================================================================
  // GET /api/admin/audit-log — Consulta il log delle azioni admin
  // ===========================================================================
  fastify.get(
    '/api/admin/audit-log',
    {
      schema: {
        tags: ['Users'],
        summary: '[ADMIN] Log delle azioni amministrative recenti',
        querystring: {
          type: 'object',
          properties: {
            adminId: { type: 'string', maxLength: 40 },
            action: { type: 'string', maxLength: 60 },
            targetType: { type: 'string', maxLength: 30 },
            targetId: { type: 'string', maxLength: 60 },
            limit: { type: 'integer', minimum: 1, maximum: 500, default: 100 },
            offset: { type: 'integer', minimum: 0, default: 0 },
          },
        },
      },
    },
    async (request) => {
      await requireAdmin(request, fastify);
      const { adminId, action, targetType, targetId, limit = 100, offset = 0 } = request.query;
      const where = {};
      if (adminId) where.adminId = adminId;
      if (action) where.action = action;
      if (targetType) where.targetType = targetType;
      if (targetId) where.targetId = targetId;

      const [rows, total] = await Promise.all([
        fastify.prisma.adminAuditLog.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          take: limit,
          skip: offset,
          include: {
            // Nota: adminId e' non-FK per resilienza (l'admin potrebbe essere
            // stato cancellato). Facciamo lookup manuale nella response
          },
        }),
        fastify.prisma.adminAuditLog.count({ where }),
      ]);

      // Popola displayName degli admin (batch query per efficienza)
      const adminIds = [...new Set(rows.map((r) => r.adminId))];
      const admins = adminIds.length
        ? await fastify.prisma.user.findMany({
            where: { id: { in: adminIds } },
            select: { id: true, username: true, displayName: true },
          })
        : [];
      const adminMap = new Map(admins.map((a) => [a.id, a]));

      return {
        data: rows.map((r) => ({
          id: r.id,
          admin: {
            id: r.adminId,
            username: adminMap.get(r.adminId)?.username || null,
            displayName: adminMap.get(r.adminId)?.displayName || null,
          },
          action: r.action,
          targetType: r.targetType,
          targetId: r.targetId,
          payload: r.payload,
          ipAddress: r.ipAddress,
          userAgent: r.userAgent,
          createdAt: r.createdAt.toISOString(),
        })),
        pagination: { total, limit, offset },
      };
    }
  );

  // ===========================================================================
  // GET /api/admin/jobs — Stato dei job schedulati
  // ===========================================================================
  // Ritorna informazioni sui job in coda / attivi / completati per ogni queue
  // registrata. Utile per debugging + monitoring dashboard admin.
  fastify.get(
    '/api/admin/jobs',
    {
      schema: {
        tags: ['Users'],
        summary: '[ADMIN] Stato delle queue background jobs',
      },
    },
    async (request) => {
      await requireAdmin(request, fastify);
      // Import dinamico per evitare di caricare BullMQ se disabilitato
      try {
        const { overdueLoansQueue, retentionQueue, upcomingDeadlineQueue, moderationQueue } =
          await import('../jobs/queue.js');
        const queues = {
          'overdue-loans': overdueLoansQueue,
          retention: retentionQueue,
          'upcoming-deadline': upcomingDeadlineQueue,
          moderation: moderationQueue,
        };
        const stats = {};
        for (const [name, queue] of Object.entries(queues)) {
          const counts = await queue.getJobCounts(
            'waiting',
            'active',
            'completed',
            'failed',
            'delayed'
          );
          const nextJobs = await queue.getJobs(['delayed', 'waiting'], 0, 4);
          stats[name] = {
            counts,
            nextRuns: nextJobs
              .filter((j) => j.opts.delay || j.opts.repeat)
              .map((j) => ({
                id: j.id,
                name: j.name,
                delay: j.opts.delay,
                nextRunAt: j.opts.delay ? new Date(j.timestamp + j.opts.delay).toISOString() : null,
              }))
              .slice(0, 3),
          };
        }
        return { enabled: true, queues: stats };
      } catch (err) {
        return { enabled: false, error: err.message };
      }
    }
  );

  // ===========================================================================
  // POST /api/admin/jobs/:queue/run — Trigger manuale di un job
  // ===========================================================================
  // Permette all'admin di forzare l'esecuzione di un job on-demand
  // (senza aspettare lo schedule). Utile per test dopo config changes,
  // debug di reminder mancati, ecc.
  //
  // NB: il job viene aggiunto in coda normalmente, non skippa nulla —
  // parte quando il worker e' libero. Idempotenza garantita dai flag interni
  // dei job (es. reminderSentAt in overdue-loans).
  fastify.post(
    '/api/admin/jobs/:queue/run',
    {
      schema: {
        tags: ['Users'],
        summary: '[ADMIN] Esegui manualmente un job',
        params: {
          type: 'object',
          properties: {
            queue: {
              type: 'string',
              enum: ['overdue-loans', 'retention', 'upcoming-deadline', 'moderation'],
            },
          },
          required: ['queue'],
        },
      },
    },
    async (request, reply) => {
      const adminId = await requireAdmin(request, fastify);
      const { queue: queueName } = request.params;
      try {
        const { overdueLoansQueue, retentionQueue, upcomingDeadlineQueue, moderationQueue } =
          await import('../jobs/queue.js');
        const queues = {
          'overdue-loans': overdueLoansQueue,
          retention: retentionQueue,
          'upcoming-deadline': upcomingDeadlineQueue,
          moderation: moderationQueue,
        };
        const queue = queues[queueName];
        if (!queue) {
          return reply
            .code(404)
            .send({ error: { code: 'NOT_FOUND', message: 'Queue non trovata' } });
        }
        const job = await queue.add(
          `manual-${queueName}-${Date.now()}`,
          { triggeredBy: adminId, manual: true },
          { removeOnComplete: true }
        );
        await logAdminAction(fastify, request, {
          adminId,
          action: 'job.run',
          targetType: 'queue',
          targetId: queueName,
          payload: { jobId: job.id },
        });
        return { queued: true, queue: queueName, jobId: job.id };
      } catch (err) {
        return reply.code(503).send({
          error: { code: 'JOBS_DISABLED', message: 'Background jobs non attivi: ' + err.message },
        });
      }
    }
  );
}
