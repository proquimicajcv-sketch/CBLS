import {
  identifySpeciesFromPhoto,
  mapIdentifyErrorToHttp,
  normalizeIdentifyRequestBody,
} from '../../server/geminiIdentify.ts';

const CORS_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({
        error: 'Método no permitido. Usa POST para identificar fotografías.',
      }),
      { status: 405, headers: CORS_HEADERS },
    );
  }

  try {
    const rawBody = await req.json().catch(() => ({}));
    const input = normalizeIdentifyRequestBody(rawBody);
    const result = await identifySpeciesFromPhoto(input);
    return new Response(JSON.stringify({ ok: true, ...result }), {
      status: 200,
      headers: CORS_HEADERS,
    });
  } catch (err: unknown) {
    console.error('Error en Netlify function identify-species:', err);
    const mapped = mapIdentifyErrorToHttp(err);
    return new Response(JSON.stringify({ error: mapped.error }), {
      status: mapped.status,
      headers: CORS_HEADERS,
    });
  }
}
