import type {
  NotificacionInternaCBLS,
  SightingEntry,
  SpeciesRecord,
  TipoNotificacionCBLS,
  UserSession,
  BrigadistaProfile,
} from '../types/cbls';
import {
  ESTADOS_VALIDACION_CBLS,
  obtenerPermisosUsuarioCBLS,
  ROLES_CBLS,
} from './brigadistas';
import {
  AMBITO_REGISTRO_CBLS,
  resolverAmbitoRegistroCBLS,
} from './biogeographicRegion';

// =========================================================================
// NÚCLEO INTEGRADO BITÁCORA CBLS: MULTIMEDIA, GPS FORZADO, NOTIFICACIONES,
// ALERTAS DE EMERGENCIA Y CACHÉ OFFLINE DE ESPECIES
// =========================================================================

export const SPECIES_IMAGE_CACHE_NAME = 'cbls-especies-v1';
export const MAX_NOTIFICACIONES_USUARIO = 20;
export const MAX_IMAGE_SIDE_PX = 1280;
export const IMAGE_JPEG_QUALITY = 0.8;
export const MAX_VIDEO_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_AUDIO_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB

export const LIMITES_MEDIA_CBLS = {
  maxSidePx: MAX_IMAGE_SIDE_PX,
  calidadJpeg: IMAGE_JPEG_QUALITY,
  maxVideoMB: 15,
  maxAudioMB: 8,
} as const;

export interface ResultadoMultimediaCBLS {
  tipo: 'imagen' | 'video' | 'audio';
  dataUrl: string;
  nombreArchivo: string;
  tamanoBytes: number;
  comprimida?: boolean;
  archivoProcesado?: File;
}

export function validarPesoMultimediaCBLS(
  fileOrBlob: File | Blob,
  tipo: 'video' | 'audio',
): { ok: true } | { ok: false; error: string } {
  const maxBytes = tipo === 'video' ? MAX_VIDEO_SIZE_BYTES : MAX_AUDIO_SIZE_BYTES;
  const maxMb = Math.round(maxBytes / (1024 * 1024));
  if (fileOrBlob.size > maxBytes) {
    const actualMb = (fileOrBlob.size / (1024 * 1024)).toFixed(1);
    return {
      ok: false,
      error: `El ${tipo === 'video' ? 'video' : 'audio'} pesa ${actualMb} MB y supera el límite de ${maxMb} MB para no saturar la sincronización.`,
    };
  }
  return { ok: true };
}

function dataUrlToJpegFile(dataUrl: string, originalName: string): File {
  const parts = dataUrl.split(',');
  const mime = parts[0]?.match(/:(.*?);/)?.[1] || 'image/jpeg';
  const binary = atob(parts[1] || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const baseName = originalName.replace(/\.[^.]+$/, '') || 'captura_cbls';
  return new File([bytes], `${baseName}.jpg`, { type: mime });
}

/**
 * Procesa un archivo multimedia seleccionado desde galería/carrete o cámara/grabadora:
 * - Imagen: redimensiona a máx. 1280px y comprime a JPEG calidad 0.8 vía Canvas.
 * - Video: valida peso máximo (25 MB) y genera Object URL listo para reproducción local.
 * - Audio: valida peso máximo (10 MB) y genera Object URL listo para reproducción local.
 */
export async function procesarArchivoMultimediaCBLS(
  fileOrEvent: File | { target?: { files?: FileList | null } | null },
): Promise<ResultadoMultimediaCBLS | null> {
  const file =
    fileOrEvent instanceof File
      ? fileOrEvent
      : fileOrEvent?.target?.files?.[0] || null;
  if (!file) return null;

  if (file.type.startsWith('video/')) {
    const check = validarPesoMultimediaCBLS(file, 'video');
    if (!check.ok) {
      throw new Error(check.error);
    }
    return {
      tipo: 'video',
      dataUrl: URL.createObjectURL(file),
      nombreArchivo: file.name,
      tamanoBytes: file.size,
      archivoProcesado: file,
    };
  }

  if (file.type.startsWith('audio/')) {
    const check = validarPesoMultimediaCBLS(file, 'audio');
    if (!check.ok) {
      throw new Error(check.error);
    }
    return {
      tipo: 'audio',
      dataUrl: URL.createObjectURL(file),
      nombreArchivo: file.name,
      tamanoBytes: file.size,
      archivoProcesado: file,
    };
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const result = event.target?.result;
      if (typeof result !== 'string') {
        reject(new Error('No se pudo leer la fotografía seleccionada.'));
        return;
      }
      const img = new Image();
      img.src = result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        const maxSide = MAX_IMAGE_SIDE_PX;

        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo inicializar el lienzo de compresión.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', IMAGE_JPEG_QUALITY);
        const compressedFile = dataUrlToJpegFile(dataUrl, file.name);

        resolve({
          tipo: 'imagen',
          dataUrl,
          nombreArchivo: compressedFile.name,
          tamanoBytes: compressedFile.size,
          comprimida: true,
          archivoProcesado: compressedFile,
        });
      };
      img.onerror = () => reject(new Error('Error procesando la imagen.'));
    };
    reader.onerror = (err) => reject(err);
  });
}

export interface UbicacionForzadaCBLS {
  lat: number;
  lng: number;
  altitud: number;
  precisionMetros: number;
  timestamp: string;
  esAproximadaPorRed?: boolean;
}

/**
 * Solicita geolocalización de alta precisión forzada (sin caché) usando watchPosition
 * para evitar aceptar la primera lectura gruesa por IP/Wi-Fi cuando el chip GPS aún
 * está fijando satélites. Resuelve de inmediato si logra <= 35 m, o elige la mejor
 * lectura recibida dentro de una ventana de refinamiento de 6 segundos.
 */
