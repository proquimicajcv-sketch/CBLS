import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export type ConfianzaSugerenciaIA = 'Alta' | 'Media' | 'Baja';

export interface CatalogCandidateInput {
  id: string;
  commonName: string;
  scientificName: string;
  taxon: string;
  regionBiogeografica?: string;
}

export interface IdentifySpeciesRequestInput {
  imageDataUrl: string;
  catalog: Array<
    Partial<CatalogCandidateInput> & {
      nombreComun?: string;
      nombreCientifico?: string;
      grupo?: string;
    }
  >;
  scope: 'cbls' | 'externo';
  taxonHint?: string;
  explicitTaxonFilter?: string;
  regionHint?: string;
  tipoEvidencia?: string;
  elevationM?: number;
}

export interface AiSpeciesSuggestion {
  speciesId: string;
  nombreComun: string;
  nombreCientifico: string;
  confianza: ConfianzaSugerenciaIA;
  rasgoClave: string;
  alertaConfusion: string;
  enCatalogo: boolean;
}

export interface IdentifySpeciesResult {
  sugerencias: AiSpeciesSuggestion[];
  notaGeneral?: string;
  modeloUsado?: string;
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const MAX_BASE64_LENGTH = 3_200_000; // ~2.4 MB decoded image cap
const MAX_CATALOG_ITEMS = 950;
const MAX_PROMPT_CATALOG_LINES = 300;

let cachedAiClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

function resolveServerGeminiApiKey(): string {
  const candidates: Array<string | undefined> = [
    process.env.GEMINI_API_KEY,
    process.env.VITE_GEMINI_API_KEY,
    process.env.NEXT_PUBLIC_GEMINI_API_KEY,
    process.env.GOOGLE_GEMINI_API_KEY,
    process.env.GOOGLE_AI_API_KEY,
    process.env.GOOGLE_API_KEY,
    process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    process.env.GEMINI_KEY,
    process.env.API_KEY,
  ];
  for (const [k, v] of Object.entries(process.env)) {
    if (/GEMINI.*KEY/i.test(k) && typeof v === 'string') {
      candidates.push(v);
    }
  }
  for (const raw of candidates) {
    if (typeof raw !== 'string') continue;
    const cleaned = raw.trim().replace(/^['"]|['"]$/g, '').trim();
    if (cleaned && cleaned !== 'MY_GEMINI_API_KEY') return cleaned;
  }
  return '';
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = resolveServerGeminiApiKey();
  if (!apiKey) return null;
  if (!cachedAiClient || cachedApiKey !== apiKey) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedApiKey = apiKey;
  }
  return cachedAiClient;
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

export function parseAndValidateImageInput(raw: unknown): {
  ok: true;
  mimeType: string;
  base64Data: string;
} | {
  ok: false;
  error: string;
} {
  if (typeof raw !== 'string' || !raw.trim()) {
    return {
      ok: false,
      error: 'Se requiere una fotografía para sugerir la especie.',
    };
  }
  const trimmed = raw.trim();
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(
    trimmed,
  );
  if (!match) {
    return {
      ok: false,
      error: 'Formato de imagen no válido. Adjunta una foto JPG, PNG o WebP.',
    };
  }
  const rawMime = match[1].toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(rawMime)) {
    return {
      ok: false,
      error: 'Tipo de imagen no compatible. Usa JPG, PNG o WebP.',
    };
  }
  const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  const base64Data = match[2].replace(/\s+/g, '');
  if (base64Data.length < 64) {
    return { ok: false, error: 'La fotografía está vacía o dañada.' };
  }
  if (base64Data.length > MAX_BASE64_LENGTH) {
    return {
      ok: false,
      error:
        'La imagen es demasiado pesada para análisis rápido. Intenta con una foto más compacta.',
    };
  }
  return { ok: true, mimeType, base64Data };
}

export function sanitizeCatalogInput(raw: unknown): CatalogCandidateInput[] {
  if (!Array.isArray(raw)) return [];
  const out: CatalogCandidateInput[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id.trim().slice(0, 128) : '';
    const rawCommon =
      typeof obj.nombreComun === 'string'
        ? obj.nombreComun
        : typeof obj.commonName === 'string'
          ? obj.commonName
          : '';
    const rawScientific =
      typeof obj.nombreCientifico === 'string'
        ? obj.nombreCientifico
        : typeof obj.scientificName === 'string'
          ? obj.scientificName
          : '';
    const rawTaxon =
      typeof obj.grupo === 'string'
        ? obj.grupo
        : typeof obj.taxon === 'string'
          ? obj.taxon
          : 'Fauna';
    const commonName = rawCommon.trim().slice(0, 140);
    const scientificName = rawScientific.trim().slice(0, 160);
    const taxon = rawTaxon.trim().slice(0, 48) || 'Fauna';
    const regionBiogeografica =
      typeof obj.regionBiogeografica === 'string'
        ? obj.regionBiogeografica.trim().slice(0, 80)
        : undefined;
    if (!id || !scientificName || !commonName) continue;
    out.push({ id, commonName, scientificName, taxon, regionBiogeografica });
    if (out.length >= MAX_CATALOG_ITEMS) break;
  }
  return out;
}

function normalizeConfidence(raw: unknown): ConfianzaSugerenciaIA {
  if (typeof raw !== 'string') return 'Baja';
  const norm = normalizeLookup(raw);
  if (norm === 'alta' || norm === 'high') return 'Alta';
  if (norm === 'media' || norm === 'medium') return 'Media';
  return 'Baja';
}

function resolveCatalogMatch(
  candidate: {
    speciesId?: string;
    nombreCientifico?: string;
    nombreComun?: string;
  },
  catalog: CatalogCandidateInput[],
): CatalogCandidateInput | null {
  const byId = new Map(catalog.map((c) => [c.id, c]));
  if (candidate.speciesId && byId.has(candidate.speciesId.trim())) {
    return byId.get(candidate.speciesId.trim()) ?? null;
  }

  const normSci = candidate.nombreCientifico
    ? normalizeLookup(candidate.nombreCientifico)
    : '';
  if (normSci) {
    const exactSci = catalog.find(
      (c) => normalizeLookup(c.scientificName) === normSci,
    );
    if (exactSci) return exactSci;

    // Fallback binomial match (genus + epithet) ignoring subspecies/parentheses
    const binomial = normSci.split(' ').slice(0, 2).join(' ');
    if (binomial.includes(' ')) {
      const binomialMatch = catalog.find((c) => {
        const cBinomial = normalizeLookup(c.scientificName)
          .split(' ')
          .slice(0, 2)
          .join(' ');
        return cBinomial === binomial;
      });
      if (binomialMatch) return binomialMatch;
    }
  }

  const normCommon = candidate.nombreComun
    ? normalizeLookup(candidate.nombreComun)
    : '';
  if (normCommon) {
    const exactCommon = catalog.find(
      (c) => normalizeLookup(c.commonName) === normCommon,
    );
    if (exactCommon) return exactCommon;
  }

  return null;
}

/**
 * Selects a compact, fast prompt catalog slice while preserving balanced coverage
 * across all taxonomic groups when no explicit group filter is chosen.
 * Full catalog matching still happens post-response via `resolveCatalogMatch`.
 */
function buildCompactPromptCatalog(
  fullCatalog: CatalogCandidateInput[],
  options: {
    scope: 'cbls' | 'externo';
    explicitTaxonFilter?: string;
    taxonHint?: string;
    regionHint?: string;
  },
): CatalogCandidateInput[] {
  if (fullCatalog.length === 0) return [];

  const normExplicit = options.explicitTaxonFilter
    ? normalizeLookup(options.explicitTaxonFilter)
    : '';
  const normHint = options.taxonHint ? normalizeLookup(options.taxonHint) : '';
  const normRegion = options.regionHint
    ? normalizeLookup(options.regionHint)
    : '';

  const scoreItem = (sp: CatalogCandidateInput): number => {
    let s = 0;
    const normReg = sp.regionBiogeografica
      ? normalizeLookup(sp.regionBiogeografica)
      : '';
    const isCbls =
      !normReg || normReg.includes('cbls') || normReg.includes('montano');
    if (options.scope === 'cbls' && isCbls) s += 4;
    if (normHint && normalizeLookup(sp.taxon) === normHint) s += 2;
    if (normRegion && normReg && normReg.includes(normRegion)) s += 2;
    return s;
  };

  if (normExplicit && normExplicit !== 'todos') {
    const filtered = fullCatalog.filter(
      (sp) => normalizeLookup(sp.taxon) === normExplicit,
    );
    if (filtered.length > 0) {
      return [...filtered]
        .sort((a, b) => scoreItem(b) - scoreItem(a))
        .slice(0, MAX_PROMPT_CATALOG_LINES);
    }
  }

  if (fullCatalog.length <= MAX_PROMPT_CATALOG_LINES) {
    return [...fullCatalog].sort((a, b) => scoreItem(b) - scoreItem(a));
  }

  // Group-balanced round-robin selection so every taxonomic group (Aves, Anfibios,
  // Reptiles, Mamíferos, Insectos, Arácnidos, Moluscos, Plantas, Hongos, etc.)
  // stays well-represented without bloating the prompt tokens.
  const buckets = new Map<string, CatalogCandidateInput[]>();
  const sortedAll = [...fullCatalog].sort((a, b) => scoreItem(b) - scoreItem(a));
  for (const sp of sortedAll) {
    const key = sp.taxon || 'Otros';
    const arr = buckets.get(key) ?? [];
    arr.push(sp);
    buckets.set(key, arr);
  }

  const selected: CatalogCandidateInput[] = [];
  const bucketList = Array.from(buckets.values());
  let round = 0;
  while (selected.length < MAX_PROMPT_CATALOG_LINES) {
    let addedInRound = false;
    for (const bucket of bucketList) {
      if (round < bucket.length) {
        selected.push(bucket[round]);
        addedInRound = true;
        if (selected.length >= MAX_PROMPT_CATALOG_LINES) break;
      }
    }
    if (!addedInRound) break;
    round += 1;
  }

  return selected;
}

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    sugerencias: {
      type: Type.ARRAY,
      description: 'Hasta 3 especies candidatas ordenadas por probabilidad.',
      items: {
        type: Type.OBJECT,
        properties: {
          speciesId: {
            type: Type.STRING,
            description:
              'ID exacto del catálogo compacto si coincide, o cadena vacía "" si la especie no está en ese extracto.',
          },
          nombreComun: {
            type: Type.STRING,
            description: 'Nombre común en español.',
          },
          nombreCientifico: {
            type: Type.STRING,
            description: 'Nombre científico binomial exacto.',
          },
          confianza: {
            type: Type.STRING,
            enum: ['Alta', 'Media', 'Baja'],
            description: 'Nivel de confianza visual: Alta, Media o Baja.',
          },
          rasgoClave: {
            type: Type.STRING,
            description:
              'Frase breve y concreta en español (máx. 130 caracteres) con el rasgo diagnóstico visible.',
          },
          alertaConfusion: {
            type: Type.STRING,
            description:
              'Precaución breve de confusión con especies parecidas en Costa Rica (máx. 130 caracteres) o cadena vacía si no aplica.',
          },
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
    notaGeneral: {
      type: Type.STRING,
      description:
        'Nota breve opcional sobre calidad de la foto o si se requiere mejor ángulo para curaduría.',
    },
  },
  required: ['sugerencias'],
};

interface RawParsedSuggestions {
  sugerencias?: Array<{
    speciesId?: string;
    nombreComun?: string;
    nombreCientifico?: string;
    confianza?: string;
    rasgoClave?: string;
    alertaConfusion?: string;
  }>;
  notaGeneral?: string;
}

export async function identifySpeciesFromPhoto(
  input: IdentifySpeciesRequestInput,
): Promise<IdentifySpeciesResult> {
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error(
      'Falta configurar la clave de Gemini en el servidor. En AI Studio revísala en Settings > Secrets; en Vercel agrégala en Project Settings > Environment Variables como GEMINI_API_KEY (o VITE_GEMINI_API_KEY) y vuelve a desplegar. Puedes guardar tu registro como borrador mientras tanto.',
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }

  const parsedImage = parseAndValidateImageInput(input.imageDataUrl);
  if (!parsedImage.ok) {
    const err = new Error(parsedImage.error) as Error & { statusCode?: number };
    err.statusCode = 400;
    throw err;
  }

  const fullCatalog = sanitizeCatalogInput(input.catalog);
  const promptCatalog = buildCompactPromptCatalog(fullCatalog, {
    scope: input.scope,
    explicitTaxonFilter: input.explicitTaxonFilter,
    taxonHint: input.taxonHint,
    regionHint: input.regionHint,
  });

  const catalogText = promptCatalog
    .map((sp) => `${sp.id}|${sp.scientificName}|${sp.commonName}|${sp.taxon}`)
    .join('\n');

  const contextLines = [
    `Ámbito: ${
      input.scope === 'cbls'
        ? 'Corredor Biológico Los Santos (CBLS, Cordillera de Talamanca, Costa Rica)'
        : 'Costa Rica (Nacional / Otros sitios)'
    }`,
    input.regionHint ? `Región/sitio: ${input.regionHint}` : null,
    input.explicitTaxonFilter
      ? `Grupo filtrado por el usuario: ${input.explicitTaxonFilter}`
      : null,
    input.tipoEvidencia ? `Evidencia: ${input.tipoEvidencia}` : null,
    typeof input.elevationM === 'number' && Number.isFinite(input.elevationM)
      ? `Altitud aprox.: ${Math.round(input.elevationM)} m s.n.m.`
      : null,
  ]
    .filter(Boolean)
    .join('\n');

  const promptText = `Identifica la especie de Costa Rica en esta foto y devuelve hasta 3 candidatos probables en JSON estricto.

CONTEXTO:
${contextLines}

REGLAS:
1. Ordena de mayor a menor probabilidad (1 a 3 candidatos). Si la imagen está borrosa, lejana o no muestra fauna/flora/hongos, usa confianza "Baja" y explica brevemente en notaGeneral.
2. Si coincide con el CATÁLOGO COMPACTO abajo, devuelve su "speciesId" exacto. Si la especie real de Costa Rica no aparece en este extracto, devuelve igual su "nombreCientifico" binomial exacto y "nombreComun" en español con speciesId "" (el servidor buscará también en el catálogo completo).
3. "rasgoClave": 1 frase breve (máx. 130 caracteres) con el rasgo diagnóstico visible en la foto.
4. "alertaConfusion": 1 frase breve (máx. 130 caracteres) indicando con qué especie similar de Costa Rica podría confundirse y qué revisar, o "" si es inconfundible.
5. Nunca afirmes validación definitiva: es una guía previa para revisión de Curaduría.

CATÁLOGO COMPACTO (id|nombreCientifico|nombreComun|grupo):
${catalogText || '(Catálogo vacío)'}`;

  const invokeModel = async (
    modelName: string,
    thinkingLevel?: ThinkingLevel,
  ) =>
    ai.models.generateContent({
      model: modelName,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: parsedImage.mimeType,
              data: parsedImage.base64Data,
            },
          },
          { text: promptText },
        ],
      },
      config: {
        systemInstruction:
          'Eres un taxónomo y naturalista experto en biodiversidad de Costa Rica y la Cordillera de Talamanca (CBLS). Respondes en español de forma concisa, precisa y cautelosa en JSON estricto.',
        ...(thinkingLevel
          ? {
              thinkingConfig: {
                thinkingLevel,
              },
            }
          : {}),
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      },
    });

  // Active verified Gemini models first (confirmed 200 OK on AI Studio keys),
  // with automatic 404/5xx fallback to secondary regional models if needed.
  const modelAttempts: Array<{ model: string; thinking?: ThinkingLevel }> = [
    { model: 'gemini-3.5-flash-lite', thinking: ThinkingLevel.MINIMAL },
    { model: 'gemini-4-hydrogen', thinking: ThinkingLevel.LOW },
    { model: 'gemini-2.5-flash' },
    { model: 'gemini-2.5-flash-lite' },
  ];

  let parsed: RawParsedSuggestions | null = null;
  let usedModel = modelAttempts[0].model;
  let lastError: unknown = null;

  for (const attempt of modelAttempts) {
    try {
      const response = await invokeModel(attempt.model, attempt.thinking);
      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        lastError = new Error(`Respuesta vacía del modelo ${attempt.model}.`);
        continue;
      }
      parsed = JSON.parse(rawText) as RawParsedSuggestions;
      usedModel = attempt.model;
      break;
    } catch (err: unknown) {
      lastError = err;
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
            ? String((err as { message?: unknown }).message)
            : '';
      const isInvalidKey =
        status === 401 ||
        status === 403 ||
        /API_KEY_INVALID|API key not valid/i.test(msg);
      // Do not retry on invalid/unauthorized API key;
      // DO automatically fall back across models on 400 (unsupported model/config), 404, 429, 5xx, or network errors.
      if (isInvalidKey) {
        throw err;
      }
    }
  }

  if (!parsed) {
    if (lastError) {
      throw lastError;
    }
    return {
      sugerencias: [],
      notaGeneral:
        'No se pudieron extraer candidatos de esta imagen. Puedes seleccionar la especie manualmente o guardar como "Por identificar".',
    };
  }

  const seenKeys = new Set<string>();
  const sugerencias: AiSpeciesSuggestion[] = [];
  for (const item of Array.isArray(parsed.sugerencias) ? parsed.sugerencias : []) {
    if (sugerencias.length >= 3) break;
    // Match against the FULL catalog (700+ species), not only the compact prompt slice
    const matched = resolveCatalogMatch(item, fullCatalog);
    const nombreComun = (matched?.commonName || item.nombreComun || '')
      .trim()
      .slice(0, 140);
    const nombreCientifico = (
      matched?.scientificName ||
      item.nombreCientifico ||
      ''
    )
      .trim()
      .slice(0, 160);
    if (!nombreComun && !nombreCientifico) continue;

    const dedupeKey =
      matched?.id || normalizeLookup(nombreCientifico || nombreComun);
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    sugerencias.push({
      speciesId: matched?.id ?? '',
      nombreComun: nombreComun || nombreCientifico,
      nombreCientifico: nombreCientifico || nombreComun,
      confianza: normalizeConfidence(item.confianza),
      rasgoClave:
        (typeof item.rasgoClave === 'string' ? item.rasgoClave.trim() : '').slice(
          0,
          180,
        ) || 'Verifica rasgos diagnósticos y ubicación antes de confirmar.',
      alertaConfusion: (
        typeof item.alertaConfusion === 'string'
          ? item.alertaConfusion.trim()
          : ''
      ).slice(0, 180),
      enCatalogo: Boolean(matched),
    });
  }

  const notaGeneral =
    typeof parsed.notaGeneral === 'string' && parsed.notaGeneral.trim()
      ? parsed.notaGeneral.trim().slice(0, 220)
      : undefined;

  return { sugerencias, notaGeneral, modeloUsado: usedModel };
}

