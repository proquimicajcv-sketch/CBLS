import React from 'react';
import buhoBackdrop from '../assets/images/buho_hero_backdrop_1795926065472.jpg';
import dantaBackdrop from '../assets/images/danta_hero_backdrop_1795926062268.jpg';
import oceloteBackdrop from '../assets/images/ocelote_hero_backdrop_1795926063811.jpg';
import quetzalBackdrop from '../assets/images/quetzal_hero_backdrop_1795926061504.jpg';
import ranaBackdrop from '../assets/images/rana_hero_backdrop_1795926066775.jpg';
import salamandraBackdrop from '../assets/images/salamandra_hero_backdrop_1797719431583.jpg';
import type { AppModuleId } from '../types/cbls';

export type NonPortadaModuleId = Exclude<AppModuleId, 'portada'>;

interface WildlifeBannerConfig {
  image: string;
  objectPosition: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  speciesCommon: string;
  speciesScientific: string;
  habitatCue: string;
  photoCredit?: string;
}

const MODULE_WILDLIFE_CONFIG: Record<NonPortadaModuleId, WildlifeBannerConfig> = {
  fichas: {
    image: quetzalBackdrop,
    objectPosition: 'object-[center_36%]',
    eyebrow: 'CATÁLOGO TAXONÓMICO · CBLS',
    title: 'Fichas de Especies',
    subtitle:
      'Guía de campo, ecología y reconocimiento rápido para fauna, flora, hongos y briófitas de Los Santos.',
    speciesCommon: 'Quetzal resplandeciente',
    speciesScientific: 'Pharomachrus mocinno',
    habitatCue: 'Bosque nuboso · 1.800–2.800 m',
  },
  mapa: {
    image: dantaBackdrop,
    objectPosition: 'object-[center_36%]',
    eyebrow: 'GEOVISOR DE CORREDOR · TARRAZÚ · DOTA · LEÓN CORTÉS',
    title: 'Mapa SIG de Conectividad',
    subtitle:
      'Distribución espacial, pisos altitudinales y registros georreferenciados a lo largo del corredor biológico.',
    speciesCommon: 'Danta centroamericana',
    speciesScientific: 'Tapirus bairdii',
    habitatCue: 'Robledales y páramo · Conectividad montana',
  },
  coleccion: {
    image: oceloteBackdrop,
    objectPosition: 'object-[center_40%]',
    eyebrow: 'COLECCIÓN BIOLÓGICA · CBLS',
    title: 'Colección de Referencia',
    subtitle:
      'Acervo visual y evidencia curatorial de especies priorizadas en fincas cafetaleras, quebradas y bosques.',
    speciesCommon: 'Manigordo (Ocelote)',
    speciesScientific: 'Leopardus pardalis',
    habitatCue: 'Bosque premontano y bordes riparios',
  },
  academia: {
    image: salamandraBackdrop,
    objectPosition: 'object-[center_42%]',
    eyebrow: 'ACADEMIA CBLS · LABORATORIO PLETHODONTIDAE',
    title: 'Academia CBLS: Salamandras',
    subtitle:
      'Curso interactivo autoguiado del eje El Empalme – Zona de los Santos – Cerro de la Muerte – Pérez Zeledón.',
    speciesCommon: 'Salamandra de altura',
    speciesScientific: 'Bolitoglossa pesrubra',
    habitatCue: 'Bosque nuboso y páramo · 1.200–3.400+ m',
    photoCredit: 'reynerfoto_naturalistacr',
  },
  curaduria: {
    image: buhoBackdrop,
    objectPosition: 'object-[center_30%]',
    eyebrow: 'CURADURÍA TAXONÓMICA · GRADO CIENTÍFICO CBLS',
    title: 'Validación de Avistamientos',
    subtitle:
      'Revisión experta de observaciones de campo, corrección taxonómica sobre el catálogo y sello Verificado.',
    speciesCommon: 'Búho blanquinegro',
    speciesScientific: 'Ciccaba nigrolineata',
    habitatCue: 'Verificación curatorial y evidencia diagnóstica',
  },
  estadistica: {
    image: buhoBackdrop,
    objectPosition: 'object-[center_30%]',
    eyebrow: 'MONITOREO PARTICIPATIVO · BRIGADA CBLS',
    title: 'Estadística y Brigada',
    subtitle:
      'Indicadores de riqueza biológica, actividad por zona de vida y escalafón en tiempo real de brigadistas.',
    speciesCommon: 'Búho blanquinegro',
    speciesScientific: 'Ciccaba nigrolineata',
    habitatCue: 'Monitoreo nocturno y bioacústica',
  },
  respaldo: {
    image: ranaBackdrop,
    objectPosition: 'object-[center_42%]',
    eyebrow: 'RESPALDO LOCAL & SINCRONIZACIÓN · MODO CAMPO',
    title: 'Respaldo y Modo Offline',
    subtitle:
      'Persistencia en IndexedDB, exportación segura de bitácoras y sincronización en la nube cuando vuelve la señal.',
    speciesCommon: 'Rana arborícola de montaña',
    speciesScientific: 'Agalychnis annae',
    habitatCue: 'Quebradas húmedas de Los Santos',
  },
};

