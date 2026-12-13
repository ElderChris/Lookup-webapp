/* =============================================================================
 * apps/web/sw.js — Service Worker Lookup
 * =============================================================================
 * Strategie di caching differenziate per tipo di risorsa:
 *
 *   1. PRECACHE (install): asset core statici — le HTML principali + CSS + JS
 *      chiave. Al primo caricamento vengono salvati in cache. Il costo
 *      iniziale e' ripagato dalle visite successive quasi istantanee.
 *
 *   2. CACHE-FIRST per asset statici (immagini, font, CSS, JS immutabili):
 *      cerca prima in cache; se assente, fetcha dalla rete e cacha.
 *      Ottimizzato per "asset che non cambiano mai" — se cambia, cambia il
 *      cache name (CACHE_VERSION) e si scarica di nuovo.
 *
 *   3. NETWORK-FIRST per le pagine HTML: prova la rete; se fallisce
 *      (offline), serve la versione in cache (se esiste).
 *
 *   4. NIENTE CACHE per l'API (/api/*): le risposte contengono dati personali
 *      (profilo, prestiti, messaggi, notifiche) che non devono restare nel
 *      browser dopo l'uscita, e i dati vengono sempre dal server. Senza rete
 *      le pagine mostrano "Server non raggiungibile", mai dati vecchi.
 * =============================================================================
 */

// Da cambiare a ogni rilascio del sito: il service worker nuovo cancella le
// cache precedenti e le pagine ricaricano CSS e JS aggiornati
// (cancella anche le cache dell'API delle versioni che le salvavano)
const CACHE_VERSION = 'lookup-v80';
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;
const STATIC_CACHE = `${CACHE_VERSION}-static`;

// Asset da precacheare al primo install. Include solo quello essenziale:
// la home + CSS core + JS bootstrap + manifest + icone.
// Il resto (altre HTML, API) sara' cachato on-demand alla prima visita.
const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/favorites.html',
  '/library.html',
  '/profile-setup.html',
  '/login.html',
  '/register.html',
  '/css/styles.css',
  '/js/auth-hint.js',
  '/js/app.js',
  '/js/stories.js',
  '/js/ui.js',
  '/js/ui-helpers.js',
  '/js/api-bootstrap.js',
  '/js/eventStream.js',
  '/js/coverDesigns.js',
  '/js/profileIcons.js',
  '/js/loanStatus.js',
  '/vendor/fonts/fonts.css',
  '/manifest.json',
  '/img/icon-192.png',
  '/img/icon-512.png',
  '/img/icon-180.png',
  '/img/favicon.svg',
  '/img/favicon-32.png',
];

// -----------------------------------------------------------------------------
// INSTALL — precache degli asset core
// -----------------------------------------------------------------------------
self.addEventListener('install', (event) => {
  console.log('[sw] install', CACHE_VERSION);
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => {
        // addAll fallisce atomicamente se anche uno solo dei URL fallisce.
        // Usiamo add() singoli per resilience: se un asset e' rimosso o rinominato,
        // gli altri comunque si cachano.
        return Promise.all(
          PRECACHE_ASSETS.map((url) =>
            cache.add(url).catch((err) => {
              console.warn(`[sw] precache failed: ${url}`, err.message);
            })
          )
        );
      })
      .then(() => {
        // Attivazione immediata: sostituisce il vecchio SW appena l'install e' completo,
        // senza aspettare la chiusura di tutte le tab (comportamento standard).
        // Utile in dev, in prod potresti volere skipWaiting condizionale.
        return self.skipWaiting();
      })
  );
});

// -----------------------------------------------------------------------------
// ACTIVATE — cleanup delle cache di versioni precedenti
// -----------------------------------------------------------------------------
self.addEventListener('activate', (event) => {
  console.log('[sw] activate', CACHE_VERSION);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => {
        return Promise.all(
          keys
            .filter((key) => !key.startsWith(CACHE_VERSION))
            .map((key) => {
              console.log(`[sw] deleting old cache: ${key}`);
              return caches.delete(key);
            })
        );
      })
      .then(() => {
        // Prendi controllo di tutte le pagine aperte immediatamente,
        // senza aspettare che l'utente chiuda e riapra
        return self.clients.claim();
      })
  );
});

// -----------------------------------------------------------------------------
// FETCH — routing tra le strategie
// -----------------------------------------------------------------------------
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Solo same-origin (no CDN esterni)
  if (url.origin !== self.location.origin) return;
  // Solo GET (POST/PATCH/DELETE devono sempre andare in rete)
  if (request.method !== 'GET') return;

  // API (compresi accesso e notifiche in tempo reale): sempre e solo rete,
  // mai in cache (dati personali)
  if (url.pathname.startsWith('/api/')) return;

  // Route by resource type: il codice dell'app (CSS e JavaScript) sempre dalla
  // rete, come le pagine, altrimenti dopo un aggiornamento una pagina nuova
  // girerebbe con script vecchi presi dalla cache; immagini, caratteri e
  // librerie di vendor/ (versionate nel percorso) prima dalla cache
  if (isAppCode(url.pathname)) {
    event.respondWith(networkFirstStrategy(request));
  } else if (isStaticAsset(url.pathname)) {
    event.respondWith(cacheFirstStrategy(request));
  } else if (url.pathname.endsWith('.html') || url.pathname === '/') {
    event.respondWith(networkFirstStrategy(request));
  } else {
    // Default: network-first
    event.respondWith(networkFirstStrategy(request));
  }
});

// -----------------------------------------------------------------------------
// STRATEGIE
// -----------------------------------------------------------------------------

/**
 * Cache-first: serve dalla cache; se assente, fetcha + cacha.
 * Ideale per asset immutabili che cambiano solo con un deploy.
 */
async function cacheFirstStrategy(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(STATIC_CACHE);
      cache.put(request, response.clone());
    }
    return response;
  } catch (err) {
    // Offline + no cache → errore. Meglio che silent fail.
    return new Response('Offline', { status: 503, statusText: 'Offline' });
  }
}

/**
 * Network-first: prova la rete; se fallisce, serve dalla cache.
 * Per le pagine HTML: sempre aggiornate, ma disponibili anche offline.
 */
async function networkFirstStrategy(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(RUNTIME_CACHE);
      cache.put(request, response.clone());
    }
    return response;
  } catch (err) {
    // Rete giu' — fallback cache
    const cached = await caches.match(request);
    if (cached) return cached;
    // Fallback finale: se stavamo navigando a una HTML, torna index.html
    // (utente vedra' l'app anche se la specifica pagina non era in cache)
    if (request.mode === 'navigate') {
      const fallback = await caches.match('/index.html');
      if (fallback) return fallback;
    }
    return new Response(
      JSON.stringify({ error: { code: 'OFFLINE', message: 'Nessuna connessione' } }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

// -----------------------------------------------------------------------------
// HELPERS
// -----------------------------------------------------------------------------

function isAppCode(pathname) {
  return /\.(css|m?js)$/.test(pathname) && !pathname.startsWith('/vendor/');
}

function isStaticAsset(pathname) {
  return /\.(css|js|mjs|png|jpg|jpeg|svg|webp|woff2?|ttf|otf|ico|wasm)$/.test(pathname);
}

// -----------------------------------------------------------------------------
// MESSAGE — comunicazione con la pagina (per skipWaiting on demand)
// -----------------------------------------------------------------------------
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
