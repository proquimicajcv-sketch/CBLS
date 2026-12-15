import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

interface VercelLikeRequest extends IncomingMessage {
  body?: unknown;
  method?: string;
}

interface VercelLikeResponse extends ServerResponse {
  status?: (code: number) => VercelLikeResponse;
  json?: (payload: unknown) => void;
}

interface CompactCatalogItem {
  id: string;
  commonName: string;
  scientificName: string;
  taxon: string;
  region: string;
}

interface ResolvedKeyInfo {
  apiKey: string;
  source: string | null;
  isPlaceholder: boolean;
}

const ENV_KEY_PRIORITY = [
  'GEMINI_API_KEY',
  'VITE_GEMINI_API_KEY',
  'GOOGLE_API_KEY',
  'GOOGLE_GENERATIVE_AI_API_KEY',
  'NEXT_PUBLIC_GEMINI_API_KEY',
  'API_KEY',
] as const;

const PLACEHOLDER_VALUES = new Set([
  'MY_GEMINI_API_KEY',
  'YOUR_GEMINI_API_KEY',
  'YOUR_API_KEY',
  'TU_CLAVE_AQUI',
  'REPLACE_ME',
]);

function cleanEnvValue(raw: string | undefined): string {
  if (!raw) return '';
  return raw.trim().replace(/^["']+|["']+$/g, '').trim();
}

function resolveServerGeminiApiKey(): ResolvedKeyInfo {
  let placeholderMatch: ResolvedKeyInfo | null = null;

  // 1. Direct lookup in exact priority order
  for (const envName of ENV_KEY_PRIORITY) {
    const cleaned = cleanEnvValue(process.env[envName]);
    if (!cleaned) continue;
    if (PLACEHOLDER_VALUES.has(cleaned.toUpperCase())) {
      if (!placeholderMatch) {
        placeholderMatch = { apiKey: '', source: envName, isPlaceholder: true };
      }
      continue;
    }
    return { apiKey: cleaned, source: envName, isPlaceholder: false };
  }

  // 2. Resilient fallback scan for accidental whitespace or casing differences in Vercel UI
  const prioritySet = new Set<string>(ENV_KEY_PRIORITY);
  for (const [rawKey, rawVal] of Object.entries(process.env)) {
    const normKey = rawKey.trim().toUpperCase();
    if (!prioritySet.has(normKey)) continue;
    const cleaned = cleanEnvValue(rawVal);
    if (!cleaned) continue;
    if (PLACEHOLDER_VALUES.has(cleaned.toUpperCase())) {
      if (!placeholderMatch) {
        placeholderMatch = { apiKey: '', source: rawKey.trim(), isPlaceholder: true };
      }
      continue;
    }
    return { apiKey: cleaned, source: rawKey.trim(), isPlaceholder: false };
  }

  if (placeholderMatch) {
    return placeholderMatch;
  }
  return { apiKey: '', source: null, isPlaceholder: false };
}

function sanitizeErrorDetail(raw: string, apiKey: string): string {
  let msg = raw || '';
  if (apiKey) {
    msg = msg.split(apiKey).join('[REDACTED]');
  }
  msg = msg.replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED]');
  return msg.replace(/\s+/g, ' ').trim().slice(0, 260);
}

let cachedClient: { key: string; client: GoogleGenAI } | null = null;

function getGeminiClient(apiKey: string): GoogleGenAI {
  if (cachedClient && cachedClient.key === apiKey) {
    return cachedClient.client;
  }
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
      timeout: 18000,
    },
  });
  cachedClient = { key: apiKey, client };
  return client;
}

function sendJson(
  res: VercelLikeResponse,
  statusCode: number,
  payload: Record<string, unknown>,
): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (typeof res.status === 'function') {
    const nextRes = res.status(statusCode);
    if (typeof nextRes.json === 'function') {
      nextRes.json(payload);
      return;
    }
  }
  res.statusCode = statusCode;
  res.end(JSON.stringify(payload));
}

