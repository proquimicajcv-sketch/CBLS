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

interface CompactCatalogItem {
  id: string;
  nombreCientifico: string;
  nombreComun: string;
  grupo: string;
  regionBiogeografica?: string;
}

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
    if (
      url.startsWith('blob:') ||
      url.startsWith('http://') ||
      url.startsWith('https://')
    ) {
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
 * calidad ~0.8) antes de enviarla al servicio multimodal de Gemini, evitando errores
 * por peso, formato HEIC/PNG grande o tiempos de espera en móvil.
 */
export async function prepareImageDataUrlForAi(options: {
  fotoTemporal?: string | null;
  photoFile?: File | null;
  previewUrl?: string | null;
  photoUrl?: string | null;
}): Promise<string | null> {
  if (options.photoFile) {
    return normalizeBlobToJpegDataUrl(options.photoFile);
  }

  if (options.previewUrl && options.previewUrl.trim()) {
    try {
      return await normalizeUrlToJpegDataUrl(options.previewUrl.trim());
    } catch {
      // Fall through to fotoTemporal or photoUrl
    }
  }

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

  const catalog: CompactCatalogItem[] = prioritized.map((sp) => ({
    id: sp.id,
    nombreCientifico: sp.scientificName,
    nombreComun: sp.commonName,
    grupo: sp.taxon,
    regionBiogeografica: sp.regionBiogeografica,
  }));

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 60_000);

  const requestBody = JSON.stringify({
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
  });

  try {
    // Server-side endpoints (Express/Cloud Run, Vercel Function, Netlify Function, or configured API base)
    const envMeta = (
      import.meta as unknown as { env?: Record<string, string | undefined> }
    ).env;
    const configuredApiBase = (envMeta?.VITE_API_BASE_URL || '')
      .trim()
      .replace(/\/+$/, '');
    const endpointsToTry = [
      '/api/ai/identify-species',
      '/.netlify/functions/identify-species',
      ...(configuredApiBase
        ? [`${configuredApiBase}/api/ai/identify-species`]
        : []),
    ];

    let lastResStatus = 0;
    let lastErrorText: string | undefined;

    for (const endpoint of endpointsToTry) {
      let res: Response;
      try {
        res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: requestBody,
          signal: controller.signal,
        });
      } catch (netErr) {
        // Abort should immediately stop trying further endpoints
        if (netErr instanceof DOMException && netErr.name === 'AbortError') {
          throw netErr;
        }
        continue;
      }

      lastResStatus = res.status;
      if (res.status === 404 || res.status === 405) {
        // Route not mounted on this host — try next server/serverless endpoint
        continue;
      }

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        // Static SPA fallback returned HTML index.html instead of JSON API response
        lastResStatus = 404;
        continue;
      }

      const data = (await res.json().catch(() => null)) as AiIdentifyResponse | null;
      if (!res.ok || !data) {
        lastErrorText =
          data?.error ||
          `El servidor de IA respondió con error (${res.status}). Puedes reintentar o guardar el registro como borrador.`;
        return { ok: false, error: lastErrorText };
      }

      return {
        ok: true,
        sugerencias: Array.isArray(data.sugerencias)
          ? data.sugerencias.slice(0, 3)
          : [],
        notaGeneral: data.notaGeneral,
      };
    }

    const hostLabel =
      typeof window !== 'undefined' && window.location?.host
        ? ` (${window.location.host})`
        : '';

    return {
      ok: false,
      error:
        lastResStatus === 404 || lastResStatus === 405
          ? `Este alojamiento${hostLabel} solo sirve archivos estáticos y no tiene activo el servidor /api/ai/identify-species (HTTP 404). Despliega con backend Node/Vercel/Netlify (con GEMINI_API_KEY en el servidor) o guarda tu registro como borrador.`
          : lastErrorText ||
            'No se pudo obtener una sugerencia en este momento. Pulsa «Reintentar» o guarda el registro como borrador.',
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
        ? 'El análisis tardó más de lo esperado (red lenta o servidor ocupado). Pulsa «Reintentar» o guarda el registro como borrador.'
        : 'No se pudo conectar con el servicio de IA. Verifica tu señal y pulsa «Reintentar», o guarda el registro como borrador.',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