export function normalizeIdentifyRequestBody(
  rawBody: unknown,
  fallbackCatalog: IdentifySpeciesRequestInput['catalog'] = [],
): IdentifySpeciesRequestInput {
  const body =
    rawBody && typeof rawBody === 'object'
      ? (rawBody as Record<string, unknown>)
      : {};

  const imageDataUrl =
    typeof body.imageDataUrl === 'string' ? body.imageDataUrl : '';
  const scope = body.scope === 'externo' ? 'externo' : 'cbls';
  const explicitTaxonFilter =
    typeof body.explicitTaxonFilter === 'string'
      ? body.explicitTaxonFilter.trim().slice(0, 64)
      : undefined;
  const taxonHint =
    typeof body.taxonHint === 'string'
      ? body.taxonHint.trim().slice(0, 64)
      : undefined;
  const regionHint =
    typeof body.regionHint === 'string'
      ? body.regionHint.trim().slice(0, 120)
      : undefined;
  const tipoEvidencia =
    typeof body.tipoEvidencia === 'string'
      ? body.tipoEvidencia.trim().slice(0, 64)
      : undefined;
  const elevationM =
    typeof body.elevationM === 'number' &&
    Number.isFinite(body.elevationM) &&
    body.elevationM >= 0 &&
    body.elevationM <= 6000
      ? Math.round(body.elevationM)
      : undefined;

  const catalog = Array.isArray(body.catalog)
    ? (body.catalog as IdentifySpeciesRequestInput['catalog'])
    : fallbackCatalog;

  return {
    imageDataUrl,
    catalog,
    scope,
    explicitTaxonFilter,
    taxonHint,
    regionHint,
    tipoEvidencia,
    elevationM,
  };
}

