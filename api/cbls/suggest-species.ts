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
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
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
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, {
      error: 'Método no permitido. Utiliza POST para solicitar la sugerencia.',
    });
    return;
  }

  try {
    const apiKey = (
      process.env.GEMINI_API_KEY ||
      process.env.VITE_GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
      process.env.NEXT_PUBLIC_GEMINI_API_KEY ||
      process.env.API_KEY ||
      ''
    ).trim();

    if (!apiKey) {
      sendJson(res, 503, {
        error:
          'Falta agregar la variable GEMINI_API_KEY en el servidor del despliegue (Vercel → Settings → Environment Variables → Redeploy). Puedes seleccionar la especie manualmente o guardar tu registro con normalidad.',
      });
      return;
    }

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

    const ai = getGeminiClient(apiKey);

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

    const runFastModel = () =>
      ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanedBase64,
              },
            },
            { text: userPrompt },
          ],
        },
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
        },
      });

    const runFallbackModel = () =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanedBase64,
              },
            },
            { text: userPrompt },
          ],
        },
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

    let aiResponse;
    try {
      aiResponse = await runFastModel();
    } catch (primaryErr) {
      const msg =
        primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
      const shouldFallback =
        msg.includes('404') ||
        msg.includes('NOT_FOUND') ||
        msg.includes('503') ||
        msg.includes('UNAVAILABLE');
      if (!shouldFallback) {
        throw primaryErr;
      }
      aiResponse = await runFallbackModel();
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
    const errMsg = err instanceof Error ? err.message : String(err);
    if (errMsg.includes('429') || errMsg.includes('RESOURCE_EXHAUSTED')) {
      sendJson(res, 429, {
        error:
          'El servicio de sugerencia está ocupado en este momento. Intenta en unos segundos o guarda tu avistamiento manualmente.',
      });
      return;
    }
    if (
      errMsg.includes('401') ||
      errMsg.includes('403') ||
      errMsg.includes('API_KEY')
    ) {
      sendJson(res, 503, {
        error:
          'El servicio de sugerencia por foto no está disponible temporalmente. Puedes continuar tu registro normalmente.',
      });
      return;
    }
    sendJson(res, 500, {
      error:
        'No se pudo analizar la fotografía en este momento. Puedes seleccionar la especie manualmente o guardar el registro.',
    });
  }
}
