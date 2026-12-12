// =============================================================================
// src/routes/index.js
// =============================================================================
// Aggregatore dei route plugin. Ogni modulo di route è registrato qui.
// =============================================================================

import { userVisibilityHook } from '../lib/accountStatus.js';
import { getCurrentUserId } from '../lib/authHelpers.js';
import healthRoutes from './health.js';
import booksRoutes from './books.js';
import isbnRoutes from './isbn.js';
import usersRoutes from './users.js';
import registerRoutes from './register.js';
import accountRoutes from './account.js';
import loansRoutes from './loans.js';
import postsRoutes from './posts.js';
import notificationsRoutes from './notifications.js';
import statsRoutes from './stats.js';
import categoriesRoutes from './categories.js';
// Preferenze, profilo dell'ente, libreria, esportazione dei dati
import prefsRoutes from './prefs.js';
import orgProfileRoutes from './orgProfile.js';
import libraryRoutes from './library.js';
import homeRoutes from './home.js';
import libraryCatalogRoutes from './libraryCatalog.js';
import dataExportRoutes from './dataExport.js';
// Amministrazione
import adminRoutes from './admin.js';
// Moderazione comunitaria (segnalazioni di librerie, avvertimenti)
import moderationRoutes from './moderation.js';
import accountBanRoutes from './accountBan.js';
import juryRoutes from './jury.js';
// Regolamento UE 2022/2065: segnalazioni aperte a tutti, destinatari attivi
import dsaRoutes from './dsa.js';
// Eventi in tempo reale (SSE)
import eventsRoutes from './events.js';
// Metriche Prometheus
import metricsRoutes from './metrics.js';

export default async function routes(fastify) {
  // Profili di utenti non attivi (in attesa di conferma o sospesi): non
  // visibili, se non a loro stessi e agli amministratori
  fastify.addHook('preHandler', userVisibilityHook(fastify, getCurrentUserId));

  await fastify.register(healthRoutes);
  await fastify.register(booksRoutes);
  await fastify.register(isbnRoutes);
  await fastify.register(registerRoutes);
  await fastify.register(accountRoutes);
  await fastify.register(usersRoutes);
  await fastify.register(loansRoutes);
  await fastify.register(postsRoutes);
  await fastify.register(notificationsRoutes);
  await fastify.register(statsRoutes);
  await fastify.register(categoriesRoutes);
  await fastify.register(prefsRoutes);
  await fastify.register(orgProfileRoutes);
  await fastify.register(libraryRoutes);
  await fastify.register(homeRoutes);
  await fastify.register(libraryCatalogRoutes);
  await fastify.register(dataExportRoutes);
  await fastify.register(adminRoutes);
  await fastify.register(moderationRoutes);
  await fastify.register(accountBanRoutes);
  await fastify.register(juryRoutes);
  await fastify.register(dsaRoutes);
  await fastify.register(eventsRoutes);
  await fastify.register(metricsRoutes);
}