export function mapIdentifyErrorToHttp(err: unknown): {
  status: number;
  error: string;
} {
  const e = err as { status?: number; statusCode?: number; message?: string };
  const code = e?.statusCode || e?.status || 500;

  if (code === 400) {
    const rawMsg = typeof e?.message === 'string' ? e.message.trim() : '';
    if (/API_KEY_INVALID|API key not valid/i.test(rawMsg)) {
      return {
        status: 503,
        error:
          'La clave GEMINI_API_KEY configurada en el servidor no es válida. Revísala en Settings > Secrets (AI Studio) o en Environment Variables (Vercel) y guarda tu registro como borrador mientras tanto.',
      };
    }
    return {
      status: 400,
      error:
        rawMsg && !rawMsg.startsWith('{')
          ? rawMsg
          : 'No se pudo procesar la fotografía (formato no compatible o imagen dañada). Toma o adjunta una foto JPG/PNG e intenta nuevamente.',
    };
  }
  if (code === 401 || code === 403) {
    return {
      status: 503,
      error:
        'No se pudo autorizar el servicio de IA. Revisa la variable GEMINI_API_KEY en la configuración del servidor (Settings > Secrets) o guarda el registro como borrador.',
    };
  }
  if (code === 404) {
    return {
      status: 503,
      error:
        'Ninguno de los modelos multimodales configurados respondió para esta clave de API. Revisa GEMINI_API_KEY en el servidor o guarda el registro como borrador.',
    };
  }
  if (code === 429) {
    return {
      status: 429,
      error:
        'Límite temporal de consultas de IA alcanzado. Puedes elegir la especie manualmente sin perder tu registro.',
    };
  }
  if (code === 503) {
    return {
      status: 503,
      error:
        e?.message ||
        'El servicio de sugerencia con IA no está disponible ahora. Puedes continuar manualmente o guardar como borrador.',
    };
  }
  return {
    status: 502,
    error:
      'No se pudo completar la identificación previa por foto. Puedes continuar y guardar tu avistamiento normalmente.',
  };
}

