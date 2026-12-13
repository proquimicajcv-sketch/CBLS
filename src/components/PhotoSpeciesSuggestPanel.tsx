import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Loader2,
  RefreshCw,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import type {
  ConfianzaSugerenciaIA,
  SpeciesRecord,
  TipoEvidenciaAvistamiento,
} from '../types/cbls';
import {
  OFFLINE_AI_DRAFT_MESSAGE,
  prepareImageDataUrlForAi,
  requestPhotoSpeciesSuggestions,
  type AiSpeciesSuggestionItem,
} from '../utils/aiSpeciesIdentify';

interface PhotoSpeciesSuggestPanelProps {
  hasPhoto: boolean;
  photoSignature: string;
  fotoTemporal?: string | null;
  photoFile?: File | null;
  previewUrl?: string | null;
  photoUrl?: string | null;
  speciesList: SpeciesRecord[];
  selectedSpeciesId: string;
  appliedAiSpeciesId: string | null;
  scope: 'cbls' | 'externo';
  explicitTaxonFilter?: string;
  taxonHint?: string;
  regionHint?: string;
  tipoEvidencia?: TipoEvidenciaAvistamiento;
  elevationM?: number;
  effectiveOffline?: boolean;
  compact?: boolean;
  onApplySuggestion: (suggestion: {
    speciesId: string;
    confianza: ConfianzaSugerenciaIA;
    nombreComun: string;
    nombreCientifico: string;
  }) => void;
}

function getConfidenceBadgeClasses(confianza: ConfianzaSugerenciaIA): string {
  switch (confianza) {
    case 'Alta':
      return 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200';
    case 'Media':
      return 'border-amber-400/50 bg-amber-500/15 text-amber-200';
    case 'Baja':
    default:
      return 'border-orange-400/45 bg-orange-500/15 text-orange-200';
  }
}

