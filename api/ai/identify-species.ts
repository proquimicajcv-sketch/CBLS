import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  identifySpeciesFromPhoto,
  mapIdentifyErrorToHttp,
  normalizeIdentifyRequestBody,
} from '../../server/geminiIdentify.ts';

export const maxDuration = 60;

interface ServerlessRequest extends IncomingMessage {
  body?: unknown;
}

interface ServerlessResponse extends ServerResponse {
  status?: (code: number) => ServerlessResponse;
  json?: (payload: unknown) => void;
}

function sendJson(res: ServerlessResponse, status: number, payload: unknown): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.statusCode = status;
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: ServerlessRequest): Promise<unknown> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      try {
        return JSON.parse(req.body);
      } catch {
        return {};
      }
    }
    return req.body;
  }

  const chunks: Buffer[] = [];
  let total = 0;
  const maxBytes = 8 * 1024 * 1024;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      const err = new Error('La fotografía enviada excede el tamaño máximo permitido.');
      (err as Error & { statusCode?: number }).statusCode = 400;
      throw err;
    }
    chunks.push(buf);
  }
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return {};
  }
}

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse,
): Promise<void> {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, {
      error: 'Método no permitido. Usa POST para identificar fotografías.',
    });
    return;
  }

  try {
    const rawBody = await readJsonBody(req);
    const input = normalizeIdentifyRequestBody(rawBody);
    const result = await identifySpeciesFromPhoto(input);
    sendJson(res, 200, { ok: true, ...result });
  } catch (err: unknown) {
    console.error('Error en serverless POST /api/ai/identify-species:', err);
    const mapped = mapIdentifyErrorToHttp(err);
    sendJson(res, mapped.status, { error: mapped.error });
  }
}
