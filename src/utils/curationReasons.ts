import type {
  EstadoCuraduriaAvistamiento,
  MotivoCuraduriaCodigoCBLS,
  SightingEntry,
} from '../types/cbls';
import { esAvistamientoVerificado } from './brigadistas';

export interface MotivoCuraduriaDefinicion {
  codigo: MotivoCuraduriaCodigoCBLS;
  etiquetaCorta: string;
  descripcion: string;
  sugerenciaDefault: string;
}

export const MOTIVOS_CURADURIA_CODIGOS: readonly MotivoCuraduriaCodigoCBLS[] = [
  'foto_borrosa',
  'sin_angulos',
  'sin_contexto',
  'complejo_sp',
  'audio_incompleto',
  'bioseguridad_revision',
  'otro',
] as const;

export const MOTIVOS_CURADURIA_CBLS: readonly MotivoCuraduriaDefinicion[] = [
  {
    codigo: 'foto_borrosa',
    etiquetaCorta: 'Foto borrosa / reflejo',
    descripcion: 'Falta de nitidez o reflejo en la fotografía.',
    sugerenciaDefault:
      'Adjunta una toma más nítida con enfoque firme, evitando flash directo o reflejos sobre escamas, piel o agua.',
  },
  {
    codigo: 'sin_angulos',
    etiquetaCorta: 'Faltan ángulos clave',
    descripcion:
      'Faltan tomas clave (dorsal, lateral, ventral o detalle de extremidad/huella).',
    sugerenciaDefault:
      'Si vuelves a registrar el ejemplar o rastro, suma tomas dorsal y lateral (o detalle de extremidad/huella) a distancia segura.',
  },
  {
    codigo: 'sin_contexto',
    etiquetaCorta: 'Sin contexto / escala',
    descripcion:
      'Falta altitud, sector, microhábitat o escala de referencia.',
    sugerenciaDefault:
      'Completa la localidad/sector, altitud (m s.n.m.), microhábitat y, si es huella o rastro, incluye una escala de referencia (regla o moneda).',
  },
  {
    codigo: 'complejo_sp',
    etiquetaCorta: 'Complejo sp. (género)',
    descripcion:
      'Requiere curaduría a nivel de género (sp.) antes de confirmar especie.',
    sugerenciaDefault:
      'Conserva el registro a nivel de género (sp.) y agrega notas de coloración, tamaño aproximado y microhábitat para revisión taxonómica.',
  },
  {
    codigo: 'audio_incompleto',
    etiquetaCorta: 'Audio incompleto',
    descripcion: 'Vocalización corta, saturada o con ruido dominante.',
    sugerenciaDefault:
      'Graba 10–20 segundos continuos orientando el micrófono al canto, reduciendo ruido de viento o agua, o añade nota de patrón acústico.',
  },
  {
    codigo: 'bioseguridad_revision',
    etiquetaCorta: 'Revisión bioseguridad',
    descripcion:
      'Pendiente de revisión de protocolo de campo / manejo seguro.',
    sugerenciaDefault:
      'Documenta siempre a distancia segura sin manipular fauna (en anfibios aplica bioseguridad Bd/Bsal y guantes húmedos solo si es indispensable) y aclara las condiciones en notas.',
  },
  {
    codigo: 'otro',
    etiquetaCorta: 'Observación del curador',
    descripcion: 'Observación adicional del curador.',
    sugerenciaDefault:
      'Revisa la nota del curador y completa los datos faltantes en tu borrador antes de reenviar a revisión.',
  },
] as const;

export const MOTIVOS_CURADURIA_MAP: Record<
  MotivoCuraduriaCodigoCBLS,
  MotivoCuraduriaDefinicion
> = MOTIVOS_CURADURIA_CBLS.reduce(
  (acc, item) => {
    acc[item.codigo] = item;
    return acc;
  },
  {} as Record<MotivoCuraduriaCodigoCBLS, MotivoCuraduriaDefinicion>,
);

export function esMotivoCuraduriaCodigoValido(
  value: unknown,
): value is MotivoCuraduriaCodigoCBLS {
  return (
    typeof value === 'string' &&
    (MOTIVOS_CURADURIA_CODIGOS as readonly string[]).includes(value)
  );
}

export function normalizarMotivosCuraduriaCodigos(
  primary?: unknown,
  list?: unknown,
): MotivoCuraduriaCodigoCBLS[] {
  const unique: MotivoCuraduriaCodigoCBLS[] = [];
  if (Array.isArray(list)) {
    for (const item of list) {
      if (esMotivoCuraduriaCodigoValido(item) && !unique.includes(item)) {
        unique.push(item);
      }
    }
  }
  if (esMotivoCuraduriaCodigoValido(primary) && !unique.includes(primary)) {
    unique.unshift(primary);
  }
  return unique.slice(0, MOTIVOS_CURADURIA_CODIGOS.length);
}

export function generarSugerenciaRecapturaCBLS(
  codigos: readonly MotivoCuraduriaCodigoCBLS[],
): string {
  const valid = normalizarMotivosCuraduriaCodigos(undefined, codigos);
  if (valid.length === 0) return '';
  if (valid.length === 1) {
    return MOTIVOS_CURADURIA_MAP[valid[0]].sugerenciaDefault;
  }
  return valid
    .map((code) => MOTIVOS_CURADURIA_MAP[code].sugerenciaDefault)
    .join(' ')
    .slice(0, 600);
}

export function resolverEstadoCuraduriaCBLS(
  sighting: Partial<SightingEntry> | null | undefined,
): EstadoCuraduriaAvistamiento | null {
  if (!sighting) return null;
  if (esAvistamientoVerificado(sighting)) return 'verificado';
  if (
    sighting.estadoCuraduria === 'devuelto' ||
    sighting.estadoCuraduria === 'pendiente_sp'
  ) {
    return sighting.estadoCuraduria;
  }
  if (
    esMotivoCuraduriaCodigoValido(sighting.motivoCuraduriaCodigo) ||
    (Array.isArray(sighting.motivosCuraduriaCodigos) &&
      sighting.motivosCuraduriaCodigos.some(esMotivoCuraduriaCodigoValido))
  ) {
    return sighting.motivoCuraduriaCodigo === 'complejo_sp'
      ? 'pendiente_sp'
      : 'devuelto';
  }
  return null;
}

export function esAvistamientoDevueltoOPendienteSp(
  sighting: Partial<SightingEntry> | null | undefined,
): boolean {
  const estado = resolverEstadoCuraduriaCBLS(sighting);
  return estado === 'devuelto' || estado === 'pendiente_sp';
}

export function obtenerMotivosActivosCBLS(
  sighting: Partial<SightingEntry> | null | undefined,
): MotivoCuraduriaDefinicion[] {
  if (!sighting) return [];
  const codes = normalizarMotivosCuraduriaCodigos(
    sighting.motivoCuraduriaCodigo,
    sighting.motivosCuraduriaCodigos,
  );
  return codes.map((code) => MOTIVOS_CURADURIA_MAP[code]);
}

export function obtenerEtiquetaEstadoCuraduriaCBLS(
  estado: EstadoCuraduriaAvistamiento | null | undefined,
): string {
  if (estado === 'verificado') return 'Verificado';
  if (estado === 'pendiente_sp') return 'Pendiente sp.';
  if (estado === 'devuelto') return 'Devuelto para corregir';
  return 'En revisión';
}