export async function obtenerGeolocalizacionForzadaCBLS(
  opciones?: { maxEsperaRefinamientoMs?: number; precisionObjetivoMetros?: number },
): Promise<UbicacionForzadaCBLS> {
  const maxRefinementMs = opciones?.maxEsperaRefinamientoMs ?? 6000;
  const targetAccuracyM = opciones?.precisionObjetivoMetros ?? 35;

  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject(new Error('GPS no disponible en este dispositivo.'));
      return;
    }

    let settled = false;
    let bestPosition: GeolocationPosition | null = null;
    let watchId: number | null = null;
    let refineTimer: number | null = null;
    let hardTimer: number | null = null;

    const cleanup = () => {
      if (watchId !== null) {
        try {
          navigator.geolocation.clearWatch(watchId);
        } catch {
          // ignore clearWatch error
        }
        watchId = null;
      }
      if (refineTimer !== null) {
        window.clearTimeout(refineTimer);
        refineTimer = null;
      }
      if (hardTimer !== null) {
        window.clearTimeout(hardTimer);
        hardTimer = null;
      }
    };

    const finalize = (pos: GeolocationPosition) => {
      if (settled) return;
      settled = true;
      cleanup();
      const coords = pos.coords;
      const precisionMetros = Math.round(coords.accuracy || 0);
      resolve({
        lat: Number(coords.latitude.toFixed(6)),
        lng: Number(coords.longitude.toFixed(6)),
        altitud:
          typeof coords.altitude === 'number' && Number.isFinite(coords.altitude)
            ? Math.round(coords.altitude)
            : 0,
        precisionMetros,
        timestamp: new Date().toISOString(),
        esAproximadaPorRed: precisionMetros > 250,
      });
    };

    const fail = (err?: GeolocationPositionError) => {
      if (settled) return;
      if (bestPosition) {
        finalize(bestPosition);
        return;
      }
      settled = true;
      cleanup();
      const msg =
        err?.code === 1
          ? 'Permiso de ubicación denegado. Habilita el GPS para este sitio en tu navegador.'
          : 'No se pudo obtener señal GPS. Activa la ubicación de alta precisión o ajusta el punto manualmente.';
      reject(new Error(msg));
    };

    hardTimer = window.setTimeout(() => {
      if (bestPosition) {
        finalize(bestPosition);
      } else {
        fail();
      }
    }, 15000);

    watchId = navigator.geolocation.watchPosition(
      (position) => {
        if (settled) return;
        const acc =
          typeof position.coords.accuracy === 'number' &&
          Number.isFinite(position.coords.accuracy)
            ? position.coords.accuracy
            : 9999;

        if (
          !bestPosition ||
          acc <
            (typeof bestPosition.coords.accuracy === 'number'
              ? bestPosition.coords.accuracy
              : 9999)
        ) {
          bestPosition = position;
        }

        // Si ya tenemos una fijación satelital real (<= 35 m), resolver de inmediato
        if (acc <= targetAccuracyM) {
          finalize(bestPosition);
          return;
        }

        // Si la primera lectura es gruesa (Wi-Fi / red / antena), dar unos segundos
        // para que el GPS real entregue una mejor lectura antes de resolver
        if (refineTimer === null) {
          refineTimer = window.setTimeout(() => {
            if (bestPosition) {
              finalize(bestPosition);
            }
          }, maxRefinementMs);
        }
      },
      (err) => {
        fail(err);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}

export interface ProgresoRangoEstrictoCBLS {
  conteoEfectivo: number;
  conteoPendiente: number;
  totalRegistrados: number;
  rangoActual: string;
  bloqueadoPorRevision: boolean;
}

/**
 * REGLA ESTRICTA CBLS: Solo suman al rango los avistamientos del ámbito "cbls"
 * con estado "verificado". Registros de "otros sitios / giras" ("externo") jamás suman.
 */
export function calcularProgresoRangoEstrictoCBLS(
  listaAvistamientosUsuario: SightingEntry[] = [],
): ProgresoRangoEstrictoCBLS {
  const propiosCbls = listaAvistamientosUsuario.filter(
    (a) => resolverAmbitoRegistroCBLS(a) === AMBITO_REGISTRO_CBLS.CBLS,
  );
  const avistamientosValidados = propiosCbls.filter(
    (a) => a.estadoValidacion === ESTADOS_VALIDACION_CBLS.VERIFICADO,
  );

  const conteoEfectivo = avistamientosValidados.length;
  const totalRegistrados = propiosCbls.length;
  const conteoPendiente = Math.max(0, totalRegistrados - conteoEfectivo);

  let rangoActual = 'Brote de Roble';
  if (conteoEfectivo >= 181) rangoActual = 'Espíritu del Páramo';
  else if (conteoEfectivo >= 146) rangoActual = 'Custodio de Talamanca';
  else if (conteoEfectivo >= 116) rangoActual = 'Tejedor del Corredor';
  else if (conteoEfectivo >= 91) rangoActual = 'Caminante del Robledal';
  else if (conteoEfectivo >= 71) rangoActual = 'Explorador Nuboso';
  else if (conteoEfectivo >= 56) rangoActual = 'Ojo Clínico';
  else if (conteoEfectivo >= 41) rangoActual = 'Oído de Montaña';
  else if (conteoEfectivo >= 31) rangoActual = 'Vigía del Cafetal';
  else if (conteoEfectivo >= 21) rangoActual = 'Rastreador del Cafetal';
  else if (conteoEfectivo >= 16) rangoActual = 'Guardián de Quebrada';
  else if (conteoEfectivo >= 11) rangoActual = 'Voz de Quebrada';
  else if (conteoEfectivo >= 6) rangoActual = 'Semilla de Roble';

  return {
    conteoEfectivo,
    conteoPendiente,
    totalRegistrados,
    rangoActual,
    bloqueadoPorRevision: conteoPendiente > 0,
  };
}

/**
 * Agrega una notificación interna a la lista de un usuario manteniendo el límite máximo de 20.
 */
export function crearNotificacionInternaCBLS(
  mensaje: string,
  tipo: TipoNotificacionCBLS = 'sistema',
): NotificacionInternaCBLS {
  const cleanMsg = String(mensaje || '').trim().slice(0, 400);
  const rand = Math.random().toString(36).slice(2, 6);
  return {
    id: `notif_${Date.now()}_${rand}`,
    mensaje: cleanMsg || 'Actualización en Bitácora CBLS.',
    tipo,
    leido: false,
    fecha: new Date().toISOString(),
  };
}

export function agregarNotificacionCBLS(
  notificacionesPrevias: NotificacionInternaCBLS[] = [],
  mensaje: string,
  tipo: TipoNotificacionCBLS = 'sistema',
): NotificacionInternaCBLS[] {
  const nueva = crearNotificacionInternaCBLS(mensaje, tipo);
  return [nueva, ...notificacionesPrevias].slice(0, MAX_NOTIFICACIONES_USUARIO);
}

export function puedeEmitirAlertaEmergenciaCBLS(
  usuario: UserSession | Partial<BrigadistaProfile> | null | undefined,
): boolean {
  if (!usuario) return false;
  const permisos = obtenerPermisosUsuarioCBLS(usuario);
  return (
    permisos.rol === ROLES_CBLS.BRIGADISTA ||
    permisos.rol === ROLES_CBLS.CURADOR ||
    permisos.rol === ROLES_CBLS.DELEGADO_SECTOR ||
    permisos.rol === ROLES_CBLS.COORDINADOR ||
    permisos.rol === ROLES_CBLS.ADMIN
  );
}

export function puedeSupervisarAlertasCBLS(
  usuario: UserSession | Partial<BrigadistaProfile> | null | undefined,
): boolean {
  if (!usuario) return false;
  const permisos = obtenerPermisosUsuarioCBLS(usuario);
  return (
    permisos.rol === ROLES_CBLS.DELEGADO_SECTOR ||
    permisos.rol === ROLES_CBLS.COORDINADOR ||
    permisos.rol === ROLES_CBLS.ADMIN
  );
}

export interface ResultadoPrecargaImagenesCBLS {
  totales: number;
  procesadas: number;
  exitosas: number;
  fallidas: number;
}

export const CORE_TRACK_PRECACHE_URLS = [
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
] as const;

export const CORE_AUDIO_PRECACHE_URLS = [
  '/sonidos/alouatta-palliata.mp3',
  '/sonidos/Panthera-onca.mp3',
  '/sonidos/Pharomachrus-mocinno.mp3',
] as const;

function collectSpeciesImageUrls(listaEspecies: SpeciesRecord[] = []): string[] {
  const urlsSet = new Set<string>([
    ...CORE_TRACK_PRECACHE_URLS,
    ...CORE_AUDIO_PRECACHE_URLS,
  ]);
  listaEspecies.forEach((especie) => {
    const mainUrl = (especie.photoUrl || '').trim();
    const macroUrl = (especie.macroPhotoUrl || '').trim();
    const huellaUrl = (especie.huellaUrl || '').trim();
    const sonidoUrl = (especie.sonidoUrl || '').trim();
    const machoUrl = (especie.fotoMachoUrl || '').trim();
    const hembraUrl = (especie.fotoHembraUrl || '').trim();
    const melanismoUrl = (especie.fotoMelanismoUrl || '').trim();
    if (mainUrl && !mainUrl.startsWith('data:')) urlsSet.add(mainUrl);
    if (macroUrl && !macroUrl.startsWith('data:')) urlsSet.add(macroUrl);
    if (huellaUrl && !huellaUrl.startsWith('data:')) urlsSet.add(huellaUrl);
    if (sonidoUrl && !sonidoUrl.startsWith('data:')) urlsSet.add(sonidoUrl);
    if (machoUrl && !machoUrl.startsWith('data:')) urlsSet.add(machoUrl);
    if (hembraUrl && !hembraUrl.startsWith('data:')) urlsSet.add(hembraUrl);
    if (melanismoUrl && !melanismoUrl.startsWith('data:')) urlsSet.add(melanismoUrl);
  });
  return Array.from(urlsSet);
}

/**
 * Precarga y almacena fotografías de especies en Cache Storage (`cbls-especies-v1`)
 * para consulta 100% offline en campo. Con `forceRefresh: true` re-descarga las
 * imágenes actualizadas (evitando caché HTTP vieja) y limpia URLs obsoletas.
 */
export async function precargarImagenesCBLS(
  listaEspecies: SpeciesRecord[] = [],
  onProgress?: (estado: ResultadoPrecargaImagenesCBLS) => void,
  options?: { forceRefresh?: boolean },
): Promise<ResultadoPrecargaImagenesCBLS> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { totales: 0, procesadas: 0, exitosas: 0, fallidas: 0 };
  }

  const forceRefresh = Boolean(options?.forceRefresh);
  const urls = collectSpeciesImageUrls(listaEspecies);
  const resultados: ResultadoPrecargaImagenesCBLS = {
    totales: urls.length,
    procesadas: 0,
    exitosas: 0,
    fallidas: 0,
  };

  if (urls.length === 0) {
    onProgress?.(resultados);
    return resultados;
  }

  const cache = await caches.open(SPECIES_IMAGE_CACHE_NAME);

  // Prune stale image entries that no longer exist in the active catalog
  try {
    const validFullUrls = new Set(
      urls.map((u) => {
        try {
          return new URL(u, window.location.origin).href;
        } catch {
          return u;
        }
      }),
    );
    const existingRequests = await cache.keys();
    await Promise.all(
      existingRequests.map((req) =>
        !validFullUrls.has(req.url) ? cache.delete(req) : Promise.resolve(false),
      ),
    );
  } catch {
    // ignore cleanup errors
  }

  if (forceRefresh) {
    // Do NOT call URL.revokeObjectURL synchronously while mounted <img> / ImageLightbox
    // components may still reference those blob URLs; simply clear the lookup map so
    // subsequent reads generate fresh blobs without breaking currently mounted views.
    offlineBlobUrlMemoryCache.clear();
  }

  const BATCH_SIZE = 6;

  const fetchWithTimeout = async (
    input: string,
    init: RequestInit,
    timeoutMs = 8000,
  ): Promise<Response> => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(input, { ...init, signal: controller.signal });
    } finally {
      window.clearTimeout(timer);
    }
  };

  for (let i = 0; i < urls.length; i += BATCH_SIZE) {
    const batch = urls.slice(i, i + BATCH_SIZE);
    await Promise.allSettled(
      batch.map(async (url) => {
        try {
          if (!forceRefresh) {
            const alreadyCached = await cache.match(url);
            if (alreadyCached && (alreadyCached.ok || alreadyCached.type === 'opaque')) {
              resultados.exitosas++;
              return;
            }
          }
          const isSameOrigin =
            url.startsWith('/') || url.startsWith(window.location.origin);
          const respuesta = await fetchWithTimeout(url, {
            mode: isSameOrigin ? 'same-origin' : 'cors',
            cache: forceRefresh ? 'reload' : 'default',
          });
          if (respuesta.ok || respuesta.type === 'opaque') {
            await cache.put(url, respuesta.clone());
            resultados.exitosas++;
          } else {
            resultados.fallidas++;
          }
        } catch {
          // Fallback no-cors for external hosts that lack CORS headers so opaque images still work in <img> offline
          try {
            const opaqueResp = await fetchWithTimeout(url, {
              mode: 'no-cors',
              cache: forceRefresh ? 'reload' : 'default',
            });
            if (opaqueResp && (opaqueResp.ok || opaqueResp.type === 'opaque')) {
              await cache.put(url, opaqueResp.clone());
              resultados.exitosas++;
              return;
            }
          } catch {
            // Count as failed
          }
          resultados.fallidas++;
        } finally {
          resultados.procesadas++;
        }
      }),
    );
    onProgress?.({ ...resultados });
  }

  return resultados;
}

