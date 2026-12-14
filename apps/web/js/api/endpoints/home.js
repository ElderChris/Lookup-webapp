// =============================================================================
// apps/web/js/api/endpoints/home.js
// =============================================================================
// Home dell'utente autenticato: storie delle librerie vicine e selezione
// di volumi «per te».
// =============================================================================

import { apiClient } from '../apiClient.js';

export const home = {
  /**
   * GET /api/stories — librerie vicine con le novita' dall'ultima visita
   * (volumi aggiunti o tornati disponibili). Senza lat/lng: la propria posizione.
   * @param {{lat?: number, lng?: number, limit?: number}} query
   */
  stories(query = {}, options = {}) {
    return apiClient.get('/api/stories', { query, ...options });
  },

  /** POST /api/stories/:libraryId/seen — storia vista (l'anello torna grigio) */
  storySeen(libraryId) {
    return apiClient.post(`/api/stories/${encodeURIComponent(libraryId)}/seen`);
  },

  /**
   * GET /api/books/for-you — selezione di volumi per te, a pagine.
   * @param {{lat?: number, lng?: number, limit?: number, offset?: number}} query
   */
  forYou(query = {}, options = {}) {
    return apiClient.get('/api/books/for-you', { query, ...options });
  },
};
