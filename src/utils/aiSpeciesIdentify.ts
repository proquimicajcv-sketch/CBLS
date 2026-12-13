import type {
  ConfianzaSugerenciaIA,
  SpeciesRecord,
  TipoEvidenciaAvistamiento,
} from '../types/cbls';
import { esEspeciePropiaCBLS } from './biogeographicRegion';

export interface AiSpeciesSuggestionItem {
  speciesId: string;
  nombreComun: string;
  nombreCientifico: string;
  confianza: ConfianzaSugerenciaIA;
  rasgoClave: string;
  alertaConfusion?: string;
  enCatalogo: boolean;
}

export interface AiIdentifyResponse {
  ok: boolean;
  sugerencias?: AiSpeciesSuggestionItem[];
  notaGeneral?: string;
  error?: string;
  isOffline?: boolean;
}

export const OFFLINE_AI_DRAFT_MESSAGE =
  'Sin conexión a internet. Guarda el registro como borrador y usa la sugerencia con IA al editarlo en casa';

const AI_MAX_DIMENSION_PX = 1024;
const AI_JPEG_QUALITY = 0.8;
const AI_TARGET_MAX_DATAURL_CHARS = 780_000;

function drawAndEncodeToJpeg(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  maxDim = AI_MAX_DIMENSION_PX,
  quality = AI_JPEG_QUALITY,
): string {
  const safeW = Math.max(1, srcW);
  const safeH = Math.max(1, srcH);
  const scale = Math.min(1, maxDim / Math.max(safeW, safeH));
  const targetW = Math.max(1, Math.round(safeW * scale));
  const targetH = Math.max(1, Math.round(safeH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo preparar el lienzo para comprimir la imagen.');
  }
  ctx.fillStyle = '#071711';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(source, 0, 0, targetW, targetH);

  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  if (dataUrl.length > AI_TARGET_MAX_DATAURL_CHARS) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.68);
  }
  if (dataUrl.length > AI_TARGET_MAX_DATAURL_CHARS && maxDim > 768) {
    return drawAndEncodeToJpeg(source, srcW, srcH, 768, 0.65);
  }
  return dataUrl;
}

function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!url.startsWith('data:') && !url.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(
        new Error(
          'No se pudo decodificar la fotografía en el navegador (formato no soportado o archivo dañado).',
        ),
      );
    img.src = url;
  });
}

