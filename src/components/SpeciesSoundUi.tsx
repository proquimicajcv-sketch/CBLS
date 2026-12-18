import React, { useEffect, useState } from 'react';
import { Volume2, Music2 } from 'lucide-react';
import type { SpeciesRecord } from '../types/cbls';
import { obtenerAudioEspecieOfflineCBLS } from '../utils/platformCore';

export function esUrlSonidoSeguraCBLS(raw?: string | null): boolean {
  const clean = (raw || '').trim();
  if (!clean) return false;
  if (clean.startsWith('/')) return !clean.startsWith('//');
  try {
    const parsed = new URL(clean);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const SpeciesSoundCard: React.FC<{
  species: SpeciesRecord;
}> = ({ species }) => {
  const safeUrl = esUrlSonidoSeguraCBLS(species.sonidoUrl)
    ? (species.sonidoUrl || '').trim()
    : '';
  const [resolvedSrc, setResolvedSrc] = useState<string>(safeUrl);
  const [audioError, setAudioError] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    setAudioError(false);
    setResolvedSrc(safeUrl);
    if (!safeUrl) return;

    void obtenerAudioEspecieOfflineCBLS(safeUrl).then((cachedOrDirect) => {
      if (!active) return;
      if (cachedOrDirect) {
        setResolvedSrc(cachedOrDirect);
      }
    });

    return () => {
      active = false;
    };
  }, [safeUrl]);

  if (!safeUrl) return null;

  const descripcion = species.sonidoDescripcion?.trim();
  const credito = species.sonidoCredito?.trim();

  return (
    <div className="border-t border-border p-5">
      <div className="rounded-xl border border-emerald-800/75 bg-[#071711] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-emerald-300">
              <Volume2 className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Canto / Vocalización
              </h3>
              <p className="text-[11px] text-emerald-200/75">
                Audio real de referencia · Compatible con caché offline
              </p>
            </div>
          </div>
        </div>

        {audioError ? (
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-emerald-800/75 bg-[#04100b] px-3 py-2.5 text-xs text-emerald-200/75">
            <Music2 className="h-4 w-4 shrink-0 text-emerald-300/70" />
            <span>
              Audio no disponible en este momento (verifica conexión o sincroniza el caché offline).
            </span>
          </div>
        ) : (
          <div className="rounded-lg border border-emerald-900/80 bg-[#04100b] p-2.5">
            <audio
              key={resolvedSrc}
              controls
              preload="none"
              src={resolvedSrc}
              onError={() => {
                if (resolvedSrc !== safeUrl) {
                  setResolvedSrc(safeUrl);
                } else {
                  setAudioError(true);
                }
              }}
              className="h-10 w-full"
            >
              Tu navegador no soporta reproducción de audio MP3.
            </audio>
          </div>
        )}

        {(descripcion || credito) && (
          <div className="space-y-1 text-xs leading-relaxed">
            {descripcion && (
              <p className="text-foreground/90">{descripcion}</p>
            )}
            {credito && (
              <p className="text-[11px] text-emerald-200/70">
                Crédito: <span className="text-emerald-100/90">{credito}</span>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
