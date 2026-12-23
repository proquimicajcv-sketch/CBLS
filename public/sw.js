const BUILD_HASH = /* __CBLS_BUILD_HASH__ */ 'dev-v74';
const CACHE_NAME = `bitacora-cbls-${BUILD_HASH}`;
const SPECIES_IMAGE_CACHE = 'cbls-especies-v1';

// Keep install precache strictly lightweight (app shell & PWA icons only).
// Heavy media (/huellas/*, /sonidos/*, /species/*, /img/*, /assets/aistudio/*, external photos)
// is cached lazily on first view/play in persistent `cbls-especies-v1` (strict Cache-First)
// so deployments and tab/filter switches never re-download megabytes of media.
const CORE_STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/favicon-32x32.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
];

const BUILD_ASSET_MANIFEST = /* __CBLS_PRECACHE_MANIFEST__ */ [];

const ALL_PRECACHE_URLS = Array.from(
  new Set([...CORE_STATIC_ASSETS, ...BUILD_ASSET_MANIFEST]),
);

function shouldBypassServiceWorker(url) {
  // Never intercept non-HTTP(S) requests (chrome-extension, blob, data)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return true;
  }

  // Never cache live backend APIs, WebSockets, build-version probe, or Vite dev source modules
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/ws/') ||
    url.pathname === '/version.json' ||
    url.pathname === '/sw.js' ||
    (url.origin === self.location.origin &&
      (url.pathname.startsWith('/src/') ||
        url.pathname.startsWith('/@') ||
        url.pathname.startsWith('/node_modules/') ||
        url.pathname.endsWith('.ts') ||
        url.pathname.endsWith('.tsx')))
  ) {
    return true;
  }

  // Never cache Firebase Auth, Firestore real-time streams, or Firebase Storage uploads
  if (
    url.hostname === 'firestore.googleapis.com' ||
    url.hostname === 'firebasestorage.googleapis.com' ||
    url.hostname === 'identitytoolkit.googleapis.com' ||
    url.hostname === 'securetoken.googleapis.com' ||
    url.hostname.endsWith('firebaseio.com') ||
    url.hostname.endsWith('firebaseapp.com')
  ) {
    return true;
  }

  // Allow Google Fonts caching; bypass Google Maps Platform tiles & API calls
  if (
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com'
  ) {
    return false;
  }

  if (
    url.hostname.endsWith('googleapis.com') ||
    url.hostname.endsWith('gstatic.com') ||
    url.hostname.endsWith('google.com')
  ) {
    return true;
  }

  return false;
}

/**
 * Only HTML documents and manifest use Network-First so new deployments arrive promptly
 * without forcing re-downloads of content-hashed JS/CSS bundles or media.
 */
function isNetworkFirstShell(url, request) {
  if (request.mode === 'navigate') return true;
  if (url.origin !== self.location.origin) return false;

  const p = url.pathname.toLowerCase();
  if (
    p === '/' ||
    p === '/index.html' ||
    p.endsWith('.html') ||
    p === '/manifest.json' ||
    p.endsWith('/manifest.webmanifest')
  ) {
    return true;
  }

  return false;
}

/**
 * Returns true for species photos, tracks (/huellas/), sounds (/sonidos/),
 * Academia images, and static visual media stored in persistent `cbls-especies-v1`.
 */
function isPersistentMediaRequest(url, request) {
  const p = url.pathname.toLowerCase();
  if (url.origin === self.location.origin) {
    if (
      p.startsWith('/huellas/') ||
      p.startsWith('/sonidos/') ||
      p.startsWith('/species/') ||
      p.startsWith('/img/') ||
      p.startsWith('/academia/') ||
      p.startsWith('/assets/aistudio/')
    ) {
      return true;
    }
  }

  if (
    request.destination === 'image' ||
    request.destination === 'audio' ||
    p.endsWith('.mp3') ||
    p.endsWith('.wav') ||
    p.endsWith('.ogg') ||
    p.endsWith('.m4a') ||
    p.endsWith('.webp') ||
    p.endsWith('.jpg') ||
    p.endsWith('.jpeg') ||
    p.endsWith('.png')
  ) {
    // Keep small root PWA icons in app-shell cache; put all species/field media in persistent cache
    if (
      url.origin === self.location.origin &&
      (p.startsWith('/pwa-') ||
        p.startsWith('/favicon') ||
        p === '/apple-touch-icon.png' ||
        p === '/icon.svg')
    ) {
      return false;
    }
    return true;
  }

  return false;
}

