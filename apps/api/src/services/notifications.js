// =============================================================================
// src/services/notifications.js
// =============================================================================
// Helper centralizzati per emettere notifiche dagli endpoint che generano
// eventi. Pattern: ogni funzione fa una scrittura su `notifications` table
// e ritorna void. Errori loggati ma NON propagati (non-blocking): se la
// creazione della notifica fallisce, l'azione principale non deve fallire
// a cascata.
//
// dopo la persistenza in DB, ogni notifica viene pubblicata sul
// pub/sub Redis via publishToUser() → i client connessi via SSE ricevono
// l'evento in tempo reale (badge aggiornato + toast senza refresh).
//
// Tipi di notifica supportati (max 20 char per `type`):
//   - new_follower
//   - new_review
//   - loan_requested
//   - loan_accepted | loan_rejected | loan_cancelled
//   - loan_borrowed | loan_returning | loan_returned
//   - loan_message
//   - loan_overdue_borrower | loan_overdue_lender (prestito scaduto, jobs/overdueLoans.js)
//   - loan_deadline_upcoming_borrower | loan_deadline_upcoming_lender
//     (scadenza vicina, jobs/upcomingDeadline.js)
//   - post_reaction
//   - book_available (volume tra i preferiti, o con l'avviso chiesto, di nuovo
//     disponibile)
//   - book_lent (volume tra i preferiti appena dato in prestito)
//   - moderation_report (la propria libreria e' stata segnalata; senza attore)
//   - moderation_warning | moderation_dismissed (esito, alla libreria)
//   - moderation_outcome (esito, a chi ha segnalato; attore = la libreria)
//   - moderation_appeal (esito del riesame di un avvertimento)
//   - loan_party_blocked (l'altra persona di un prestito in corso e' stata bloccata)
//   - loan_cancelled anche per le richieste annullate dal blocco di un account
//   - jury_case (estratto come giurato per un caso)
//   - jury_status (candidatura accettata o rifiutata, ruolo revocato)
//   - account_organization (l'account e' diventato l'account di un ente)
//   - content_removed (un proprio volume, foto o post tolto
//     dall'amministrazione, con la motivazione)
//   - report_outcome (esito della propria segnalazione di un post)
//
// Convenzione: la notifica appartiene al destinatario (userId = chi la riceve).
// Il campo `actorId` è chi ha generato l'evento.
// =============================================================================

import { publishToUser } from '../lib/eventBus.js';
import { notificationsSent } from '../lib/metrics.js';
import { sendBookAvailableEmail, sendBookLentEmail } from '../lib/availabilityEmails.js';
import { itDate } from '../lib/italianDate.js';

/**
 * Helper bassissimo livello: crea una notifica.
 * Non-blocking: se fallisce, logga warn e ritorna null (non throw).
 *
 * dopo la persistenza pubblica anche via SSE (fire-and-forget).
 *
 * @param {object} ctx - { prisma, log }
 * @param {object} data - { userId, type, actorId?, bookId?, loanId?, message }
 */
async function emit(ctx, data) {
  try {
    if (data.userId === data.actorId) {
      // Non notificare se l'attore è il destinatario stesso (auto-azioni)
      return null;
    }
    const notif = await ctx.prisma.notification.create({ data });

    // metrics — traccia notifiche in-app persistite
    notificationsSent.labels('in_app', data.type || 'unknown').inc();

    // broadcast realtime via SSE.
    // Fire-and-forget: non aspettiamo il publish per non rallentare
    // l'endpoint principale. Se pub/sub e' giu', il client riceve
    // comunque la notifica al prossimo GET /api/me/notifications.
    publishToUser(data.userId, {
      type: 'notification',
      data: {
        id: notif.id,
        type: notif.type,
        actorId: notif.actorId,
        bookId: notif.bookId,
        loanId: notif.loanId,
        message: notif.message,
        createdAt: notif.createdAt.toISOString(),
      },
    }).catch((err) => {
      ctx.log.warn({ err: err.message }, '[notifications] SSE publish failed');
    });

    return notif;
  } catch (err) {
    ctx.log.warn({ err: err.message, data }, 'notification emission failed');
    return null;
  }
}

// =============================================================================
// API pubblica: helper per ogni tipo di evento
// =============================================================================

/**
 * Notifica che `actor` ha iniziato a seguire `followed`.
 */
export async function notifyNewFollower(ctx, { actorId, followedId, actorDisplayName }) {
  return emit(ctx, {
    userId: followedId,
    actorId,
    type: 'new_follower',
    message: `${actorDisplayName} ha iniziato a seguirti`,
  });
}

/**
 * Notifica nuova recensione ricevuta.
 */
