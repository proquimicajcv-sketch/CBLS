import type { AmbitoRegistroCBLS, SightingEntry } from '../types/cbls';
import {
  AMBITO_REGISTRO_CBLS,
  resolverAmbitoRegistroCBLS,
} from './biogeographicRegion';

export const NOMBRE_CORREDOR_CBLS = 'Corredor Biológico Los Santos';

export const CORREDORES_EXTERNOS_CR = [
  'Corredor Biológico Paso de la Danta',
  'Corredor Biológico Alexander Skutch (COBAS)',
  'Corredor Biológico Pájaro Campana',
  'Corredor Biológico Montes del Aguacate',
  'Corredor Biológico Río María Aguilar',
  'Corredor Biológico Interurbano Torres',
  'Corredor Biológico Turrialba-Jiménez',
  'Corredor Biológico Volcánica Central-Talamanca',
  'Corredor Biológico Talamanca-Caribe',
  'Corredor Biológico San Juan-La Selva',
  'Corredor Biológico Osa',
  'Corredor Biológico Peninsular',
  'Corredor Biológico Tenorio-Miravalles',
  'Otra zona / Ruta fuera de corredor',
] as const;

export interface SightingConContexto extends SightingEntry {
  enCbls: boolean;
  ambitoRegistro: AmbitoRegistroCBLS;
  corredorNombre: string;
  sitioExterno: string;
}

/**
 * Determina de forma retrocompatible si un registro pertenece al CBLS.
 * Respeta `ambitoRegistro` ("cbls" | "externo") y `enCbls`.
 */
export function esRegistroEnCbls(
  avistamiento?: Pick<
    Partial<SightingEntry>,
    | 'ambitoRegistro'
    | 'enCbls'
    | 'canton'
    | 'brigadaUsuario'
    | 'regionBiogeografica'
    | 'latitude'
    | 'longitude'
  > | null,
): boolean {
  return resolverAmbitoRegistroCBLS(avistamiento) === AMBITO_REGISTRO_CBLS.CBLS;
}

/**
 * Normaliza un registro (incluyendo registros antiguos en IndexedDB).
 * Sincroniza `ambitoRegistro` y `enCbls`.
 */
export function normalizarContextoGeografico(
  avistamiento: SightingEntry,
): SightingConContexto {
  const ambito = resolverAmbitoRegistroCBLS(avistamiento);
  const esCbls = ambito === AMBITO_REGISTRO_CBLS.CBLS;
  return {
    ...avistamiento,
    enCbls: esCbls,
    ambitoRegistro: ambito,
    corredorNombre: esCbls
      ? NOMBRE_CORREDOR_CBLS
      : (avistamiento.corredorNombre?.trim() || 'Otro corredor de Costa Rica'),
    sitioExterno: esCbls
      ? ''
      : (avistamiento.sitioExterno?.trim() || avistamiento.locality || ''),
  };
}

/**
 * Separa los avistamientos para no contaminar las métricas oficiales del CBLS.
 */
export function clasificarAvistamientosCBLS(
  listaAvistamientos: SightingEntry[] = [],
): {
  delCbls: SightingConContexto[];
  externosCr: SightingConContexto[];
  todos: SightingConContexto[];
} {
  const normalizados = listaAvistamientos.map(normalizarContextoGeografico);
  const delCbls = normalizados.filter((item) => item.enCbls === true);
  const externosCr = normalizados.filter((item) => item.enCbls === false);

  return {
    delCbls,
    externosCr,
    todos: normalizados,
  };
}

/**
 * Devuelve una etiqueta legible para mostrar en tarjetas y listados de registros externos.
 */
export function etiquetaRegistroExterno(avistamiento: SightingEntry): string {
  const norm = normalizarContextoGeografico(avistamiento);
  if (norm.enCbls) return NOMBRE_CORREDOR_CBLS;
  return `Fuera del CBLS · ${norm.corredorNombre}`;
}
