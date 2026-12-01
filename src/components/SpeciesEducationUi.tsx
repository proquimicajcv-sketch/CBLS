import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  Edit3,
  MoreHorizontal,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { SpeciesRecord } from '../types/cbls';
import {
  generarResumenSencilloEspecieCBLS,
  segmentarTextoConGlosarioCBLS,
  type GlossaryEntryCBLS,
} from '../utils/speciesEducation';
import { Button } from './ui';

/**
 * Renderiza texto destacando términos biológicos/ecológicos con subrayado punteado discreto.
 * Muestra una nota emergente (tooltip/popover) al pasar el cursor, enfocar con teclado o tocar en móvil.
 */
export const GlossaryAnnotatedText: React.FC<{
  text: string;
  className?: string;
}> = ({ text, className = '' }) => {
  const segments = useMemo(() => segmentarTextoConGlosarioCBLS(text), [text]);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const containerRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (openIndex === null) return;
    const handleOutside = (ev: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        ev.target instanceof Node &&
        !containerRef.current.contains(ev.target)
      ) {
        setOpenIndex(null);
      }
    };
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpenIndex(null);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [openIndex]);

  if (!text) return null;

  return (
    <span ref={containerRef} className={className}>
      {segments.map((seg, idx) => {
        if (!seg.entry) {
          return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
        }
        return (
          <GlossaryTermChip
            key={`${idx}-${seg.entry.id}`}
            text={seg.text}
            entry={seg.entry}
            isOpen={openIndex === idx}
            onOpen={() => setOpenIndex(idx)}
            onClose={() => setOpenIndex((curr) => (curr === idx ? null : curr))}
            onToggle={() =>
              setOpenIndex((curr) => (curr === idx ? null : idx))
            }
          />
        );
      })}
    </span>
  );
};

const GlossaryTermChip: React.FC<{
  text: string;
  entry: GlossaryEntryCBLS;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  onToggle: () => void;
}> = ({ text, entry, isOpen, onOpen, onClose, onToggle }) => {
  const tooltipId = useId();

  return (
    <span
      className="relative inline-block"
      onMouseEnter={onOpen}
      onMouseLeave={onClose}
    >
      <button
        type="button"
        aria-describedby={isOpen ? tooltipId : undefined}
        aria-expanded={isOpen}
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        onFocus={onOpen}
        onBlur={onClose}
        title={entry.definition}
        className="glosario-cbls inline cursor-help rounded-sm text-left font-medium text-emerald-100 underline decoration-emerald-400/80 decoration-dotted underline-offset-4 transition-colors hover:text-emerald-300 focus-visible:outline-2 focus-visible:outline-emerald-400"
      >
        {text}
      </button>

      {isOpen && (
        <span
          id={tooltipId}
          role="tooltip"
          className="absolute bottom-full left-1/2 z-50 mb-2 w-64 max-w-[82vw] -translate-x-1/2 rounded-xl border border-emerald-400/55 bg-[#071711] p-3 text-left shadow-2xl ring-1 ring-black/60"
        >
          <span className="block text-[11px] font-semibold text-emerald-300">
            {entry.label}
          </span>
          <span className="mt-1 block text-xs font-normal leading-relaxed text-emerald-50/95">
            {entry.definition}
          </span>
        </span>
      )}
    </span>
  );
};

/**
 * Ventana emergente "Resumen fácil" (a pedido) con 4 puntos breves y claros.
 */