export async function contarEstadoCacheEspeciesCBLS(
  listaEspecies: SpeciesRecord[] = [],
): Promise<{ totalUrls: number; cachedCount: number; missingCount: number }> {
  const urls = collectSpeciesImageUrls(listaEspecies);
  if (typeof window === 'undefined' || !('caches' in window) || urls.length === 0) {
    return { totalUrls: urls.length, cachedCount: 0, missingCount: urls.length };
  }
  try {
    const hasCache = await caches.has(SPECIES_IMAGE_CACHE_NAME);
    if (!hasCache) {
      return { totalUrls: urls.length, cachedCount: 0, missingCount: urls.length };
    }
    const cache = await caches.open(SPECIES_IMAGE_CACHE_NAME);
    let cachedCount = 0;
    await Promise.all(
      urls.map(async (url) => {
        const hit = await cache.match(url);
        if (hit && (hit.ok || hit.type === 'opaque')) {
          cachedCount += 1;
        }
      }),
    );
    return {
      totalUrls: urls.length,
      cachedCount,
      missingCount: Math.max(0, urls.length - cachedCount),
    };
  } catch {
    return { totalUrls: urls.length, cachedCount: 0, missingCount: urls.length };
  }
}

export async function contarImagenesEnCacheCBLS(): Promise<number> {
  if (typeof window === 'undefined' || !('caches' in window)) return 0;
  try {
    const hasCache = await caches.has(SPECIES_IMAGE_CACHE_NAME);
    if (!hasCache) return 0;
    const cache = await caches.open(SPECIES_IMAGE_CACHE_NAME);
    const keys = await cache.keys();
    return keys.length;
  } catch {
    return 0;
  }
}