export const PhotoSpeciesSuggestPanel: React.FC<PhotoSpeciesSuggestPanelProps> = ({
  hasPhoto,
  photoSignature,
  fotoTemporal,
  photoFile,
  previewUrl,
  photoUrl,
  speciesList,
  selectedSpeciesId,
  appliedAiSpeciesId,
  scope,
  explicitTaxonFilter,
  taxonHint,
  regionHint,
  tipoEvidencia,
  elevationM,
  effectiveOffline = false,
  compact = false,
  onApplySuggestion,
}) => {
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [suggestions, setSuggestions] = useState<AiSpeciesSuggestionItem[]>([]);
  const [generalNote, setGeneralNote] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hasQueried, setHasQueried] = useState<boolean>(false);

  useEffect(() => {
    const handleOnline = () => setBrowserOnline(true);
    const handleOffline = () => setBrowserOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Reset stale suggestions if the photo changes or is removed
  useEffect(() => {
    setSuggestions([]);
    setGeneralNote(null);
    setErrorMsg(null);
    setHasQueried(false);
    setLoading(false);
  }, [photoSignature, hasPhoto]);

  if (!hasPhoto) return null;

  const isOffline = effectiveOffline || !browserOnline;

  const handleSuggest = async () => {
    setErrorMsg(null);
    setGeneralNote(null);

    if (isOffline) {
      setErrorMsg(OFFLINE_AI_DRAFT_MESSAGE);
      return;
    }

    setLoading(true);
    try {
      const imageDataUrl = await prepareImageDataUrlForAi({
        fotoTemporal,
        photoFile,
        previewUrl,
        photoUrl,
      });
      if (!imageDataUrl) {
        setErrorMsg(
          'No se pudo preparar la fotografía en formato JPEG. Puedes reintentar o seleccionar la especie manualmente.',
        );
        return;
      }

      const result = await requestPhotoSpeciesSuggestions({
        imageDataUrl,
        speciesList,
        scope,
        explicitTaxonFilter,
        taxonHint,
        regionHint,
        tipoEvidencia,
        elevationM,
      });

      setHasQueried(true);
      if (!result.ok) {
        setSuggestions([]);
        setErrorMsg(
          result.error ||
            'No se pudo obtener una sugerencia en este momento. Puedes reintentar o elegir la especie manualmente.',
        );
        return;
      }

      setSuggestions(result.sugerencias ?? []);
      setGeneralNote(result.notaGeneral ?? null);
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'No se pudo procesar la fotografía para la sugerencia con IA.';
      setErrorMsg(
        `${msg} Puedes reintentar o guardar el registro como borrador.`,
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`space-y-2 rounded-xl border border-emerald-800/70 bg-[#071711] ${
        compact ? 'p-2.5' : 'p-3'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => void handleSuggest()}
          disabled={loading}
          className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
            isOffline
              ? 'border-emerald-800/70 bg-[#0b1f18] text-emerald-200/75 hover:border-emerald-700'
              : 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/25'
          } disabled:opacity-60`}
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-300" />
              Analizando foto…
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
              {hasQueried ? 'Volver a sugerir especie con IA' : 'Sugerir especie con IA'}
            </>
          )}
        </button>

        <span className="text-[10px] text-emerald-300/70">
          Opcional · Apoyo previo a Curaduría
        </span>
      </div>

      {isOffline && !errorMsg && (
        <p className="flex items-start gap-1.5 text-[11px] leading-snug text-amber-200/95">
          <WifiOff className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span>{OFFLINE_AI_DRAFT_MESSAGE}</span>
        </p>
      )}

      {errorMsg && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400/40 bg-amber-950/30 px-2.5 py-2"
        >
          <p className="min-w-0 flex-1 text-[11px] leading-snug text-amber-200/95">
            {errorMsg}
          </p>
          {!isOffline && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleSuggest()}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-amber-400/60 bg-amber-500/20 px-2 py-1 text-[11px] font-semibold text-amber-100 transition hover:bg-amber-500/30 disabled:opacity-50"
            >
              <RefreshCw className="h-3 w-3" />
              Reintentar
            </button>
          )}
        </div>
      )}

      {generalNote && (
        <p className="text-[11px] leading-snug text-emerald-200/80">
          {generalNote}
        </p>
      )}

      {suggestions.length > 0 && (
        <div className="space-y-2 pt-0.5">
          {suggestions.map((item, idx) => {
            const isApplied =
              Boolean(item.speciesId) &&
              appliedAiSpeciesId === item.speciesId &&
              selectedSpeciesId === item.speciesId;
            return (
              <div
                key={`${item.speciesId || item.nombreCientifico}-${idx}`}
                className={`rounded-lg border p-2.5 transition ${
                  isApplied
                    ? 'border-emerald-400/65 bg-emerald-500/15'
                    : 'border-emerald-900/80 bg-[#0b1f18]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold text-white">
                        {item.nombreComun}
                      </span>
                      <span className="text-[11px] italic text-emerald-200/80">
                        {item.nombreCientifico}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${getConfidenceBadgeClasses(
                          item.confianza,
                        )}`}
                      >
                        Confianza {item.confianza}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-emerald-100/85">
                      {item.rasgoClave}
                    </p>
                    {item.alertaConfusion && item.alertaConfusion.trim() !== '' && (
                      <p className="mt-1 flex items-start gap-1 text-[10.5px] leading-snug text-amber-200/90">
                        <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-amber-300" />
                        <span>
                          <strong className="font-semibold">Posible confusión:</strong>{' '}
                          {item.alertaConfusion}
                        </span>
                      </p>
                    )}
                  </div>

                  {item.enCatalogo && item.speciesId ? (
                    <button
                      type="button"
                      onClick={() =>
                        onApplySuggestion({
                          speciesId: item.speciesId,
                          confianza: item.confianza,
                          nombreComun: item.nombreComun,
                          nombreCientifico: item.nombreCientifico,
                        })
                      }
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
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
                  ) : (
                    <span className="shrink-0 rounded border border-emerald-900/70 bg-[#071711] px-2 py-0.5 font-mono text-[10px] text-emerald-300/70">
                      No catalogada aún
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          <p className="text-[10px] leading-snug text-emerald-300/70">
            Puedes modificar la especie antes de guardar. Toda sugerencia previa requiere revisión de Curaduría para pasar a Verificado.
          </p>
        </div>
      )}

      {hasQueried && !loading && !errorMsg && suggestions.length === 0 && !generalNote && (
        <p className="text-[11px] text-emerald-200/80">
          No se encontraron coincidencias claras en el catálogo para esta foto. Puedes elegir la especie manualmente o guardar como &ldquo;Por identificar&rdquo;.
        </p>
      )}
    </div>
  );
};
