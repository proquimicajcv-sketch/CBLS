import React, { useEffect, useMemo, useState } from 'react';
import { Check, Music2, Search, Volume2, X } from 'lucide-react';
import type { SpeciesRecord } from '../types/cbls';
import {
  obtenerAudioEspecieOfflineCBLS,
  obtenerFotoCacheMemoriaSyncCBLS,
} from '../utils/platformCore';
import { Button, inputClassName } from './ui';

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

export const OfflineAudioPlayer: React.FC<{
  src?: string | null;
  compact?: boolean;
}> = ({ src, compact = false }) => {
  const safeUrl = esUrlSonidoSeguraCBLS(src) ? (src || '').trim() : '';
  const [resolvedSrc, setResolvedSrc] = useState<string>(
    () => obtenerFotoCacheMemoriaSyncCBLS(safeUrl) || safeUrl,
  );
  const [audioError, setAudioError] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    setAudioError(false);
    const immediate = obtenerFotoCacheMemoriaSyncCBLS(safeUrl);
    setResolvedSrc(immediate || safeUrl);
    if (!safeUrl || immediate) return;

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

  if (audioError) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-dashed border-emerald-800/75 bg-[#04100b] px-3 py-2 text-xs text-emerald-200/75">
        <Music2 className="h-4 w-4 shrink-0 text-emerald-300/70" />
        <span>
          Audio no disponible en este momento (verifica conexión o sincroniza el caché offline).
        </span>
      </div>
    );
  }

  return (
    <div
      className={`rounded-lg border border-emerald-900/80 bg-[#04100b] ${
        compact ? 'p-1.5' : 'p-2.5'
      }`}
    >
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
        className={compact ? 'h-9 w-full' : 'h-10 w-full'}
      >
        Tu navegador no soporta reproducción de audio MP3.
      </audio>
    </div>
  );
};

export const SpeciesSoundCard: React.FC<{
  species: SpeciesRecord;
}> = ({ species }) => {
  const safeUrl = esUrlSonidoSeguraCBLS(species.sonidoUrl)
    ? (species.sonidoUrl || '').trim()
    : '';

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

        <OfflineAudioPlayer src={safeUrl} />

        {(descripcion || credito) && (
          <div className="space-y-1 text-xs leading-relaxed">
            {descripcion && (
              <p className="text-foreground/90">{descripcion}</p>
            )}
            {credito && (
              <p className="text-[11px] text-orange-300">
                Crédito: <span className="font-medium text-orange-400">{credito}</span>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const SpeciesSoundGuideModal: React.FC<{
  open: boolean;
  speciesList: SpeciesRecord[];
  selectedSpeciesId?: string;
  onSelectSpecies: (species: SpeciesRecord) => void;
  onClose: () => void;
}> = ({
  open,
  speciesList,
  selectedSpeciesId,
  onSelectSpecies,
  onClose,
}) => {
  const [query, setQuery] = useState<string>('');

  useEffect(() => {
    if (!open) {
      setQuery('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const speciesWithSounds = useMemo(() => {
    return speciesList
      .filter((sp) => esUrlSonidoSeguraCBLS(sp.sonidoUrl))
      .sort((a, b) => a.commonName.localeCompare(b.commonName, 'es'));
  }, [speciesList]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return speciesWithSounds;
    return speciesWithSounds.filter(
      (sp) =>
        sp.commonName.toLowerCase().includes(q) ||
        sp.scientificName.toLowerCase().includes(q) ||
        sp.taxon.toLowerCase().includes(q) ||
        (sp.sonidoDescripcion || '').toLowerCase().includes(q) ||
        (sp.sonidoCredito || '').toLowerCase().includes(q),
    );
  }, [speciesWithSounds, query]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="species-sound-guide-title"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-emerald-700/70 bg-[#061812] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-emerald-900/80 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-300">
              <Volume2 className="h-4 w-4" />
            </span>
            <div>
              <h3
                id="species-sound-guide-title"
                className="text-sm font-semibold text-white sm:text-base"
              >
                Comparar sonidos (Cantos / Vocalizaciones)
              </h3>
              <p className="text-[11px] text-emerald-200/75">
                Escucha vocalizaciones de referencia sin salir de Captura Express ({speciesWithSounds.length}{' '}
                {speciesWithSounds.length === 1 ? 'especie con audio' : 'especies con audio'})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar comparador de sonidos"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-800/80 text-emerald-200 transition hover:bg-emerald-900/50 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {speciesWithSounds.length > 0 && (
          <div className="border-b border-emerald-900/60 bg-[#071c15] px-4 py-3 sm:px-5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-300/65" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por especie, grupo, canto o vocalización..."
                className={`${inputClassName} min-h-10 pl-9 text-xs sm:text-sm`}
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {speciesWithSounds.length === 0 ? (
            <div className="space-y-2.5 rounded-xl border border-dashed border-emerald-800/80 bg-[#04100b] p-6 text-center">
              <Volume2 className="mx-auto h-8 w-8 text-emerald-400/60" />
              <p className="text-sm font-semibold text-emerald-50">
                Aún no hay audios de vocalizaciones cargados
              </p>
              <p className="mx-auto max-w-md text-xs leading-relaxed text-emerald-200/75">
                Cuando el Administrador cargue audios MP3 en las fichas, aparecerán aquí para compararlos en campo incluso sin señal.
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="space-y-2 py-8 text-center text-xs text-emerald-200/75">
              <p>No hay sonidos que coincidan con «{query}».</p>
              <Button
                tone="quiet"
                onClick={() => setQuery('')}
                className="min-h-8 text-xs"
              >
                Ver todos ({speciesWithSounds.length})
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((sp) => {
                const isSelected = selectedSpeciesId === sp.id;
                return (
                  <div
                    key={sp.id}
                    className={`space-y-2.5 rounded-xl border p-3.5 transition ${
                      isSelected
                        ? 'border-emerald-400 bg-emerald-950/50'
                        : 'border-emerald-900/80 bg-[#071711] hover:border-emerald-600/60'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white leading-snug">
                          {sp.commonName}
                        </p>
                        <p className="text-xs italic text-emerald-200/75">
                          {sp.scientificName}
                        </p>
                      </div>
                      <span className="rounded border border-emerald-700/70 bg-emerald-950/60 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                        {sp.taxon}
                      </span>
                    </div>

                    <OfflineAudioPlayer src={sp.sonidoUrl} compact />

                    {(sp.sonidoDescripcion || sp.sonidoCredito) && (
                      <div className="space-y-1 text-xs leading-relaxed">
                        {sp.sonidoDescripcion && (
                          <p className="text-emerald-50/90">
                            {sp.sonidoDescripcion}
                          </p>
                        )}
                        {sp.sonidoCredito && (
                          <p className="text-[11px] text-orange-300">
                            Crédito:{' '}
                            <span className="font-medium text-orange-400">
                              {sp.sonidoCredito}
                            </span>
                          </p>
                        )}
                      </div>
                    )}

                    <div className="pt-0.5">
                      <Button
                        tone={isSelected ? 'secondary' : 'primary'}
                        onClick={() => {
                          onSelectSpecies(sp);
                          onClose();
                        }}
                        className="min-h-9 w-full text-xs"
                      >
                        {isSelected ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Especie seleccionada
                          </>
                        ) : (
                          'Seleccionar esta especie'
                        )}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end border-t border-emerald-900/70 bg-[#05120d] px-4 py-3 sm:px-5">
          <Button tone="quiet" onClick={onClose} className="min-h-9 text-xs">
            Volver a Captura Express
          </Button>
        </div>
      </div>
    </div>
  );
};