const offlineBlobUrlMemoryCache = new Map<string, string>();

/**
 * Normaliza la lectura de la URL principal de fotografía de una especie para
 * asegurar la misma fuente resuelta en Colección, Ficha y visor ampliado.
 */
export function resolverFotoUrlEspecieCBLS(
  speciesOrUrl?:
    | Pick<
        SpeciesRecord,
        'photoUrl' | 'dimorfismoSexual' | 'fotoMachoUrl' | 'fotoHembraUrl'
      >
    | string
    | null,
): string {
  if (!speciesOrUrl) return '';
  if (typeof speciesOrUrl === 'string') {
    return speciesOrUrl.trim();
  }
  const primary =
    typeof speciesOrUrl.photoUrl === 'string' ? speciesOrUrl.photoUrl.trim() : '';
  if (primary) return primary;
  if (speciesOrUrl.dimorfismoSexual) {
    const macho =
      typeof speciesOrUrl.fotoMachoUrl === 'string'
        ? speciesOrUrl.fotoMachoUrl.trim()
        : '';
    const hembra =
      typeof speciesOrUrl.fotoHembraUrl === 'string'
        ? speciesOrUrl.fotoHembraUrl.trim()
        : '';
    return macho || hembra || '';
  }
  return '';
}

/**
 * Elimina únicamente la referencia en memoria de un blob URL fallido/obsoleto
 * para que la siguiente carga utilice la URL original sin mutar IndexedDB.
 */
