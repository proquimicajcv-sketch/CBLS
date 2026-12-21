const BUILD_HASH = /* __CBLS_BUILD_HASH__ */ 'dev-v73';
const CACHE_NAME = `bitacora-cbls-${BUILD_HASH}`;
const SPECIES_IMAGE_CACHE = 'cbls-especies-v1';
const SPECIES_TRACK_PRECACHE_URLS = [
  '/huellas/armadillo.png',
  '/huellas/caucel.png',
  '/huellas/coyote.png',
  '/huellas/danta.png',
  '/huellas/guatusa.png',
  '/huellas/jaguar.png',
  '/huellas/mapache.png',
  '/huellas/ocelote.png',
  '/huellas/oncilla.jpeg',
  '/huellas/pizote.png',
  '/huellas/puma.png',
  '/huellas/saino.png',
  '/huellas/tepezcuintle.png',
  '/huellas/venado.png',
  '/huellas/venado-cola-blanca.png',
  '/huellas/yaguarundi.png',
  '/huellas/zorro-pelon.png',
];
const SPECIES_AUDIO_PRECACHE_URLS = [
  '/sonidos/alouatta-palliata.mp3',
  '/sonidos/Panthera-onca.mp3',
  '/sonidos/Pharomachrus-mocinno.mp3',
];

const CORE_STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/manifest.json?v=puma2',
  '/icon.svg',
  '/icon.svg?v=puma2',
  '/favicon-32x32.png',
  '/favicon-32x32.png?v=puma2',
  '/pwa-192x192.png',
  '/pwa-192x192.png?v=puma2',
  '/pwa-512x512.png',
  '/pwa-512x512.png?v=puma2',
  '/pwa-maskable-512x512.png',
  '/pwa-maskable-512x512.png?v=puma2',
  '/apple-touch-icon.png',
  '/apple-touch-icon.png?v=puma2',
  '/img/brote_roble.png',
  '/img/semilla_roble.png',
  '/img/voz_quebrada.png',
  '/img/guardian_quebrada.png',
  '/img/rastreador_cafetal.png',
  '/img/vigia_cafetal.png',
  '/img/oido_montana.png',
  '/img/ojo_clinico.png',
  '/img/explorador_nuboso.png',
  '/img/caminante_robledal.png',
  '/img/tejedor_corredor.png',
  '/img/custodio_talamanca.png',
  '/img/espiritu_paramo.png',
  '/species/didelphis_marsupialis.jpg',
  '/species/caluromys_derbianus.jpg',
  '/species/chironectes_minimus.jpg',
  '/species/choloepus_hoffmanni.jpg',
  '/species/bradypus_variegatus.jpg',
  '/species/tamandua_mexicana.jpg',
  ...SPECIES_TRACK_PRECACHE_URLS,
  ...SPECIES_AUDIO_PRECACHE_URLS,
  '/assets/aistudio/WhatsApp_Image_2026-11-12_at_10.43.47_e0604207.jpeg',
  '/assets/aistudio/Gemini_Generated_Image_f61a20ff9ce0455f_6e1d4f28.jpeg',
  '/assets/aistudio/surco-nasolabial_eb63b789.jpeg',
  '/assets/aistudio/image_cb9c9fd1.png',
  '/assets/aistudio/image_e51f1f8f.png',
  '/assets/aistudio/image_a066d325.png',
  '/assets/aistudio/Gemini_Generated_Image_ce66edf86658d7ee_12c97017.jpeg',
  '/assets/aistudio/image_6772b35f.png',
  '/assets/aistudio/image_831c7116.png',
  '/assets/aistudio/image_31a91dbf.png',
  '/assets/aistudio/image_e5e43c97.png',
  '/assets/aistudio/WhatsApp_Image_2026-12-19_at_17.31.46_6954a639.jpeg',
  '/assets/aistudio/image_c421c08d.png',
  '/assets/aistudio/image_eb0d67f9.png',
  '/assets/aistudio/image_1fddd1a2.png',
  '/assets/aistudio/Gemini_Generated_Image_0e7b460b3af4eba1_4fc9bda7.jpeg',
  '/assets/aistudio/Gemini_Generated_Image_fd5357b953902595_10608497.jpeg',
  '/assets/aistudio/Gemini_Generated_Image_a9f57ce9099eaf2a_0f74e651.jpeg',
  '/assets/aistudio/Gemini_Generated_Image_f6e1f3f48029a97e_8a948e47.jpeg',
  '/assets/aistudio/Gemini_Generated_Image_5db6d0c547ac0160_2c3bcd19.jpeg',
  '/assets/aistudio/Gemini_Generated_Image_f7360c9993a2c770_55a9b4c4.jpeg',
  '/assets/aistudio/Gemini_Generated_Image_3d1d1ff5ff06ced1_217f0579.jpeg',
  '/assets/aistudio/Gemini_Generated_Image_2bbfafa7599bbc69_615ebd61.jpeg',
  '/assets/aistudio/Urotheca-myersi_d93ab55a.jpg',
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
 * Returns true for index.html, manifest.json, and JS/CSS bundles that MUST use
 * Network-First so mobile PWAs (especially iOS Safari) always receive new builds.
 */
function isNetworkFirstCodeOrShell(url, request) {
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

  if (
    request.destination === 'script' ||
    request.destination === 'style' ||
    request.destination === 'manifest' ||
    p.endsWith('.js') ||
    p.endsWith('.mjs') ||
    p.endsWith('.css')
  ) {
    return true;
  }

  return false;
}

