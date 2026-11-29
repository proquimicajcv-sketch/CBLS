import React, { useState } from 'react';
import { Award, Compass, Search, X, Zap } from 'lucide-react';
import { Button } from './ui';

interface QuickTourModalProps {
  open: boolean;
  speciesCount: number;
  onClose: () => void;
  onStartExpress?: () => void;
}

const TOUR_STEPS = [
  {
    step: 1,
    icon: Search,
    title: 'Explora o busca entre las especies del CBLS',
    description:
      'Usa el buscador o los filtros rápidos de hábitat (Quebrada, Cafetal, Robledal o Páramo) en el catálogo para identificar flora, fauna, hongos y musgos de Los Santos con su rol ecológico clave.',
    tip: 'Toca cualquier fotografía para abrirla a pantalla completa con zoom.',
  },
  {
    step: 2,
    icon: Zap,
    title: 'Registra con "+ Avistamiento" o "Captura Express"',
    description:
      'Si estás en el sendero con poco tiempo, usa Captura Express (15 segundos) para guardar foto o canto, GPS automático y especie — o marcar "Por identificar" para revisión curatorial. Todo se guarda aunque no haya señal.',
    tip: 'Al recuperar conexión, tus registros y audios se sincronizan automáticamente.',
  },
  {
    step: 3,
    icon: Award,
    title: 'Sube de rango y suma al equipo',
    description:
      'Cada avistamiento actualiza en tiempo real tu progreso en los 13 rangos de la Brigada CBLS (desde Brote de Roble hasta Espíritu del Páramo), suma al reto semanal colectivo y al ranking de Estadística.',
    tip: 'También puedes compartir cualquier hallazgo como tarjeta visual para la comunidad.',
  },
] as const;

export const QuickTourModal: React.FC<QuickTourModalProps> = ({
  open,
  speciesCount,
  onClose,
  onStartExpress,
}) => {
  const [stepIdx, setStepIdx] = useState<number>(0);

  if (!open) return null;

  const active = TOUR_STEPS[stepIdx];
  const Icon = active.icon;
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-modal-title"
      className="fixed inset-0 z-[88] flex items-center justify-center bg-[#020805]/85 p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-emerald-700/60 bg-[#071711] text-emerald-50 shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-emerald-900/70 bg-[#091a14] px-5 py-4">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-emerald-400" />
            <h2 id="tour-modal-title" className="text-sm font-bold text-white">
              Cómo usar Bitácora CBLS en 30 segundos
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar guía rápida"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-800/70 bg-[#0b1f18] text-emerald-200 hover:border-emerald-400/50 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          {/* Step progress selector */}
          <div className="grid grid-cols-3 gap-2">
            {TOUR_STEPS.map((s, idx) => (
              <button
                key={s.step}
                type="button"
                onClick={() => setStepIdx(idx)}
                className={`h-1.5 rounded-full transition-colors ${
                  idx <= stepIdx ? 'bg-emerald-400' : 'bg-emerald-950'
                }`}
                aria-label={`Ir al paso ${s.step}`}
              />
            ))}
          </div>

          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-300">
              <Icon className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <p className="font-mono text-xs text-emerald-300">
                Paso {active.step} de {TOUR_STEPS.length}
                {stepIdx === 0 && speciesCount > 0
                  ? ` · ${speciesCount} especies`
                  : ''}
              </p>
              <h3 className="text-lg font-bold leading-snug text-white">
                {active.title}
              </h3>
              <p className="text-sm leading-relaxed text-emerald-100/85">
                {active.description}
              </p>
              <p className="rounded-xl border border-emerald-800/60 bg-[#0b1f18] px-3.5 py-2.5 text-xs text-emerald-200/90">
                Consejo de campo: {active.tip}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-900/70 bg-[#091a14] px-5 py-3.5">
          <button
            type="button"
            onClick={() => (stepIdx > 0 ? setStepIdx(stepIdx - 1) : onClose())}
            className="min-h-10 rounded-lg px-3 text-xs font-medium text-emerald-300 hover:text-white"
          >
            {stepIdx > 0 ? 'Anterior' : 'Omitir'}
          </button>

          <div className="flex items-center gap-2">
            {isLast && onStartExpress && (
              <Button
                tone="secondary"
                onClick={() => {
                  onClose();
                  onStartExpress();
                }}
                className="min-h-10 text-xs"
              >
                <Zap className="h-3.5 w-3.5" />
                Probar Captura Express
              </Button>
            )}
            <Button
              tone="primary"
              onClick={() => {
                if (isLast) {
                  setStepIdx(0);
                  onClose();
                } else {
                  setStepIdx((prev) => prev + 1);
                }
              }}
              className="min-h-10 text-xs"
            >
              {isLast ? 'Entendido, empezar' : 'Siguiente paso'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