export async function notifyNewReview(
  ctx,
  { reviewerId, targetUserId, rating, reviewerDisplayName }
) {
  return emit(ctx, {
    userId: targetUserId,
    actorId: reviewerId,
    type: 'new_review',
    message: `${reviewerDisplayName} ti ha recensito (${rating}/5)`,
  });
}

/**
 * Notifica al lender: nuova richiesta di prestito sui suoi libri.
 */
export async function notifyLoanRequested(
  ctx,
  { requesterId, lenderId, bookId, loanId, bookTitle, requesterDisplayName }
) {
  return emit(ctx, {
    userId: lenderId,
    actorId: requesterId,
    bookId,
    loanId,
    type: 'loan_requested',
    message: `${requesterDisplayName} ha richiesto in prestito "${bookTitle}"`,
  });
}

/**
 * Notifica cambio di stato del prestito al "destinatario" della transizione.
 *
 * Esempio: l'azione "accept" è fatta dal lender → il destinatario della
 * notifica è il requester (che vede "il tuo prestito è stato accettato").
 *
 * @param {object} args
 * @param {string} args.action - accept|reject|cancel|mark_borrowed|mark_returning|mark_returned
 * @param {number} args.actorId - chi ha eseguito l'azione
 * @param {number} args.recipientId - chi riceve la notifica
 * @param {number} args.bookId
 * @param {string} args.bookTitle
 * @param {string} args.actorDisplayName
 */
export async function notifyLoanStatusChange(
  ctx,
  { action, actorId, recipientId, bookId, loanId, bookTitle, actorDisplayName }
) {
  const TYPE_MAP = {
    accept: {
      type: 'loan_accepted',
      msg: `${actorDisplayName} ha accettato la richiesta per "${bookTitle}"`,
    },
    reject: {
      type: 'loan_rejected',
      msg: `${actorDisplayName} ha rifiutato la richiesta per "${bookTitle}"`,
    },
    cancel: {
      type: 'loan_cancelled',
      msg: `${actorDisplayName} ha annullato il prestito per "${bookTitle}"`,
    },
    mark_borrowed: {
      type: 'loan_borrowed',
      msg: `${actorDisplayName} ha consegnato "${bookTitle}". Buona lettura!`,
    },
    mark_returning: {
      type: 'loan_returning',
      msg: `${actorDisplayName} sta per restituire "${bookTitle}"`,
    },
    mark_returned: {
      type: 'loan_returned',
      msg: `${actorDisplayName} ha confermato la restituzione di "${bookTitle}"`,
    },
  };
  const cfg = TYPE_MAP[action];
  if (!cfg) return null;

  return emit(ctx, {
    userId: recipientId,
    actorId,
    bookId,
    loanId,
    type: cfg.type,
    message: cfg.msg,
  });
}

/**
 * Notifica nuovo messaggio nel thread di un prestito.
 */
export async function notifyNewLoanMessage(
  ctx,
  { senderId, recipientId, loanId, bookTitle, senderDisplayName, preview }
) {
  const previewTrimmed = preview.length > 80 ? preview.slice(0, 77) + '...' : preview;
  return emit(ctx, {
    userId: recipientId,
    actorId: senderId,
    loanId,
    type: 'loan_message',
    message: `${senderDisplayName} ha scritto su "${bookTitle}": ${previewTrimmed}`,
  });
}

/**
 * Notifica reaction su un proprio post.
 */
export async function notifyPostReaction(
  ctx,
  { reactorId, authorId, emoji, reactorDisplayName, postPreview }
) {
  const previewTrimmed = postPreview.length > 60 ? postPreview.slice(0, 57) + '...' : postPreview;
  return emit(ctx, {
    userId: authorId,
    actorId: reactorId,
    type: 'post_reaction',
    message: `${reactorDisplayName} ha reagito con ${emoji} al tuo post: "${previewTrimmed}"`,
  });
}

/** Volume e proprietario che possono generare avvisi di disponibilita' */
const AVAILABILITY_SELECT = {
  id: true,
  title: true,
  author: true,
  status: true,
  available: true,
  ownerId: true,
  owner: { select: { displayName: true, status: true, acceptsLoans: true } },
  likes: {
    where: { user: { status: 'active' } },
    select: { user: { select: { id: true, email: true, displayName: true } } },
  },
};

function canNotifyAvailability(book) {
  return (
    book && book.status === 'active' && book.owner.status === 'active' && book.owner.acceptsLoans
  );
}

