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

/** Ricorso contro un avvertimento (una volta, entro 14 giorni) */
export function appeal(warningId, text) {
  return apiClient.post(`/api/me/moderation/warnings/${warningId}/appeal`, { body: { text } });
}

// --- Account bloccato: link personale ricevuto per email, senza sessione ---

/** Stato dell'account bloccato e avvertimenti */
export function bannedInfo(token) {
  return apiClient.get('/api/account/banned', { query: { token } });
}

/** Ricorso da un account bloccato */
export function bannedAppeal(token, warningId, text) {
  return apiClient.post('/api/account/banned/appeal', { body: { token, warningId, text } });
}

/** Indirizzo per scaricare i propri dati da un account bloccato */
export function bannedExportUrl(token) {
  return `/api/account/banned/export?token=${encodeURIComponent(token)}`;
}

// --- Giuria ---

/** Ruolo di giurato, requisiti e casi assegnati */
export function jury(options = {}) {
  return apiClient.get('/api/me/jury', options);
}

/** Candidatura come giurato */
export function applyJuror(motivation) {
  return apiClient.post('/api/me/jury/apply', { body: { motivation } });
}

/** Rinuncia al ruolo o ritiro della candidatura */
export function withdrawJuror() {
  return apiClient.post('/api/me/jury/withdraw');
}

/** Voto su un caso assegnato: 'warn' | 'dismiss' */
export function vote(caseId, v, comment) {
  return apiClient.post(`/api/me/jury/cases/${caseId}/vote`, {
    body: comment ? { vote: v, comment } : { vote: v },
  });
}
