import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Footprints,
  Info,
  Maximize2,
  Ruler,
  Search,
  X,
} from 'lucide-react';
import type { SpeciesRecord } from '../types/cbls';
import { obtenerFotoEspecieOfflineCBLS } from '../utils/platformCore';
import { Button, inputClassName } from './ui';

export function tieneDatosHuellaMamiferoCBLS(
  species?: SpeciesRecord | null,
): boolean {
  if (!species || species.taxon !== 'Mamíferos') return false;
  return Boolean(
    species.huellaUrl?.trim() ||
      species.huellaDescripcion?.trim() ||
      species.huellaTamano?.trim() ||
      species.huellaNotas?.trim(),
  );
}

export function esUrlHuellaSeguraCBLS(raw?: string | null): boolean {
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

export const MammalTrackImage: React.FC<{
  src?: string | null;
  alt: string;
  compact?: boolean;
  className?: string;
  onZoom?: (resolvedSrc: string) => void;
}> = ({ src, alt, compact = false, className = '', onZoom }) => {
  const safeUrl = esUrlHuellaSeguraCBLS(src) ? (src || '').trim() : '';
  const [resolvedSrc, setResolvedSrc] = useState<string>(safeUrl);
  const [failed, setFailed] = useState<boolean>(!safeUrl);

  useEffect(() => {
    let active = true;
    if (!safeUrl) {
      setResolvedSrc('');
      setFailed(true);
      return;
    }
    setFailed(false);
    setResolvedSrc(safeUrl);
    void obtenerFotoEspecieOfflineCBLS(safeUrl).then((cachedOrDirect: string) => {
      if (!active) return;
      if (cachedOrDirect) {
        setResolvedSrc(cachedOrDirect);
      }
    });
    return () => {
      active = false;
    };
  }, [safeUrl]);

  if (!safeUrl || failed || !resolvedSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-emerald-800/70 bg-[#05120d] text-center text-emerald-300/65 ${
          compact ? 'h-24 w-24 p-2' : 'min-h-[136px] w-full p-4'
        } ${className}`}
      >
        <Footprints
          className={compact ? 'h-6 w-6 opacity-60' : 'h-8 w-8 opacity-60'}
        />
        <span className="mt-1.5 text-[11px] leading-tight text-emerald-200/60">
          {safeUrl ? 'Silueta no disponible offline' : 'Sin silueta cargada'}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`group relative flex items-center justify-center overflow-hidden rounded-xl border border-emerald-800/70 bg-[#04100b] p-2.5 ${
        compact ? 'h-24 w-24' : 'min-h-[144px] w-full'
      } ${className}`}
    >
      <img
        src={resolvedSrc}
        alt={alt}
        loading="lazy"
        onError={() => {
          if (resolvedSrc !== safeUrl) {
            setResolvedSrc(safeUrl);
          } else {
            setFailed(true);
          }
        }}
        className={`max-h-full max-w-full object-contain ${
          compact ? 'h-20 w-20' : 'max-h-40 w-full'
        }`}
      />
      {onZoom && (
        <button
          type="button"
          onClick={() => onZoom(resolvedSrc)}
          aria-label={`Ampliar huella de ${alt}`}
          title="Ampliar silueta de huella"
          className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-500/40 bg-[#04100b]/90 text-emerald-200 opacity-85 transition hover:border-emerald-300 hover:text-white group-hover:opacity-100"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
};

export const MammalTrackCard: React.FC<{
  species: SpeciesRecord;
}> = ({ species }) => {
  const [zoomedSrc, setZoomedSrc] = useState<string | null>(null);

  if (!tieneDatosHuellaMamiferoCBLS(species)) return null;

  const hasImage = Boolean(species.huellaUrl?.trim());
  const hasSize = Boolean(species.huellaTamano?.trim());
  const hasDesc = Boolean(species.huellaDescripcion?.trim());
  const hasNotes = Boolean(species.huellaNotas?.trim());

  return (
    <>
      <div className="border-t border-border p-5">
        <div className="rounded-xl border border-emerald-800/75 bg-[#071711] p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-emerald-300">
                <Footprints className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Huella / Rastro
                </h3>
                <p className="text-[11px] text-emerald-200/75">
                  Referencia de pisada individual · Mamíferos
                </p>
              </div>
            </div>

            {hasSize && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-100">
                <Ruler className="h-3.5 w-3.5 text-emerald-300" />
                {species.huellaTamano?.trim()}
              </span>
            )}
          </div>

          <div
            className={
              hasImage
                ? 'grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-start'
                : 'space-y-3'
            }
          >
            {hasImage && (
              <div className="sm:col-span-4">
                <MammalTrackImage
                  src={species.huellaUrl}
                  alt={`Huella de ${species.commonName} (${species.scientificName})`}
                  onZoom={(resolved) => setZoomedSrc(resolved)}
                />
              </div>
            )}

            <div
              className={
                hasImage ? 'space-y-2.5 sm:col-span-8' : 'space-y-2.5'
              }
            >
              {!hasImage && (
                <div className="inline-flex items-center gap-2 rounded-lg border border-dashed border-emerald-800/70 bg-[#04100b] px-3 py-1.5 text-[11px] text-emerald-200/70">
                  <Footprints className="h-3.5 w-3.5 text-emerald-300/70" />
                  <span>Silueta gráfica aún no cargada · Datos diagnósticos disponibles</span>
                </div>
              )}

              {hasDesc && (
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-300/90">
                    Rasgos diagnósticos
                  </p>
                  <p className="text-xs leading-relaxed text-foreground/90 sm:text-sm">
                    {species.huellaDescripcion?.trim()}
                  </p>
                </div>
              )}

              {hasNotes && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-950/25 px-3 py-2.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-200">
                    <Info className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                    Tip de diferenciación en campo
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-amber-100/90">
                    {species.huellaNotas?.trim()}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {zoomedSrc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Silueta ampliada de huella: ${species.commonName}`}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setZoomedSrc(null)}
        >
          <div
            className="relative w-full max-w-lg rounded-2xl border border-emerald-600/50 bg-[#061812] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">
                  Huella · {species.commonName}
                </p>
                <p className="truncate text-xs italic text-emerald-200/75">
                  {species.scientificName}
                  {species.huellaTamano ? ` · ${species.huellaTamano}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setZoomedSrc(null)}
                aria-label="Cerrar vista ampliada"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-800/80 text-emerald-200 hover:bg-emerald-900/50 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex items-center justify-center rounded-xl border border-emerald-800/60 bg-[#030c09] p-4">
              <img
                src={zoomedSrc}
                alt={`Huella de ${species.commonName}`}
                className="max-h-[65vh] w-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const MammalTrackGuideModal: React.FC<{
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

  const mammalsWithTrackImage = useMemo(() => {
    return speciesList
      .filter(
        (sp) =>
          sp.taxon === 'Mamíferos' &&
          esUrlHuellaSeguraCBLS(sp.huellaUrl),
      )
      .sort((a, b) => a.commonName.localeCompare(b.commonName, 'es'));
  }, [speciesList]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return mammalsWithTrackImage;
    return mammalsWithTrackImage.filter(
      (sp) =>
        sp.commonName.toLowerCase().includes(q) ||
        sp.scientificName.toLowerCase().includes(q) ||
        (sp.huellaTamano || '').toLowerCase().includes(q) ||
        (sp.huellaDescripcion || '').toLowerCase().includes(q) ||
        (sp.huellaNotas || '').toLowerCase().includes(q),
    );
  }, [mammalsWithTrackImage, query]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mammal-track-guide-title"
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
              <Footprints className="h-4 w-4" />
            </span>
            <div>
              <h3
                id="mammal-track-guide-title"
                className="text-sm font-semibold text-white sm:text-base"
              >
                Guía rápida de huellas (Mamíferos)
              </h3>
              <p className="text-[11px] text-emerald-200/75">
                Compara pisadas individuales sin salir de tu Captura Express ({mammalsWithTrackImage.length}{' '}
                {mammalsWithTrackImage.length === 1 ? 'especie con silueta' : 'especies con silueta'})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar guía de huellas"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-800/80 text-emerald-200 transition hover:bg-emerald-900/50 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {mammalsWithTrackImage.length > 0 && (
          <div className="border-b border-emerald-900/60 bg-[#071c15] px-4 py-3 sm:px-5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-300/65" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por especie, tamaño, garras o dedos..."
                className={`${inputClassName} min-h-10 pl-9 text-xs sm:text-sm`}
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {mammalsWithTrackImage.length === 0 ? (
            <div className="space-y-2.5 rounded-xl border border-dashed border-emerald-800/80 bg-[#04100b] p-6 text-center">
              <Footprints className="mx-auto h-8 w-8 text-emerald-400/60" />
              <p className="text-sm font-semibold text-emerald-50">
                Aún no hay siluetas de huellas cargadas
              </p>
              <p className="mx-auto max-w-md text-xs leading-relaxed text-emerald-200/75">
                Cuando el Administrador cargue imágenes de pisadas (`huellaUrl`) en las fichas de mamíferos, aparecerán aquí automáticamente para compararlas en campo incluso sin señal.
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="space-y-2 py-8 text-center text-xs text-emerald-200/75">
              <p>No hay huellas que coincidan con «{query}».</p>
              <Button
                tone="quiet"
                onClick={() => setQuery('')}
                className="min-h-8 text-xs"
              >
                Ver todas ({mammalsWithTrackImage.length})
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filtered.map((sp) => {
                const isSelected = selectedSpeciesId === sp.id;
                return (
                  <div
                    key={sp.id}
                    className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 transition ${
                      isSelected
                        ? 'border-emerald-400 bg-emerald-950/50'
                        : 'border-emerald-900/80 bg-[#071711] hover:border-emerald-600/60'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <MammalTrackImage
                        src={sp.huellaUrl}
                        alt={`Huella de ${sp.commonName}`}
                        compact
                        className="shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-sm font-semibold text-white leading-snug">
                          {sp.commonName}
                        </p>
                        <p className="text-xs italic text-emerald-200/75">
                          {sp.scientificName}
                        </p>
                        {sp.huellaTamano && (
                          <p className="inline-flex items-center gap-1 rounded border border-emerald-600/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-100">
                            <Ruler className="h-3 w-3 text-emerald-300" />
                            {sp.huellaTamano}
                          </p>
                        )}
                      </div>
                    </div>

                    {(sp.huellaDescripcion || sp.huellaNotas) && (
                      <div className="space-y-1.5 text-xs leading-relaxed">
                        {sp.huellaDescripcion && (
                          <p className="text-emerald-50/90">
                            {sp.huellaDescripcion}
                          </p>
                        )}
                        {sp.huellaNotas && (
                          <p className="rounded-lg border border-amber-500/25 bg-amber-950/25 px-2.5 py-1.5 text-[11px] text-amber-100/90">
                            <strong className="font-semibold text-amber-200">
                              Tip:{' '}
                            </strong>
                            {sp.huellaNotas}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="pt-1">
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