async function readRequestBody(req: VercelLikeRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export default async function handler(
  req: VercelLikeRequest,
  res: VercelLikeResponse,
): Promise<void> {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const keyInfo = resolveServerGeminiApiKey();

  if (req.method === 'GET') {
    sendJson(res, 200, {
      ok: true,
      configured: Boolean(keyInfo.apiKey),
      keySource: keyInfo.source,
      isPlaceholder: keyInfo.isPlaceholder,
      runtime: process.env.VERCEL ? 'vercel' : 'node',
      vercelEnv: process.env.VERCEL_ENV || null,
    });
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, {
      error: 'Método no permitido. Utiliza POST para solicitar la sugerencia.',
    });
    return;
  }

  if (!keyInfo.apiKey) {
    const envLabel = process.env.VERCEL_ENV
      ? `entorno "${process.env.VERCEL_ENV}"`
      : 'este entorno';
    sendJson(res, 503, {
      error: keyInfo.isPlaceholder
        ? `La variable ${keyInfo.source || 'GEMINI_API_KEY'} contiene un valor de ejemplo. Reemplázala con tu clave real de Gemini en Vercel y vuelve a desplegar.`
        : `No se detectó GEMINI_API_KEY (ni VITE_GEMINI_API_KEY / GOOGLE_API_KEY) en ${envLabel} del servidor. Verifica en Vercel que esté habilitada para Production/Preview y ejecuta Redeploy sin caché.`,
      diagnostic: {
        configured: false,
        keySource: keyInfo.source,
        isPlaceholder: keyInfo.isPlaceholder,
        runtime: process.env.VERCEL ? 'vercel' : 'node',
        vercelEnv: process.env.VERCEL_ENV || null,
      },
    });
    return;
  }

  try {
    const body = await readRequestBody(req);
    const rawBase64 =
      typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const cleanedBase64 = rawBase64.includes(',')
      ? rawBase64.slice(rawBase64.indexOf(',') + 1).trim()
      : rawBase64;

    if (cleanedBase64.length < 100) {
      sendJson(res, 400, {
        error: 'Adjunta una fotografía válida antes de solicitar la sugerencia.',
      });
      return;
    }

    if (cleanedBase64.length > 4_000_000) {
      sendJson(res, 413, {
        error:
          'La fotografía supera el límite permitido para análisis rápido. Intenta con una foto más ligera.',
      });
      return;
    }

    const allowedMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    const requestedMime =
      typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
    const mimeType = allowedMimeTypes.has(requestedMime)
      ? requestedMime
      : 'image/jpeg';

    const rawCatalog = Array.isArray(body.catalog) ? body.catalog : [];
    const catalog: CompactCatalogItem[] = [];
    for (const item of rawCatalog.slice(0, 1200)) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const id = typeof rec.id === 'string' ? rec.id.trim() : '';
      const commonName =
        typeof rec.commonName === 'string' ? rec.commonName.trim() : '';
      const scientificName =
        typeof rec.scientificName === 'string' ? rec.scientificName.trim() : '';
      if (!id || !commonName || !scientificName) continue;
      catalog.push({
        id,
        commonName,
        scientificName,
        taxon: typeof rec.taxon === 'string' ? rec.taxon.trim() : '',
        region: typeof rec.region === 'string' ? rec.region.trim() : '',
      });
    }

    if (catalog.length === 0) {
      sendJson(res, 400, {
        error: 'El catálogo de especies está vacío; no hay fichas para comparar.',
      });
      return;
    }

    const ambito = body.ambito === 'externo' ? 'externo' : 'cbls';
    const regionHint =
      typeof body.regionHint === 'string' ? body.regionHint.trim() : '';
    const taxonHint =
      typeof body.taxonHint === 'string' ? body.taxonHint.trim() : '';
    const elevationM =
      typeof body.elevationM === 'number' && Number.isFinite(body.elevationM)
        ? Math.round(body.elevationM)
        : null;

    const normalizeText = (v: string) =>
      v
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

    const taxonHintNorm = normalizeText(taxonHint);
    const regionHintNorm = normalizeText(regionHint);

    const prioritizedCatalog = [...catalog].sort((a, b) => {
      const score = (sp: CompactCatalogItem) => {
        let s = 0;
        if (taxonHintNorm && normalizeText(sp.taxon) === taxonHintNorm) {
          s += 4;
        }
        const regNorm = normalizeText(sp.region);
        if (ambito === 'cbls') {
          if (regNorm.includes('cbls') || regNorm.includes('montan')) s += 2;
        } else if (regionHintNorm && regNorm.includes(regionHintNorm)) {
          s += 2;
        }
        return s;
      };
      const diff = score(b) - score(a);
      if (diff !== 0) return diff;
      return a.commonName.localeCompare(b.commonName, 'es');
    });

    const catalogLines = prioritizedCatalog
      .map((sp) => {
        const isCblsReg =
          ambito === 'cbls' &&
          (normalizeText(sp.region).includes('cbls') ||
            normalizeText(sp.region).includes('montan'));
        return isCblsReg
          ? `${sp.id}|${sp.commonName}|${sp.scientificName}|CBLS`
          : `${sp.id}|${sp.commonName}|${sp.scientificName}`;
      })
      .join('\n');

    const contextParts: string[] = [
      ambito === 'cbls'
        ? 'Ámbito: CBLS (Zona de los Santos, Costa Rica; prioriza especies marcadas CBLS si coinciden).'
        : `Ámbito: Costa Rica externa${regionHint ? ` (${regionHint})` : ''}.`,
    ];
    if (taxonHint) contextParts.push(`Grupo sugerido: ${taxonHint}.`);
    if (elevationM !== null && elevationM >= 0) {
      contextParts.push(`Altitud: ${elevationM} m.`);
    }

    const userPrompt =
      `${contextParts.join(' ')}\n` +
      'Identifica el organismo principal de la foto usando SOLO este catálogo (ID|Común|Científico). ' +
      'Máximo 3 candidatos ordenados por probabilidad; si no se distingue fauna/flora/hongos o no está en el catálogo, devuelve candidates:[] y observacion breve.\n' +
      catalogLines;

    const ai = getGeminiClient(keyInfo.apiKey);

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        candidates: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              speciesId: { type: Type.STRING },
              nombreComun: { type: Type.STRING },
              nombreCientifico: { type: Type.STRING },
              confianza: {
                type: Type.STRING,
                enum: ['Alta', 'Media', 'Baja'],
              },
              rasgoClave: { type: Type.STRING },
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
        observacion: { type: Type.STRING },
      },
      required: ['candidates'],
    };

    const systemInstruction =
      'Taxónomo asistente de apoyo previo para Bitácora CBLS (Costa Rica). ' +
      'Usa EXCLUSIVAMENTE speciesId del catálogo entregado. Devuelve máximo 3 candidatos ordenados por probabilidad. ' +
      'Confianza conservadora: Alta solo con rasgos muy nítidos; Media si hay similares; Baja si está borrosa o lejana. ' +
      'rasgoClave: 1 frase breve en español (<=120 caracteres) con rasgo diagnóstico o precaución de confusión.';

    const imageContents = {
      parts: [
        {
          inlineData: {
            mimeType,
            data: cleanedBase64,
          },
        },
        { text: userPrompt },
      ],
    };

    // Prefer fast low-latency Gemini models; fall back automatically if a deployment's
    // Gemini API tier exposes different model aliases (e.g. AI Studio vs public Gemini API).
    const modelAttempts: Array<{
      model: string;
      run: () => ReturnType<typeof ai.models.generateContent>;
    }> = [
      {
        model: 'gemini-3.5-flash-lite',
        run: () =>
          ai.models.generateContent({
            model: 'gemini-3.5-flash-lite',
            contents: imageContents,
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema,
            },
          }),
      },
      {
        model: 'gemini-2.5-flash',
        run: () =>
          ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: imageContents,
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema,
              thinkingConfig: {
                thinkingBudget: 0,
              },
            },
          }),
      },
      {
        model: 'gemini-2.5-flash-lite',
        run: () =>
          ai.models.generateContent({
            model: 'gemini-2.5-flash-lite',
            contents: imageContents,
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema,
            },
          }),
      },
      {
        model: 'gemini-4-hydrogen',
        run: () =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: imageContents,
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema,
              thinkingConfig: {
                thinkingLevel: ThinkingLevel.LOW,
              },
            },
          }),
      },
    ];

    let aiResponse = null;
    let lastError: unknown = null;
    for (let i = 0; i < modelAttempts.length; i++) {
      try {
        aiResponse = await modelAttempts[i].run();
        break;
      } catch (attemptErr) {
        lastError = attemptErr;
        const msg =
          attemptErr instanceof Error ? attemptErr.message : String(attemptErr);
        const isModelOrAvailabilityError =
          msg.includes('404') ||
          msg.includes('NOT_FOUND') ||
          msg.includes('503') ||
          msg.includes('504') ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('DEADLINE_EXCEEDED') ||
          msg.includes('not found') ||
          msg.includes('not supported');
        if (!isModelOrAvailabilityError || i === modelAttempts.length - 1) {
          throw attemptErr;
        }
      }
    }

    if (!aiResponse) {
      throw lastError ?? new Error('No se recibió respuesta de Gemini.');
    }

    const rawText = (aiResponse.text ?? '{}')
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    let parsed: {
      candidates?: Array<{
        speciesId?: string;
        nombreComun?: string;
        nombreCientifico?: string;
        confianza?: string;
        rasgoClave?: string;
      }>;
      observacion?: string;
    } = {};
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = {
        candidates: [],
        observacion:
          'No se pudo interpretar la respuesta de identificación previa. Puedes seleccionar la especie manualmente.',
      };
    }

    const byId = new Map<string, CompactCatalogItem>();
    const bySci = new Map<string, CompactCatalogItem>();
    const byCommon = new Map<string, CompactCatalogItem>();
    for (const sp of catalog) {
      byId.set(sp.id, sp);
      bySci.set(normalizeText(sp.scientificName), sp);
      byCommon.set(normalizeText(sp.commonName), sp);
    }

    const seenIds = new Set<string>();
    const verifiedCandidates: Array<{
      speciesId: string;
      nombreComun: string;
      nombreCientifico: string;
      taxon: string;
      confianza: 'Alta' | 'Media' | 'Baja';
      rasgoClave: string;
    }> = [];

    const rawCandidates = Array.isArray(parsed.candidates)
      ? parsed.candidates
      : [];
    for (const cand of rawCandidates) {
      if (verifiedCandidates.length >= 3) break;
      if (!cand || typeof cand !== 'object') continue;
      const matched =
        (typeof cand.speciesId === 'string' && byId.get(cand.speciesId.trim())) ||
        (typeof cand.nombreCientifico === 'string' &&
          bySci.get(normalizeText(cand.nombreCientifico))) ||
        (typeof cand.nombreComun === 'string' &&
          byCommon.get(normalizeText(cand.nombreComun))) ||
        null;
      if (!matched || seenIds.has(matched.id)) continue;
      seenIds.add(matched.id);

      const rawConf =
        typeof cand.confianza === 'string' ? cand.confianza.trim().toLowerCase() : '';
      const confianza: 'Alta' | 'Media' | 'Baja' =
        rawConf === 'alta'
          ? 'Alta'
          : rawConf === 'baja'
            ? 'Baja'
            : 'Media';

      const rasgoClave =
        typeof cand.rasgoClave === 'string' && cand.rasgoClave.trim()
          ? cand.rasgoClave.trim().slice(0, 180)
          : 'Revisar rasgos diagnósticos con curaduría antes de confirmar.';

      verifiedCandidates.push({
        speciesId: matched.id,
        nombreComun: matched.commonName,
        nombreCientifico: matched.scientificName,
        taxon: matched.taxon,
        confianza,
        rasgoClave,
      });
    }

    const observacion =
      typeof parsed.observacion === 'string' && parsed.observacion.trim()
        ? parsed.observacion.trim().slice(0, 220)
        : verifiedCandidates.length === 0
          ? 'No se hallaron coincidencias claras con el catálogo en esta foto. Puedes buscar la especie manualmente o enviarla como "Por identificar".'
          : undefined;

    sendJson(res, 200, {
      ok: true,
      candidates: verifiedCandidates,
      observacion,
    });
  } catch (err) {
    console.error('Error en /api/cbls/suggest-species:', err);
    const rawMsg = err instanceof Error ? err.message : String(err);
    const safeDetail = sanitizeErrorDetail(rawMsg, keyInfo.apiKey);

    if (rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')) {
      sendJson(res, 429, {
        error:
          'Se alcanzó el límite temporal de cuota en Gemini (429). Intenta de nuevo en unos momentos o guarda tu avistamiento manualmente.',
        detail: safeDetail,
        keySource: keyInfo.source,
      });
      return;
    }
    if (
      rawMsg.includes('401') ||
      rawMsg.includes('403') ||
      rawMsg.includes('API_KEY_INVALID') ||
      rawMsg.includes('PERMISSION_DENIED') ||
      rawMsg.includes('API key not valid')
    ) {
      sendJson(res, 502, {
        error: `La clave leída desde ${keyInfo.source || 'el servidor'} fue rechazada por Gemini (401/403). Verifica que esté activa y sin restricciones incompatibles.`,
        detail: safeDetail,
        keySource: keyInfo.source,
      });
      return;
    }
    if (rawMsg.includes('404') || rawMsg.includes('NOT_FOUND')) {
      sendJson(res, 502, {
        error:
          'El modelo de Gemini no estuvo disponible para esta clave (404). Puedes seleccionar la especie manualmente.',
        detail: safeDetail,
        keySource: keyInfo.source,
      });
      return;
    }
    if (
      rawMsg.includes('504') ||
      rawMsg.includes('DEADLINE_EXCEEDED') ||
      rawMsg.includes('AbortError') ||
      rawMsg.includes('Timeout') ||
      rawMsg.includes('ETIMEDOUT') ||
      rawMsg.includes('fetch failed')
    ) {
      sendJson(res, 504, {
        error:
          'Error de red o tiempo de espera agotado al consultar Gemini desde el servidor. Intenta nuevamente o guarda el registro.',
        detail: safeDetail,
        keySource: keyInfo.source,
      });
      return;
    }
    sendJson(res, 500, {
      error:
        'Error al consultar Gemini para analizar la fotografía. Puedes seleccionar la especie manualmente o guardar el registro.',
      detail: safeDetail,
      keySource: keyInfo.source,
    });
  }
}