export function invalidarBlobFotoEspecieCBLS(fotoUrl?: string | null): void {
  const cleanUrl = String(fotoUrl || '').trim();
  if (!cleanUrl) return;
  offlineBlobUrlMemoryCache.delete(cleanUrl);
}

/**
 * Consulta síncrona de URL blob ya resuelta en memoria para evitar
 * re-descargas o parpadeos al cambiar de pestaña o filtro en Colección.
 */
export function obtenerFotoCacheMemoriaSyncCBLS(
  fotoUrl?: string | null,
): string | null {
  const cleanUrl = String(fotoUrl || '').trim();
  if (!cleanUrl) return null;
  if (cleanUrl.startsWith('data:') || cleanUrl.startsWith('blob:')) {
    return cleanUrl;
  }
  return offlineBlobUrlMemoryCache.get(cleanUrl) || null;
}

/**
 * Obtiene la URL usable de una foto de especie:
 * prioriza el caché local (`cbls-especies-v1`) si existe y, si no, recurre a la URL remota.
 */
export async function obtenerFotoEspecieOfflineCBLS(
  fotoUrl?: string | null,
): Promise<string> {
  const cleanUrl = String(fotoUrl || '').trim();
  if (!cleanUrl) return '';
  if (cleanUrl.startsWith('data:') || cleanUrl.startsWith('blob:')) {
    return cleanUrl;
  }

  const cachedBlobUrl = offlineBlobUrlMemoryCache.get(cleanUrl);
  if (cachedBlobUrl) return cachedBlobUrl;

  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const hasCache = await caches.has(SPECIES_IMAGE_CACHE_NAME);
      if (hasCache) {
        const cache = await caches.open(SPECIES_IMAGE_CACHE_NAME);
        const cachedResponse = await cache.match(cleanUrl);
        if (cachedResponse && cachedResponse.type !== 'opaque' && cachedResponse.ok) {
          const contentType = (
            cachedResponse.headers.get('content-type') || ''
          ).toLowerCase();
          if (contentType && !contentType.startsWith('image/')) {
            return cleanUrl;
          }
          const blob = await cachedResponse.blob();
          const blobType = (blob.type || '').toLowerCase();
          const isValidImageMime =
            blobType.startsWith('image/') ||
            (!blobType && !contentType);
          if (blob.size > 0 && isValidImageMime) {
            const objectUrl = URL.createObjectURL(blob);
            offlineBlobUrlMemoryCache.set(cleanUrl, objectUrl);
            return objectUrl;
          }
        }
      }
    }
  } catch {
    // Si falla el caché local, cae al fallback remoto
  }

  return cleanUrl;
}

/**
 * Obtiene la URL usable de un audio de vocalización de especie:
 * prioriza el caché local (`cbls-especies-v1`) si existe y, si no, usa la URL directa.
 */
export async function obtenerAudioEspecieOfflineCBLS(
  sonidoUrl?: string | null,
): Promise<string> {
  const cleanUrl = String(sonidoUrl || '').trim();
  if (!cleanUrl) return '';
  if (cleanUrl.startsWith('data:') || cleanUrl.startsWith('blob:')) {
    return cleanUrl;
  }

  const cachedBlobUrl = offlineBlobUrlMemoryCache.get(cleanUrl);
  if (cachedBlobUrl) return cachedBlobUrl;

  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const hasCache = await caches.has(SPECIES_IMAGE_CACHE_NAME);
      if (hasCache) {
        const cache = await caches.open(SPECIES_IMAGE_CACHE_NAME);
        const cachedResponse = await cache.match(cleanUrl);
        if (cachedResponse && cachedResponse.type !== 'opaque' && cachedResponse.ok) {
          const blob = await cachedResponse.blob();
          const mime = (blob.type || '').toLowerCase();
          const isValidAudioMime =
            !mime ||
            mime.startsWith('audio/') ||
            mime === 'application/octet-stream';
          if (blob.size > 0 && isValidAudioMime) {
            const objectUrl = URL.createObjectURL(blob);
            offlineBlobUrlMemoryCache.set(cleanUrl, objectUrl);
            return objectUrl;
          }
        }
      }
    }
  } catch {
    // Si falla el caché local, cae a la URL directa
  }

  return cleanUrl;
}

/**
 * Refresca en segundo plano una única URL de foto dentro del caché offline
 * `cbls-especies-v1` tras editar una especie sin revocar blobs aún montados
 * ni borrar el caché válido cuando el dispositivo está sin conexión.
 */
