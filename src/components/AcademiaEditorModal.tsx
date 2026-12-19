import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ImagePlus,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AcademiaBiosecurityItem,
  AcademiaCardItem,
  AcademiaMythCard,
  AcademiaSalamandrasContent,
  AcademiaSimulatorCase,
  AcademiaStationId,
} from '../types/academia';
import {
  comprimirImagenAcademiaDataUrl,
  createDefaultAcademiaSalamandrasContent,
} from '../utils/academiaSalamandrasData';
import { Button, inputClassName, textareaClassName } from './ui';

interface AcademiaEditorModalProps {
  open: boolean;
  activeStation: AcademiaStationId;
  content: AcademiaSalamandrasContent;
  onSave: (next: AcademiaSalamandrasContent) => Promise<void> | void;
  onRestoreDefaults: () => Promise<void> | void;
  onClose: () => void;
}

const STATION_LIST: Array<{ id: AcademiaStationId; label: string }> = [
  { id: 'estacion-1', label: 'Estación 1 · Anatomía' },
  { id: 'estacion-2', label: 'Estación 2 · Géneros' },
  { id: 'estacion-3', label: 'Estación 3 · Bolitoglossa' },
  { id: 'estacion-4', label: 'Estación 4 · Simulador sp.' },
  { id: 'estacion-5', label: 'Estación 5 · Bioseguridad y Fotos' },
];

/**
 * Reusable image editor block that NEVER overwrites an existing imageUrl with ""/null
 * unless the ADMIN explicitly clicks "Quitar imagen".
 */
