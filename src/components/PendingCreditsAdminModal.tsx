import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  ExternalLink,
  Save,
  Search,
  Volume2,
  X,
} from 'lucide-react';
import type { SpeciesRecord, TaxonGroup } from '../types/cbls';
import { TAXON_GROUPS } from '../utils/ecology';
import { resolverFotoUrlEspecieCBLS } from '../utils/platformCore';
import { Button, inputClassName } from './ui';

interface CreditDraftRow {
  fotoCredito: string;
  fotoLicencia: string;
  fotoFuenteUrl: string;
  sonidoCredito: string;
}

type PendingFilterTab = 'todos' | 'foto' | 'audio';

interface PendingCreditsAdminModalProps {
  open: boolean;
  species: SpeciesRecord[];
  isAdmin: boolean;
  onSaveSpecies: (
    record: SpeciesRecord,
    overrideAdminCode?: string,
  ) => Promise<boolean> | void;
  onClose: () => void;
}

export function contarCreditosPendientesCBLS(species: SpeciesRecord[]): {
  totalPendientes: number;
  sinFotoCredito: number;
  sinSonidoCredito: number;
} {
  let totalPendientes = 0;
  let sinFotoCredito = 0;
  let sinSonidoCredito = 0;

  for (const sp of species) {
    const hasPhoto = Boolean(sp.photoUrl?.trim());
    const missingPhoto = hasPhoto && !sp.fotoCredito?.trim();
    const hasAudio = Boolean(sp.sonidoUrl?.trim());
    const missingAudio = hasAudio && !sp.sonidoCredito?.trim();
    if (missingPhoto) sinFotoCredito++;
    if (missingAudio) sinSonidoCredito++;
    if (missingPhoto || missingAudio) totalPendientes++;
  }

  return { totalPendientes, sinFotoCredito, sinSonidoCredito };
}

const LICENSE_PRESETS = [
  'CC BY-NC',
  'CC BY',
  'CC BY-SA',
  'CC BY-NC-SA',
  'CC0',
  'Autoría CBLS',
];

export const PendingCreditsAdminModal: React.FC<
  PendingCreditsAdminModalProps