interface ModuleWildlifeBannerProps {
  moduleId: NonPortadaModuleId;
  speciesCount?: number;
  sightingsCount?: number;
}

export const ModuleWildlifeBanner: React.FC<ModuleWildlifeBannerProps> = ({
  moduleId,
  speciesCount,
  sightingsCount,
}) => {
  const config = MODULE_WILDLIFE_CONFIG[moduleId];

  const metricHint =
    moduleId === 'academia'
      ? '5 estaciones interactivas · Offline'
      : moduleId === 'fichas' || moduleId === 'coleccion'
        ? typeof speciesCount === 'number'
          ? `${speciesCount} especies en catálogo`
          : null
        : typeof sightingsCount === 'number'
          ? `${sightingsCount} avistamientos registrados`
          : null;

  return (
    <section
      aria-label={`Encabezado de ${config.title}`}
      className="relative min-h-[176px] overflow-hidden border-b border-white/10 bg-[#040706] sm:min-h-[212px] lg:min-h-[228px]"
    >
      {/* Centered Wildlife Portrait Backdrop — matching Puma Portada chiaroscuro style */}
      <div className="pointer-events-none absolute inset-0 select-none overflow-hidden">
        <img
          src={config.image}
          alt=""
          aria-hidden="true"
          className={`h-full w-full object-cover ${config.objectPosition} opacity-90 brightness-110 contrast-110 saturate-[0.78] transition-opacity duration-500`}
        />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(4,7,6,0.04)_0%,rgba(4,7,6,0.46)_68%,rgba(3,10,7,0.88)_100%)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#030F0A] via-[#030F0A]/30 to-[#040807]/55" />
      </div>

      {/* Bottom-aligned Editorial Header keeping the animal's centered face & eyes unobstructed */}
      <div className="relative z-10 flex min-h-[176px] flex-col justify-end px-4 pb-4 pt-16 sm:min-h-[212px] sm:px-6 sm:pb-5 sm:pt-24 lg:min-h-[228px]">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
          <div className="min-w-0 max-w-xl space-y-1">
            <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-[#A7E8C3] drop-shadow-sm sm:text-[11px]">
              {config.eyebrow}
            </p>
            <h1 className="text-xl font-bold tracking-tight text-white drop-shadow-sm sm:text-2xl">
              {config.title}
            </h1>
            <p className="text-xs leading-relaxed text-emerald-50/85 drop-shadow-sm sm:text-sm">
              {config.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-t border-white/10 pt-2 text-left sm:shrink-0 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0 sm:text-right">
            <p className="text-xs font-medium text-emerald-100/95 drop-shadow-sm">
              {config.speciesCommon}{' '}
              <span className="italic text-[#A7E8C3]/90">
                ({config.speciesScientific})
              </span>
            </p>
            <p className="font-mono text-[10px] tracking-wide text-emerald-200/70">
              {config.habitatCue}
              {metricHint ? ` · ${metricHint}` : ''}
            </p>
            {config.photoCredit && (
              <p className="font-mono text-[10px] font-medium tracking-wide text-orange-400">
                Crédito fotográfico: {config.photoCredit}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
