import type {
  AmbitoRegistroCBLS,
  BrigadaAsignacion,
  RegionBiogeograficaCBLS,
  SightingCanton,
  SightingEntry,
  SpeciesRecord,
} from '../types/cbls';
import { estaDentroDelCBLSPorCoords } from './mapPointSync';

export const REGIONES_BIOGEOGRAFICAS_CBLS = [
  'CBLS / Montano',
  'Caribe / Llanuras del Norte',
  'Pacífico Seco',
  'Pacífico Sur / Osa',
  'Tierras Bajas (Ambas Vertientes)',
  'Dulceacuícola',
  'Marino / Costero',
] as const;

export const REGION_CBLS_DEFAULT: RegionBiogeograficaCBLS = 'CBLS / Montano';

export const AMBITO_REGISTRO_CBLS = {
  CBLS: 'cbls',
  EXTERNO: 'externo',
} as const;

const BRIGADAS_OFICIALES_CBLS_NORM = new Set([
  'tarrazu',
  'dota',
  'leon cortes',
  'leon cortes castro',
  'zona de amortiguamiento',
  'corredor biologico los santos',
  'coordinador general',
]);

export function normalizarTextoAmbitoCBLS(texto = ''): string {
  return String(texto)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export const ALERTA_RANGO_GEOGRAFICO_MENSAJE =
  'Especie fuera de rango habitual del CBLS — requiere verificación estricta de curaduría';

export const REGION_BIOGEOGRAFICA_OPTIONS: ReadonlyArray<{
  value: RegionBiogeograficaCBLS;
  label: RegionBiogeograficaCBLS;
  shortLabel: string;
}> = [
  { value: 'CBLS / Montano', label: 'CBLS / Montano', shortLabel: 'CBLS / Montano' },
  { value: 'Caribe / Llanuras del Norte', label: 'Caribe / Llanuras del Norte', shortLabel: 'Caribe / Norte' },
  { value: 'Pacífico Seco', label: 'Pacífico Seco', shortLabel: 'Pacífico Seco' },
  { value: 'Pacífico Sur / Osa', label: 'Pacífico Sur / Osa', shortLabel: 'Pacífico Sur / Osa' },
  { value: 'Tierras Bajas (Ambas Vertientes)', label: 'Tierras Bajas (Ambas Vertientes)', shortLabel: 'Tierras Bajas' },
  { value: 'Dulceacuícola', label: 'Dulceacuícola', shortLabel: 'Dulceacuícola' },
  { value: 'Marino / Costero', label: 'Marino / Costero', shortLabel: 'Marino / Costero' },
];

export type ScopeInventarioCBLS = 'cbls' | 'nacional';

/**
 * Normaliza la región biogeográfica de una especie o registro.
 * Por compatibilidad con el inventario histórico previo, cualquier especie
 * existente sin el campo definido se asume perteneciente a "CBLS / Montano".
 */
export function normalizarRegionBiogeograficaCBLS(
  valor?: string | null,
): RegionBiogeograficaCBLS {
  if (
    valor &&
    (REGIONES_BIOGEOGRAFICAS_CBLS as readonly string[]).includes(valor)
  ) {
    return valor as RegionBiogeograficaCBLS;
  }
  return REGION_CBLS_DEFAULT;
}

export function esEspeciePropiaCBLS(
  species?: Pick<SpeciesRecord, 'regionBiogeografica'> | null,
): boolean {
  if (!species) return true;
  return (
    normalizarRegionBiogeograficaCBLS(species.regionBiogeografica) ===
    REGION_CBLS_DEFAULT
  );
}

export function esBrigadaCBLS(
  brigada?: BrigadaAsignacion | string | null,
): boolean {
  return (
    brigada === 'Tarrazú' ||
    brigada === 'Dota' ||
    brigada === 'León Cortés'
  );
}

export function esCantonCBLS(canton?: SightingCanton | string | null): boolean {
  return (
    canton === 'Tarrazú' ||
    canton === 'Dota' ||
    canton === 'León Cortés Castro' ||
    canton === 'Zona de amortiguamiento'
  );
}

const ZONAS_EXTERNAS_KEYWORDS_CBLS = [
  'tapanti',
  'oropendola',
  'orosi',
  'rio macho',
  'paraiso',
  'cartago',
  'turrialba',
  'monteverde',
  'corcovado',
  'peninsula de osa',
  'manuel antonio',
  'tortuguero',
  'sarapiqui',
  'braulio carrillo',
  'volcan poas',
  'volcan irazu',
  'volcan arenal',
  'cahuita',
  'carara',
  'guanacaste',
  'santa rosa',
  'palo verde',
  'tenorio',
  'rincon de la vieja',
  'marino ballena',
  'piedras blancas',
  'fuera del cbls',
  'zona externa',
] as const;

export type MotivoUbicacionExternaCBLS =
  | 'ambito_externo'
  | 'coords_fuera_cbls'
  | 'zona_externa_texto'
  | null;

/**
 * Evalúa si un registro o ubicación editada está fuera del Corredor Biológico Los Santos (CBLS),
 * ya sea por ámbito explícito (`ambitoRegistro === 'externo'` / `enCbls === false`),
 * por coordenadas fuera de la envolvente del CBLS, o por referencia explícita a una
 * zona/área protegida externa (ej. Parque Nacional Tapantí / Sendero Oropéndolas).
 */
export function esUbicacionExternaCBLS(params: {
  ambitoRegistro?: AmbitoRegistroCBLS | null;
  enCbls?: boolean;
  latitude?: number | null;
  longitude?: number | null;
  locality?: string | null;
  sitioExterno?: string | null;
  corredorNombre?: string | null;
}): {
  esExterno: boolean;
  motivo: MotivoUbicacionExternaCBLS;
} {
  if (
    params.ambitoRegistro === AMBITO_REGISTRO_CBLS.EXTERNO ||
    params.enCbls === false
  ) {
    return { esExterno: true, motivo: 'ambito_externo' };
  }

  const corridorNorm = normalizarTextoAmbitoCBLS(params.corredorNombre || '');
  const hasExternalCorridor =
    Boolean(corridorNorm) &&
    !corridorNorm.includes('los santos') &&
    !corridorNorm.includes('cbls');
  if (hasExternalCorridor) {
    return { esExterno: true, motivo: 'ambito_externo' };
  }

  const textoTerritorial = normalizarTextoAmbitoCBLS(
    [params.locality, params.sitioExterno, params.corredorNombre]
      .filter(Boolean)
      .join(' '),
  );
  if (
    textoTerritorial &&
    ZONAS_EXTERNAS_KEYWORDS_CBLS.some((kw) => textoTerritorial.includes(kw))
  ) {
    return { esExterno: true, motivo: 'zona_externa_texto' };
  }

  if (
    typeof params.latitude === 'number' &&
    Number.isFinite(params.latitude) &&
    typeof params.longitude === 'number' &&
    Number.isFinite(params.longitude) &&
    !estaDentroDelCBLSPorCoords(params.latitude, params.longitude)
  ) {
    return { esExterno: true, motivo: 'coords_fuera_cbls' };
  }

  return { esExterno: false, motivo: null };
}

/**
 * Determina de forma estricta y retrocompatible si un registro pertenece al
 * ámbito del Corredor Biológico Los Santos ("cbls") o a otro sitio/gira ("externo").
 * - Respeta siempre `ambitoRegistro` explícito ("cbls" | "externo").
 * - Respeta `enCbls === false` como "externo".
 * - Para registros históricos sin `ambitoRegistro`, evalúa `enCbls`, coordenadas
 *   del polígono de Los Santos, cantón/brigada y región biogeográfica.
 */
export function resolverAmbitoRegistroCBLS(
  registro?: Pick<
    Partial<SightingEntry>,
    | 'ambitoRegistro'
    | 'enCbls'
    | 'corredorNombre'
    | 'sitioExterno'
    | 'canton'
    | 'brigadaUsuario'
    | 'regionBiogeografica'
    | 'latitude'
    | 'longitude'
  > & { brigada?: string | null } | null,
): AmbitoRegistroCBLS {
  if (!registro) return AMBITO_REGISTRO_CBLS.CBLS;

  if (
    registro.ambitoRegistro === AMBITO_REGISTRO_CBLS.CBLS ||
    registro.ambitoRegistro === AMBITO_REGISTRO_CBLS.EXTERNO
  ) {
    return registro.ambitoRegistro;
  }

  if (registro.enCbls === false) {
    return AMBITO_REGISTRO_CBLS.EXTERNO;
  }

  if (registro.enCbls === true) {
    return AMBITO_REGISTRO_CBLS.CBLS;
  }

  const coordsEnCbls =
    typeof registro.latitude === 'number' &&
    Number.isFinite(registro.latitude) &&
    typeof registro.longitude === 'number' &&
    Number.isFinite(registro.longitude)
      ? estaDentroDelCBLSPorCoords(registro.latitude, registro.longitude)
      : false;

  if (coordsEnCbls) {
    return AMBITO_REGISTRO_CBLS.CBLS;
  }

  const regionNorm = normalizarTextoAmbitoCBLS(registro.regionBiogeografica || '');
  const fueraDeCblsPorRegion =
    Boolean(regionNorm) &&
    !regionNorm.includes('cbls') &&
    !regionNorm.includes('los santos') &&
    !regionNorm.includes('montano');

  if (fueraDeCblsPorRegion) {
    return AMBITO_REGISTRO_CBLS.EXTERNO;
  }

  const cantonNorm = normalizarTextoAmbitoCBLS(registro.canton || '');
  const brigadaNorm = normalizarTextoAmbitoCBLS(
    registro.brigada || registro.brigadaUsuario || '',
  );

  if (
    BRIGADAS_OFICIALES_CBLS_NORM.has(cantonNorm) ||
    BRIGADAS_OFICIALES_CBLS_NORM.has(brigadaNorm) ||
    brigadaNorm.includes('cbls')
  ) {
    return AMBITO_REGISTRO_CBLS.CBLS;
  }

  // Retrocompatibilidad para registros históricos sin metadatos territoriales
  if (!cantonNorm && !brigadaNorm && !regionNorm) {
    return AMBITO_REGISTRO_CBLS.CBLS;
  }

  return AMBITO_REGISTRO_CBLS.EXTERNO;
}

/**
 * Un registro cuenta en el contador oficial de portada, conteos por periodo,
 * los 13 rangos, medallas y méritos del CBLS ÚNICAMENTE cuando pertenece al
 * ámbito `"cbls"` Y tiene `estadoValidacion === "verificado"`.
 */
export function esAvistamientoOficialCBLS(
  registro?: Pick<
    Partial<SightingEntry>,
    | 'ambitoRegistro'
    | 'enCbls'
    | 'canton'
    | 'brigadaUsuario'
    | 'regionBiogeografica'
    | 'latitude'
    | 'longitude'
    | 'estadoValidacion'
  > | null,
): boolean {
  if (!registro) return false;
  return (
    resolverAmbitoRegistroCBLS(registro) === AMBITO_REGISTRO_CBLS.CBLS &&
    registro.estadoValidacion === 'verificado'
  );
}

export interface BloquePerfilAmbitoCBLS {
  totalVerificados: number;
  totalPendientes: number;
  especiesUnicasVerificadas: number;
  especiesUnicasTotales: number;
  registros: SightingEntry[];
  registrosVerificados: SightingEntry[];
  registrosPendientes: SightingEntry[];
  elegibleParaRangosYMedallasCBLS: boolean;
}

export interface PerfilPersonalSeparadoCBLS {
  cbls: BloquePerfilAmbitoCBLS;
  otrosSitios: BloquePerfilAmbitoCBLS;
}

/**
 * Calcula las métricas personales de un usuario separando estrictamente:
 * - Corredor Biológico Los Santos (CBLS): alimenta los 13 rangos, medallas y méritos CBLS.
 * - Otros sitios / Giras: bitácora externa independiente que nunca suma al CBLS.
 */
export function calcularPerfilPersonalSeparadoCBLS(
  registros: SightingEntry[] = [],
  observerName?: string | null,
  speciesById?: Map<string, SpeciesRecord>,
): PerfilPersonalSeparadoCBLS {
  const targetNorm = observerName ? normalizarTextoAmbitoCBLS(observerName) : '';
  const propios = targetNorm
    ? registros.filter(
        (r) => normalizarTextoAmbitoCBLS(r.observer || '') === targetNorm,
      )
    : registros;

  const cblsVerificados: SightingEntry[] = [];
  const cblsPendientes: SightingEntry[] = [];
  const externosVerificados: SightingEntry[] = [];
  const externosPendientes: SightingEntry[] = [];

  for (const reg of propios) {
    const ambito = resolverAmbitoRegistroCBLS(reg);
    const esVerificado = reg.estadoValidacion === 'verificado';

    if (ambito === AMBITO_REGISTRO_CBLS.CBLS) {
      if (esVerificado) cblsVerificados.push(reg);
      else cblsPendientes.push(reg);
    } else {
      if (esVerificado) externosVerificados.push(reg);
      else externosPendientes.push(reg);
    }
  }

  const speciesKeyOf = (r: SightingEntry): string => {
    const sp = speciesById?.get(r.speciesId);
    return normalizarTextoAmbitoCBLS(
      sp?.scientificName || r.nombreCientifico || r.speciesId || r.nombreComun || '',
    );
  };

  const countUnique = (list: SightingEntry[]) =>
    new Set(list.map(speciesKeyOf).filter(Boolean)).size;

  return {
    cbls: {
      totalVerificados: cblsVerificados.length,
      totalPendientes: cblsPendientes.length,
      especiesUnicasVerificadas: countUnique(cblsVerificados),
      especiesUnicasTotales: countUnique([...cblsVerificados, ...cblsPendientes]),
      registros: [...cblsVerificados, ...cblsPendientes],
      registrosVerificados: cblsVerificados,
      registrosPendientes: cblsPendientes,
      elegibleParaRangosYMedallasCBLS: true,
    },
    otrosSitios: {
      totalVerificados: externosVerificados.length,
      totalPendientes: externosPendientes.length,
      especiesUnicasVerificadas: countUnique(externosVerificados),
      especiesUnicasTotales: countUnique([
        ...externosVerificados,
        ...externosPendientes,
      ]),
      registros: [...externosVerificados, ...externosPendientes],
      registrosVerificados: externosVerificados,
      registrosPendientes: externosPendientes,
      elegibleParaRangosYMedallasCBLS: false,
    },
  };
}

/**
 * Evalúa si un registro dispara la alerta automática de rango geográfico:
 * ocurre cuando la especie pertenece a una región distinta de "CBLS / Montano"
 * y el registro se realiza dentro del ámbito CBLS (Tarrazú, Dota, León Cortés,
 * marcado como `ambitoRegistro: 'cbls'` / `enCbls: true`, o dentro del polígono
 * de coordenadas de la Zona de los Santos).
 */
export function evaluarAlertaRangoGeograficoCBLS(params: {
  species?: Pick<
    SpeciesRecord,
    'regionBiogeografica' | 'commonName' | 'scientificName'
  > | null;
  regionBiogeografica?: RegionBiogeograficaCBLS | null;
  ambitoRegistro?: AmbitoRegistroCBLS | null;
  enCbls?: boolean;
  canton?: SightingCanton | string | null;
  brigadaUsuario?: BrigadaAsignacion | string | null;
  latitude?: number | null;
  longitude?: number | null;
}): {
  fueraDeRangoCbls: boolean;
  regionEspecie: RegionBiogeograficaCBLS;
  ubicacionEnCbls: boolean;
  motivo: string | null;
  mensajeAlerta: string | null;
} {
  const regionEspecie = normalizarRegionBiogeograficaCBLS(
    params.regionBiogeografica ?? params.species?.regionBiogeografica,
  );
  const especieEsForanea =
    regionEspecie !== REGION_CBLS_DEFAULT &&
    regionEspecie !== 'Tierras Bajas (Ambas Vertientes)';

  const coordsEnCbls =
    typeof params.latitude === 'number' &&
    Number.isFinite(params.latitude) &&
    typeof params.longitude === 'number' &&
    Number.isFinite(params.longitude)
      ? estaDentroDelCBLSPorCoords(params.latitude, params.longitude)
      : false;

  const explicitOutsideCbls =
    params.ambitoRegistro === AMBITO_REGISTRO_CBLS.EXTERNO ||
    params.enCbls === false;

  const ubicacionEnCbls =
    params.ambitoRegistro === AMBITO_REGISTRO_CBLS.CBLS
      ? true
      : explicitOutsideCbls
        ? coordsEnCbls
        : coordsEnCbls ||
          params.enCbls === true ||
          esCantonCBLS(params.canton) ||
          esBrigadaCBLS(params.brigadaUsuario);

  if (!especieEsForanea || !ubicacionEnCbls) {
    return {
      fueraDeRangoCbls: false,
      regionEspecie,
      ubicacionEnCbls,
      motivo: null,
      mensajeAlerta: null,
    };
  }

  const motivos: string[] = [];
  if (coordsEnCbls) {
    motivos.push('coordenadas dentro del polígono de la Zona de los Santos');
  }
  if (esBrigadaCBLS(params.brigadaUsuario)) {
    motivos.push(`brigada ${params.brigadaUsuario}`);
  } else if (esCantonCBLS(params.canton) && !explicitOutsideCbls) {
    motivos.push(`sector ${params.canton}`);
  }

  return {
    fueraDeRangoCbls: true,
    regionEspecie,
    ubicacionEnCbls: true,
    motivo:
      motivos.length > 0
        ? `Región habitual: ${regionEspecie} (${motivos.join(' · ')})`
        : `Región habitual: ${regionEspecie}`,
    mensajeAlerta: ALERTA_RANGO_GEOGRAFICO_MENSAJE,
  };
}