async function precacheUrlsResilient(cache, urls) {
  await Promise.allSettled(
    urls.map(async (assetUrl) => {
      try {
        const request = new Request(assetUrl, { cache: 'reload' });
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
        await precacheUrlsResilient(appCache, ALL_PRECACHE_URLS);
      } catch {
        // Keep SW install resilient if app-shell cache fails
      }
      try {
        const speciesCache = await caches.open(SPECIES_IMAGE_CACHE);
        await precacheUrlsResilient(speciesCache, [
          ...SPECIES_TRACK_PRECACHE_URLS,
          ...SPECIES_AUDIO_PRECACHE_URLS,
          '/assets/aistudio/Gemini_Generated_Image_f61a20ff9ce0455f_6e1d4f28.jpeg',
          '/assets/aistudio/surco-nasolabial_eb63b789.jpeg',
          '/assets/aistudio/image_cb9c9fd1.png',
          '/assets/aistudio/image_e51f1f8f.png',
          '/assets/aistudio/image_a066d325.png',
          '/assets/aistudio/Gemini_Generated_Image_ce66edf86658d7ee_12c97017.jpeg',
          '/assets/aistudio/image_6772b35f.png',
          '/assets/aistudio/image_831c7116.png',
          '/assets/aistudio/image_31a91dbf.png',
          '/assets/aistudio/image_e5e43c97.png',
          '/assets/aistudio/WhatsApp_Image_2026-12-19_at_17.31.46_6954a639.jpeg',
          '/assets/aistudio/image_c421c08d.png',
          '/assets/aistudio/image_eb0d67f9.png',
          '/assets/aistudio/image_1fddd1a2.png',
          '/assets/aistudio/Gemini_Generated_Image_0e7b460b3af4eba1_4fc9bda7.jpeg',
          '/assets/aistudio/Gemini_Generated_Image_fd5357b953902595_10608497.jpeg',
          '/assets/aistudio/Gemini_Generated_Image_a9f57ce9099eaf2a_0f74e651.jpeg',
          '/assets/aistudio/Gemini_Generated_Image_f6e1f3f48029a97e_8a948e47.jpeg',
          '/assets/aistudio/Gemini_Generated_Image_5db6d0c547ac0160_2c3bcd19.jpeg',
          '/assets/aistudio/Gemini_Generated_Image_f7360c9993a2c770_55a9b4c4.jpeg',
          '/assets/aistudio/Gemini_Generated_Image_3d1d1ff5ff06ced1_217f0579.jpeg',
          '/assets/aistudio/Gemini_Generated_Image_2bbfafa7599bbc69_615ebd61.jpeg',
          '/assets/aistudio/Urotheca-myersi_d93ab55a.jpg',
        ]);
      } catch {
        // Keep SW install resilient if track/audio precache fails offline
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
            // Preserve cbls-especies-v1 offline photo cache and IndexedDB intact;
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
        !u.startsWith('/src/') &&
        !u.startsWith('/@') &&
        !u.startsWith('/node_modules/') &&
        !u.endsWith('.ts') &&
        !u.endsWith('.tsx'),
    );
    event.waitUntil(
      caches.open(CACHE_NAME).then((cache) => precacheUrlsResilient(cache, cleanUrls)),
    );
  }
});

async function networkFirstWithTimeout(request, timeoutMs, isNavigation) {
  const cache = await caches.open(CACHE_NAME);

  const timeoutPromise = new Promise((resolve) => {
    setTimeout(() => resolve(null), timeoutMs);
  });

  // Bypass browser HTTP disk cache for HTML/manifest/JS/CSS so iOS Safari gets fresh deployments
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

  // Wait for slow network if cache is still empty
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

async function cacheFirstOrRevalidate(request) {
  const reqUrl = new URL(request.url);
  const speciesCache = await caches.open(SPECIES_IMAGE_CACHE);
  const cachedSpecies =
    (await speciesCache.match(request)) ||
    (reqUrl.origin === self.location.origin
      ? await speciesCache.match(reqUrl.pathname)
      : undefined);
  if (cachedSpecies) {
    return cachedSpecies;
  }

  const cache = await caches.open(CACHE_NAME);
  const cached =
    (await cache.match(request)) ||
    (reqUrl.origin === self.location.origin
      ? await cache.match(reqUrl.pathname)
      : undefined);

  const networkUpdate = fetch(request)
    .then((response) => {
      if (response && (response.ok || response.type === 'opaque')) {
        const targetCache =
          reqUrl.origin === self.location.origin &&
          reqUrl.pathname.startsWith('/academia/')
            ? speciesCache
            : cache;
        targetCache.put(request, response.clone()).catch(() => undefined);
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    // Revalidate quietly in the background without blocking offline UI
    void networkUpdate;
    return cached;
  }

  const fresh = await networkUpdate;
  if (fresh) return fresh;

  return new Response('Offline: recurso estático no disponible sin conexión.', {
    status: 503,
    statusText: 'Service Unavailable',
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (shouldBypassServiceWorker(url)) return;

  // Network-First for index.html, manifest.json, and JS/CSS bundles (with 3.5s mountain-signal timeout)
  if (isNetworkFirstCodeOrShell(url, event.request)) {
    event.respondWith(
      networkFirstWithTimeout(event.request, 3500, event.request.mode === 'navigate'),
    );
    return;
  }

  // Google Fonts, Icons, Audio & Preloaded Offline Species Media: Cache-First + background revalidate
  if (
    url.origin === self.location.origin ||
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com' ||
    event.request.destination === 'image' ||
    event.request.destination === 'audio'
  ) {
    event.respondWith(cacheFirstOrRevalidate(event.request));
  }
});
