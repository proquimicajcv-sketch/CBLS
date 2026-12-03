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

// =========================================================================
// NÚCLEO INTEGRADO BITÁCORA CBLS: MULTIMEDIA, GPS FORZADO, NOTIFICACIONES,
// ALERTAS DE EMERGENCIA Y CACHÉ OFFLINE DE ESPECIES
// =========================================================================

export const SPECIES_IMAGE_CACHE_NAME = 'cbls-especies-v1';
export const MAX_NOTIFICACIONES_USUARIO = 20;
export const MAX_IMAGE_SIDE_PX = 1280;
export const IMAGE_JPEG_QUALITY = 0.8;
export const MAX_VIDEO_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
export const MAX_AUDIO_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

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
}

/**
 * Solicita geolocalización de alta precisión forzada (sin caché) para emergencias o campo.
 */
export async function obtenerGeolocalizacionForzadaCBLS(): Promise<UbicacionForzadaCBLS> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject(new Error('GPS no disponible en este dispositivo.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = position.coords;
        resolve({
          lat: Number(coords.latitude.toFixed(6)),
          lng: Number(coords.longitude.toFixed(6)),
          altitud: Math.round(coords.altitude || 0),
          precisionMetros: Math.round(coords.accuracy || 0),
          timestamp: new Date().toISOString(),
        });
      },
      () => {
        reject(
          new Error(
            'Error al obtener ubicación GPS. Asegúrate de activar el GPS y conceder permiso.',
          ),
        );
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
 * REGLA ESTRICTA CBLS: Solo suman al rango los avistamientos con estado "verificado".
 */
export function calcularProgresoRangoEstrictoCBLS(
  listaAvistamientosUsuario: SightingEntry[] = [],
): ProgresoRangoEstrictoCBLS {
  const avistamientosValidados = listaAvistamientosUsuario.filter(
    (a) => a.estadoValidacion === ESTADOS_VALIDACION_CBLS.VERIFICADO,
  );

  const conteoEfectivo = avistamientosValidados.length;
  const totalRegistrados = listaAvistamientosUsuario.length;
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

/**
 * Precarga y almacena fotografías de especies en Cache Storage (`cbls-especies-v1`)
 * para consulta 100% offline en campo.
 */
export async function precargarImagenesCBLS(
  listaEspecies: SpeciesRecord[] = [],
  onProgress?: (estado: ResultadoPrecargaImagenesCBLS) => void,
): Promise<ResultadoPrecargaImagenesCBLS> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { totales: 0, procesadas: 0, exitosas: 0, fallidas: 0 };
  }

  const urlsSet = new Set<string>();
  listaEspecies.forEach((especie) => {
    const mainUrl = (especie.photoUrl || '').trim();
    const macroUrl = (especie.macroPhotoUrl || '').trim();
    if (mainUrl && !mainUrl.startsWith('data:')) urlsSet.add(mainUrl);
    if (macroUrl && !macroUrl.startsWith('data:')) urlsSet.add(macroUrl);
  });

  const urls = Array.from(urlsSet);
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
  const BATCH_SIZE = 6;

  for (let i = 0; i < urls.length; i += BATCH_SIZE) {
    const batch = urls.slice(i, i + BATCH_SIZE);
    await Promise.allSettled(
      batch.map(async (url) => {
        try {
          const alreadyCached = await cache.match(url);
          if (alreadyCached) {
            resultados.exitosas++;
            return;
          }
          const isSameOrigin =
            url.startsWith('/') || url.startsWith(window.location.origin);
          const respuesta = await fetch(url, {
            mode: isSameOrigin ? 'same-origin' : 'cors',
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
            const opaqueResp = await fetch(url, { mode: 'no-cors' });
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
        if (cachedResponse && cachedResponse.type !== 'opaque') {
          const blob = await cachedResponse.blob();
          if (blob.size > 0) {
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
): Promise<{ total: number; exitosas: number; fallidas: number }> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    throw new Error('El caché sin conexión no está disponible en este navegador.');
  }

  const res = await precargarImagenesCBLS(listaEspecies, (estado) => {
    onProgreso?.({
      procesadas: estado.procesadas,
      total: estado.totales,
      exitosas: estado.exitosas,
      fallidas: estado.fallidas,
    });
  });

  return {
    total: res.totales,
    exitosas: res.exitosas,
    fallidas: res.fallidas,
  };
}