async function precacheUrlsIfMissing(cache, urls) {
  await Promise.allSettled(
    urls.map(async (assetUrl) => {
      try {
        const existing = await cache.match(assetUrl);
        if (existing && (existing.ok || existing.type === 'opaque')) {
          return;
        }
        const request = new Request(assetUrl, { cache: 'default' });
        const response = await fetch(request);
        if (response && response.ok) {
          await cache.put(assetUrl, response.clone());
        }
      } catch {
        // Keep install resilient if an optional dev asset is unreachable
      }
    }),
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const appCache = await caches.open(CACHE_NAME);
        await precacheUrlsIfMissing(appCache, ALL_PRECACHE_URLS);
      } catch {
        // Keep SW install resilient if app-shell cache fails
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            // Preserve `cbls-especies-v1` offline photo/track/audio cache and IndexedDB intact;
            // only purge older app-shell caches.
            if (key.startsWith('bitacora-cbls-') && key !== CACHE_NAME) {
              return caches.delete(key);
            }
            return Promise.resolve(false);
          }),
        ),
      )
      .then(() => self.clients.claim())
      .then(async () => {
        const windowClients = await self.clients.matchAll({
          type: 'window',
          includeUncontrolled: true,
        });
        for (const client of windowClients) {
          client.postMessage({
            type: 'CBLS_SW_ACTIVATED',
            buildHash: BUILD_HASH,
          });
        }
      }),
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'GET_SW_VERSION') {
    const target = event.source;
    if (target && 'postMessage' in target) {
      target.postMessage({
        type: 'CBLS_SW_VERSION',
        buildHash: BUILD_HASH,
      });
    }
    return;
  }

  if (data.type === 'CACHE_URLS' && Array.isArray(data.urls)) {
    const cleanUrls = data.urls.filter(
      (u) =>
        typeof u === 'string' &&
        u.startsWith('/') &&
        u !== '/version.json' &&
        u !== '/sw.js' &&
        !u.startsWith('/huellas/') &&
        !u.startsWith('/sonidos/') &&
        !u.startsWith('/species/') &&
        !u.startsWith('/assets/aistudio/') &&
        !u.startsWith('/src/') &&
        !u.startsWith('/@') &&
        !u.startsWith('/node_modules/') &&
        !u.endsWith('.ts') &&
        !u.endsWith('.tsx'),
    );
    if (cleanUrls.length > 0) {
      event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => precacheUrlsIfMissing(cache, cleanUrls)),
      );
    }
  }
});

