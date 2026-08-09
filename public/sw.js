/*
 * TEAL LeadConnect service worker.
 *
 * Purpose is narrow and deliberate: keep the app shell launchable with no
 * network so booth staff can open it and capture a lead on a dead exhibition
 * wifi. It does NOT try to cache or replay lead data — that is IndexedDB's job
 * (see src/lib/offline/), which owns the queue and the de-duplication.
 *
 * Caching strategy:
 *   - navigations      → network-first, falling back to cache, then /offline
 *   - static build/brand assets → cache-first (immutable, content-hashed)
 *   - everything else (API, Supabase) → network-only, never cached
 *
 * Auth responses and lead data are never written to the cache. A shared booth
 * device must not be able to serve one salesperson's data to the next.
 */

const VERSION = 'teal-v1';
const SHELL_CACHE = `${VERSION}-shell`;
const ASSET_CACHE = `${VERSION}-assets`;

/*
 * Served from https://<user>.github.io/<repo>/, so every path below must be
 * relative to the registration scope rather than the domain root. Hard-coding
 * a leading slash would precache the wrong URLs and silently do nothing.
 */
const BASE = new URL(self.registration.scope).pathname.replace(/\/$/, '');

const OFFLINE_URL = `${BASE}/offline/`;

const PRECACHE = [
  OFFLINE_URL,
  `${BASE}/manifest.json`,
  `${BASE}/health.txt`,
  `${BASE}/brand/teal-logo.svg`,
  `${BASE}/brand/teal-mark.svg`,
  `${BASE}/icons/icon-192.png`,
  `${BASE}/icons/icon-512.png`,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      // addAll rejects the whole install if any single entry 404s; add
      // individually so a missing icon cannot break offline support entirely.
      await Promise.all(
        PRECACHE.map((url) => cache.add(url).catch(() => undefined)),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.filter((n) => !n.startsWith(VERSION)).map((n) => caches.delete(n)),
      );
      await self.clients.claim();
    })(),
  );
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith(`${BASE}/_next/static/`) ||
    url.pathname.startsWith(`${BASE}/icons/`) ||
    url.pathname.startsWith(`${BASE}/brand/`)
  );
}

function isNeverCached(url) {
  return (
    // Supabase REST/auth traffic is cross-origin and must always be live.
    url.origin !== self.location.origin ||
    // The reachability probe must never be answered from cache, or the app
    // would report "online" while sitting behind a dead captive portal.
    url.pathname.startsWith(`${BASE}/health.txt`)
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Only GET is cacheable. POSTs (sign-in, lead sync) must always hit the
  // network so a queued write is never silently satisfied from cache.
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (isNeverCached(url)) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          const cache = await caches.open(SHELL_CACHE);
          cache.put(request, fresh.clone());
          return fresh;
        } catch {
          const cached = await caches.match(request);
          if (cached) return cached;

          const offline = await caches.match(OFFLINE_URL);
          if (offline) return offline;

          return new Response('Offline', {
            status: 503,
            headers: { 'content-type': 'text/plain' },
          });
        }
      })(),
    );
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request);
        if (cached) return cached;

        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(ASSET_CACHE);
          cache.put(request, response.clone());
        }
        return response;
      })(),
    );
  }
});

/* Lets the page trigger an immediate activation after a deploy, rather than
   waiting for every tab to close — useful mid-exhibition. */
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