/** Email dopo la risposta all'utente che ha fatto il passo del prestito */
function sendLater(ctx, bookId, label, jobs) {
  setImmediate(() => {
    Promise.allSettled(jobs.map((job) => job())).then((results) => {
      const failed = results.filter((r) => r.status === 'rejected').length;
      if (failed) ctx.log.warn({ bookId, failed }, `[notifications] ${label} email failed`);
    });
  });
}

/**
 * Un volume torna disponibile (prestito restituito): notifica nell'app ed
 * email a chi l'ha tra i preferiti e a chi ha chiesto l'avviso dal box
 * «Avvisami» (che vale una volta: l'iscrizione si cancella qui). Esclusi il
 * proprietario e chi lo aveva in prestito. Niente avvisi se il volume non e'
 * pubblicato o se il proprietario ha messo in pausa i prestiti: in quel caso
 * gli avvisi chiesti restano per il rientro successivo.
 * Non bloccante: le email partono dopo la risposta.
 *
 * @param {object} ctx - { prisma, log }
 * @param {{ bookId: number, excludeUserIds?: string[] }} args
 * @returns {Promise<number>} persone avvisate
 */
export async function notifyBookAvailable(ctx, { bookId, excludeUserIds = [] }) {
  try {
    const book = await ctx.prisma.book.findUnique({
      where: { id: bookId },
      select: {
        ...AVAILABILITY_SELECT,
        watches: {
          where: { user: { status: 'active' } },
          select: { user: { select: { id: true, email: true, displayName: true } } },
        },
      },
    });
    if (!canNotifyAvailability(book) || !book.available) return 0;
    const skip = new Set([book.ownerId, ...excludeUserIds]);
    const likers = book.likes.map((l) => l.user).filter((u) => !skip.has(u.id));
    const likerIds = new Set(likers.map((u) => u.id));
    // Chi l'ha anche tra i preferiti riceve un solo avviso
    const watchers = book.watches
      .map((w) => w.user)
      .filter((u) => !skip.has(u.id) && !likerIds.has(u.id));
    await ctx.prisma.bookWatch.deleteMany({ where: { bookId } });
    const message = `"${book.title}" è di nuovo disponibile nella libreria di ${book.owner.displayName}`;
    for (const user of [...likers, ...watchers]) {
      await emit(ctx, {
        userId: user.id,
        actorId: book.ownerId,
        bookId: book.id,
        type: 'book_available',
        message,
      });
    }
    sendLater(ctx, bookId, 'book_available', [
      ...likers.map((u) => () => sendBookAvailableEmail(u, book, book.owner.displayName, ctx.log)),
      ...watchers.map(
        (u) => () =>
          sendBookAvailableEmail(u, book, book.owner.displayName, ctx.log, { watch: true })
      ),
    ]);
    return likers.length + watchers.length;
  } catch (err) {
    ctx.log.warn({ err: err.message, bookId }, 'book_available notification failed');
    return 0;
  }
}

/**
 * Un volume tra i preferiti passa in prestito (consegnato): notifica
 * nell'app ed email a chi l'ha tra i preferiti, tranne il proprietario e
 * chi lo riceve. Non bloccante.
 *
 * @param {object} ctx - { prisma, log }
 * @param {{ bookId: number, excludeUserIds?: string[] }} args
 * @returns {Promise<number>} persone avvisate
 */
export async function notifyBookLent(ctx, { bookId, excludeUserIds = [] }) {
  try {
    const book = await ctx.prisma.book.findUnique({
      where: { id: bookId },
      select: AVAILABILITY_SELECT,
    });
    if (!canNotifyAvailability(book) || book.available) return 0;
    const skip = new Set([book.ownerId, ...excludeUserIds]);
    const likers = book.likes.map((l) => l.user).filter((u) => !skip.has(u.id));
    for (const user of likers) {
      await emit(ctx, {
        userId: user.id,
        actorId: book.ownerId,
        bookId: book.id,
        type: 'book_lent',
        message: `"${book.title}" è appena andato in prestito: ti avviseremo quando torna disponibile`,
      });
    }
    sendLater(
      ctx,
      bookId,
      'book_lent',
      likers.map((u) => () => sendBookLentEmail(u, book, book.owner.displayName, ctx.log))
    );
    return likers.length;
  } catch (err) {
    ctx.log.warn({ err: err.message, bookId }, 'book_lent notification failed');
    return 0;
  }
}

// =============================================================================
// Moderazione comunitaria
// =============================================================================

/** Alla libreria: e' stato aperto un caso (chi segnala resta anonimo). */
export async function notifyModerationReport(ctx, { targetId, labels, defenseDueAt }) {
  const due = itDate('il', defenseDueAt, { day: 'numeric', month: 'long' });
  return emit(ctx, {
    userId: targetId,
    type: 'moderation_report',
    message: `La tua libreria è stata segnalata (${labels.join(', ')}). Puoi rispondere entro ${due}`,
  });
}