export async function refrescarFotoEspecieCacheCBLS(
  fotoUrl?: string | null,
): Promise<void> {
  const cleanUrl = String(fotoUrl || '').trim();
  if (!cleanUrl || cleanUrl.startsWith('data:') || cleanUrl.startsWith('blob:')) {
    return;
  }

  if (typeof window === 'undefined' || !('caches' in window)) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    // Offline: conservar estrictamente el caché y blob existentes sin borrarlos
    return;
  }

  try {
    const cache = await caches.open(SPECIES_IMAGE_CACHE_NAME);
    const isSameOrigin =
      cleanUrl.startsWith('/') || cleanUrl.startsWith(window.location.origin);
    try {
      const resp = await fetch(cleanUrl, {
        mode: isSameOrigin ? 'same-origin' : 'cors',
        cache: 'reload',
      });
      if (resp.ok) {
        await cache.put(cleanUrl, resp.clone());
        // Remove lookup entry only after fresh cache write without revoking active mounted <img> blobs
        offlineBlobUrlMemoryCache.delete(cleanUrl);
        return;
      }
    } catch {
      // Fallback opaque cache entry for hosts without CORS headers
    }
    try {
      const opaqueResp = await fetch(cleanUrl, {
        mode: 'no-cors',
        cache: 'reload',
      });
      if (opaqueResp && (opaqueResp.ok || opaqueResp.type === 'opaque')) {
        await cache.put(cleanUrl, opaqueResp.clone());
        offlineBlobUrlMemoryCache.delete(cleanUrl);
      }
    } catch {
      // ignore offline/network errors without deleting valid cached copy
    }
  } catch {
    // ignore cache errors
  }
}

/**
 * Ejecuta la precarga de fotografías de especies con reporte de progreso
 * para conectar directamente a un botón en la UI.
 */
export async function descargarPaqueteEspeciesOfflineCBLS(
  listaEspecies: SpeciesRecord[] = [],
  onProgreso?: (estado: {
    procesadas: number;
    total: number;
    exitosas: number;
    fallidas: number;
  }) => void,
  options?: { forceRefresh?: boolean },
): Promise<{ total: number; exitosas: number; fallidas: number }> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    throw new Error('El caché sin conexión no está disponible en este navegador.');
  }

  const res = await precargarImagenesCBLS(
    listaEspecies,
    (estado) => {
      onProgreso?.({
        procesadas: estado.procesadas,
        total: estado.totales,
        exitosas: estado.exitosas,
        fallidas: estado.fallidas,
      });
    },
    options,
  );

  return {
    total: res.totales,
    exitosas: res.exitosas,
    fallidas: res.fallidas,
  };
}

// =========================================================================
// CONTADOR ESTRICTO DE PORTADA, PERIODOS (SEMANA/MES/TRIMESTRE) Y
// CÁMARA TRAMPA POR BRIGADA
// =========================================================================

export type PeriodoConteoCBLS = 'semana' | 'mes' | 'trimestre';

export const BRIGADAS_TERRITORIALES_CBLS = [
  'Tarrazú',
  'Dota',
  'León Cortés',
] as const;

export type BrigadaTerritorialCBLS =
  (typeof BRIGADAS_TERRITORIALES_CBLS)[number];

export function esRegistroCamaraTrampaCBLS(reg: SightingEntry): boolean {
  return (
    reg.origen === 'camara_trampa' ||
    reg.observationMethod === 'Cámara trampa'
  );
}

export function resolverEstacionCamaraTrampaCBLS(reg: SightingEntry): string {
  return String(reg.estacionId || reg.sourceDetail || '').trim();
}

export function resolverBrigadaRegistroCBLS(
  reg: SightingEntry,
  brigadistas: BrigadistaProfile[] = [],
): BrigadaTerritorialCBLS | null {
  if (
    reg.brigadaUsuario === 'Tarrazú' ||
    reg.brigadaUsuario === 'Dota' ||
    reg.brigadaUsuario === 'León Cortés'
  ) {
    return reg.brigadaUsuario;
  }

  if (reg.canton === 'Tarrazú') return 'Tarrazú';
  if (reg.canton === 'Dota') return 'Dota';
  if (reg.canton === 'León Cortés Castro') return 'León Cortés';

  if (brigadistas.length > 0 && reg.observer) {
    const obsKey = reg.observer.trim().replace(/\s+/g, ' ').toLowerCase();
    const matched = brigadistas.find(
      (b) =>
        b.estadoAprobacion !== 'eliminado' &&
        b.nombre.trim().replace(/\s+/g, ' ').toLowerCase() === obsKey,
    );
    if (
      matched &&
      (matched.brigada === 'Tarrazú' ||
        matched.brigada === 'Dota' ||
        matched.brigada === 'León Cortés')
    ) {
      return matched.brigada;
    }
  }

  return null;
}

export interface GrupoCamaraTrampaBrigadaCBLS {
  brigada: BrigadaTerritorialCBLS;
  verificados: SightingEntry[];
  pendientes: SightingEntry[];
  totalVerificados: number;
  totalPendientes: number;
}

export function agruparCamarasTrampaPorBrigadaCBLS(
  registros: SightingEntry[] = [],
  brigadistas: BrigadistaProfile[] = [],
): Record<BrigadaTerritorialCBLS, GrupoCamaraTrampaBrigadaCBLS> {
  const mapa: Record<BrigadaTerritorialCBLS, GrupoCamaraTrampaBrigadaCBLS> = {
    Tarrazú: {
      brigada: 'Tarrazú',
      verificados: [],
      pendientes: [],
      totalVerificados: 0,
      totalPendientes: 0,
    },
    Dota: {
      brigada: 'Dota',
      verificados: [],
      pendientes: [],
      totalVerificados: 0,
      totalPendientes: 0,
    },
    'León Cortés': {
      brigada: 'León Cortés',
      verificados: [],
      pendientes: [],
      totalVerificados: 0,
      totalPendientes: 0,
    },
  };

  for (const reg of registros) {
    if (!esRegistroCamaraTrampaCBLS(reg)) continue;
    const brigada = resolverBrigadaRegistroCBLS(reg, brigadistas) ?? 'Tarrazú';
    if (reg.estadoValidacion === ESTADOS_VALIDACION_CBLS.VERIFICADO) {
      mapa[brigada].verificados.push(reg);
      mapa[brigada].totalVerificados += 1;
    } else {
      mapa[brigada].pendientes.push(reg);
      mapa[brigada].totalPendientes += 1;
    }
  }

  return mapa;
}