const EditableImageControls: React.FC<{
  imageUrl?: string;
  imageCredit?: string;
  label?: string;
  onChangeImageUrl: (nextUrl: string) => void;
  onRemoveImage: () => void;
  onChangeCredit: (nextCredit: string) => void;
}> = ({
  imageUrl,
  imageCredit,
  label = 'Imagen de la tarjeta (URL, ruta local o archivo offline)',
  onChangeImageUrl,
  onRemoveImage,
  onChangeCredit,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [urlDraft, setUrlDraft] = useState<string>(
    imageUrl && !imageUrl.startsWith('data:') ? imageUrl : '',
  );
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    setUrlDraft(imageUrl && !imageUrl.startsWith('data:') ? imageUrl : '');
  }, [imageUrl]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const dataUrl = await comprimirImagenAcademiaDataUrl(file);
      onChangeImageUrl(dataUrl);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'No se pudo procesar la imagen.',
      );
    } finally {
      setUploading(false);
    }
  };

  const hasImage = Boolean((imageUrl || '').trim());
  const isDataUrl = Boolean(imageUrl?.startsWith('data:'));

  return (
    <div className="space-y-2.5 rounded-xl border border-emerald-800/60 bg-[#05120d] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-emerald-100">{label}</span>
        {hasImage && (
          <button
            type="button"
            onClick={onRemoveImage}
            className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[11px] font-medium text-rose-200 transition hover:bg-rose-500/20"
          >
            <Trash2 className="h-3 w-3" />
            Quitar imagen
          </button>
        )}
      </div>

      {hasImage && (
        <div className="flex items-center gap-3 rounded-lg border border-emerald-900/70 bg-[#071711] p-2">
          <img
            src={imageUrl}
            alt="Vista previa actual"
            referrerPolicy="no-referrer"
            className="h-14 w-20 shrink-0 rounded-md object-cover bg-[#040D09]"
          />
          <div className="min-w-0 flex-1 text-[11px] text-emerald-200/80">
            <p className="font-medium text-emerald-100">
              {isDataUrl
                ? 'Imagen local optimizada (guardada en IndexedDB para uso offline)'
                : 'Imagen vinculada por URL o ruta local'}
            </p>
            {!isDataUrl && (
              <p className="truncate font-mono text-[10px] text-emerald-300/70">
                {imageUrl}
              </p>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]">
        <input
          type="text"
          value={urlDraft}
          onChange={(e) => {
            const val = e.target.value;
            setUrlDraft(val);
            // Strictly preserve previous image if the user leaves the text box empty
            if (val.trim()) {
              onChangeImageUrl(val.trim());
            }
          }}
          placeholder="Ej. /academia/surco-nasolabial.png o https://..."
          className={`${inputClassName} min-h-10 text-xs`}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-control border border-emerald-500/45 bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/25 disabled:opacity-50"
        >
          {uploading ? (
            <Upload className="h-3.5 w-3.5 animate-pulse" />
          ) : (
            <ImagePlus className="h-3.5 w-3.5" />
          )}
          {uploading ? 'Optimizando…' : 'Subir imagen local'}
        </button>
      </div>

      {uploadError && (
        <p role="alert" className="text-[11px] text-rose-300">
          {uploadError}
        </p>
      )}

      <input
        type="text"
        value={imageCredit || ''}
        onChange={(e) => onChangeCredit(e.target.value)}
        placeholder="Crédito de la imagen (opcional, ej. Prof. Jorge Carvajal / Brigada CBLS)"
        className={`${inputClassName} min-h-9 text-xs`}
      />
    </div>
  );
};

export const AcademiaEditorModal: React.FC<AcademiaEditorModalProps> = ({
  open,
  activeStation,
  content,
  onSave,
  onRestoreDefaults,
  onClose,
}) => {
  const [editingStation, setEditingStation] =
    useState<AcademiaStationId>(activeStation);
  const [draft, setDraft] = useState<AcademiaSalamandrasContent>(content);
  const [saving, setSaving] = useState<boolean>(false);
  const [confirmRestore, setConfirmRestore] = useState<boolean>(false);

  useEffect(() => {
    if (!open) return;
    setEditingStation(activeStation);
    setDraft(JSON.parse(JSON.stringify(content)) as AcademiaSalamandrasContent);
    setConfirmRestore(false);
  }, [open, activeStation, content]);

  if (!open) return null;

  const currentMeta = draft.stations[editingStation];

  const updateStationMeta = (
    patch: Partial<AcademiaSalamandrasContent['stations'][AcademiaStationId]>,
  ) => {
    setDraft((prev) => ({
      ...prev,
      stations: {
        ...prev.stations,
        [editingStation]: {
          ...prev.stations[editingStation],
          ...patch,
        },
      },
    }));
  };

  // Preserve existing imageUrl strictly when patching card text fields
  const updateCardList = (
    listKey:
      | 'estacion1Anatomia'
      | 'estacion2Generos'
      | 'estacion3Bolitoglossa'
      | 'estacion4GuiaCautela'
      | 'estacion5FotografiaPasos',
    cardId: string,
    patch: Partial<AcademiaCardItem>,
    allowImageRemoval = false,
  ) => {
    setDraft((prev) => ({
      ...prev,
      [listKey]: prev[listKey].map((item) => {
        if (item.id !== cardId) return item;
        const nextImagenUrl = allowImageRemoval
          ? patch.imagenUrl
          : patch.imagenUrl !== undefined && patch.imagenUrl.trim()
            ? patch.imagenUrl.trim()
            : item.imagenUrl;
        return {
          ...item,
          ...patch,
          imagenUrl: nextImagenUrl,
        };
      }),
    }));
  };

  const addCardToList = (
    listKey:
      | 'estacion1Anatomia'
      | 'estacion2Generos'
      | 'estacion3Bolitoglossa'
      | 'estacion4GuiaCautela'
      | 'estacion5FotografiaPasos',
  ) => {
    const newItem: AcademiaCardItem = {
      id: `custom-${Date.now()}`,
      titulo:
        listKey === 'estacion2Generos'
          ? 'Nuevo género o grupo'
          : listKey === 'estacion3Bolitoglossa'
            ? 'Nueva especie de Bolitoglossa'
            : listKey === 'estacion5FotografiaPasos'
              ? 'Nuevo paso fotográfico'
              : 'Nueva tarjeta educativa',
      subtitulo: 'Subtítulo descriptivo',
      etiqueta: 'Nota CBLS',
      rangoAltitudinal:
        listKey === 'estacion3Bolitoglossa' || listKey === 'estacion2Generos'
          ? '~1.500–2.800 m s. n. m.'
          : undefined,
      descripcion: 'Describe aquí los rasgos diagnósticos o conceptos clave.',
      notasCampo: '',
      generoKey: listKey === 'estacion2Generos' ? 'otro' : undefined,
      tamano: listKey === 'estacion2Generos' ? '' : undefined,
      extremidades: listKey === 'estacion2Generos' ? '' : undefined,
      surcosCostales: listKey === 'estacion2Generos' ? '' : undefined,
      microhabitat: listKey === 'estacion2Generos' ? '' : undefined,
    };
    setDraft((prev) => ({
      ...prev,
      [listKey]: [...prev[listKey], newItem],
    }));
  };

  const removeCardFromList = (
    listKey:
      | 'estacion1Anatomia'
      | 'estacion2Generos'
      | 'estacion3Bolitoglossa'
      | 'estacion4GuiaCautela'
      | 'estacion5FotografiaPasos',
    cardId: string,
  ) => {
    setDraft((prev) => ({
      ...prev,
      [listKey]: prev[listKey].filter((item) => item.id !== cardId),
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({
        ...draft,
        updatedAt: new Date().toISOString(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmRestore = async () => {
    setSaving(true);
    try {
      await onRestoreDefaults();
      setDraft(createDefaultAcademiaSalamandrasContent());
      setConfirmRestore(false);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const renderCardEditorList = (
    listKey:
      | 'estacion1Anatomia'
      | 'estacion2Generos'
      | 'estacion3Bolitoglossa'
      | 'estacion4GuiaCautela'
      | 'estacion5FotografiaPasos',
    sectionTitle: string,
    options?: {
      showAltitude?: boolean;
      showGenusFields?: boolean;
      showImage?: boolean;
    },
  ) => {
    const items = draft[listKey];
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-semibold text-white">{sectionTitle}</h4>
          <button
            type="button"
            onClick={() => addCardToList(listKey)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-emerald-500/45 bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/25"
          >
            <Plus className="h-3.5 w-3.5" />
            Agregar nueva tarjeta
          </button>
        </div>

        {items.map((item, idx) => (
          <div
            key={item.id}
            className="space-y-3 rounded-xl border border-emerald-800/70 bg-[#0b1f18] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-emerald-300/80">
                Tarjeta {idx + 1}
              </span>
              <button
                type="button"
                onClick={() => removeCardFromList(listKey, item.id)}
                className="inline-flex items-center gap-1 rounded-md border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-200 transition hover:bg-rose-500/20"
              >
                <Trash2 className="h-3 w-3" />
                Eliminar tarjeta
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={item.titulo}
                onChange={(e) =>
                  updateCardList(listKey, item.id, { titulo: e.target.value })
                }
                placeholder="Título"
                className={`${inputClassName} min-h-10 text-xs font-semibold`}
              />
              <input
                type="text"
                value={item.subtitulo || ''}
                onChange={(e) =>
                  updateCardList(listKey, item.id, { subtitulo: e.target.value })
                }
                placeholder="Subtítulo (opcional)"
                className={`${inputClassName} min-h-10 text-xs`}
              />
              <input
                type="text"
                value={item.etiqueta || ''}
                onChange={(e) =>
                  updateCardList(listKey, item.id, { etiqueta: e.target.value })
                }
                placeholder="Etiqueta / categoría breve"
                className={`${inputClassName} min-h-10 text-xs`}
              />
              {options?.showAltitude && (
                <input
                  type="text"
                  value={item.rangoAltitudinal || ''}
                  onChange={(e) =>
                    updateCardList(listKey, item.id, {
                      rangoAltitudinal: e.target.value,
                    })
                  }
                  placeholder="Rango altitudinal (ej. ~2.000–3.400+ m)"
                  className={`${inputClassName} min-h-10 text-xs`}
                />
              )}
            </div>

            {options?.showGenusFields && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={item.tamano || ''}
                  onChange={(e) =>
                    updateCardList(listKey, item.id, { tamano: e.target.value })
                  }
                  placeholder="Tamaño corporal"
                  className={`${inputClassName} min-h-10 text-xs`}
                />
                <input
                  type="text"
                  value={item.extremidades || ''}
                  onChange={(e) =>
                    updateCardList(listKey, item.id, {
                      extremidades: e.target.value,
                    })
                  }
                  placeholder="Extremidades / dedos"
                  className={`${inputClassName} min-h-10 text-xs`}
                />
                <input
                  type="text"
                  value={item.surcosCostales || ''}
                  onChange={(e) =>
                    updateCardList(listKey, item.id, {
                      surcosCostales: e.target.value,
                    })
                  }
                  placeholder="Surcos costales"
                  className={`${inputClassName} min-h-10 text-xs`}
                />
                <input
                  type="text"
                  value={item.microhabitat || ''}
                  onChange={(e) =>
                    updateCardList(listKey, item.id, {
                      microhabitat: e.target.value,
                    })
                  }
                  placeholder="Microhábitat principal"
                  className={`${inputClassName} min-h-10 text-xs`}
                />
              </div>
            )}

            <textarea
              rows={3}
              value={item.descripcion}
              onChange={(e) =>
                updateCardList(listKey, item.id, { descripcion: e.target.value })
              }
              placeholder="Texto principal"
              className={`${textareaClassName} text-xs`}
            />

            <textarea
              rows={2}
              value={item.notasCampo || ''}
              onChange={(e) =>
                updateCardList(listKey, item.id, { notasCampo: e.target.value })
              }
              placeholder="Nota de campo / consejo práctico"
              className={`${textareaClassName} text-xs`}
            />

            {options?.showImage !== false && (
              <EditableImageControls
                imageUrl={item.imagenUrl}
                imageCredit={item.imagenCredito}
                onChangeImageUrl={(nextUrl) =>
                  updateCardList(listKey, item.id, { imagenUrl: nextUrl })
                }
                onRemoveImage={() =>
                  updateCardList(listKey, item.id, { imagenUrl: '' }, true)
                }
                onChangeCredit={(nextCredit) =>
                  updateCardList(listKey, item.id, { imagenCredito: nextCredit })
                }
              />
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Editar módulo Academia CBLS: Salamandras"
      className="fixed inset-0 z-[90] flex items-end justify-center bg-[#020805]/85 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl border border-emerald-700/60 bg-[#071711] text-emerald-50 shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-emerald-900/70 bg-[#091a14] px-5 py-4">
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-white">
              Editor Administrador · Academia CBLS: Salamandras
            </h3>
            <p className="text-xs text-emerald-200/75">
              Los cambios se guardan inmediatamente en IndexedDB para uso offline (no alteran el catálogo oficial).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar editor"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-800/70 bg-[#0b1f18] text-emerald-200 hover:border-emerald-400/60 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Station Selector Bar */}
        <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-emerald-900/60 bg-[#05120d] px-4 py-2.5">
          {STATION_LIST.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setEditingStation(st.id)}
              className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                editingStation === st.id
                  ? 'bg-primary text-primary-foreground font-semibold'
                  : 'border border-emerald-900/70 bg-[#0b1f18] text-emerald-200 hover:border-emerald-500/50'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        {/* Scrollable Editor Body */}
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {/* Station Header Metadata */}
          <div className="space-y-3 rounded-xl border border-emerald-800/60 bg-[#091a14] p-4">
            <h4 className="text-sm font-semibold text-white">
              Encabezado de la estación
            </h4>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={currentMeta.titulo}
                onChange={(e) => updateStationMeta({ titulo: e.target.value })}
                placeholder="Título de la estación"
                className={`${inputClassName} min-h-10 text-xs font-semibold`}
              />
              <input
                type="text"
                value={currentMeta.subtitulo}
                onChange={(e) => updateStationMeta({ subtitulo: e.target.value })}
                placeholder="Subtítulo de la estación"
                className={`${inputClassName} min-h-10 text-xs`}
              />
            </div>
            <textarea
              rows={2}
              value={currentMeta.resumen}
              onChange={(e) => updateStationMeta({ resumen: e.target.value })}
              placeholder="Resumen introductorio"
              className={`${textareaClassName} text-xs`}
            />
            <input
              type="text"
              value={currentMeta.notaDestacada || ''}
              onChange={(e) =>
                updateStationMeta({ notaDestacada: e.target.value })
              }
              placeholder="Nota destacada de campo"
              className={`${inputClassName} min-h-10 text-xs`}
            />
          </div>

          {/* Station-Specific Editable Blocks */}
          {editingStation === 'estacion-1' && (
            <>
              <div className="space-y-3 rounded-xl border border-emerald-800/60 bg-[#091a14] p-4">
                <h4 className="text-sm font-semibold text-white">
                  Franjas del gradiente altitudinal
                </h4>
                {draft.altitudeBands.map((band) => (
                  <div
                    key={band.id}
                    className="space-y-2 rounded-lg border border-emerald-900/70 bg-[#0b1f18] p-3"
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        value={band.nombre}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            altitudeBands: prev.altitudeBands.map((b) =>
                              b.id === band.id ? { ...b, nombre: e.target.value } : b,
                            ),
                          }))
                        }
                        className={`${inputClassName} min-h-9 text-xs font-semibold sm:col-span-2`}
                      />
                      <div className="flex items-center gap-1.5 text-xs font-mono text-emerald-200">
                        <input
                          type="number"
                          value={band.minM}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              altitudeBands: prev.altitudeBands.map((b) =>
                                b.id === band.id
                                  ? { ...b, minM: Number(e.target.value) || 0 }
                                  : b,
                              ),
                            }))
                          }
                          className={`${inputClassName} min-h-9 px-2 text-xs`}
                        />
                        <span>–</span>
                        <input
                          type="number"
                          value={band.maxM}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              altitudeBands: prev.altitudeBands.map((b) =>
                                b.id === band.id
                                  ? { ...b, maxM: Number(e.target.value) || 0 }
                                  : b,
                              ),
                            }))
                          }
                          className={`${inputClassName} min-h-9 px-2 text-xs`}
                        />
                      </div>
                    </div>
                    <input
                      type="text"
                      value={band.especiesClave}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          altitudeBands: prev.altitudeBands.map((b) =>
                            b.id === band.id
                              ? { ...b, especiesClave: e.target.value }
                              : b,
                          ),
                        }))
                      }
                      placeholder="Especies clave en esta franja"
                      className={`${inputClassName} min-h-9 text-xs`}
                    />
                    <textarea
                      rows={2}
                      value={band.notasCampo}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          altitudeBands: prev.altitudeBands.map((b) =>
                            b.id === band.id
                              ? { ...b, notasCampo: e.target.value }
                              : b,
                          ),
                        }))
                      }
                      placeholder="Notas de campo"
                      className={`${textareaClassName} text-xs`}
                    />
                  </div>
                ))}
              </div>
              {renderCardEditorList(
                'estacion1Anatomia',
                'Tarjetas de anatomía Plethodontidae',
                { showAltitude: true, showImage: true },
              )}
            </>
          )}

          {editingStation === 'estacion-2' && (
            <>
              {renderCardEditorList(
                'estacion2Generos',
                'Tarjetas de géneros (Bolitoglossa, Nototriton, Oedipina)',
                { showAltitude: true, showGenusFields: true, showImage: true },
              )}
              <div className="space-y-2.5 rounded-xl border border-emerald-800/60 bg-[#091a14] p-4">
                <h4 className="text-sm font-semibold text-white">
                  Nota clave: Conteo de surcos costales
                </h4>
                <input
                  type="text"
                  value={draft.estacion2NotaSurcos.titulo}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      estacion2NotaSurcos: {
                        ...prev.estacion2NotaSurcos,
                        titulo: e.target.value,
                      },
                    }))
                  }
                  className={`${inputClassName} min-h-10 text-xs font-semibold`}
                />
                <textarea
                  rows={2}
                  value={draft.estacion2NotaSurcos.descripcion}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      estacion2NotaSurcos: {
                        ...prev.estacion2NotaSurcos,
                        descripcion: e.target.value,
                      },
                    }))
                  }
                  className={`${textareaClassName} text-xs`}
                />
                <input
                  type="text"
                  value={draft.estacion2NotaSurcos.notasCampo}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      estacion2NotaSurcos: {
                        ...prev.estacion2NotaSurcos,
                        notasCampo: e.target.value,
                      },
                    }))
                  }
                  className={`${inputClassName} min-h-10 text-xs`}
                />
              </div>
            </>
          )}

          {editingStation === 'estacion-3' &&
            renderCardEditorList(
              'estacion3Bolitoglossa',
              'Fichas diagnósticas de Bolitoglossa',
              { showAltitude: true, showImage: true },
            )}

          {editingStation === 'estacion-4' && (
            <>
              {renderCardEditorList(
                'estacion4GuiaCautela',
                'Guía de cautela taxonómica',
                { showAltitude: false, showImage: true },
              )}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-white">
                    Casos del Simulador («¿Especie exacta o sp.?»)
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      const newCase: AcademiaSimulatorCase = {
                        id: `sim-custom-${Date.now()}`,
                        titulo: `Caso ${draft.estacion4SimuladorCasos.length + 1} · Nuevo caso de campo`,
                        contexto: 'Describe la observación en campo.',
                        altitud: '2.200 m s. n. m.',
                        evidenciaDisponible: 'Foto dorsal y notas de microhábitat.',
                        opciones: [
                          {
                            id: `opt-${Date.now()}-1`,
                            texto: 'Asignar especie exacta sin ver caracteres diagnósticos.',
                            esCorrecta: false,
                            retroalimentacion: 'Sin caracteres diagnósticos claros es riesgoso forzar un epíteto.',
                          },
                          {
                            id: `opt-${Date.now()}-2`,
                            texto: 'Registrar como género sp. con fotos y altitud para curaduría.',
                            esCorrecta: true,
                            retroalimentacion: 'Correcto: prioriza rigor científico cuando la evidencia es parcial.',
                          },
                        ],
                      };
                      setDraft((prev) => ({
                        ...prev,
                        estacion4SimuladorCasos: [
                          ...prev.estacion4SimuladorCasos,
                          newCase,
                        ],
                      }));
                    }}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-emerald-500/45 bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/25"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Agregar nuevo caso
                  </button>
                </div>

                {draft.estacion4SimuladorCasos.map((simCase, idx) => (
                  <div
                    key={simCase.id}
                    className="space-y-2.5 rounded-xl border border-emerald-800/70 bg-[#0b1f18] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-emerald-300/80">
                        Simulador · Caso {idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            estacion4SimuladorCasos:
                              prev.estacion4SimuladorCasos.filter(
                                (c) => c.id !== simCase.id,
                              ),
                          }))
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3 w-3" />
                        Eliminar caso
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={simCase.titulo}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            estacion4SimuladorCasos:
                              prev.estacion4SimuladorCasos.map((c) =>
                                c.id === simCase.id
                                  ? { ...c, titulo: e.target.value }
                                  : c,
                              ),
                          }))
                        }
                        className={`${inputClassName} min-h-10 text-xs font-semibold`}
                      />
                      <input
                        type="text"
                        value={simCase.altitud || ''}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            estacion4SimuladorCasos:
                              prev.estacion4SimuladorCasos.map((c) =>
                                c.id === simCase.id
                                  ? { ...c, altitud: e.target.value }
                                  : c,
                              ),
                          }))
                        }
                        placeholder="Altitud de referencia"
                        className={`${inputClassName} min-h-10 text-xs`}
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={simCase.contexto}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          estacion4SimuladorCasos:
                            prev.estacion4SimuladorCasos.map((c) =>
                              c.id === simCase.id
                                ? { ...c, contexto: e.target.value }
                                : c,
                            ),
                        }))
                      }
                      className={`${textareaClassName} text-xs`}
                    />
                    <EditableImageControls
                      imageUrl={simCase.imagenUrl}
                      imageCredit={simCase.imagenCredito}
                      label="Imagen opcional del caso"
                      onChangeImageUrl={(nextUrl) =>
                        setDraft((prev) => ({
                          ...prev,
                          estacion4SimuladorCasos:
                            prev.estacion4SimuladorCasos.map((c) =>
                              c.id === simCase.id
                                ? { ...c, imagenUrl: nextUrl }
                                : c,
                            ),
                        }))
                      }
                      onRemoveImage={() =>
                        setDraft((prev) => ({
                          ...prev,
                          estacion4SimuladorCasos:
                            prev.estacion4SimuladorCasos.map((c) =>
                              c.id === simCase.id
                                ? { ...c, imagenUrl: '' }
                                : c,
                            ),
                        }))
                      }
                      onChangeCredit={(nextCredit) =>
                        setDraft((prev) => ({
                          ...prev,
                          estacion4SimuladorCasos:
                            prev.estacion4SimuladorCasos.map((c) =>
                              c.id === simCase.id
                                ? { ...c, imagenCredito: nextCredit }
                                : c,
                            ),
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
            </>
          )}

          {editingStation === 'estacion-5' && (
            <>
              <div className="space-y-3 rounded-xl border border-emerald-800/60 bg-[#091a14] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-white">
                    Checklist de Bioseguridad (Bd / Bsal)
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      const nextItem: AcademiaBiosecurityItem = {
                        id: `bio-custom-${Date.now()}`,
                        titulo: `${draft.estacion5BioseguridadChecklist.length + 1}. Nuevo paso de bioseguridad`,
                        descripcion: 'Describe la acción preventiva en campo.',
                        notasCampo: '',
                      };
                      setDraft((prev) => ({
                        ...prev,
                        estacion5BioseguridadChecklist: [
                          ...prev.estacion5BioseguridadChecklist,
                          nextItem,
                        ],
                      }));
                    }}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-emerald-500/45 bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/25"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Agregar paso
                  </button>
                </div>

                <EditableImageControls
                  imageUrl={draft.estacion5BioseguridadImagenUrl}
                  imageCredit={draft.estacion5BioseguridadImagenCredito}
                  label="Imagen de referencia para Bioseguridad (opcional)"
                  onChangeImageUrl={(nextUrl) =>
                    setDraft((prev) => ({
                      ...prev,
                      estacion5BioseguridadImagenUrl: nextUrl,
                    }))
                  }
                  onRemoveImage={() =>
                    setDraft((prev) => ({
                      ...prev,
                      estacion5BioseguridadImagenUrl: '',
                    }))
                  }
                  onChangeCredit={(nextCredit) =>
                    setDraft((prev) => ({
                      ...prev,
                      estacion5BioseguridadImagenCredito: nextCredit,
                    }))
                  }
                />

                {draft.estacion5BioseguridadChecklist.map((item) => (
                  <div
                    key={item.id}
                    className="space-y-2 rounded-lg border border-emerald-900/70 bg-[#0b1f18] p-3"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={item.titulo}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            estacion5BioseguridadChecklist:
                              prev.estacion5BioseguridadChecklist.map((b) =>
                                b.id === item.id
                                  ? { ...b, titulo: e.target.value }
                                  : b,
                              ),
                          }))
                        }
                        className={`${inputClassName} min-h-9 flex-1 text-xs font-semibold`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            estacion5BioseguridadChecklist:
                              prev.estacion5BioseguridadChecklist.filter(
                                (b) => b.id !== item.id,
                              ),
                          }))
                        }
                        aria-label="Eliminar paso"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-500/35 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={item.descripcion}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          estacion5BioseguridadChecklist:
                            prev.estacion5BioseguridadChecklist.map((b) =>
                              b.id === item.id
                                ? { ...b, descripcion: e.target.value }
                                : b,
                            ),
                        }))
                      }
                      className={`${textareaClassName} text-xs`}
                    />
                  </div>
                ))}
              </div>

              {renderCardEditorList(
                'estacion5FotografiaPasos',
                'Secuencia de Fotografía Diagnóstica (4 pasos)',
                { showAltitude: false, showImage: true },
              )}

              <div className="space-y-3 rounded-xl border border-emerald-800/60 bg-[#091a14] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-white">
                    Reto «Caza de Mitos en Vereda» (Verdadero / Falso)
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      const nextMyth: AcademiaMythCard = {
                        id: `mito-custom-${Date.now()}`,
                        afirmacion: 'Nueva afirmación de campo para evaluar.',
                        esVerdadero: false,
                        explicacion: 'Explicación científica breve.',
                      };
                      setDraft((prev) => ({
                        ...prev,
                        estacion5Mitos: [...prev.estacion5Mitos, nextMyth],
                      }));
                    }}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-emerald-500/45 bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/25"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Agregar mito
                  </button>
                </div>

                {draft.estacion5Mitos.map((myth) => (
                  <div
                    key={myth.id}
                    className="space-y-2 rounded-lg border border-emerald-900/70 bg-[#0b1f18] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <textarea
                        rows={2}
                        value={myth.afirmacion}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            estacion5Mitos: prev.estacion5Mitos.map((m) =>
                              m.id === myth.id
                                ? { ...m, afirmacion: e.target.value }
                                : m,
                            ),
                          }))
                        }
                        className={`${textareaClassName} flex-1 text-xs`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            estacion5Mitos: prev.estacion5Mitos.filter(
                              (m) => m.id !== myth.id,
                            ),
                          }))
                        }
                        aria-label="Eliminar tarjeta de mito"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-500/35 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-emerald-200/75">
                        Respuesta correcta:
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            estacion5Mitos: prev.estacion5Mitos.map((m) =>
                              m.id === myth.id ? { ...m, esVerdadero: true } : m,
                            ),
                          }))
                        }
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                          myth.esVerdadero
                            ? 'border-emerald-400 bg-emerald-500/25 text-white'
                            : 'border-emerald-900 bg-[#071711] text-emerald-300/70'
                        }`}
                      >
                        Verdadero
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            estacion5Mitos: prev.estacion5Mitos.map((m) =>
                              m.id === myth.id ? { ...m, esVerdadero: false } : m,
                            ),
                          }))
                        }
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                          !myth.esVerdadero
                            ? 'border-amber-400 bg-amber-500/25 text-white'
                            : 'border-emerald-900 bg-[#071711] text-emerald-300/70'
                        }`}
                      >
                        Falso
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={myth.explicacion}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          estacion5Mitos: prev.estacion5Mitos.map((m) =>
                            m.id === myth.id
                              ? { ...m, explicacion: e.target.value }
                              : m,
                          ),
                        }))
                      }
                      placeholder="Explicación de retroalimentación"
                      className={`${textareaClassName} text-xs`}
                    />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-emerald-900/70 bg-[#091a14] px-5 py-3.5">
          <div>
            {confirmRestore ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-amber-200">
                  ¿Restaurar todo el contenido base?
                </span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleConfirmRestore()}
                  className="inline-flex min-h-9 items-center gap-1 rounded-control border border-amber-400/70 bg-amber-500/25 px-3 text-xs font-semibold text-amber-100 hover:bg-amber-500/35"
                >
                  <Check className="h-3.5 w-3.5" />
                  Sí, restaurar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRestore(false)}
                  className="text-xs text-emerald-200/80 underline hover:text-white"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmRestore(true)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-emerald-800/80 bg-[#0b1f18] px-3 text-xs font-medium text-emerald-200/85 hover:border-amber-400/50 hover:text-amber-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restaurar contenido base
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button tone="quiet" onClick={onClose} className="min-h-10 px-4 text-xs">
              Cancelar
            </Button>
            <Button
              tone="primary"
              disabled={saving}
              onClick={() => void handleSave()}
              className="min-h-10 px-4 text-xs"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Guardando…' : 'Guardar cambios'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
