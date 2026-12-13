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
const DIRECT_PROMPT_CATALOG_CAP = 300;

interface CompactCatalogItem {
  id: string;
  nombreCientifico: string;
  nombreComun: string;
  grupo: string;
  regionBiogeografica?: string;
}

function normalizeLookup(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeConfidence(raw: unknown): ConfianzaSugerenciaIA {
  if (typeof raw !== 'string') return 'Baja';
  const norm = normalizeLookup(raw);
  if (norm === 'alta' || norm === 'high') return 'Alta';
  if (norm === 'media' || norm === 'medium') return 'Media';
  return 'Baja';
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
 * calidad ~0.8) antes de enviarla al modelo multimodal de Gemini, evitando errores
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

function buildBalancedPromptCatalogSlice(
  catalog: CompactCatalogItem[],
  maxLines = DIRECT_PROMPT_CATALOG_CAP,
): CompactCatalogItem[] {
  if (catalog.length <= maxLines) return catalog;
  const buckets = new Map<string, CompactCatalogItem[]>();
  for (const item of catalog) {
    const key = item.grupo || 'Otros';
    const arr = buckets.get(key) ?? [];
    arr.push(item);
    buckets.set(key, arr);
  }
  const selected: CompactCatalogItem[] = [];
  const list = Array.from(buckets.values());
  let round = 0;
  while (selected.length < maxLines) {
    let added = false;
    for (const bucket of list) {
      if (round < bucket.length) {
        selected.push(bucket[round]);
        added = true;
        if (selected.length >= maxLines) break;
      }
    }
    if (!added) break;
    round += 1;
  }
  return selected;
}

function resolveCatalogMatchClient(
  candidate: {
    speciesId?: string;
    nombreCientifico?: string;
    nombreComun?: string;
  },
  catalog: CompactCatalogItem[],
): CompactCatalogItem | null {
  if (candidate.speciesId) {
    const exactId = catalog.find((c) => c.id === candidate.speciesId?.trim());
    if (exactId) return exactId;
  }
  const normSci = candidate.nombreCientifico
    ? normalizeLookup(candidate.nombreCientifico)
    : '';
  if (normSci) {
    const exactSci = catalog.find(
      (c) => normalizeLookup(c.nombreCientifico) === normSci,
    );
    if (exactSci) return exactSci;
    const binomial = normSci.split(' ').slice(0, 2).join(' ');
    if (binomial.includes(' ')) {
      const binomialMatch = catalog.find(
        (c) =>
          normalizeLookup(c.nombreCientifico)
            .split(' ')
            .slice(0, 2)
            .join(' ') === binomial,
      );
      if (binomialMatch) return binomialMatch;
    }
  }
  const normCom = candidate.nombreComun
    ? normalizeLookup(candidate.nombreComun)
    : '';
  if (normCom) {
    const exactCom = catalog.find(
      (c) => normalizeLookup(c.nombreComun) === normCom,
    );
    if (exactCom) return exactCom;
  }
  return null;
}

/**
 * Fallback exclusively for static-only hosting (e.g. Firebase Hosting / Netlify / Vercel static)
 * where `/api/ai/identify-species` returns 404 AND the deployer explicitly configured
 * `VITE_GEMINI_API_KEY` in their static build environment.
 * Note: server `GEMINI_API_KEY` is never exposed to the browser bundle.
 */
async function fallbackStaticGeminiRestIdentify(params: {
  apiKey: string;
  imageDataUrl: string;
  catalog: CompactCatalogItem[];
  scope: 'cbls' | 'externo';
  explicitTaxonFilter?: string;
  regionHint?: string;
  tipoEvidencia?: TipoEvidenciaAvistamiento;
  elevationM?: number;
  signal: AbortSignal;
}): Promise<AiIdentifyResponse> {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(
    params.imageDataUrl.trim(),
  );
  if (!match) {
    return {
      ok: false,
      error: 'Formato de imagen no válido. Adjunta una foto JPG, PNG o WebP.',
    };
  }
  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const base64Data = match[2].replace(/\s+/g, '');

  const promptCatalog = buildBalancedPromptCatalogSlice(params.catalog);
  const catalogText = promptCatalog
    .map((sp) => `${sp.id}|${sp.nombreCientifico}|${sp.nombreComun}|${sp.grupo}`)
    .join('\n');

  const contextLines = [
    `Ámbito: ${
      params.scope === 'cbls'
        ? 'Corredor Biológico Los Santos (CBLS, Cordillera de Talamanca, Costa Rica)'
        : 'Costa Rica (Nacional / Otros sitios)'
    }`,
    params.regionHint ? `Región/sitio: ${params.regionHint}` : null,
    params.explicitTaxonFilter ? `Grupo filtrado: ${params.explicitTaxonFilter}` : null,
    params.tipoEvidencia ? `Evidencia: ${params.tipoEvidencia}` : null,
    typeof params.elevationM === 'number' && Number.isFinite(params.elevationM)
      ? `Altitud aprox.: ${Math.round(params.elevationM)} m s.n.m.`
      : null,
  ]
    .filter(Boolean)
    .join('\n');

  const promptText = `Identifica la especie de Costa Rica en esta foto y devuelve hasta 3 candidatos probables en JSON estricto.

CONTEXTO:
${contextLines}

REGLAS:
1. Ordena de mayor a menor probabilidad (1 a 3 candidatos). Si la foto está borrosa o no muestra fauna/flora/hongos, usa confianza "Baja" y explica en notaGeneral.
2. Si coincide con el CATÁLOGO COMPACTO abajo, devuelve su "speciesId" exacto. Si no aparece en el extracto, devuelve su "nombreCientifico" binomial exacto y "nombreComun" con speciesId "".
3. "rasgoClave": 1 frase breve (máx. 130 caracteres) con el rasgo diagnóstico visible.
4. "alertaConfusion": 1 frase breve (máx. 130 caracteres) de posible confusión con especie similar de Costa Rica, o "".
5. Nunca afirmes validación definitiva: es una sugerencia orientativa para Curaduría.

CATÁLOGO COMPACTO (id|nombreCientifico|nombreComun|grupo):
${catalogText || '(Catálogo vacío)'}`;

  const modelsToTry = [
    'gemini-3.5-flash-lite',
    'gemini-4-hydrogen',
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
  ];

  const responseSchema = {
    type: 'OBJECT',
    properties: {
      sugerencias: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            speciesId: { type: 'STRING' },
            nombreComun: { type: 'STRING' },
            nombreCientifico: { type: 'STRING' },
            confianza: { type: 'STRING', enum: ['Alta', 'Media', 'Baja'] },
            rasgoClave: { type: 'STRING' },
            alertaConfusion: { type: 'STRING' },
          },
          required: [
            'speciesId',
            'nombreComun',
            'nombreCientifico',
            'confianza',
            'rasgoClave',
            'alertaConfusion',
          ],
        },
      },
      notaGeneral: { type: 'STRING' },
    },
    required: ['sugerencias'],
  };

  let lastStatus = 0;

  for (const model of modelsToTry) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model,
    )}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text: 'Eres un taxónomo experto en biodiversidad de Costa Rica y el Corredor Biológico Los Santos (CBLS). Respondes en español en JSON estricto.',
            },
          ],
        },
        contents: [
          {
            role: 'user',
            parts: [
              { inlineData: { mimeType, data: base64Data } },
              { text: promptText },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema,
        },
      }),
      signal: params.signal,
    });

    lastStatus = res.status;
    if (res.status === 404 || res.status === 429 || res.status >= 500) {
      continue;
    }
    if (!res.ok) {
      return {
        ok: false,
        error:
          res.status === 401 || res.status === 403
            ? 'La clave de IA configurada no tiene permisos válidos. Puedes guardar el registro como borrador o elegir la especie manualmente.'
            : `El servicio de Gemini respondió con error (${res.status}). Pulsa «Reintentar» o guarda el registro como borrador.`,
      };
    }

    const payload = (await res.json().catch(() => null)) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    } | null;
    const rawText =
      payload?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || '';
    if (!rawText) continue;

    try {
      const parsed = JSON.parse(rawText) as {
        sugerencias?: Array<{
          speciesId?: string;
          nombreComun?: string;
          nombreCientifico?: string;
          confianza?: string;
          rasgoClave?: string;
          alertaConfusion?: string;
        }>;
        notaGeneral?: string;
      };
      const seen = new Set<string>();
      const sugerencias: AiSpeciesSuggestionItem[] = [];
      for (const item of Array.isArray(parsed.sugerencias) ? parsed.sugerencias : []) {
        if (sugerencias.length >= 3) break;
        const matched = resolveCatalogMatchClient(item, params.catalog);
        const nombreComun = (matched?.nombreComun || item.nombreComun || '').trim().slice(0, 140);
        const nombreCientifico = (
          matched?.nombreCientifico ||
          item.nombreCientifico ||
          ''
        )
          .trim()
          .slice(0, 160);
        if (!nombreComun && !nombreCientifico) continue;
        const key = matched?.id || normalizeLookup(nombreCientifico || nombreComun);
        if (seen.has(key)) continue;
        seen.add(key);
        sugerencias.push({
          speciesId: matched?.id ?? '',
          nombreComun: nombreComun || nombreCientifico,
          nombreCientifico: nombreCientifico || nombreComun,
          confianza: normalizeConfidence(item.confianza),
          rasgoClave:
            (item.rasgoClave || '').trim().slice(0, 180) ||
            'Verifica rasgos diagnósticos y ubicación antes de confirmar.',
          alertaConfusion: (item.alertaConfusion || '').trim().slice(0, 180),
          enCatalogo: Boolean(matched),
        });
      }
      return {
        ok: true,
        sugerencias,
        notaGeneral:
          typeof parsed.notaGeneral === 'string' && parsed.notaGeneral.trim()
            ? parsed.notaGeneral.trim().slice(0, 220)
            : undefined,
      };
    } catch {
      continue;
    }
  }

  return {
    ok: false,
    error:
      lastStatus === 404
        ? 'No se encontró un modelo de Gemini disponible para la clave configurada. Puedes guardar el registro como borrador o elegir la especie manualmente.'
        : 'No se pudo obtener una sugerencia del servicio de IA en este momento. Pulsa «Reintentar» o guarda el registro como borrador.',
  };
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
    // 1. Primary path: server-side Express route using @google/genai + server GEMINI_API_KEY
    const envMeta = (import.meta as unknown as { env?: Record<string, string | undefined> })
      .env;
    const configuredApiBase = (envMeta?.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
    const endpointsToTry = [
      '/api/ai/identify-species',
      ...(configuredApiBase ? [`${configuredApiBase}/api/ai/identify-species`] : []),
    ];

    let lastResStatus = 0;
    let lastErrorText: string | undefined;

    for (const endpoint of endpointsToTry) {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: requestBody,
        signal: controller.signal,
      });

      lastResStatus = res.status;
      if (res.status === 404) {
        // Backend route not present on this origin (e.g. static hosting) — try next fallback
        continue;
      }

      const data = (await res.json().catch(() => ({}))) as AiIdentifyResponse;
      if (!res.ok) {
        lastErrorText =
          data.error ||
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

    // 2. Fallback for static-only hosts where `/api/*` returns 404 AND deployer explicitly
    // provided `VITE_GEMINI_API_KEY` (never populated from server `GEMINI_API_KEY`).
    const staticClientKey = (envMeta?.VITE_GEMINI_API_KEY || '').trim();
    if (lastResStatus === 404 && staticClientKey) {
      return await fallbackStaticGeminiRestIdentify({
        apiKey: staticClientKey,
        imageDataUrl: params.imageDataUrl,
        catalog,
        scope: params.scope,
        explicitTaxonFilter: hasExplicitGroup
          ? params.explicitTaxonFilter
          : undefined,
        regionHint: params.regionHint,
        tipoEvidencia: params.tipoEvidencia,
        elevationM: params.elevationM,
        signal: controller.signal,
      });
    }

    return {
      ok: false,
      error:
        lastResStatus === 404
          ? 'El servicio de IA no está activo en esta dirección estática (HTTP 404). Abre la versión actualizada con servidor activo o guarda tu registro como borrador para completarlo luego.'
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
        ? 'El análisis tardó más de lo esperado (red lenta o servidor ocupado). Pulsa «Reintentar» o guarda tu registro como borrador.'
        : 'No se pudo conectar con el servicio de IA. Verifica tu señal y pulsa «Reintentar», o guarda el registro como borrador.',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