> = ({ open, species, isAdmin, onSaveSpecies, onClose }) => {
  const [filterTab, setFilterTab] = useState<PendingFilterTab>('todos');
  const [taxonFilter, setTaxonFilter] = useState<TaxonGroup | 'Todos'>('Todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [visibleLimit, setVisibleLimit] = useState<number>(40);
  const [drafts, setDrafts] = useState<Record<string, CreditDraftRow>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savingBatch, setSavingBatch] = useState<boolean>(false);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<{
    tone: 'ok' | 'err';
    text: string;
  } | null>(null);

  const counts = useMemo(
    () => contarCreditosPendientesCBLS(species),
    [species],
  );

  const pendingSpecies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return species
      .filter((sp) => {
        const hasPhoto = Boolean(sp.photoUrl?.trim());
        const missingPhoto = hasPhoto && !sp.fotoCredito?.trim();
        const hasAudio = Boolean(sp.sonidoUrl?.trim());
        const missingAudio = hasAudio && !sp.sonidoCredito?.trim();

        if (filterTab === 'foto' && !missingPhoto) return false;
        if (filterTab === 'audio' && !missingAudio) return false;
        if (filterTab === 'todos' && !missingPhoto && !missingAudio) return false;

        if (taxonFilter !== 'Todos' && sp.taxon !== taxonFilter) return false;

        if (q) {
          const hay =
            `${sp.commonName} ${sp.scientificName} ${sp.catalogCode} ${sp.taxon}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.commonName.localeCompare(b.commonName, 'es'));
  }, [species, filterTab, taxonFilter, searchQuery]);

  const dirtyIds = useMemo(() => {
    const list: string[] = [];
    for (const [id, d] of Object.entries(drafts)) {
      const sp = species.find((s) => s.id === id);
      if (!sp) continue;
      const changed =
        (d.fotoCredito.trim() !== (sp.fotoCredito || '').trim() &&
          d.fotoCredito.trim().length > 0) ||
        (d.fotoLicencia.trim() !== (sp.fotoLicencia || '').trim() &&
          d.fotoLicencia.trim().length > 0) ||
        (d.fotoFuenteUrl.trim() !== (sp.fotoFuenteUrl || '').trim() &&
          d.fotoFuenteUrl.trim().length > 0) ||
        (d.sonidoCredito.trim() !== (sp.sonidoCredito || '').trim() &&
          d.sonidoCredito.trim().length > 0);
      if (changed) list.push(id);
    }
    return list;
  }, [drafts, species]);

  if (!open || !isAdmin) return null;

  const getRowDraft = (sp: SpeciesRecord): CreditDraftRow =>
    drafts[sp.id] ?? {
      fotoCredito: sp.fotoCredito || '',
      fotoLicencia: sp.fotoLicencia || '',
      fotoFuenteUrl: sp.fotoFuenteUrl || '',
      sonidoCredito: sp.sonidoCredito || '',
    };

  const updateRowField = (
    sp: SpeciesRecord,
    field: keyof CreditDraftRow,
    value: string,
  ) => {
    setFeedback(null);
    setDrafts((prev) => {
      const base = prev[sp.id] ?? {
        fotoCredito: sp.fotoCredito || '',
        fotoLicencia: sp.fotoLicencia || '',
        fotoFuenteUrl: sp.fotoFuenteUrl || '',
        sonidoCredito: sp.sonidoCredito || '',
      };
      return {
        ...prev,
        [sp.id]: {
          ...base,
          [field]: value,
        },
      };
    });
  };

  const buildSafeCreditUpdatedSpecies = (
    sp: SpeciesRecord,
    row: CreditDraftRow,
  ): SpeciesRecord => {
    // CRITICAL: Preserve photoUrl, sonidoUrl, huellaUrl, id, regionBiogeografica and all existing data intact.
    // Never overwrite existing URLs or credits with blank strings.
    const nextFotoCredito =
      row.fotoCredito.trim() || sp.fotoCredito?.trim() || undefined;
    const nextFotoLicencia =
      row.fotoLicencia.trim() || sp.fotoLicencia?.trim() || undefined;
    const nextFotoFuenteUrl =
      row.fotoFuenteUrl.trim() || sp.fotoFuenteUrl?.trim() || undefined;
    const nextSonidoCredito =
      row.sonidoCredito.trim() || sp.sonidoCredito?.trim() || undefined;

    return {
      ...sp,
      photoUrl: sp.photoUrl,
      sonidoUrl: sp.sonidoUrl,
      huellaUrl: sp.huellaUrl,
      fotoCredito: nextFotoCredito,
      fotoLicencia: nextFotoLicencia,
      fotoFuenteUrl: nextFotoFuenteUrl,
      sonidoCredito: nextSonidoCredito,
      updatedAt: new Date().toISOString(),
    };
  };

  const handleSaveOne = async (sp: SpeciesRecord) => {
    const row = getRowDraft(sp);
    const hasAnyInput = Boolean(
      row.fotoCredito.trim() ||
        row.fotoLicencia.trim() ||
        row.fotoFuenteUrl.trim() ||
        row.sonidoCredito.trim(),
    );
    if (!hasAnyInput) {
      setFeedback({
        tone: 'err',
        text: `Ingresa al menos un crédito para ${sp.commonName} antes de guardar.`,
      });
      return;
    }

    setSavingId(sp.id);
    setFeedback(null);
    try {
      const updated = buildSafeCreditUpdatedSpecies(sp, row);
      const ok = await onSaveSpecies(updated);
      if (ok === false) {
        setFeedback({
          tone: 'err',
          text: `No se pudo guardar el crédito de ${sp.commonName}.`,
        });
      } else {
        setSavedIds((prev) => ({ ...prev, [sp.id]: true }));
        setDrafts((prev) => {
          const copy = { ...prev };
          delete copy[sp.id];
          return copy;
        });
        setFeedback({
          tone: 'ok',
          text: `Créditos guardados para ${sp.commonName} sin alterar fotoUrl ni sonidoUrl.`,
        });
      }
    } catch {
      setFeedback({
        tone: 'err',
        text: `Error al sincronizar créditos de ${sp.commonName}.`,
      });
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveAllDirty = async () => {
    if (dirtyIds.length === 0 || savingBatch) return;
    setSavingBatch(true);
    setFeedback(null);
    let savedCount = 0;
    const newlySaved: Record<string, boolean> = {};
    const remainingDrafts = { ...drafts };

    try {
      for (const id of dirtyIds) {
        const sp = species.find((s) => s.id === id);
        const row = drafts[id];
        if (!sp || !row) continue;
        const updated = buildSafeCreditUpdatedSpecies(sp, row);
        const ok = await onSaveSpecies(updated);
        if (ok !== false) {
          savedCount++;
          newlySaved[id] = true;
          delete remainingDrafts[id];
        }
      }
      setSavedIds((prev) => ({ ...prev, ...newlySaved }));
      setDrafts(remainingDrafts);
      setFeedback({
        tone: 'ok',
        text: `${savedCount} ficha${savedCount === 1 ? '' : 's'} actualizada${savedCount === 1 ? '' : 's'} correctamente.`,
      });
    } catch {
      setFeedback({
        tone: 'err',
        text: 'Ocurrió un error al guardar el lote de créditos.',
      });
    } finally {
      setSavingBatch(false);
    }
  };

  const displayedSpecies = pendingSpecies.slice(0, visibleLimit);

  return (
    <div
      className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/75 p-2 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pending-credits-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-orange-500/35 bg-[#06150f] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-900/80 bg-[#081c14] px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Camera className="h-4 w-4 text-orange-400" />
              <h2
                id="pending-credits-modal-title"
                className="text-base font-bold text-white"
              >
                Créditos pendientes (Editor ADMIN)
              </h2>
              <span className="rounded-md border border-orange-500/40 bg-orange-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-orange-300">
                {counts.totalPendientes} pendientes
              </span>
            </div>
            <p className="mt-0.5 text-xs text-emerald-200/75">
              Edición rápida inline de{' '}
              <span className="font-medium text-orange-300">fotoCredito</span>,{' '}
              <span className="font-medium text-orange-300">fotoLicencia</span>,{' '}
              <span className="font-medium text-orange-300">fotoFuenteUrl</span>{' '}
              y{' '}
              <span className="font-medium text-orange-300">sonidoCredito</span>{' '}
              sin sobrescribir URLs existentes.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {dirtyIds.length > 0 && (
              <Button
                tone="primary"
                disabled={savingBatch}
                onClick={() => void handleSaveAllDirty()}
                className="min-h-9 text-xs"
              >
                <Save className="h-3.5 w-3.5" />
                {savingBatch
                  ? 'Guardando lote…'
                  : `Guardar cambios (${dirtyIds.length})`}
              </Button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar editor de créditos pendientes"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-800/70 bg-[#0b1f18] text-emerald-200 transition hover:border-orange-400/60 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Filter bar */}
        <div className="space-y-2.5 border-b border-emerald-900/70 bg-[#071711] px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                {
                  id: 'todos',
                  label: `Todos (${counts.totalPendientes})`,
                },
                {
                  id: 'foto',
                  label: `Sin crédito de foto (${counts.sinFotoCredito})`,
                },
                {
                  id: 'audio',
                  label: `Sin crédito de audio (${counts.sinSonidoCredito})`,
                },
              ] as const
            ).map((tab) => {
              const active = filterTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFilterTab(tab.id);
                    setVisibleLimit(40);
                  }}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'border-orange-400/70 bg-orange-500/20 text-orange-200'
                      : 'border-emerald-900/80 bg-[#0b1f18] text-emerald-200/75 hover:border-emerald-600/60 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
            <div className="relative sm:col-span-8">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-emerald-300/60" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleLimit(40);
                }}
                placeholder="Buscar especie por nombre común, científico o código..."
                className={`${inputClassName} min-h-9 pl-9 text-xs`}
              />
            </div>
            <div className="sm:col-span-4">
              <select
                aria-label="Filtrar por grupo taxonómico"
                value={taxonFilter}
                onChange={(e) => {
                  setTaxonFilter(e.target.value as TaxonGroup | 'Todos');
                  setVisibleLimit(40);
                }}
                className={`${inputClassName} min-h-9 text-xs`}
              >
                <option value="Todos">Todos los grupos</option>
                {TAXON_GROUPS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {feedback && (
            <div
              role="status"
              className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs ${
                feedback.tone === 'ok'
                  ? 'border-emerald-500/45 bg-emerald-950/50 text-emerald-100'
                  : 'border-rose-500/45 bg-rose-950/40 text-rose-100'
              }`}
            >
              {feedback.tone === 'ok' ? (
                <Check className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-300" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}
        </div>

        {/* Rows */}
        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-4 py-3.5 sm:px-5">
          {displayedSpecies.length === 0 ? (
            <div className="rounded-xl border border-emerald-800/60 bg-[#0b1f18] p-6 text-center text-sm text-emerald-200/80">
              No hay especies con créditos pendientes en este filtro.
            </div>
          ) : (
            displayedSpecies.map((sp) => {
              const row = getRowDraft(sp);
              const hasPhoto = Boolean(sp.photoUrl?.trim());
              const missingPhoto = hasPhoto && !sp.fotoCredito?.trim();
              const hasAudio = Boolean(sp.sonidoUrl?.trim());
              const missingAudio = hasAudio && !sp.sonidoCredito?.trim();
              const isSaving = savingId === sp.id;
              const isDirty = dirtyIds.includes(sp.id);

              return (
                <div
                  key={sp.id}
                  className="rounded-xl border border-emerald-900/75 bg-[#091c15] p-3 transition hover:border-orange-500/35"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                    {/* Thumbnail */}
                    <div className="flex items-center gap-3 sm:w-56 sm:shrink-0">
                      <img
                        src={resolverFotoUrlEspecieCBLS(sp)}
                        alt={sp.commonName}
                        loading="lazy"
                        className="h-14 w-14 shrink-0 rounded-lg border border-emerald-800/70 bg-black/50 object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-white">
                          {sp.commonName}
                        </p>
                        <p className="truncate text-[11px] italic text-emerald-200/75">
                          {sp.scientificName}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          <span className="font-mono text-[10px] text-emerald-300/75">
                            {sp.catalogCode}
                          </span>
                          <span className="rounded bg-emerald-950/80 px-1.5 py-0.5 text-[10px] text-emerald-200/85">
                            {sp.taxon}
                          </span>
                          {missingPhoto && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-medium text-orange-300">
                              <Camera className="h-2.5 w-2.5" /> Foto
                            </span>
                          )}
                          {missingAudio && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-medium text-orange-300">
                              <Volume2 className="h-2.5 w-2.5" /> Audio
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Inline Credit Inputs */}
                    <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-12">
                      {hasPhoto && (
                        <>
                          <div className="sm:col-span-5">
                            <label className="mb-0.5 block text-[10px] font-semibold text-orange-300">
                              Crédito fotográfico (fotoCredito)
                            </label>
                            <input
                              type="text"
                              value={row.fotoCredito}
                              onChange={(e) =>
                                updateRowField(sp, 'fotoCredito', e.target.value)
                              }
                              placeholder="Ej. Nombre Autor · iNaturalist / CBLS"
                              className={`${inputClassName} min-h-8 text-xs text-orange-200 placeholder:text-emerald-200/40`}
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="mb-0.5 block text-[10px] font-semibold text-orange-300/85">
                              Licencia (fotoLicencia)
                            </label>
                            <input
                              type="text"
                              list={`lic-list-${sp.id}`}
                              value={row.fotoLicencia}
                              onChange={(e) =>
                                updateRowField(
                                  sp,
                                  'fotoLicencia',
                                  e.target.value,
                                )
                              }
                              placeholder="CC BY-NC"
                              className={`${inputClassName} min-h-8 text-xs`}
                            />
                            <datalist id={`lic-list-${sp.id}`}>
                              {LICENSE_PRESETS.map((lic) => (
                                <option key={lic} value={lic} />
                              ))}
                            </datalist>
                          </div>
                          <div className="sm:col-span-4">
                            <label className="mb-0.5 block text-[10px] font-semibold text-orange-300/85">
                              URL fuente (fotoFuenteUrl)
                            </label>
                            <div className="flex items-center gap-1">
                              <input
                                type="url"
                                value={row.fotoFuenteUrl}
                                onChange={(e) =>
                                  updateRowField(
                                    sp,
                                    'fotoFuenteUrl',
                                    e.target.value,
                                  )
                                }
                                placeholder="https://www.inaturalist.org/..."
                                className={`${inputClassName} min-h-8 flex-1 text-xs`}
                              />
                              {sp.photoUrl?.startsWith('http') && (
                                <a
                                  href={sp.photoUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Abrir imagen actual en nueva pestaña"
                                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-800/70 bg-[#071711] text-orange-300 hover:border-orange-400/60"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              )}
                            </div>
                          </div>
                        </>
                      )}

                      {hasAudio && (
                        <div className="sm:col-span-9">
                          <label className="mb-0.5 block text-[10px] font-semibold text-orange-300">
                            Crédito de audio (sonidoCredito · {sp.sonidoUrl})
                          </label>
                          <input
                            type="text"
                            value={row.sonidoCredito}
                            onChange={(e) =>
                              updateRowField(
                                sp,
                                'sonidoCredito',
                                e.target.value,
                              )
                            }
                            placeholder="Ej. Autor · Xeno-canto (XC..., CC BY-NC)"
                            className={`${inputClassName} min-h-8 text-xs text-orange-200 placeholder:text-emerald-200/40`}
                          />
                        </div>
                      )}

                      <div className="flex items-end justify-end gap-2 sm:col-span-12">
                        {savedIds[sp.id] && !isDirty && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                            <Check className="h-3.5 w-3.5" /> Guardado
                          </span>
                        )}
                        <Button
                          tone={isDirty ? 'primary' : 'secondary'}
                          disabled={isSaving || savingBatch}
                          onClick={() => void handleSaveOne(sp)}
                          className="min-h-8 px-3 text-xs"
                        >
                          <Save className="h-3.5 w-3.5" />
                          {isSaving ? 'Guardando…' : 'Guardar'}
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {pendingSpecies.length > visibleLimit && (
            <div className="pt-2 text-center">
              <Button
                tone="secondary"
                onClick={() => setVisibleLimit((prev) => prev + 40)}
                className="min-h-9 text-xs"
              >
                Mostrar 40 más ({pendingSpecies.length - visibleLimit}{' '}
                restantes)
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
