declare const __CBLS_BUILD_HASH__: string | undefined;

export interface PwaUpdateState {
  updateAvailable: boolean;
  updating: boolean;
  currentBuildHash?: string;
  detectedBuildHash?: string;
  reason?: string;
}

const COMPILED_BUILD_HASH =
  typeof __CBLS_BUILD_HASH__ === 'string' &&
  __CBLS_BUILD_HASH__.trim() &&
  __CBLS_BUILD_HASH__ !== 'dev-live'
    ? __CBLS_BUILD_HASH__.trim()
    : null;

type PwaUpdateListener = (state: PwaUpdateState) => void;

const listeners = new Set<PwaUpdateListener>();
let currentState: PwaUpdateState = {
  updateAvailable: false,
  updating: false,
  currentBuildHash: COMPILED_BUILD_HASH || 'dev',
};

let activeRegistration: ServiceWorkerRegistration | null = null;
let initialBuildHash: string | null = COMPILED_BUILD_HASH;
let initialized = false;
let reloadTriggered = false;
let lastUpdateCheckAt = 0;

// Avoid hitting /version.json and /sw.js on every tab/app switch
const MIN_UPDATE_CHECK_INTERVAL_MS = 10 * 60 * 1000;

function emitState(next: Partial<PwaUpdateState>) {
  currentState = { ...currentState, ...next };
  listeners.forEach((fn) => {
    try {
      fn(currentState);
    } catch {
      // ignore listener errors
    }
  });
}

export function getPwaUpdateState(): PwaUpdateState {
  return currentState;
}

export function subscribePwaUpdate(listener: PwaUpdateListener): () => void {
  listeners.add(listener);
  listener(currentState);
  return () => {
    listeners.delete(listener);
  };
}