/** Esito del caso: alla libreria e, solo nell'app, a chi ha segnalato. */
export async function notifyModerationOutcome(
  ctx,
  { targetId, targetDisplayName, outcome, reporterIds = [] }
) {
  const warned = outcome === 'warned';
  await emit(ctx, {
    userId: targetId,
    type: warned ? 'moderation_warning' : 'moderation_dismissed',
    message: warned
      ? 'Hai ricevuto un avvertimento per la segnalazione sulla tua libreria'
      : 'La segnalazione sulla tua libreria è stata archiviata',
  });
  await Promise.allSettled(
    reporterIds.map((userId) =>
      emit(ctx, {
        userId,
        actorId: targetId,
        type: 'moderation_outcome',
        message: warned
          ? `${targetDisplayName} ha ricevuto un avvertimento per la tua segnalazione`
          : `${targetDisplayName}: la tua segnalazione è stata esaminata e archiviata`,
      })
    )
  );
}

/** Esito del riesame di un avvertimento, all'interessato */
export async function notifyAppealOutcome(ctx, { userId, outcome }) {
  return emit(ctx, {
    userId,
    type: 'moderation_appeal',
    message:
      outcome === 'annulled'
        ? 'Il riesame è stato accolto: il tuo avvertimento è stato annullato'
        : "Il riesame non è stato accolto: l'avvertimento resta valido",
  });
}

/**
 * Blocco di un account: avvisa l'altra persona dei suoi prestiti.
 * cancelled: richieste annullate; inHand: volumi gia' consegnati.
 */
export async function notifyBanCounterparts(ctx, { bannedId, bannedName, cancelled, inHand }) {
  await Promise.allSettled([
    ...cancelled.map((l) =>
      emit(ctx, {
        userId: l.recipientId,
        actorId: bannedId,
        bookId: l.book.id,
        loanId: l.loanId,
        type: 'loan_cancelled',
        message: `L'account di ${bannedName} è stato bloccato: la richiesta per "${l.book.title}" è stata annullata`,
      })
    ),
    ...inHand.map((l) =>
      emit(ctx, {
        userId: l.recipientId,
        actorId: bannedId,
        bookId: l.book.id,
        loanId: l.loanId,
        type: 'loan_party_blocked',
        message: `L'account di ${bannedName} è stato bloccato: per "${l.book.title}" ancora in prestito scrivi all'amministrazione`,
      })
    ),
  ]);
}

/** A un giurato estratto per un caso */
export async function notifyJuryCase(ctx, { jurorId, targetName, votingDueAt }) {
  const due = itDate('il', votingDueAt, { day: 'numeric', month: 'long' });
  return emit(ctx, {
    userId: jurorId,
    type: 'jury_case',
    message: `Sei nella giuria di una segnalazione su «${targetName}»: vota entro ${due}`,
  });
}

/** Stato del ruolo di giurato */
export async function notifyJurorStatus(ctx, { userId, status }) {
  const MESSAGES = {
    active: 'La tua candidatura a giurato è stata accettata',
    rejected: 'La tua candidatura a giurato non è stata accettata',
    revoked: 'Il tuo ruolo di giurato è stato revocato',
  };
  return emit(ctx, { userId, type: 'jury_status', message: MESSAGES[status] });
}

/** L'account Persona e' diventato Ente (POST /api/me/organization) */
export async function notifyAccountOrganization(ctx, { userId, legalName }) {
  return emit(ctx, {
    userId,
    type: 'account_organization',
    message: `Il tuo profilo ora è l'ente «${legalName}»: volumi, prestiti e follower sono rimasti`,
  });
}

/**
 * Contenuto tolto dall'amministrazione (volume nascosto o eliminato, foto
 * della copertina, post), con la motivazione. Senza attore: decide
 * l'amministrazione, non una persona che il destinatario vede.
 * @param {{ userId: string, bookId?: number, message: string }} info
 */
export async function notifyContentRemoved(ctx, { userId, bookId = null, message }) {
  return emit(ctx, { userId, type: 'content_removed', bookId, message });
}

/** Esito della segnalazione di un post, a chi l'ha fatta */
export async function notifyReportOutcome(ctx, { userId, removed }) {
  return emit(ctx, {
    userId,
    type: 'report_outcome',
    message: removed
      ? "Il post che hai segnalato è stato rimosso dall'amministrazione"
      : "Il post che hai segnalato è stato controllato dall'amministrazione e resta online: non viola i termini",
  });
}
