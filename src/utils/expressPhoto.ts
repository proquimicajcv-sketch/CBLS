import type {
  BrigadistaProfile,
  SightingEntry,
  SpeciesRecord,
  UserSession,
} from '../types/cbls';
import {
  esAvistamientoBorradorPendiente,
  esAvistamientoVerificado,
  obtenerPermisosUsuarioCBLS,
  ROLES_CBLS,
} from './brigadistas';
import {
  esAvistamientoDevueltoOPendienteSp,
  resolverEstadoCuraduriaCBLS,
} from './curationReasons';

// =========================================================================
// CAPTURA EXPRESS, FOTO TEMPORAL COMPRIMIDA Y DESCARGA POR ROL — CBLS
// =========================================================================

export const UNIDENTIFIED_SPECIES_ID = 'por-identificar' as const;

/**
 * Límite seguro de caracteres Base64 para sincronizar `fotoTemporal` en Firestore
 * sin acercarse jamás al límite de 1 MB por documento.
 */
export const MAX_FOTO_TEMPORAL_CHARS = 480_000;

/**
 * Límite seguro de caracteres Base64 por foto de dimorfismo sexual (macho/hembra)
 * para garantizar que incluso ambas fotos juntas quepan con holgura en un documento Firestore (< 1 MB).
 */
export const MAX_FOTO_DIMORFISMO_CHARS = 320_000;

function readBlobAsDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === 'string' ? reader.result : null);
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

