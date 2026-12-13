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
  enCatalogo: boolean;
}

export interface AiIdentifyResponse {
  ok: boolean;
  sugerencias?: AiSpeciesSuggestionItem[];
  notaGeneral?: string;
  error?: string;
  isOffline?: boolean;
}

async function encodeImageElementToJpegDataUrl(
  img: HTMLImageElement,
  maxDim = 800,
  quality = 0.78,
): Promise<string> {
  const w = img.naturalWidth || img.width || 1;
  const h = img.naturalHeight || img.height || 1;
  const scale = Math.min(1, maxDim / Math.max(w, h));
  const targetW = Math.max(1, Math.round(w * scale));
  const targetH = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo preparar la imagen para el análisis.');
  }
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);
  return canvas.toDataURL('image/jpeg', quality);
}

function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo leer la fotografía.'));
    img.src = url;
  });
}

export async function prepareImageDataUrlForAi(options: {
  fotoTemporal?: string | null;
  photoFile?: File | null;
  previewUrl?: string | null;
}): Promise<string | null> {
  if (
    typeof options.fotoTemporal === 'string' &&
    options.fotoTemporal.startsWith('data:image/')
  ) {
    if (options.fotoTemporal.length <= 220_000) {
      return options.fotoTemporal;
    }
    try {
      const img = await loadImageFromUrl(options.fotoTemporal);
      return await encodeImageElementToJpegDataUrl(img, 800, 0.78);
    } catch {
      return options.fotoTemporal;
    }
  }

  if (options.photoFile) {
    const objectUrl = URL.createObjectURL(options.photoFile);
    try {
      const img = await loadImageFromUrl(objectUrl);
      return await encodeImageElementToJpegDataUrl(img, 800, 0.78);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  if (options.previewUrl) {
    const img = await loadImageFromUrl(options.previewUrl);
    return await encodeImageElementToJpegDataUrl(img, 800, 0.78);
  }

  return null;
}

export async function requestPhotoSpeciesSuggestions(params: {
  imageDataUrl: string;
  speciesList: SpeciesRecord[];
  scope: 'cbls' | 'externo';
  taxonHint?: string;
  regionHint?: string;
  tipoEvidencia?: TipoEvidenciaAvistamiento;
  elevationM?: number;
}): Promise<AiIdentifyResponse> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      isOffline: true,
      error:
        'Sin conexión a internet: tu registro se guardará offline normalmente.',
    };
  }

  // Prioritize active scope and optional taxon/region hints cleanly
  const prioritized = [...params.speciesList].sort((a, b) => {
    const score = (sp: SpeciesRecord): number => {
      let s = 0;
      if (params.scope === 'cbls' && esEspeciePropiaCBLS(sp)) s += 4;
      if (params.taxonHint && sp.taxon === params.taxonHint) s += 3;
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
    commonName: sp.commonName,
    scientificName: sp.scientificName,
    taxon: sp.taxon,
    regionBiogeografica: sp.regionBiogeografica,
  }));

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 45_000);

  try {
    const res = await fetch('/api/ai/identify-species', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageDataUrl: params.imageDataUrl,
        catalog,
        scope: params.scope,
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
          'No se pudo obtener una sugerencia en este momento. Puedes elegir la especie manualmente.',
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
        error:
          'Sin conexión a internet: tu registro se guardará offline normalmente.',
      };
    }
    return {
      ok: false,
      error: isAbort
        ? 'La conexión tardó demasiado. Puedes continuar y guardar tu registro normalmente.'
        : 'Sin conexión con el servidor de IA: tu registro se guardará offline normalmente.',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