export const EasySummaryModal: React.FC<{
  open: boolean;
  species: SpeciesRecord | null;
  readingMode: 'sencillo' | 'cientifico';
  onSwitchToPlainMode: () => void;
  onClose: () => void;
}> = ({ open, species, readingMode, onSwitchToPlainMode, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [open, onClose]);

  const summary = useMemo(
    () => (species ? generarResumenSencilloEspecieCBLS(species) : null),
    [species],
  );

  if (!open || !species || !summary) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="easy-summary-modal-title"
      className="fixed inset-0 z-[70] flex items-end justify-center bg-[#020805]/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-emerald-500/40 bg-[#071711] text-emerald-50 shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-emerald-900/80 bg-[#091a14] px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-emerald-300">
              Guía rápida sin tecnicismos · CBLS
            </p>
            <h3
              id="easy-summary-modal-title"
              className="mt-0.5 text-lg font-semibold leading-snug text-white"
            >
              {summary.titulo}
            </h3>
            <p className="truncate text-xs italic text-emerald-200/75">
              {species.scientificName} · {species.taxon}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar resumen fácil"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-800/80 bg-[#0b1f18] text-emerald-200 transition-colors hover:border-emerald-400/60 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 4 Digestible Points */}
        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {summary.puntos.map((punto, idx) => {
            const isConservation = idx === 3;
            const highlightAmber =
              isConservation && (summary.iucnIsRisk || species.medicalAlert);

            return (
              <div
                key={punto.id}
                className={`rounded-xl border p-4 ${
                  highlightAmber
                    ? 'border-amber-400/45 bg-amber-500/10'
                    : 'border-emerald-900/80 bg-[#091a14]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h4
                    className={`text-sm font-semibold ${
                      highlightAmber ? 'text-amber-200' : 'text-emerald-300'
                    }`}
                  >
                    {punto.etiqueta}
                  </h4>
                  {highlightAmber && (
                    <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300" />
                  )}
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-emerald-50/90">
                  <GlossaryAnnotatedText text={punto.texto} />
                </p>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-emerald-900/80 bg-[#091a14] px-5 py-3.5">
          {readingMode === 'cientifico' ? (
            <Button
              tone="quiet"
              onClick={() => {
                onSwitchToPlainMode();
                onClose();
              }}
              className="min-h-10 text-xs"
            >
              <BookOpen className="h-3.5 w-3.5 text-emerald-300" />
              Leer toda la ficha en palabras sencillas
            </Button>
          ) : (
            <span className="text-xs text-emerald-200/70">
              Modo «En palabras sencillas» activo
            </span>
          )}

          <Button tone="primary" onClick={onClose} className="min-h-10 px-4 text-xs">
            Entendido
          </Button>
        </div>
      </div>
    </div>
  );
};

/**
 * Menú desplegable compacto "Opciones de ficha" para agrupar edición, exportación y eliminación
 * respetando los permisos por rol y manteniendo la ficha despejada para aprender.
 */
export const SpeciesActionsMenu: React.FC<{
  canEditSpecies: boolean;
  canDeleteSpecies: boolean;
  copiedMode: 'markdown' | 'json' | null;
  onEdit: () => void;
  onCopyMarkdown: () => void;
  onCopyJson: () => void;
  onDelete: () => void;
}> = ({
  canEditSpecies,
  canDeleteSpecies,
  copiedMode,
  onEdit,
  onCopyMarkdown,
  onCopyJson,
  onDelete,
}) => {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (ev: MouseEvent | TouchEvent) => {
      if (
        menuRef.current &&
        ev.target instanceof Node &&
        !menuRef.current.contains(ev.target)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-control border border-border bg-[#0b1f18] px-3.5 text-sm font-medium text-foreground transition-colors hover:border-emerald-400/60 hover:text-white focus-visible:outline-2 focus-visible:outline-primary"
      >
        <MoreHorizontal className="h-4 w-4 text-emerald-300" />
        <span>Opciones de ficha</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-muted transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Opciones de ficha"
          className="absolute right-0 z-40 mt-2 w-56 overflow-hidden rounded-xl border border-emerald-700/70 bg-[#071711] py-1.5 shadow-2xl ring-1 ring-black/60"
        >
          {canEditSpecies && (
            <button
              type="button"
              role="menuitem"
              data-accion="editar-especie"
              onClick={() => {
                setOpen(false);
                onEdit();
              }}
              className="flex min-h-10 w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-emerald-50 transition-colors hover:bg-[#0b1f18] hover:text-emerald-300"
            >
              <Edit3 className="h-3.5 w-3.5 text-emerald-400" />
              Editar ficha
            </button>
          )}

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onCopyMarkdown();
              window.setTimeout(() => setOpen(false), 450);
            }}
            className="flex min-h-10 w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-emerald-50 transition-colors hover:bg-[#0b1f18] hover:text-emerald-300"
          >
            {copiedMode === 'markdown' ? (
              <>
                <Check className="h-3.5 w-3.5 text-primary" />
                <span className="text-primary">¡Markdown copiado!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-emerald-400/85" />
                Copiar Markdown
              </>
            )}
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onCopyJson();
              window.setTimeout(() => setOpen(false), 450);
            }}
            className="flex min-h-10 w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-emerald-50 transition-colors hover:bg-[#0b1f18] hover:text-emerald-300"
          >
            {copiedMode === 'json' ? (
              <>
                <Check className="h-3.5 w-3.5 text-primary" />
                <span className="text-primary">¡JSON copiado!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-emerald-400/85" />
                Copiar JSON
              </>
            )}
          </button>

          {canDeleteSpecies && (
            <>
              <div className="my-1 border-t border-emerald-900/80" />
              <button
                type="button"
                role="menuitem"
                data-accion="borrar-especie"
                onClick={() => {
                  setOpen(false);
                  onDelete();
                }}
                className="flex min-h-10 w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-semibold text-coral transition-colors hover:bg-coral/15"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Eliminar ficha
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};

/**
 * Interruptor limpio de dos modos de lectura para la cabecera de la ficha de especie.
 */
export const ReadingModeToggle: React.FC<{
  mode: 'sencillo' | 'cientifico';
  onChange: (next: 'sencillo' | 'cientifico') => void;
}> = ({ mode, onChange }) => (
  <div
    role="group"
    aria-label="Modo de lectura de la ficha"
    className="inline-flex items-center rounded-xl border border-emerald-800/80 bg-[#071711] p-1"
  >
    <button
      type="button"
      aria-pressed={mode === 'sencillo'}
      onClick={() => onChange('sencillo')}
      className={`inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
        mode === 'sencillo'
          ? 'bg-emerald-500/25 text-emerald-100 ring-1 ring-emerald-400/50'
          : 'text-emerald-200/70 hover:text-white'
      }`}
    >
      <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
      En palabras sencillas
    </button>
    <button
      type="button"
      aria-pressed={mode === 'cientifico'}
      onClick={() => onChange('cientifico')}
      className={`inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
        mode === 'cientifico'
          ? 'bg-emerald-500/25 text-emerald-100 ring-1 ring-emerald-400/50'
          : 'text-emerald-200/70 hover:text-white'
      }`}
    >
      <BookOpen className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
      Detalle científico
    </button>
  </div>
);
