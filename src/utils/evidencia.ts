import type { TipoEvidenciaAvistamiento } from '../types/cbls';

export const TIPO_EVIDENCIA_DEFAULT: TipoEvidenciaAvistamiento =
  'Avistamiento directo';

export const TIPOS_EVIDENCIA_CBLS: readonly TipoEvidenciaAvistamiento[] = [
  'Avistamiento directo',
  'Huella / Rastro',
  'Excreta',
  'Muda / Restos',
  'Canto / Vocalización',
] as const;

export const TIP_CAMPO_RASTRO_ESCALA =
  'Tip de campo: incluye un objeto de referencia (regla, lápiz o moneda) junto al rastro';

export type FiltroTipoEvidenciaCBLS =
  | 'todos'
  | 'indirectos'
  | TipoEvidenciaAvistamiento;

/**
 * Compatibilidad no destructiva: si un registro previo en IndexedDB o Firebase
 * no tiene `tipoEvidencia`, se interpreta como "Avistamiento directo".
 */
export function normalizarTipoEvidenciaCBLS(
  value?: string | null,
): TipoEvidenciaAvistamiento {
  if (
    value &&
    (TIPOS_EVIDENCIA_CBLS as readonly string[]).includes(value)
  ) {
    return value as TipoEvidenciaAvistamiento;
  }
  return TIPO_EVIDENCIA_DEFAULT;
}

/**
 * Indica si el tipo de evidencia corresponde a un rastro físico
 * que se beneficia de un objeto de referencia de escala en la fotografía.
 */
export function esRastroIndirectoCBLS(value?: string | null): boolean {
  const tipo = normalizarTipoEvidenciaCBLS(value);
  return (
    tipo === 'Huella / Rastro' ||
    tipo === 'Excreta' ||
    tipo === 'Muda / Restos'
  );
}

/**
 * Indica si la evidencia es indirecta (huella, excreta, muda o canto).
 */
export function esEvidenciaIndirectaCBLS(value?: string | null): boolean {
  return normalizarTipoEvidenciaCBLS(value) !== TIPO_EVIDENCIA_DEFAULT;
}

export function coincideFiltroTipoEvidenciaCBLS(
  sighting: { tipoEvidencia?: string | null },
  filter: FiltroTipoEvidenciaCBLS,
): boolean {
  if (filter === 'todos') return true;
  const tipo = normalizarTipoEvidenciaCBLS(sighting.tipoEvidencia);
  if (filter === 'indirectos') {
    return tipo !== TIPO_EVIDENCIA_DEFAULT;
  }
  return tipo === filter;
}

export function getTipoEvidenciaBadgeClass(
  value?: string | null,
): string {
  const tipo = normalizarTipoEvidenciaCBLS(value);
  switch (tipo) {
    case 'Huella / Rastro':
      return 'border-amber-400/40 bg-amber-500/15 text-amber-200';
    case 'Excreta':
      return 'border-orange-400/40 bg-orange-500/15 text-orange-200';
    case 'Muda / Restos':
      return 'border-lime-400/40 bg-lime-500/15 text-lime-200';
    case 'Canto / Vocalización':
      return 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200';
    case 'Avistamiento directo':
    default:
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200/90';
  }
}
