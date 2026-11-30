// =============================================================================
// apps/web/js/api/endpoints/moderation.js
// =============================================================================
// Moderazione comunitaria: segnalazione di una libreria, segnalazioni
// ricevute e avvertimenti, risposta della libreria segnalata. Le route
// dell'amministratore sono in admin.js.
// =============================================================================

import { apiClient } from '../apiClient.js';

/** Motivi della segnalazione (chiavi accettate dal server) */
export const LIBRARY_REPORT_REASONS = Object.freeze({
  offensive: 'Contenuti offensivi',
  spam: 'Spam o pubblicità',
  misleading: 'Volumi inesistenti o annunci ingannevoli',
  loan_conduct: 'Comportamento scorretto nei prestiti',
  fake_identity: 'Falso ente o identità falsa',
  other: 'Altro',
});

/** Segnala una libreria: { reason, note? } */
export function reportLibrary(userId, body) {
  return apiClient.post(`/api/users/${encodeURIComponent(userId)}/report`, { body });
}

/** Segnalazioni sulla propria libreria e avvertimenti in corso */
export function mine(options = {}) {
  return apiClient.get('/api/me/moderation', options);
}

/** Risposta della libreria a un caso (una volta) */
export function defend(caseId, text) {
  return apiClient.post(`/api/me/moderation/cases/${caseId}/defense`, { body: { text } });
}