async function fetchRemoteBuildHash(): Promise<string | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  try {
    const res = await fetch(`/version.json?ts=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    const data = (await res.json()) as { buildHash?: string };
    return typeof data.buildHash === 'string' && data.buildHash.trim()
      ? data.buildHash.trim()
      : null;
  } catch {
    return null;
  }
}

export async function checkForPwaUpdate(options?: { force?: boolean }): Promise<boolean> {
  if (typeof window === 'undefined' || !navigator.onLine) return false;
  const now = Date.now();
  if (!options?.force && now - lastUpdateCheckAt < MIN_UPDATE_CHECK_INTERVAL_MS) {
    return false;
  }
  lastUpdateCheckAt = now;

  let found = false;

  if (activeRegistration) {
    try {
      await activeRegistration.update();
      if (activeRegistration.waiting) {
        found = true;
        emitState({
          updateAvailable: true,
          reason: 'Nueva versión de la aplicación lista para activar.',
        });
      }
    } catch {
      // ignore offline or transient SW update errors — never reload automatically
    }
  }

  const remoteHash = await fetchRemoteBuildHash();
  if (remoteHash) {
    if (!initialBuildHash) {
      initialBuildHash = remoteHash;
    } else if (remoteHash !== initialBuildHash) {
      found = true;
      emitState({
        updateAvailable: true,
        detectedBuildHash: remoteHash,
        reason: 'Se publicó una versión más reciente de Bitácora CBLS.',
      });
    }
  }

  return found;
}

/**
 * Applies a pending PWA update safely without touching IndexedDB or local pending field records.
 */
export async function applyPwaUpdate(): Promise<void> {
  if (typeof window === 'undefined' || reloadTriggered) return;
  emitState({ updating: true });

  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations().catch(() => []);
      for (const reg of regs) {
        await reg.update().catch(() => undefined);
        if (reg.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      }
    }

    // Remove only stale app-shell caches; preserve cbls-especies-v1 and NEVER touch IndexedDB
    if ('caches' in window) {
      const keys = await caches.keys().catch(() => []);
      await Promise.all(
        keys.map((key) =>
          key !== 'cbls-especies-v1' && key.startsWith('bitacora-cbls-')
            ? caches.delete(key)
            : Promise.resolve(false),
        ),
      );
    }
  } catch {
    // proceed to clean reload even if cache cleanup throws
  }

  reloadTriggered = true;
  window.location.reload();
}

export function dismissPwaUpdateBanner(): void {
  emitState({ updateAvailable: false, updating: false });
}

export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || initialized) {
    return;
  }
  initialized = true;

  // Collect only lightweight app-shell JS/CSS/manifest URLs (never bulk-cache DOM <img> media)
  const collectRuntimeShellUrls = (): string[] => {
    const urls = new Set<string>(['/', '/index.html', '/manifest.json']);
    document.querySelectorAll('script[src], link[rel="stylesheet"][href]').forEach((el) => {
      const attr = el.getAttribute('src') || el.getAttribute('href') || '';
      if (!attr) return;
      try {
        const parsed = new URL(attr, window.location.origin);
        if (
          parsed.origin === window.location.origin &&
          parsed.pathname.startsWith('/') &&
          parsed.pathname !== '/version.json' &&
          parsed.pathname !== '/sw.js' &&
          !parsed.pathname.startsWith('/src/') &&
          !parsed.pathname.startsWith('/@') &&
          !parsed.pathname.startsWith('/node_modules/') &&
          !parsed.pathname.endsWith('.ts') &&
          !parsed.pathname.endsWith('.tsx')
        ) {
          urls.add(parsed.pathname);
        }
      } catch {
        // ignore invalid urls
      }
    });
    return Array.from(urls);
  };

  const warmServiceWorkerShellCache = (registration: ServiceWorkerRegistration) => {
    const target = registration.active || navigator.serviceWorker.controller;
    if (!target) return;
    target.postMessage({
      type: 'CACHE_URLS',
      urls: collectRuntimeShellUrls(),
    });
  };

  const register = () => {
    const hadController = Boolean(navigator.serviceWorker.controller);

    // Compare deployed version.json against compile-time build hash once on startup
    lastUpdateCheckAt = Date.now();
    void fetchRemoteBuildHash().then((hash) => {
      if (!hash) return;
      if (!initialBuildHash) {
        initialBuildHash = hash;
      } else if (hash !== initialBuildHash) {
        emitState({
          updateAvailable: true,
          detectedBuildHash: hash,
          reason: 'Se publicó una versión más reciente de Bitácora CBLS.',
        });
      }
    });

    // Listen for SW activation notifications so UI shows the update banner safely
    navigator.serviceWorker.addEventListener('message', (event) => {
      const data = event.data as { type?: string; buildHash?: string } | null;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'CBLS_SW_ACTIVATED' && hadController) {
        emitState({
          updateAvailable: true,
          detectedBuildHash: data.buildHash,
          reason: 'Se activó una nueva versión de Bitácora CBLS.',
        });
      }
    });

    // When a newly installed SW claims this page, prompt the user with the update banner
    // (preserving all pending records/media in IndexedDB without abrupt form interruption)
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !reloadTriggered) {
        emitState({
          updateAvailable: true,
          reason: 'Actualización descargada y lista para aplicar.',
        });
      }
    });

    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((registration) => {
        activeRegistration = registration;
        warmServiceWorkerShellCache(registration);

        // If a new SW is already waiting (common on iOS Safari PWA resume), activate & notify
        if (registration.waiting && navigator.serviceWorker.controller) {
          registration.waiting.postMessage({ type: 'SKIP_WAITING' });
          emitState({
            updateAvailable: true,
            reason: 'Nueva versión disponible para este dispositivo.',
          });
        }

        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              installing.postMessage({ type: 'SKIP_WAITING' });
              emitState({
                updateAvailable: true,
                reason: 'Nueva versión disponible — tus datos locales permanecen intactos.',
              });
            }
            if (installing.state === 'activated') {
              warmServiceWorkerShellCache(registration);
            }
          });
        });

        // Re-check gently (throttled to at most once every 10 minutes) when returning online or foreground
        window.addEventListener('online', () => {
          void checkForPwaUpdate();
        });
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            void checkForPwaUpdate();
          }
        });
        window.addEventListener('pageshow', (evt) => {
          if (evt.persisted) {
            void checkForPwaUpdate();
          }
        });

        // Periodic background check every 15 minutes when online & visible
        window.setInterval(() => {
          if (document.visibilityState === 'visible' && navigator.onLine) {
            void checkForPwaUpdate();
          }
        }, 15 * 60 * 1000);
      })
      .catch((err) => {
        console.warn('No se pudo registrar el Service Worker CBLS:', err);
      });
  };

  if (document.readyState === 'complete') {
    register();
  } else {
    window.addEventListener('load', register, { once: true });
  }
}