async function networkFirstWithTimeout(request, timeoutMs, isNavigation) {
  const cache = await caches.open(CACHE_NAME);

  const timeoutPromise = new Promise((resolve) => {
    setTimeout(() => resolve(null), timeoutMs);
  });

  // Bypass browser HTTP disk cache for HTML/manifest so mobile PWAs see fresh deployments
  const freshRequest = new Request(request, { cache: 'no-cache' });

  const networkPromise = fetch(freshRequest)
    .then((networkResponse) => {
      if (networkResponse && networkResponse.ok) {
        cache.put(request, networkResponse.clone()).catch(() => undefined);
      }
      return networkResponse;
    })
    .catch(() => null);

  const raceWinner = await Promise.race([networkPromise, timeoutPromise]);
  if (raceWinner && raceWinner.ok) {
    return raceWinner;
  }

  const cachedDirect = await cache.match(request);
  if (cachedDirect) {
    void networkPromise;
    return cachedDirect;
  }

  if (isNavigation) {
    const cachedIndex = (await cache.match('/index.html')) || (await cache.match('/'));
    if (cachedIndex) {
      void networkPromise;
      return cachedIndex;
    }
  }

  const slowNetwork = await networkPromise;
  if (slowNetwork) return slowNetwork;

  if (isNavigation) {
    return new Response(
      '<!doctype html><html lang="es"><meta charset="utf-8"><title>Bitácora CBLS Offline</title><body style="background:#030F0A;color:#F2FAF5;font-family:sans-serif;padding:24px;"><h1>Bitácora CBLS sin conexión</h1><p>Abre la aplicación una vez con internet para guardar en caché los archivos iniciales.</p></body></html>',
      {
        status: 503,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      },
    );
  }

  return new Response('Offline: recurso no disponible sin conexión.', {
    status: 503,
    statusText: 'Service Unavailable',
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

/**
 * Serves a HTTP 206 Partial Content slice directly from a cached 200 OK audio response
 * so seeking/replaying MP3s in `/sonidos/` costs 0 bytes of outbound bandwidth.
 */
async function buildRangeResponseFromCached(cachedResponse, rangeHeader) {
  try {
    const buffer = await cachedResponse.arrayBuffer();
    const totalLength = buffer.byteLength;
    const match = /bytes=(\d*)-(\d*)/i.exec(rangeHeader || '');
    if (!match || totalLength === 0) {
      return cachedResponse;
    }
    const start = match[1] ? parseInt(match[1], 10) : 0;
    const end = match[2] ? Math.min(parseInt(match[2], 10), totalLength - 1) : totalLength - 1;
    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= totalLength) {
      return new Response(null, {
        status: 416,
        headers: { 'Content-Range': `bytes */${totalLength}` },
      });
    }
    const sliced = buffer.slice(start, end + 1);
    const headers = new Headers(cachedResponse.headers);
    headers.set('Content-Range', `bytes ${start}-${end}/${totalLength}`);
    headers.set('Content-Length', String(sliced.byteLength));
    headers.set('Accept-Ranges', 'bytes');
    return new Response(sliced, {
      status: 206,
      statusText: 'Partial Content',
      headers,
    });
  } catch {
    return cachedResponse;
  }
}

/**
 * Strict Cache-First with ZERO background network re-fetch on cache hit.
 * Minimizes Vercel Fast Data Transfer across tab/filter switches and repeat visits.
 */
async function cacheFirstStrict(request, targetCacheName) {
  const reqUrl = new URL(request.url);
  const rangeHeader = request.headers.get('range');
  const cacheKey = reqUrl.origin === self.location.origin ? reqUrl.pathname : request;

  // 1. Always check persistent `cbls-especies-v1` first
  const speciesCache = await caches.open(SPECIES_IMAGE_CACHE);
  const cachedSpecies =
    (await speciesCache.match(cacheKey)) ||
    (cacheKey !== request ? await speciesCache.match(request) : undefined);
  if (cachedSpecies) {
    if (rangeHeader && cachedSpecies.status === 200) {
      return buildRangeResponseFromCached(cachedSpecies, rangeHeader);
    }
    return cachedSpecies;
  }

  // 2. Check app-shell cache as fallback
  const appCache = await caches.open(CACHE_NAME);
  const cachedApp =
    (await appCache.match(cacheKey)) ||
    (cacheKey !== request ? await appCache.match(request) : undefined);
  if (cachedApp) {
    if (rangeHeader && cachedApp.status === 200) {
      return buildRangeResponseFromCached(cachedApp, rangeHeader);
    }
    return cachedApp;
  }

  // 3. Cache miss: fetch once from network and persist in target cache
  try {
    const destCache =
      targetCacheName === SPECIES_IMAGE_CACHE ? speciesCache : appCache;

    // For same-origin audio range requests (/sonidos/*.mp3), fetch full file once,
    // store 200 OK in `cbls-especies-v1`, then serve the requested 206 slice locally.
    if (
      rangeHeader &&
      reqUrl.origin === self.location.origin &&
      reqUrl.pathname.toLowerCase().startsWith('/sonidos/')
    ) {
      const fullResponse = await fetch(new Request(reqUrl.pathname, { cache: 'default' }));
      if (fullResponse && fullResponse.ok && fullResponse.status === 200) {
        await destCache.put(reqUrl.pathname, fullResponse.clone()).catch(() => undefined);
        return buildRangeResponseFromCached(fullResponse, rangeHeader);
      }
      if (fullResponse) return fullResponse;
    }

    const networkResponse = await fetch(request);
    if (
      networkResponse &&
      (networkResponse.status === 200 || networkResponse.type === 'opaque')
    ) {
      destCache.put(cacheKey, networkResponse.clone()).catch(() => undefined);
    }
    return networkResponse;
  } catch {
    return new Response('Offline: recurso estático no disponible sin conexión.', {
      status: 503,
      statusText: 'Service Unavailable',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (shouldBypassServiceWorker(url)) return;

  // Network-First ONLY for HTML documents & manifest.json
  if (isNetworkFirstShell(url, event.request)) {
    event.respondWith(
      networkFirstWithTimeout(event.request, 3500, event.request.mode === 'navigate'),
    );
    return;
  }

  // Strict Cache-First into persistent `cbls-especies-v1` for /huellas/, /sonidos/, /species/, /img/, and photos
  if (isPersistentMediaRequest(url, event.request)) {
    event.respondWith(cacheFirstStrict(event.request, SPECIES_IMAGE_CACHE));
    return;
  }

  // Strict Cache-First into `CACHE_NAME` for Vite hashed JS/CSS bundles, fonts, and PWA icons
  if (
    url.origin === self.location.origin ||
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com'
  ) {
    event.respondWith(cacheFirstStrict(event.request, CACHE_NAME));
  }
});
