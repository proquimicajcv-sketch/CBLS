import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, Sparkles, WifiOff } from 'lucide-react';
import type { SpeciesRecord } from '../types/cbls';
import { comprimirFotoTemporalCBLS } from '../utils/expressPhoto';

export interface PhotoSpeciesCandidate {
  speciesId: string;
  nombreComun: string;
  nombreCientifico: string;
  taxon: string;
  confianza: 'Alta' | 'Media' | 'Baja';
  rasgoClave: string;
}

interface PhotoSpeciesSuggestBoxProps {
  hasPhoto: boolean;
  fotoTemporal: string | null;
  photoFile: File | null;
  existingPhotoUrl?: string | null;
  compressingPhoto: boolean;
  isOffline: boolean;
  speciesList: SpeciesRecord[];
  enCbls: boolean;
  regionHint?: string;
  taxonHint?: string;
  elevationM?: number;
  appliedSpeciesId?: string | null;
  onApplySuggestion: (candidate: PhotoSpeciesCandidate) => void;
}

function confidenceBadgeClass(confianza: PhotoSpeciesCandidate['confianza']): string {
  if (confianza === 'Alta') {
    return 'border-emerald-400/55 bg-emerald-500/20 text-emerald-200';
  }
  if (confianza === 'Baja') {
    return 'border-rose-400/45 bg-rose-500/15 text-rose-200';
  }
  return 'border-amber-400/50 bg-amber-500/15 text-amber-200';
}

