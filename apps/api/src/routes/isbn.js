// =============================================================================
// src/routes/isbn.js — Ricerca dei dati di un volume dall'ISBN
// =============================================================================
// GET /api/isbn/:isbn → { isbn, sources, fields } (vedi lib/isbnLookup.js)
//   400 INVALID_ISBN       cifre sbagliate o cifra di controllo errata
//   404 ISBN_NOT_FOUND     nessuna fonte ha il volume
//   503 LOOKUP_UNAVAILABLE le fonti non rispondono (si compila a mano)
//
// Aperta anche agli ospiti: serve nell'iscrizione, prima dell'account. Limite
// di richieste per indirizzo e risultati in cache su Redis (7 giorni se
// trovati, 1 giorno se no) per non pesare sui servizi esterni.
// =============================================================================

import { normalizeIsbn, lookupIsbn } from '../lib/isbnLookup.js';
import { redis } from '../lib/redis.js';

const CACHE_FOUND_S = 7 * 24 * 3600;
const CACHE_MISSING_S = 24 * 3600;
const cacheKey = (isbn) => `isbn:v1:${isbn}`;

export default async function isbnRoutes(fastify, opts = {}) {
  // Nei test si passa un fetch finto
  const fetchImpl = opts.fetchImpl || ((...args) => fetch(...args));

  fastify.get(
    '/api/isbn/:isbn',
    {
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
      schema: {
        tags: ['Books'],
        summary: "Dati di un volume dall'ISBN (Open Library, Google Books)",
        params: {
          type: 'object',
          properties: { isbn: { type: 'string', minLength: 1, maxLength: 20 } },
          required: ['isbn'],
        },
      },
    },
    async (request, reply) => {
      const isbn = normalizeIsbn(request.params.isbn);
      if (!isbn) {
        return reply.code(400).send({
          error: {
            code: 'INVALID_ISBN',
            message: "ISBN non valido: controlla le cifre (10 o 13, l'ultima è di controllo)",
          },
        });
      }

      let result = null;
      try {
        const cached = await redis.get(cacheKey(isbn));
        if (cached) result = JSON.parse(cached);
      } catch (_) {
        /* senza Redis si cerca ogni volta */
      }
      if (!result) {
        result = await lookupIsbn(isbn, { fetchImpl, log: request.log });
        if (!result.unavailable) {
          redis
            .set(
              cacheKey(isbn),
              JSON.stringify(result),
              'EX',
              result.found ? CACHE_FOUND_S : CACHE_MISSING_S
            )
            .catch(() => {});
        }
      }

      if (result.unavailable) {
        return reply.code(503).send({
          error: {
            code: 'LOOKUP_UNAVAILABLE',
            message: 'Ricerca non disponibile in questo momento: compila i campi a mano',
          },
        });
      }
      if (!result.found) {
        return reply.code(404).send({
          error: {
            code: 'ISBN_NOT_FOUND',
            message: 'Nessun libro con questo ISBN su Open Library e Google Books',
          },
        });
      }
      return { isbn: result.isbn, sources: result.sources, fields: result.fields };
    }
  );
}
