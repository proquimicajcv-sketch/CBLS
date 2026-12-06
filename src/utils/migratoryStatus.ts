import type {
  BrigadistaProfile,
  EstatusMigratorioCBLS,
  SightingEntry,
} from '../types/cbls';
import { ESTADOS_VALIDACION_CBLS } from './brigadistas';
import {
  obtenerClavePeriodoCBLS,
  resolverBrigadaRegistroCBLS,
  type BrigadaTerritorialCBLS,
  type PeriodoConteoCBLS,
} from './platformCore';
import {
  AMBITO_REGISTRO_CBLS,
  resolverAmbitoRegistroCBLS,
} from './biogeographicRegion';

// =========================================================================
// ESTATUS MIGRATORIO — REGISTROS Y FILTROS EN BITÁCORA CBLS
// =========================================================================

export const ESTATUS_MIGRATORIO_CBLS = {
  RESIDENTE: 'residente',
  MIGRATORIA_BOREAL: 'migratoria_boreal',
  DE_PASO: 'de_paso',
  POR_CONFIRMAR: 'por_confirmar',
} as const satisfies Record<string, EstatusMigratorioCBLS>;

export interface EstatusMigratorioMeta {
  value: EstatusMigratorioCBLS;
  label: string;
  shortLabel: string;
  description: string;
}

export const ESTATUS_MIGRATORIO_OPTIONS: readonly EstatusMigratorioMeta[] = [
  {
    value: ESTATUS_MIGRATORIO_CBLS.RESIDENTE,
    label: 'Residente',
    shortLabel: 'Residente',
    description: 'Presente durante todo el año en el corredor',
  },
  {
    value: ESTATUS_MIGRATORIO_CBLS.MIGRATORIA_BOREAL,
    label: 'Migratoria boreal',
    shortLabel: 'Migratoria boreal',
    description: 'Visitante estacional desde Norteamérica',
  },
  {
    value: ESTATUS_MIGRATORIO_CBLS.DE_PASO,
    label: 'De paso',
    shortLabel: 'De paso',
    description: 'Tránsito temporal en ruta migratoria',
  },
  {
    value: ESTATUS_MIGRATORIO_CBLS.POR_CONFIRMAR,
    label: 'Por confirmar',
    shortLabel: 'Por confirmar',
    description: 'Pendiente de confirmar estatus migratorio',
  },
] as const;

const ESTATUS_PERMITIDOS = new Set<string>(
  Object.values(ESTATUS_MIGRATORIO_CBLS),
);

export function normalizarEstatusMigratorioCBLS(
  valor: unknown,
): EstatusMigratorioCBLS {
  if (typeof valor === 'string' && ESTATUS_PERMITIDOS.has(valor)) {
    return valor as EstatusMigratorioCBLS;
  }
  return ESTATUS_MIGRATORIO_CBLS.POR_CONFIRMAR;
}

export function obtenerEtiquetaEstatusMigratorioCBLS(
  valor: unknown,
): string {
  const norm = normalizarEstatusMigratorioCBLS(valor);
  const found = ESTATUS_MIGRATORIO_OPTIONS.find((opt) => opt.value === norm);
  return found ? found.label : 'Por confirmar';
}

/**
 * Adjunta o actualiza el estatus migratorio en un registro o ficha sin alterar
 * su estado de validación (el canto/audio no es obligatorio).
 */
export function establecerEstatusMigratorioCBLS<
  T extends Record<string, unknown>,
>(
  registro: T,
  estatus: unknown,
): T & { estatusMigratorio: EstatusMigratorioCBLS; actualizadoEn: string } {
  return {
    ...registro,
    estatusMigratorio: normalizarEstatusMigratorioCBLS(estatus),
    actualizadoEn: new Date().toISOString(),
  };
}

export interface ContarVerificadosEstatusOpciones {
  brigada?: BrigadaTerritorialCBLS | string | null;
  estatusMigratorio?: EstatusMigratorioCBLS | null;
  periodo?: PeriodoConteoCBLS | null;
  clavePeriodo?: string | null;
  brigadistas?: BrigadistaProfile[];
  soloCbls?: boolean;
}

export type ResumenEstatusMigratorioCBLS = Record<EstatusMigratorioCBLS, number>;

/**
 * Conteo estricto de registros VERIFICADOS filtrable opcionalmente por estatus
 * migratorio, brigada o periodo (semana, mes, trimestre).
 * Nunca suma registros pendientes de revisión. Por defecto filtra al ámbito "cbls".
 */
export function contarVerificadosPorEstatusMigratorioCBLS(
  todosLosRegistros: SightingEntry[] = [],
  opciones: ContarVerificadosEstatusOpciones = {},
): ResumenEstatusMigratorioCBLS {
  const {
    brigada = null,
    estatusMigratorio = null,
    periodo = null,
    clavePeriodo = null,
    brigadistas = [],
    soloCbls = true,
  } = opciones;

  const resumen: ResumenEstatusMigratorioCBLS = {
    [ESTATUS_MIGRATORIO_CBLS.RESIDENTE]: 0,
    [ESTATUS_MIGRATORIO_CBLS.MIGRATORIA_BOREAL]: 0,
    [ESTATUS_MIGRATORIO_CBLS.DE_PASO]: 0,
    [ESTATUS_MIGRATORIO_CBLS.POR_CONFIRMAR]: 0,
  };

  const targetPeriodKey = periodo
    ? clavePeriodo || obtenerClavePeriodoCBLS(new Date().toISOString(), periodo)
    : null;

  for (const reg of todosLosRegistros) {
    if (reg.estadoValidacion !== ESTADOS_VALIDACION_CBLS.VERIFICADO) continue;
    if (
      soloCbls &&
      resolverAmbitoRegistroCBLS(reg) !== AMBITO_REGISTRO_CBLS.CBLS
    ) {
      continue;
    }

    if (brigada) {
      const legacyBrigada = (reg as { brigada?: string }).brigada;
      const resolvedBrigada =
        legacyBrigada || resolverBrigadaRegistroCBLS(reg, brigadistas);
      if (resolvedBrigada !== brigada) continue;
    }

    if (periodo && targetPeriodKey) {
      const fechaRef = reg.fechaValidacion || reg.observedDate || reg.createdAt;
      if (obtenerClavePeriodoCBLS(fechaRef, periodo) !== targetPeriodKey) {
        continue;
      }
    }

    const est = normalizarEstatusMigratorioCBLS(reg.estatusMigratorio);
    if (estatusMigratorio && est !== estatusMigratorio) continue;

    resumen[est] = (resumen[est] || 0) + 1;
  }

  return resumen;
}