async function shrinkDataUrlForAi(
  dataUrl: string,
  maxEdge = 640,
  quality = 0.72,
): Promise<string> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return dataUrl;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(dataUrl);
          return;
        }
        const scale = Math.min(1, maxEdge / Math.max(w, h));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const out = canvas.toDataURL('image/jpeg', quality);
        resolve(out && out.length < dataUrl.length ? out : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

async function resolveFastAiPhotoDataUrl(
  fotoTemporal: string | null,
  photoFile: File | null,
  existingPhotoUrl?: string | null,
): Promise<string | null> {
  if (photoFile) {
    return comprimirFotoTemporalCBLS(photoFile, 640, 0.72);
  }
  if (fotoTemporal && fotoTemporal.startsWith('data:image/')) {
    return shrinkDataUrlForAi(fotoTemporal, 640, 0.72);
  }
  if (existingPhotoUrl && existingPhotoUrl.startsWith('data:image/')) {
    return shrinkDataUrlForAi(existingPhotoUrl, 640, 0.72);
  }
  if (existingPhotoUrl && existingPhotoUrl.startsWith('blob:')) {
    try {
      const resp = await fetch(existingPhotoUrl);
      const blob = await resp.blob();
      const file = new File([blob], 'captura.jpg', {
        type: blob.type || 'image/jpeg',
      });
      return comprimirFotoTemporalCBLS(file, 640, 0.72);
    } catch {
      return null;
    }
  }
  return null;
}

export const PhotoSpeciesSuggestBox: React.FC<PhotoSpeciesSuggestBoxProps> = ({
  hasPhoto,
  fotoTemporal,
  photoFile,
  existingPhotoUrl,
  compressingPhoto,
  isOffline,
  speciesList,
  enCbls,
  regionHint,
  taxonHint,
  elevationM,
  appliedSpeciesId,
  onApplySuggestion,
}) => {
  const [loading, setLoading] = useState<boolean>(false);
  const [candidates, setCandidates] = useState<PhotoSpeciesCandidate[]>([]);
  const [observacion, setObservacion] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const photoSignature = `${Boolean(hasPhoto)}|${fotoTemporal?.slice(0, 64) || ''}|${photoFile?.name || ''}|${photoFile?.size || 0}|${existingPhotoUrl || ''}`;

  useEffect(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setCandidates([]);
    setObservacion(null);
    setErrorMsg(null);
    setErrorDetail(null);
  }, [photoSignature]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  if (!hasPhoto) return null;

  const handleRequestSuggestions = async () => {
    if (loading || compressingPhoto || isOffline) return;

    setLoading(true);
    setErrorMsg(null);
    setErrorDetail(null);
    setObservacion(null);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 20000);

    try {
      const dataUrl = await resolveFastAiPhotoDataUrl(
        fotoTemporal,
        photoFile,
        existingPhotoUrl,
      );
      if (!dataUrl) {
        setErrorMsg(
          'No se pudo preparar la fotografía para analizar. Puedes elegir la especie manualmente.',
        );
        return;
      }

      const mimeMatch = /^data:(image\/[a-zA-Z0-9.+-]+);base64,/.exec(dataUrl);
      const mimeType = mimeMatch?.[1] || 'image/jpeg';
      const base64Data = dataUrl.includes(',')
        ? dataUrl.slice(dataUrl.indexOf(',') + 1)
        : dataUrl;

      const compactCatalog = speciesList.map((sp) => ({
        id: sp.id,
        commonName: sp.commonName,
        scientificName: sp.scientificName,
        taxon: sp.taxon,
        region: sp.regionBiogeografica || '',
      }));

      const requestBody = JSON.stringify({
        imageBase64: base64Data,
        mimeType,
        catalog: compactCatalog,
        ambito: enCbls ? 'cbls' : 'externo',
        regionHint: regionHint || undefined,
        taxonHint: taxonHint || undefined,
        elevationM:
          typeof elevationM === 'number' && Number.isFinite(elevationM)
            ? Math.round(elevationM)
            : undefined,
      });

      const configuredBase = (
        (import.meta.env?.VITE_API_BASE_URL as string | undefined) || ''
      )
        .trim()
        .replace(/\/+$/, '');
      const candidateUrls = configuredBase
        ? ['/api/cbls/suggest-species', `${configuredBase}/api/cbls/suggest-species`]
        : ['/api/cbls/suggest-species'];

      let response: Response | null = null;
      let payload: {
        ok?: boolean;
        candidates?: PhotoSpeciesCandidate[];
        observacion?: string;
        error?: string;
        detail?: string;
      } = {};

      for (const endpointUrl of candidateUrls) {
        try {
          const res = await fetch(endpointUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            cache: 'no-store',
            signal: controller.signal,
            body: requestBody,
          });
          const contentType = (res.headers.get('content-type') || '').toLowerCase();
          const parsed = contentType.includes('application/json')
            ? ((await res.json().catch(() => ({}))) as typeof payload)
            : {};

          response = res;
          payload = parsed;

          if (res.ok && parsed.ok) {
            break;
          }
          // Retry next configured endpoint only if current route is missing/not JSON
          if ((res.status === 404 || res.status === 405 || !contentType.includes('application/json')) && endpointUrl !== candidateUrls[candidateUrls.length - 1]) {
            continue;
          }
          break;
        } catch (fetchErr) {
          if (fetchErr instanceof DOMException && fetchErr.name === 'AbortError') {
            throw fetchErr;
          }
          if (endpointUrl === candidateUrls[candidateUrls.length - 1]) {
            throw fetchErr;
          }
        }
      }

      if (!response || !response.ok) {
        setCandidates([]);
        setErrorDetail(
          typeof payload.detail === 'string' && payload.detail.trim()
            ? payload.detail.trim()
            : null,
        );
        if (payload.error) {
          setErrorMsg(payload.error);
        } else if (response && (response.status === 404 || response.status === 405)) {
          setErrorMsg(
            'El servicio de sugerencia IA aún no está publicado en este enlace. Actualiza el despliegue del sitio o guarda tu registro manualmente.',
          );
        } else {
          setErrorMsg(
            `No se pudo obtener la sugerencia (HTTP ${response?.status ?? 'sin respuesta'}). Puedes continuar tu registro normalmente.`,
          );
        }
        return;
      }

      const list = Array.isArray(payload.candidates) ? payload.candidates : [];
      setCandidates(list);
      setObservacion(payload.observacion || null);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        if (timedOut) {
          setCandidates([]);
          setErrorMsg(
            'La consulta tardó más de lo esperado por la conexión. Puedes reintentar o guardar tu registro manualmente.',
          );
        }
        return;
      }
      setCandidates([]);
      setErrorMsg(
        'No se pudo conectar para analizar la foto. Tu avistamiento se puede guardar con normalidad.',
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  };

  if (isOffline) {
    return (
      <div
        role="status"
        className="flex items-start gap-2 rounded-xl border border-emerald-800/70 bg-[#071711] px-3 py-2 text-[11px] leading-snug text-emerald-200/85"
      >
        <WifiOff className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
        <span>
          Sin conexión: la sugerencia previa con IA requiere internet. Tu registro y fotografía se guardarán offline normalmente.
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-2 rounded-xl border border-emerald-700/50 bg-[#081b14] p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => void handleRequestSuggestions()}
          disabled={loading || compressingPhoto || speciesList.length === 0}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-emerald-400/55 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-300" />
              Analizando fotografía…
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
              {candidates.length > 0
                ? 'Volver a sugerir con IA'
                : 'Sugerir especie con IA'}
            </>
          )}
        </button>

        <span className="text-[10px] text-emerald-300/70">
          Opcional · Apoyo previo
        </span>
      </div>

      {errorMsg && (
        <div
          role="status"
          className="space-y-1 rounded-lg border border-amber-400/40 bg-amber-950/25 px-2.5 py-1.5 text-[11px] leading-snug text-amber-100/90"
        >
          <p>{errorMsg}</p>
          {errorDetail && (
            <p className="break-words font-mono text-[10px] text-amber-200/75">
              Detalle: {errorDetail}
            </p>
          )}
        </div>
      )}

      {observacion && candidates.length === 0 && !errorMsg && (
        <p
          role="status"
          className="rounded-lg border border-emerald-800/70 bg-[#071711] px-2.5 py-1.5 text-[11px] leading-snug text-emerald-100/85"
        >
          {observacion}
        </p>
      )}

      {candidates.length > 0 && (
        <div className="space-y-2">
          <div className="space-y-1.5">
            {candidates.map((cand) => {
              const isApplied = appliedSpeciesId === cand.speciesId;
              return (
                <div
                  key={cand.speciesId}
                  className={`rounded-lg border p-2.5 transition ${
                    isApplied
                      ? 'border-emerald-400/70 bg-emerald-950/55'
                      : 'border-emerald-800/70 bg-[#071711]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-xs font-bold text-white">
                          {cand.nombreComun}
                        </p>
                        <span
                          className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${confidenceBadgeClass(
                            cand.confianza,
                          )}`}
                        >
                          Confianza {cand.confianza}
                        </span>
                      </div>
                      <p className="text-[11px] italic text-emerald-200/80">
                        {cand.nombreCientifico}
                        {cand.taxon ? ` · ${cand.taxon}` : ''}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onApplySuggestion(cand)}
                      className={`inline-flex min-h-7 shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                        isApplied
                          ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                          : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/25'
                      }`}
                    >
                      {isApplied ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-300" />
                          Aplicada
                        </>
                      ) : (
                        'Aplicar sugerencia'
                      )}
                    </button>
                  </div>

                  <p className="mt-1 text-[11px] leading-snug text-emerald-100/80">
                    {cand.rasgoClave}
                  </p>
                </div>
              );
            })}
          </div>

          <p className="text-[10px] leading-snug text-emerald-300/70">
            Apoyo orientativo comparado con el catálogo · Puedes cambiar la especie libremente; todo registro pasa por curaduría humana antes de verificarse.
          </p>
        </div>
      )}
    </div>
  );
};