function loadBitmapOrImage(
  file: File | Blob,
): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
} | null> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (!width || !height) {
        URL.revokeObjectURL(objectUrl);
        resolve(null);
        return;
      }
      resolve({
        width,
        height,
        draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}

/**
 * Comprime la foto tomada en campo en el navegador (Canvas -> JPEG DataURL)
 * para guardarla en IndexedDB y sincronizarla con Curaduría sin exceder memoria ni Firestore.
 */
export async function comprimirFotoTemporalCBLS(
  file: File | Blob | null | undefined,
  maxLado = 1280,
  calidad = 0.8,
  maxChars = MAX_FOTO_TEMPORAL_CHARS,
): Promise<string | null> {
  if (!file) return null;

  const source = await loadBitmapOrImage(file);
  if (!source) {
    const raw = await readBlobAsDataUrl(file);
    return raw && raw.length <= maxChars ? raw : null;
  }

  try {
    const encodePass = (ladoMax: number, q: number): string | null => {
      let { width, height } = source;
      const mayor = Math.max(width, height);
      if (mayor > ladoMax) {
        const escala = ladoMax / mayor;
        width = Math.max(1, Math.round(width * escala));
        height = Math.max(1, Math.round(height * escala));
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.fillStyle = '#071711';
      ctx.fillRect(0, 0, width, height);
      source.draw(ctx, width, height);
      return canvas.toDataURL('image/jpeg', q);
    };

    // Primer intento con parámetros estándar (1280px, calidad 0.78)
    let dataUrl = encodePass(maxLado, calidad);
    if (!dataUrl) return null;

    // Salvaguarda progresiva para garantizar sincronización fluida en Firestore
    if (dataUrl.length > maxChars) {
      dataUrl = encodePass(Math.min(maxLado, 960), Math.min(calidad, 0.7)) ?? dataUrl;
    }
    if (dataUrl.length > maxChars) {
      dataUrl = encodePass(760, 0.62) ?? dataUrl;
    }
    if (dataUrl.length > maxChars) {
      dataUrl = encodePass(600, 0.56) ?? dataUrl;
    }
    if (dataUrl.length > maxChars) {
      dataUrl = encodePass(480, 0.5) ?? dataUrl;
    }

    return dataUrl.length <= maxChars ? dataUrl : null;
  } finally {
    source.cleanup();
  }
}

/**
 * Construye un nombre de archivo seguro para la fotografía temporal de campo.
 */
export function generarNombreFotoTemporalCBLS(
  originalName?: string | null,
  especieSlug?: string | null,
): string {
  const baseSlug = (especieSlug || 'por_identificar')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);

  if (originalName && originalName.trim()) {
    const cleaned = originalName
      .trim()
      .replace(/[^a-zA-Z0-9._-]+/g, '_')
      .slice(0, 80);
    if (cleaned.length >= 4) {
      return cleaned.toLowerCase().endsWith('.jpg') ||
        cleaned.toLowerCase().endsWith('.jpeg') ||
        cleaned.toLowerCase().endsWith('.png') ||
        cleaned.toLowerCase().endsWith('.webp')
        ? cleaned
        : `${cleaned}.jpg`;
    }
  }

  const stamp = new Date().toISOString().slice(0, 10);
  return `CBLS_${baseSlug || 'hallazgo'}_${stamp}_${Date.now().toString().slice(-4)}.jpg`;
}

/**
 * Detecta si un avistamiento está pendiente de identificación taxonómica
 * ("Por identificar") y NO tiene una especie concreta asignada.
 */
export function esAvistamientoPorIdentificar(
  avistamiento: Partial<SightingEntry> | null | undefined,
  species?: SpeciesRecord | null,
): boolean {
  if (!avistamiento) return false;
  if (avistamiento.esPorIdentificar === true) return true;
  if (avistamiento.especieId === null) return true;
  if (!avistamiento.speciesId || avistamiento.speciesId === UNIDENTIFIED_SPECIES_ID) {
    return true;
  }
  if (!species && avistamiento.nombreComun === 'Por identificar') {
    return true;
  }
  return false;
}

/**
 * Resuelve de forma segura el nombre común y científico a mostrar en tarjetas,
 * Curaduría, Portada, Mapa SIG y tarjeta compartible.
 */
export function obtenerNombreAvistamientoCBLS(
  avistamiento: Partial<SightingEntry> | null | undefined,
  species?: SpeciesRecord | null,
): {
  commonName: string;
  scientificName: string;
  isPorIdentificar: boolean;
} {
  const isPorIdentificar = esAvistamientoPorIdentificar(avistamiento, species);
  if (isPorIdentificar) {
    return {
      commonName: avistamiento?.nombreComun?.trim() || 'Por identificar',
      scientificName:
        avistamiento?.nombreCientifico?.trim() || 'Taxonomía pendiente',
      isPorIdentificar: true,
    };
  }
  return {
    commonName:
      species?.commonName ||
      avistamiento?.nombreComun?.trim() ||
      'Especie registrada',
    scientificName:
      species?.scientificName ||
      avistamiento?.nombreCientifico?.trim() ||
      'Taxonomía pendiente',
    isPorIdentificar: false,
  };
}

/**
 * Arma los campos taxonómicos y de foto temporal para Captura Express
 * sin forzar jamás la primera especie del catálogo (Bocaracá).
 */
export function armarRegistroCapturaExpressCBLS({
  especieSeleccionada,
  esPorIdentificar = false,
  fotoTemporal = null,
  fotoNombreArchivo = null,
}: {
  especieSeleccionada: SpeciesRecord | null;
  esPorIdentificar?: boolean;
  fotoTemporal?: string | null;
  fotoNombreArchivo?: string | null;
}): Pick<
  SightingEntry,
  | 'speciesId'
  | 'especieId'
  | 'nombreComun'
  | 'nombreCientifico'
  | 'esPorIdentificar'
  | 'requiereCuraduria'
  | 'modoCaptura'
  | 'fotoTemporal'
  | 'fotoNombreArchivo'
> {
  const sinEspecie = esPorIdentificar || !especieSeleccionada;
  return {
    speciesId: sinEspecie ? UNIDENTIFIED_SPECIES_ID : especieSeleccionada.id,
    especieId: sinEspecie ? null : especieSeleccionada.id,
    nombreComun: sinEspecie ? 'Por identificar' : especieSeleccionada.commonName,
    nombreCientifico: sinEspecie
      ? 'Taxonomía pendiente'
      : especieSeleccionada.scientificName,
    esPorIdentificar: sinEspecie,
    requiereCuraduria: sinEspecie,
    modoCaptura: 'express',
    fotoTemporal: fotoTemporal || undefined,
    fotoNombreArchivo: fotoTemporal
      ? fotoNombreArchivo ||
        generarNombreFotoTemporalCBLS(
          null,
          sinEspecie ? 'por_identificar' : especieSeleccionada.commonName,
        )
      : undefined,
  };
}

export const EXPRESS_PENDING_MICROHABITAT = 'Pendiente de completar en edición' as const;

/**
 * Detecta si una entrada creada en Captura Express aún conserva datos incompletos
 * (especie sin asignar o microhábitat pendiente de completar en casa).
 */
export function esAvistamientoExpressIncompletoCBLS(
  avistamiento: Partial<SightingEntry> | null | undefined,
  species?: SpeciesRecord | null,
): boolean {
  if (!avistamiento) return false;
  if (avistamiento.modoCaptura !== 'express') return false;
  if (
    esAvistamientoVerificado(avistamiento) &&
    !esAvistamientoPorIdentificar(avistamiento, species)
  ) {
    return false;
  }
  if (esAvistamientoPorIdentificar(avistamiento, species)) return true;
  const mh = (avistamiento.microhabitat || '').trim();
  if (!mh || mh === EXPRESS_PENDING_MICROHABITAT) return true;
  return false;
}

/**
 * Identifica entradas rápidas de campo, borradores por completar o registros
 * guardados localmente aún pendientes de sincronizar con la nube.
 */
export function esAvistamientoPorCompletarCBLS(
  avistamiento: Partial<SightingEntry> | null | undefined,
  species?: SpeciesRecord | null,
): boolean {
  if (!avistamiento) return false;
  if (esAvistamientoBorradorPendiente(avistamiento)) return true;
  if (esAvistamientoDevueltoOPendienteSp(avistamiento)) return true;
  if (avistamiento.synced === false) return true;
  if (esAvistamientoPorIdentificar(avistamiento, species)) return true;
  if (esAvistamientoExpressIncompletoCBLS(avistamiento, species)) return true;
  return false;
}

/**
 * Devuelve una etiqueta corta y clara para destacar borradores/entradas rápidas en las listas.
 */
export function obtenerEtiquetaBorradorCBLS(
  avistamiento: Partial<SightingEntry> | null | undefined,
  species?: SpeciesRecord | null,
): string | null {
  if (!avistamiento) return null;
  if (esAvistamientoBorradorPendiente(avistamiento)) {
    return avistamiento.modoCaptura === 'express'
      ? 'Borrador local · Express (sin enviar)'
      : 'Borrador local · Sin enviar';
  }
  const estadoCuraduria = resolverEstadoCuraduriaCBLS(avistamiento);
  if (estadoCuraduria === 'devuelto') {
    return 'Devuelto por curaduría';
  }
  if (estadoCuraduria === 'pendiente_sp') {
    return 'Curaduría · Pendiente sp.';
  }
  if (esAvistamientoPorIdentificar(avistamiento, species)) {
    return avistamiento.modoCaptura === 'express'
      ? 'Express · Por identificar'
      : 'Por identificar';
  }
  if (esAvistamientoExpressIncompletoCBLS(avistamiento, species)) {
    return 'Express · Por completar';
  }
  if (avistamiento.synced === false) {
    return 'Offline · En cola';
  }
  return null;
}

type UsuarioDescargaInput =
  | UserSession
  | (Partial<BrigadistaProfile> & { observerName?: string })
  | null
  | undefined;

/**
 * Curadores Taxonómicos, Delegados de Sector, ErikS (Coordinador) o Jorge C (Admin)
 * pueden descargar la fotografía temporal capturada en campo durante la curaduría.
 */
export function puedeDescargarFotoTemporalCBLS(
  usuarioActivo: UsuarioDescargaInput,
): boolean {
  if (!usuarioActivo) return false;
  const permisos = obtenerPermisosUsuarioCBLS(usuarioActivo);
  return (
    permisos.rol === ROLES_CBLS.ADMIN ||
    permisos.rol === ROLES_CBLS.COORDINADOR ||
    permisos.rol === ROLES_CBLS.DELEGADO_SECTOR ||
    permisos.rol === ROLES_CBLS.CURADOR
  );
}

/**
 * Descarga al dispositivo la fotografía de campo de un avistamiento.
 * Bloqueado estrictamente si el usuario activo no es Admin, Coordinador, Delegado de Sector o Curador Taxonómico.
 */
export async function descargarFotoTemporalCBLS(
  avistamiento: SightingEntry | null | undefined,
  usuarioActivo: UsuarioDescargaInput,
  resolvedFieldPhotoUrl?: string | null,
): Promise<{ ok: boolean; fileName?: string; error?: string }> {
  if (!puedeDescargarFotoTemporalCBLS(usuarioActivo)) {
    return {
      ok: false,
      error:
        'Solo un Curador Taxonómico, Delegado de Sector, Coordinador (ErikS) o Administrador (Jorge C) puede descargar esta fotografía.',
    };
  }

  const photoSource =
    avistamiento?.fotoTemporal ||
    resolvedFieldPhotoUrl ||
    avistamiento?.photoUrl ||
    '';

  if (!photoSource) {
    return {
      ok: false,
      error: 'Este avistamiento no tiene una fotografía de campo adjunta.',
    };
  }

  const fileName =
    avistamiento?.fotoNombreArchivo?.trim() ||
    generarNombreFotoTemporalCBLS(
      null,
      avistamiento?.nombreComun || avistamiento?.id || 'foto_campo',
    );

  const triggerAnchorDownload = (href: string, downloadName: string) => {
    const enlace = document.createElement('a');
    enlace.href = href;
    enlace.download = downloadName;
    enlace.rel = 'noopener noreferrer';
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
  };

  // DataURL o Blob URL: descarga directa inmediata sin depender de red
  if (photoSource.startsWith('data:') || photoSource.startsWith('blob:')) {
    triggerAnchorDownload(photoSource, fileName);
    return { ok: true, fileName };
  }

  // URL remota (ej. Firebase Storage): descargar como Blob para conservar nombre de archivo
  try {
    const response = await fetch(photoSource);
    if (!response.ok) {
      throw new Error('HTTP error');
    }
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    triggerAnchorDownload(objectUrl, fileName);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    return { ok: true, fileName };
  } catch {
    // Respaldo directo si CORS impide leer el blob
    triggerAnchorDownload(photoSource, fileName);
    return { ok: true, fileName };
  }
}
