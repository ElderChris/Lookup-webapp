// =============================================================================
// apps/web/js/api/endpoints/dsa.js
// =============================================================================
// Regolamento UE 2022/2065: segnalazione di un contenuto illegale (aperta a
// chiunque) e media mensile dei destinatari attivi. Le route
// dell'amministratore sono in admin.js.
// =============================================================================

import { apiClient } from '../apiClient.js';

export const dsa = {
  /**
   * POST /api/dsa/notices
   * @param {{ contentUrl: string, category: string, explanation: string,
   *   notifierName?: string, notifierEmail?: string, goodFaith: true }} body
   */
  notice(body) {
    return apiClient.post('/api/dsa/notices', { body });
  },

  /** GET /api/stats/active-recipients — media sugli ultimi sei mesi conclusi */
  activeRecipients(options = {}) {
    return apiClient.get('/api/stats/active-recipients', options);
  },
};