export interface ContadorPortadaEstrictoCBLS {
  totalVerificadosPortada: number;
  totalPendientesInformativo: number;
  totalIndividuosVerificados: number;
  totalIndividuosPendientes: number;
  totalExternosVerificados: number;
  totalExternosPendientes: number;
  registrosVerificados: SightingEntry[];
}

/**
 * Contador principal de portada: SOLO suma registros con ámbito "cbls" y
 * estadoValidacion === "verificado".
 * Los registros pendientes y los de "otros sitios / giras" ("externo") se reportan
 * aparte sin sumarse jamás al contador oficial del CBLS.
 */
export function obtenerContadorPortadaEstrictoCBLS(
  todosLosRegistros: SightingEntry[] = [],
  opciones: {
    brigada?: BrigadaTerritorialCBLS | null;
    soloCamaraTrampa?: boolean;
    brigadistas?: BrigadistaProfile[];
  } = {},
): ContadorPortadaEstrictoCBLS {
  const { brigada = null, soloCamaraTrampa = false, brigadistas = [] } = opciones;

  const filtrados: SightingEntry[] = [];
  const pendientes: SightingEntry[] = [];
  let totalIndividuosVerificados = 0;
  let totalIndividuosPendientes = 0;
  let totalExternosVerificados = 0;
  let totalExternosPendientes = 0;

  for (const r of todosLosRegistros) {
    if (soloCamaraTrampa && !esRegistroCamaraTrampaCBLS(r)) continue;

    if (resolverAmbitoRegistroCBLS(r) !== AMBITO_REGISTRO_CBLS.CBLS) {
      if (r.estadoValidacion === ESTADOS_VALIDACION_CBLS.VERIFICADO) {
        totalExternosVerificados += 1;
      } else {
        totalExternosPendientes += 1;
      }
      continue;
    }

    if (brigada) {
      const regBrigada = resolverBrigadaRegistroCBLS(r, brigadistas);
      if (regBrigada !== brigada) continue;
    }

    const ind = Math.max(1, Number(r.individualCount) || 1);
    if (r.estadoValidacion === ESTADOS_VALIDACION_CBLS.VERIFICADO) {
      filtrados.push(r);
      totalIndividuosVerificados += ind;
    } else {
      pendientes.push(r);
      totalIndividuosPendientes += ind;
    }
  }

  return {
    totalVerificadosPortada: filtrados.length,
    totalPendientesInformativo: pendientes.length,
    totalIndividuosVerificados,
    totalIndividuosPendientes,
    totalExternosVerificados,
    totalExternosPendientes,
    registrosVerificados: filtrados,
  };
}

