import React from 'react';
import { AlertTriangle, Edit3, Lightbulb, Microscope } from 'lucide-react';
import type { SightingEntry } from '../types/cbls';
import {
  esAvistamientoDevueltoOPendienteSp,
  generarSugerenciaRecapturaCBLS,
  obtenerEtiquetaEstadoCuraduriaCBLS,
  obtenerMotivosActivosCBLS,
  resolverEstadoCuraduriaCBLS,
} from '../utils/curationReasons';

interface CurationReturnBannerProps {
  sighting: SightingEntry;
  canComplete?: boolean;
  onCompleteDraft?: (sighting: SightingEntry) => void;
  compact?: boolean;
  className?: string;
}

export const CurationReturnBanner: React.FC<CurationReturnBannerProps> = ({
  sighting,
  canComplete = false,
  onCompleteDraft,
  compact = false,
  className = '',
}) => {
  if (!esAvistamientoDevueltoOPendienteSp(sighting)) {
    return null;
  }

  const estado = resolverEstadoCuraduriaCBLS(sighting);
  const isPendienteSp = estado === 'pendiente_sp';
  const motivos = obtenerMotivosActivosCBLS(sighting);
  const detalle = sighting.motivoCuraduriaDetalle?.trim();
  const sugerencia =
    sighting.sugerenciaRecaptura?.trim() ||
    generarSugerenciaRecapturaCBLS(motivos.map((m) => m.codigo));

  return (
    <div
      role="status"
      className={`rounded-xl border text-left ${
        isPendienteSp
          ? 'border-amber-400/50 bg-amber-950/35 text-amber-50'
          : 'border-orange-400/55 bg-orange-950/35 text-orange-50'
      } ${compact ? 'space-y-1.5 px-3 py-2 text-[11px]' : 'space-y-2 px-3.5 py-2.5 text-xs'} ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 font-semibold ${
            isPendienteSp ? 'text-amber-200' : 'text-orange-200'
          }`}
        >
          {isPendienteSp ? (
            <Microscope className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-orange-400" />
          )}
          <span>
            Curaduría · {obtenerEtiquetaEstadoCuraduriaCBLS(estado)}
          </span>
          {sighting.validadoPor && (
            <span className="font-normal opacity-80">
              · {sighting.validadoPor}
            </span>
          )}
        </span>

        {canComplete && onCompleteDraft && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCompleteDraft(sighting);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-orange-400/70 bg-orange-500/20 px-2.5 py-1 text-[11px] font-semibold text-orange-100 transition hover:bg-orange-500/35"
          >
            <Edit3 className="h-3 w-3 text-orange-300" />
            Completar borrador
          </button>
        )}
      </div>

      {motivos.length > 0 && (
        <ul className="space-y-0.5 pl-4 text-emerald-50/90 list-disc">
          {motivos.map((m) => (
            <li key={m.codigo} className="leading-snug">
              <strong className={isPendienteSp ? 'text-amber-200' : 'text-orange-200'}>
                {m.etiquetaCorta}:
              </strong>{' '}
              {m.descripcion}
            </li>
          ))}
        </ul>
      )}

      {detalle && (
        <p className="leading-snug text-emerald-50/90">
          <span className="font-semibold text-orange-200">Nota del curador:</span>{' '}
          {detalle}
        </p>
      )}

      {sugerencia && (
        <p className="flex items-start gap-1.5 rounded-lg border border-emerald-500/25 bg-[#06150f]/80 px-2.5 py-1.5 leading-snug text-emerald-100/90">
          <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span>
            <strong className="text-amber-200">Sugerencia de re-captura:</strong>{' '}
            {sugerencia}
          </span>
        </p>
      )}
    </div>
  );
};