async function normalizeBlobToJpegDataUrl(blob: Blob): Promise<string> {
  // Prefer createImageBitmap when available (better EXIF orientation & mobile compatibility)
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob);
      try {
        return drawAndEncodeToJpeg(
          bitmap,
          bitmap.width,
          bitmap.height,
          AI_MAX_DIMENSION_PX,
          AI_JPEG_QUALITY,
        );
      } finally {
        bitmap.close();
      }
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImageFromUrl(objectUrl);
    return drawAndEncodeToJpeg(
      img,
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      AI_MAX_DIMENSION_PX,
      AI_JPEG_QUALITY,
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function normalizeUrlToJpegDataUrl(url: string): Promise<string> {
  try {
    const img = await loadImageFromUrl(url);
    return drawAndEncodeToJpeg(
      img,
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      AI_MAX_DIMENSION_PX,
      AI_JPEG_QUALITY,
    );
  } catch (imgErr) {
    // Try fetching as blob if direct image load failed (e.g. blob: or remote URL)
    if (url.startsWith('blob:') || url.startsWith('http://') || url.startsWith('https://')) {
      const res = await fetch(url);
      if (!res.ok) throw imgErr;
      const blob = await res.blob();
      return normalizeBlobToJpegDataUrl(blob);
    }
    throw imgErr;
  }
}

/**
 * Convierte y redimensiona SIEMPRE la imagen en el navegador a JPEG (máx. 1024 px,
 * calidad ~0.8) antes de enviarla al endpoint de visión de Gemini, evitando errores
 * por peso, formato HEIC/PNG grande o tiempos de espera en móvil.
 */
export async function prepareImageDataUrlForAi(options: {
  fotoTemporal?: string | null;
  photoFile?: File | null;
  previewUrl?: string | null;
  photoUrl?: string | null;
}): Promise<string | null> {
  // 1. Direct File object from camera/gallery (highest quality source for 1024px resize)
  if (options.photoFile) {
    return normalizeBlobToJpegDataUrl(options.photoFile);
  }

  // 2. Local blob/object preview URL (e.g. restored from IndexedDB localPhotoId)
  if (options.previewUrl && options.previewUrl.trim()) {
    try {
      return await normalizeUrlToJpegDataUrl(options.previewUrl.trim());
    } catch {
      // Fall through to fotoTemporal or photoUrl
    }
  }

  // 3. Compressed dataURL stored on the sighting (`fotoTemporal`)
  if (
    typeof options.fotoTemporal === 'string' &&
    options.fotoTemporal.startsWith('data:image/')
  ) {
    try {
      return await normalizeUrlToJpegDataUrl(options.fotoTemporal);
    } catch {
      if (
        options.fotoTemporal.startsWith('data:image/jpeg;base64,') &&
        options.fotoTemporal.length <= AI_TARGET_MAX_DATAURL_CHARS
      ) {
        return options.fotoTemporal;
      }
      throw new Error(
        'No se pudo convertir la fotografía temporal a formato JPEG para el análisis.',
      );
    }
  }

  // 4. Synced remote photoUrl (e.g. editing an already uploaded record)
  if (options.photoUrl && options.photoUrl.trim()) {
    return normalizeUrlToJpegDataUrl(options.photoUrl.trim());
  }

  return null;
}

export async function requestPhotoSpeciesSuggestions(params: {
  imageDataUrl: string;
  speciesList: SpeciesRecord[];
  scope: 'cbls' | 'externo';
  explicitTaxonFilter?: string;
  taxonHint?: string;
  regionHint?: string;
  tipoEvidencia?: TipoEvidenciaAvistamiento;
  elevationM?: number;
}): Promise<AiIdentifyResponse> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      isOffline: true,
      error: OFFLINE_AI_DRAFT_MESSAGE,
    };
  }

  // Send compact catalog objects { id, nombreCientifico, nombreComun, grupo }
  // prioritizing active scope and filtering strictly ONLY when the user explicitly
  // chose a taxonomic group filter.
  const hasExplicitGroup = Boolean(
    params.explicitTaxonFilter &&
      params.explicitTaxonFilter.trim() &&
      params.explicitTaxonFilter !== 'Todos',
  );

  const sourceList = hasExplicitGroup
    ? params.speciesList.filter((sp) => sp.taxon === params.explicitTaxonFilter)
    : params.speciesList;

  const effectiveSource = sourceList.length > 0 ? sourceList : params.speciesList;

  const prioritized = [...effectiveSource].sort((a, b) => {
    const score = (sp: SpeciesRecord): number => {
      let s = 0;
      if (params.scope === 'cbls' && esEspeciePropiaCBLS(sp)) s += 4;
      if (
        params.regionHint &&
        sp.regionBiogeografica &&
        sp.regionBiogeografica
          .toLowerCase()
          .includes(params.regionHint.toLowerCase())
      ) {
        s += 2;
      }
      return s;
    };
    return score(b) - score(a);
  });

  const catalog = prioritized.map((sp) => ({
    id: sp.id,
    nombreCientifico: sp.scientificName,
    nombreComun: sp.commonName,
    grupo: sp.taxon,
    regionBiogeografica: sp.regionBiogeografica,
  }));

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 60_000);

  try {
    const res = await fetch('/api/ai/identify-species', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageDataUrl: params.imageDataUrl,
        catalog,
        scope: params.scope,
        explicitTaxonFilter: hasExplicitGroup
          ? params.explicitTaxonFilter
          : undefined,
        taxonHint: params.taxonHint,
        regionHint: params.regionHint,
        tipoEvidencia: params.tipoEvidencia,
        elevationM: params.elevationM,
      }),
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as AiIdentifyResponse;
    if (!res.ok) {
      return {
        ok: false,
        error:
          data.error ||
          `El servidor de IA respondió con error (${res.status}). Puedes reintentar o guardar el registro como borrador.`,
      };
    }

    return {
      ok: true,
      sugerencias: Array.isArray(data.sugerencias)
        ? data.sugerencias.slice(0, 3)
        : [],
      notaGeneral: data.notaGeneral,
    };
  } catch (err: unknown) {
    const isAbort =
      err instanceof DOMException && err.name === 'AbortError';
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return {
        ok: false,
        isOffline: true,
        error: OFFLINE_AI_DRAFT_MESSAGE,
      };
    }
    return {
      ok: false,
      error: isAbort
        ? 'El análisis tardó más de lo esperado (red lenta o servidor ocupado). Pulsa «Reintentar» o guarda tu registro como borrador.'
        : 'No se pudo conectar con el servicio de IA. Verifica tu señal y pulsa «Reintentar», o guarda el registro como borrador.',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