export function obtenerClavePeriodoCBLS(
  fechaIso?: string | null,
  periodo: PeriodoConteoCBLS = 'mes',
): string {
  if (!fechaIso) return 'sin-fecha';
  const normalized =
    fechaIso.length === 10 && /^\d{4}-\d{2}-\d{2}$/.test(fechaIso)
      ? `${fechaIso}T12:00:00Z`
      : fechaIso;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return 'sin-fecha';

  const anio = d.getUTCFullYear();
  if (periodo === 'trimestre') {
    const q = Math.floor(d.getUTCMonth() / 3) + 1;
    return `${anio}-T${q}`;
  }
  if (periodo === 'semana') {
    const inicioAnio = new Date(Date.UTC(anio, 0, 1));
    const dias = Math.floor((d.getTime() - inicioAnio.getTime()) / 86400000);
    const semana = Math.max(1, Math.ceil((dias + inicioAnio.getUTCDay() + 1) / 7));
    return `${anio}-S${String(semana).padStart(2, '0')}`;
  }
  const mes = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${anio}-${mes}`;
}

const MESES_CORTOS_ES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

export function formatearEtiquetaPeriodoCBLS(
  clave: string,
  periodo: PeriodoConteoCBLS,
): string {
  if (!clave || clave === 'sin-fecha') return 'Sin fecha';
  if (periodo === 'trimestre') {
    const m = /^(\d{4})-T(\d)$/.exec(clave);
    return m ? `Trim. ${m[2]} · ${m[1]}` : clave;
  }
  if (periodo === 'semana') {
    const m = /^(\d{4})-S(\d{2})$/.exec(clave);
    return m ? `Sem. ${Number(m[2])} · ${m[1]}` : clave;
  }
  const m = /^(\d{4})-(\d{2})$/.exec(clave);
  if (m) {
    const idx = Number(m[2]) - 1;
    return `${MESES_CORTOS_ES[idx] || m[2]} ${m[1]}`;
  }
  return clave;
}

export function contarVerificadosPorPeriodoCBLS(
  todosLosRegistros: SightingEntry[] = [],
  periodo: PeriodoConteoCBLS = 'mes',
  opciones: {
    brigada?: BrigadaTerritorialCBLS | null;
    soloCamaraTrampa?: boolean;
    brigadistas?: BrigadistaProfile[];
  } = {},
): Record<string, number> {
  const { brigada = null, soloCamaraTrampa = false, brigadistas = [] } = opciones;
  const conteos: Record<string, number> = {};

  for (const reg of todosLosRegistros) {
    if (reg.estadoValidacion !== ESTADOS_VALIDACION_CBLS.VERIFICADO) continue;
    if (resolverAmbitoRegistroCBLS(reg) !== AMBITO_REGISTRO_CBLS.CBLS) continue;
    if (soloCamaraTrampa && !esRegistroCamaraTrampaCBLS(reg)) continue;
    if (brigada) {
      const regBrigada = resolverBrigadaRegistroCBLS(reg, brigadistas);
      if (regBrigada !== brigada) continue;
    }

    const fechaRef = reg.fechaValidacion || reg.observedDate || reg.createdAt;
    const clave = obtenerClavePeriodoCBLS(fechaRef, periodo);
    conteos[clave] = (conteos[clave] || 0) + 1;
  }

  return conteos;
}

export interface ResumenPortadaCBLS {
  periodo: PeriodoConteoCBLS;
  brigadaFiltro: BrigadaTerritorialCBLS | 'Todas';
  totalOficialVerificado: number;
  pendientesSinSumar: number;
  clavePeriodoActual: string;
  etiquetaPeriodoActual: string;
  totalPeriodoActual: number;
  seriePeriodos: Array<{
    periodo: string;
    etiqueta: string;
    verificados: number;
  }>;
  porBrigadaEnPeriodoActual: Array<{
    brigada: BrigadaTerritorialCBLS;
    verificadosPeriodo: number;
    verificadosTotal: number;
    pendientesTotal: number;
  }>;
}

export function construirResumenPortadaCBLS(
  todosLosRegistros: SightingEntry[] = [],
  periodo: PeriodoConteoCBLS = 'mes',
  brigadaFiltro: BrigadaTerritorialCBLS | null = null,
  brigadistas: BrigadistaProfile[] = [],
): ResumenPortadaCBLS {
  const estadoGeneral = obtenerContadorPortadaEstrictoCBLS(todosLosRegistros, {
    brigada: brigadaFiltro,
    brigadistas,
  });

  const desglosePeriodo = contarVerificadosPorPeriodoCBLS(
    todosLosRegistros,
    periodo,
    { brigada: brigadaFiltro, brigadistas },
  );

  const claveCalendarioActual = obtenerClavePeriodoCBLS(
    new Date().toISOString(),
    periodo,
  );
  const clavesSet = new Set<string>(Object.keys(desglosePeriodo));
  clavesSet.add(claveCalendarioActual);
  const clavesOrdenadas = Array.from(clavesSet)
    .filter((k) => k !== 'sin-fecha')
    .sort();

  const totalPeriodoActual = desglosePeriodo[claveCalendarioActual] || 0;

  const porBrigadaEnPeriodoActual = BRIGADAS_TERRITORIALES_CBLS.map((brigada) => {
    const estadoB = obtenerContadorPortadaEstrictoCBLS(todosLosRegistros, {
      brigada,
      brigadistas,
    });
    const desgloseB = contarVerificadosPorPeriodoCBLS(
      todosLosRegistros,
      periodo,
      { brigada, brigadistas },
    );
    return {
      brigada,
      verificadosPeriodo: desgloseB[claveCalendarioActual] || 0,
      verificadosTotal: estadoB.totalVerificadosPortada,
      pendientesTotal: estadoB.totalPendientesInformativo,
    };
  });

  return {
    periodo,
    brigadaFiltro: brigadaFiltro || 'Todas',
    totalOficialVerificado: estadoGeneral.totalVerificadosPortada,
    pendientesSinSumar: estadoGeneral.totalPendientesInformativo,
    clavePeriodoActual: claveCalendarioActual,
    etiquetaPeriodoActual: formatearEtiquetaPeriodoCBLS(
      claveCalendarioActual,
      periodo,
    ),
    totalPeriodoActual,
    seriePeriodos: clavesOrdenadas.slice(-6).map((clave) => ({
      periodo: clave,
      etiqueta: formatearEtiquetaPeriodoCBLS(clave, periodo),
      verificados: desglosePeriodo[clave] || 0,
    })),
    porBrigadaEnPeriodoActual,
  };
}

export interface PanelCamaraTrampaCBLS {
  brigadas: Array<{
    brigada: BrigadaTerritorialCBLS;
    totalVerificados: number;
    totalPendientes: number;
  }>;
  brigadaActiva: BrigadaTerritorialCBLS;
  registrosVerificados: SightingEntry[];
  registrosPendientes: SightingEntry[];
  totalGlobalVerificados: number;
  totalGlobalPendientes: number;
}

export function construirPanelCamaraTrampaCBLS(
  todosLosRegistros: SightingEntry[] = [],
  brigadaSeleccionada: BrigadaTerritorialCBLS = 'Tarrazú',
  brigadistas: BrigadistaProfile[] = [],
): PanelCamaraTrampaCBLS {
  const agrupado = agruparCamarasTrampaPorBrigadaCBLS(
    todosLosRegistros,
    brigadistas,
  );
  const brigadaActiva: BrigadaTerritorialCBLS =
    BRIGADAS_TERRITORIALES_CBLS.includes(brigadaSeleccionada)
      ? brigadaSeleccionada
      : 'Tarrazú';

  const brigadas = BRIGADAS_TERRITORIALES_CBLS.map((nombreBrigada) => ({
    brigada: nombreBrigada,
    totalVerificados: agrupado[nombreBrigada].totalVerificados,
    totalPendientes: agrupado[nombreBrigada].totalPendientes,
  }));

  return {
    brigadas,
    brigadaActiva,
    registrosVerificados: agrupado[brigadaActiva].verificados,
    registrosPendientes: agrupado[brigadaActiva].pendientes,
    totalGlobalVerificados: brigadas.reduce((a, b) => a + b.totalVerificados, 0),
    totalGlobalPendientes: brigadas.reduce((a, b) => a + b.totalPendientes, 0),
  };
}
