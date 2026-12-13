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
  catalog: CatalogCandidateInput[];
  scope: 'cbls' | 'externo';
  taxonHint?: string;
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
  enCatalogo: boolean;
}

export interface IdentifySpeciesResult {
  sugerencias: AiSpeciesSuggestion[];
  notaGeneral?: string;
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const MAX_BASE64_LENGTH = 3_200_000; // ~2.4 MB decoded image cap
const MAX_CATALOG_ITEMS = 850;

let cachedAiClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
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
    return { ok: false, error: 'Se requiere una fotografía para sugerir la especie.' };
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
      error: 'La imagen es demasiado pesada para análisis rápido. Intenta con una foto más compacta.',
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
    const commonName =
      typeof obj.commonName === 'string' ? obj.commonName.trim().slice(0, 140) : '';
    const scientificName =
      typeof obj.scientificName === 'string'
        ? obj.scientificName.trim().slice(0, 160)
        : '';
    const taxon =
      typeof obj.taxon === 'string' ? obj.taxon.trim().slice(0, 48) : 'Fauna';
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

export async function identifySpeciesFromPhoto(
  input: IdentifySpeciesRequestInput,
): Promise<IdentifySpeciesResult> {
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error(
      'El servicio de sugerencia con IA no está configurado en el servidor.',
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

  const catalog = sanitizeCatalogInput(input.catalog);

  // Prioritize catalog lines: matching taxon/region & active scope first
  const normTaxonHint = input.taxonHint ? normalizeLookup(input.taxonHint) : '';
  const normRegionHint = input.regionHint ? normalizeLookup(input.regionHint) : '';
  const prioritized = [...catalog].sort((a, b) => {
    const score = (sp: CatalogCandidateInput): number => {
      let s = 0;
      const isCbls =
        !sp.regionBiogeografica ||
        normalizeLookup(sp.regionBiogeografica).includes('cbls') ||
        normalizeLookup(sp.regionBiogeografica).includes('montano');
      if (input.scope === 'cbls' && isCbls) s += 4;
      if (normTaxonHint && normalizeLookup(sp.taxon) === normTaxonHint) s += 3;
      if (
        normRegionHint &&
        sp.regionBiogeografica &&
        normalizeLookup(sp.regionBiogeografica).includes(normRegionHint)
      ) {
        s += 2;
      }
      return s;
    };
    return score(b) - score(a);
  });

  const catalogText = prioritized
    .map(
      (sp) =>
        `${sp.id}|${sp.commonName}|${sp.scientificName}|${sp.taxon}${
          sp.regionBiogeografica ? `|${sp.regionBiogeografica}` : ''
        }`,
    )
    .join('\n');

  const contextLines = [
    `Ámbito activo del registro: ${
      input.scope === 'cbls'
        ? 'Corredor Biológico Los Santos (CBLS, Zona de los Santos, bosque montano/nuboso de Costa Rica)'
        : 'Otros sitios / Nacional Costa Rica'
    }`,
    input.regionHint ? `Región o sitio indicado: ${input.regionHint}` : null,
    input.taxonHint ? `Grupo taxonómico sugerido o seleccionado: ${input.taxonHint}` : null,
    input.tipoEvidencia ? `Tipo de evidencia: ${input.tipoEvidencia}` : null,
    typeof input.elevationM === 'number' && Number.isFinite(input.elevationM)
      ? `Altitud aproximada: ${Math.round(input.elevationM)} m s.n.m.`
      : null,
  ]
    .filter(Boolean)
    .join('\n');

  const promptText = `Analiza esta fotografía de campo de Costa Rica y sugiere hasta 3 especies candidatas probables comparando prioritariamente con el catálogo oficial proporcionado abajo.

CONTEXTO DEL AVISTAMIENTO:
${contextLines}

REGLAS ESTRICTAS:
1. Devuelve entre 1 y 3 candidatos ordenados del más probable al menos probable. Si la foto es muy borrosa, no muestra fauna/flora/hongos o no permite distinguir la especie, indícalo en notaGeneral y usa confianza "Baja".
2. Prioriza especies presentes en el CATÁLOGO CBLS listado abajo y devuelve su "speciesId" exacto junto con su "nombreComun" y "nombreCientifico". Solo si ninguna especie del catálogo coincide razonablemente, puedes proponer el candidato real de Costa Rica con speciesId "".
3. En "rasgoClave" escribe UNA frase breve y práctica en español (máximo 140 caracteres) con el rasgo diagnóstico visible o una precaución de confusión con especies similares.
4. Nunca afirmes validación definitiva: esta es una identificación previa orientativa para apoyo de campo y curaduría.

CATÁLOGO DISPONIBLE (id|nombreComun|nombreCientifico|grupo|región):
${catalogText || '(Catálogo vacío)'}`;

  const callModel = async () =>
    ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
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
          'Eres un taxónomo y naturalista de campo experto en biodiversidad de Costa Rica y del Corredor Biológico Los Santos (Cordillera de Talamanca). Respondes en español de forma concisa, honesta y cautelosa en formato JSON estricto.',
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
        responseMimeType: 'application/json',
        responseSchema: {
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
                      'ID exacto del catálogo si existe coincidencia, o cadena vacía si no está en el catálogo.',
                  },
                  nombreComun: {
                    type: Type.STRING,
                    description: 'Nombre común en español.',
                  },
                  nombreCientifico: {
                    type: Type.STRING,
                    description: 'Nombre científico binomial.',
                  },
                  confianza: {
                    type: Type.STRING,
                    enum: ['Alta', 'Media', 'Baja'],
                    description: 'Nivel de confianza visual: Alta, Media o Baja.',
                  },
                  rasgoClave: {
                    type: Type.STRING,
                    description:
                      'Frase breve con rasgo diagnóstico clave o precaución de confusión.',
                  },
                },
                required: [
                  'speciesId',
                  'nombreComun',
                  'nombreCientifico',
                  'confianza',
                  'rasgoClave',
                ],
              },
            },
            notaGeneral: {
              type: Type.STRING,
              description:
                'Nota breve opcional sobre calidad de la foto o precaución general.',
            },
          },
          required: ['sugerencias'],
        },
      },
    });

  let response;
  try {
    response = await callModel();
  } catch (firstErr: unknown) {
    const status =
      typeof firstErr === 'object' && firstErr !== null && 'status' in firstErr
        ? Number((firstErr as { status?: unknown }).status)
        : 0;
    if (status >= 500 || status === 0) {
      await new Promise((r) => setTimeout(r, 700));
      response = await callModel();
    } else {
      throw firstErr;
    }
  }

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    return {
      sugerencias: [],
      notaGeneral:
        'No se pudieron extraer candidatos de esta imagen. Puedes seleccionar la especie manualmente o guardar como "Por identificar".',
    };
  }

  let parsed: {
    sugerencias?: Array<{
      speciesId?: string;
      nombreComun?: string;
      nombreCientifico?: string;
      confianza?: string;
      rasgoClave?: string;
    }>;
    notaGeneral?: string;
  };
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      sugerencias: [],
      notaGeneral:
        'La respuesta del modelo no pudo interpretarse. Selecciona la especie manualmente.',
    };
  }

  const seenKeys = new Set<string>();
  const sugerencias: AiSpeciesSuggestion[] = [];
  for (const item of Array.isArray(parsed.sugerencias) ? parsed.sugerencias : []) {
    if (sugerencias.length >= 3) break;
    const matched = resolveCatalogMatch(item, catalog);
    const nombreComun = (
      matched?.commonName ||
      item.nombreComun ||
      ''
    )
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

    const dedupeKey = matched?.id || normalizeLookup(nombreCientifico || nombreComun);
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
      enCatalogo: Boolean(matched),
    });
  }

  const notaGeneral =
    typeof parsed.notaGeneral === 'string' && parsed.notaGeneral.trim()
      ? parsed.notaGeneral.trim().slice(0, 220)
      : undefined;

  return { sugerencias, notaGeneral };
}
