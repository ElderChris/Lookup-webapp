// =============================================================================
// apps/web/js/api/endpoints/admin.js
// =============================================================================
// Wrapper delle route /api/admin/*. Richiedono session con role='admin'.
// =============================================================================

import { apiClient } from '../apiClient.js';

/** Lista utenti con filtri (admin only). */
export function listUsers(query = {}, options = {}) {
  return apiClient.get('/api/admin/users', { query, ...options });
}

/** Aggiorna utente cross-user (admin only). */
export function updateUser(userId, patch) {
  return apiClient.patch(`/api/admin/users/${encodeURIComponent(userId)}`, { body: patch });
}

/**
 * Elimina definitivamente un utente e i suoi dati (admin only).
 * @param {{ rule: string, reason: string }} why regola violata e fatti
 */
export function deleteUser(userId, why) {
  return apiClient.delete(`/api/admin/users/${encodeURIComponent(userId)}`, { body: why });
}

/** Lista posts con report attivi (moderation queue). */
export function listReports(query = {}, options = {}) {
  return apiClient.get('/api/admin/reports', { query, ...options });
}

/** Dismiss tutti i report di un post (admin only). */
export function clearPostReports(postId) {
  return apiClient.post(`/api/admin/posts/${encodeURIComponent(postId)}/clear-reports`);
}

/** Elimina post override author (admin only), con regola e fatti. */
export function deletePost(postId, why) {
  return apiClient.delete(`/api/admin/posts/${encodeURIComponent(postId)}`, { body: why });
}

/** Tutti i volumi, qualunque stato (admin only). */
export function listBooks(query = {}, options = {}) {
  return apiClient.get('/api/admin/books', { query, ...options });
}

/** Modifica un libro come admin (owner override). */
export function updateBookAs(bookId, patch) {
  return apiClient.patch(`/api/admin/books/${bookId}`, { body: patch });
}

/** Elimina un libro come admin (owner override), con regola e fatti. */
export function deleteBookAs(bookId, why) {
  return apiClient.delete(`/api/admin/books/${bookId}`, { body: why });
}

/** Toglie la copertina caricata di un volume (non adatta), con regola e fatti */
export function removeBookCover(bookId, why) {
  return apiClient.delete(`/api/admin/books/${bookId}/cover`, { body: why });
}

/**
 * Consulta il log azioni admin.
 * @param {{adminId?: string, action?: string, targetType?: string, targetId?: string, limit?: number, offset?: number}} query
 */
export function auditLog(query = {}, options = {}) {
  return apiClient.get('/api/admin/audit-log', { query, ...options });
}

/**
 * stato delle queue background jobs.
 * Ritorna counts (waiting/active/completed/failed) + next runs per ogni queue.
 */
export function jobsStatus(options = {}) {
  return apiClient.get('/api/admin/jobs', options);
}

/**
 * trigger manuale di un job.
 * @param {'overdue-loans' | 'retention' | 'upcoming-deadline'} queueName
 */
export function runJob(queueName) {
  return apiClient.post(`/api/admin/jobs/${queueName}/run`);
}

/** Casi di moderazione: { state: review|defense|closed|all } */
export function listModerationCases(query = {}, options = {}) {
  return apiClient.get('/api/admin/moderation/cases', { query, ...options });
}

/** Dettaglio di un caso, con chi ha segnalato */
export function getModerationCase(caseId) {
  return apiClient.get(`/api/admin/moderation/cases/${caseId}`);
}

/** Decisione: { outcome: 'warn'|'dismiss', note } */
export function decideModerationCase(caseId, body) {
  return apiClient.post(`/api/admin/moderation/cases/${caseId}/decision`, { body });
}

/** Ricorsi contro gli avvertimenti: { state: pending|decided } */
export function listAppeals(query = {}, options = {}) {
  return apiClient.get('/api/admin/moderation/appeals', { query, ...options });
}

/** Esito del ricorso: { outcome: 'upheld'|'annulled', note } */
export function decideAppeal(warningId, body) {
  return apiClient.post(`/api/admin/moderation/warnings/${warningId}/appeal-decision`, { body });
}

/** Giurati e candidature: { status: candidate|active|revoked|rejected|withdrawn } */
export function listJurors(query = {}, options = {}) {
  return apiClient.get('/api/admin/jurors', { query, ...options });
}

/** Accetta o rifiuta un giurato (anche reintegro): { approve, note? } */
export function decideJuror(userId, body) {
  return apiClient.post(`/api/admin/jurors/${encodeURIComponent(userId)}/decision`, { body });
}

/** Revoca il ruolo di giurato: { note } */
export function revokeJuror(userId, note) {
  return apiClient.post(`/api/admin/jurors/${encodeURIComponent(userId)}/revoke`, {
    body: { note },
  });
}

/** Segnalazioni di contenuti illegali (Reg. UE 2022/2065, art. 16): { status?, limit?, offset? } */
export function listDsaNotices(query = {}, options = {}) {
  return apiClient.get('/api/admin/dsa/notices', { query, ...options });
}

/** Decisione su una segnalazione: { status: 'removed'|'rejected', decisionNote } */
export function decideDsaNotice(noticeId, body) {
  return apiClient.patch(`/api/admin/dsa/notices/${encodeURIComponent(noticeId)}`, { body });
}
