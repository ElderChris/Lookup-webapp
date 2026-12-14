// =============================================================================
// apps/web/js/api/endpoints/prefs.js
// =============================================================================

import { apiClient } from '../apiClient.js';

/** Ritorna le proprie preferenze (auth required). */
export function getMe(options = {}) {
  return apiClient.get('/api/me/prefs', options);
}

/** Aggiorna una o piu' preferenze (auth required). */
export function updateMe(patch) {
  return apiClient.patch('/api/me/prefs', { body: patch });
}

/**
 * Volumi consigliati nella propria libreria (fino a 3), con una breve
 * descrizione facoltativa: [{ bookId, note }]. [] toglie la sezione.
 */
export function updatePicks(picks) {
  return apiClient.put('/api/me/picks', { body: { picks } });
}

/** Preferenze pubbliche di un utente (colore e sfondo). */
export function getPublic(userId, options = {}) {
  return apiClient.get(`/api/users/${encodeURIComponent(userId)}/prefs`, options);
}
