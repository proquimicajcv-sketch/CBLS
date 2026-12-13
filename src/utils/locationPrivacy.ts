import type {
  BrigadistaProfile,
  SightingEntry,
  UserSession,
} from '../types/cbls';
import {
  ESTADOS_APROBACION_CBLS,
  normalizeBrigadistaKey,
  obtenerPermisosUsuarioCBLS,
  ROLES_CBLS,
} from './brigadistas';

export const DEFAULT_PROTECTION_RADIUS_KM = 1;

type UsuarioUbicacionInput =
  | (Partial<BrigadistaProfile> & { observerName?: string })
  | UserSession
  | null
  | undefined;

function extractUserName(usuario: UsuarioUbicacionInput): string {
  if (!usuario) return '';
  if ('nombre' in usuario && typeof usuario.nombre === 'string') {
    return usuario.nombre;
  }
  if ('observerName' in usuario && typeof usuario.observerName === 'string') {
    return usuario.observerName;
  }
  return '';
}

function isApprovedOrAdmin(usuario: UsuarioUbicacionInput): boolean {
  if (!usuario) return false;
  const permisos = obtenerPermisosUsuarioCBLS(usuario);
  if (permisos.rol === ROLES_CBLS.ADMIN) return true;
  if (
    usuario.estadoAprobacion &&
    usuario.estadoAprobacion !== ESTADOS_APROBACION_CBLS.APROBADO
  ) {
    return false;
  }
  return true;
}

/**
 * Permite editar las coordenadas de cualquier avistamiento a:
 * - Su propio brigadista / observador autor
 * - Curadores Taxonómicos
 * - Coordinador General (ErikS)
 * - Administrador (Jorge C)
 */
export function puedeEditarCoordenadasAvistamientoCBLS(
  usuarioActivo: UsuarioUbicacionInput,
  sighting: Partial<SightingEntry> | null | undefined,
): boolean {
  if (!usuarioActivo || !sighting) return false;
  if (!isApprovedOrAdmin(usuarioActivo)) return false;

  const permisos = obtenerPermisosUsuarioCBLS(usuarioActivo);
  if (
    permisos.rol === ROLES_CBLS.ADMIN ||
    permisos.rol === ROLES_CBLS.COORDINADOR ||
    permisos.rol === ROLES_CBLS.DELEGADO_SECTOR ||
    permisos.rol === ROLES_CBLS.CURADOR
  ) {
    return true;
  }

  const actorKey = normalizeBrigadistaKey(extractUserName(usuarioActivo));
  const ownerKey = normalizeBrigadistaKey(sighting.observer || '');
  return Boolean(actorKey && ownerKey && actorKey === ownerKey);
}

/**
 * Permite abrir y editar un avistamiento (borrador local, Express o completo) ÚNICAMENTE a:
 * - Su propio observador / brigadista autor (ej. revisar/completar desde casa antes de enviar)
 * - Administrador (Jorge C) o Coordinador General (ErikS)
 * Los curadores evalúan y validan registros una vez enviados a Curaduría normal.
 */
export function puedeEditarAvistamientoCBLS(
  usuarioActivo: UsuarioUbicacionInput,
  sighting: Partial<SightingEntry> | null | undefined,
): boolean {
  if (!usuarioActivo || !sighting) return false;
  if (!isApprovedOrAdmin(usuarioActivo)) return false;

  const permisos = obtenerPermisosUsuarioCBLS(usuarioActivo);
  if (
    permisos.rol === ROLES_CBLS.ADMIN ||
    permisos.rol === ROLES_CBLS.COORDINADOR
  ) {
    return true;
  }

  const actorKey = normalizeBrigadistaKey(extractUserName(usuarioActivo));
  const ownerKey = normalizeBrigadistaKey(sighting.observer || '');
  return Boolean(actorKey && ownerKey && actorKey === ownerKey);
}

/**
 * Solo Administrador o Coordinador General pueden reasignar la autoría (observer)
 * al editar un avistamiento existente.
 */
export function puedeReasignarObservadorAvistamientoCBLS(
  usuarioActivo: UsuarioUbicacionInput,
): boolean {
  if (!usuarioActivo) return false;
  if (!isApprovedOrAdmin(usuarioActivo)) return false;
  const permisos = obtenerPermisosUsuarioCBLS(usuarioActivo);
  return (
    permisos.rol === ROLES_CBLS.ADMIN ||
    permisos.rol === ROLES_CBLS.COORDINADOR
  );
}

/**
 * Permite activar o desactivar el ocultamiento de ubicación exacta (radio ~1 km)
 * a Jorge C (Admin), ErikS (Coordinador), Delegados de Sector y Curadores Taxonómicos.
 */
export function puedeOcultarUbicacionCBLS(
  usuarioActivo: UsuarioUbicacionInput,
): boolean {
  if (!usuarioActivo) return false;
  if (!isApprovedOrAdmin(usuarioActivo)) return false;
  const permisos = obtenerPermisosUsuarioCBLS(usuarioActivo);
  return (
    permisos.rol === ROLES_CBLS.ADMIN ||
    permisos.rol === ROLES_CBLS.COORDINADOR ||
    permisos.rol === ROLES_CBLS.DELEGADO_SECTOR ||
    permisos.rol === ROLES_CBLS.CURADOR
  );
}

export function esUbicacionOcultaCBLS(
  sighting: Partial<SightingEntry> | null | undefined,
): boolean {
  return sighting?.ubicacionOculta === true;
}

/**
 * Determina si el usuario actual puede ver las coordenadas exactas de un avistamiento.
 * Si la ubicación está protegida:
 * - En Modo Comunidad / Explorar siempre se oculta (muestra solo el radio aprox. de 1 km).
 * - Solo el Admin (Jorge C), ErikS, Curadores Taxonómicos y el propio brigadista autor ven el punto exacto.
 */
export function puedeVerUbicacionExactaCBLS(
  usuarioActivo: UsuarioUbicacionInput,
  sighting: Partial<SightingEntry> | null | undefined,
  communityMode = false,
): boolean {
  if (!esUbicacionOcultaCBLS(sighting)) return true;
  if (communityMode) return false;
  return puedeEditarCoordenadasAvistamientoCBLS(usuarioActivo, sighting);
}

/**
 * Hash determinístico FNV-1a 32-bit para desplazar el centro del círculo de 1 km
 * de forma consistente entre dispositivos sin centrar el círculo sobre el punto real.
 */
function hashSeed32(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Calcula un centro aproximado desplazado entre 35% y 62% del radio (350–620 m para 1 km)
 * para garantizar que el avistamiento real siempre quede dentro del círculo de 1 km
 * pero nunca en el centro geométrico (protección real contra extracción o daño).
 */
export function calcularCentroAproximado1KmCBLS(
  sightingId: string,
  lat: number,
  lng: number,
  radioKm = DEFAULT_PROTECTION_RADIUS_KM,
): { latitudAproximada: number; longitudAproximada: number; radioKm: number } {
  const safeRadius =
    Number.isFinite(radioKm) && radioKm >= 0.5 && radioKm <= 10
      ? Number(radioKm.toFixed(2))
      : DEFAULT_PROTECTION_RADIUS_KM;

  const seedBase = `${sightingId || 'cbls'}:${lat.toFixed(4)}:${lng.toFixed(4)}`;
  const hAngle = hashSeed32(`${seedBase}:ang`);
  const hDist = hashSeed32(`${seedBase}:dist`);

  const angleRad = ((hAngle % 36000) / 36000) * Math.PI * 2;
  const distFraction = 0.35 + ((hDist % 10000) / 10000) * 0.27; // 0.35 .. 0.62
  const offsetKm = safeRadius * distFraction;

  const dLat = (offsetKm * Math.cos(angleRad)) / 111.32;
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const dLng = (offsetKm * Math.sin(angleRad)) / (111.32 * cosLat);

  const approxLat = Math.max(-90, Math.min(90, Number((lat + dLat).toFixed(4))));
  const approxLng = Math.max(-180, Math.min(180, Number((lng + dLng).toFixed(4))));

  return {
    latitudAproximada: approxLat,
    longitudAproximada: approxLng,
    radioKm: safeRadius,
  };
}

export interface VisibleLocationInfoCBLS {
  isHidden: boolean;
  canSeeExact: boolean;
  showBlurredOnly: boolean;
  displayLat: number;
  displayLng: number;
  approxLat: number;
  approxLng: number;
  radiusKm: number;
  radiusMeters: number;
  coordsLabel: string;
  shortCoordsLabel: string;
  localityLabel: string;
}

/**
 * Devuelve las coordenadas, centro de protección (~1 km) y etiquetas seguras
 * según si el avistamiento está protegido y el rol del usuario actual.
 */
export function obtenerCoordenadasVisiblesCBLS(
  sighting: SightingEntry,
  usuarioActivo: UsuarioUbicacionInput,
  communityMode = false,
): VisibleLocationInfoCBLS {
  const isHidden = esUbicacionOcultaCBLS(sighting);
  const canSeeExact = puedeVerUbicacionExactaCBLS(
    usuarioActivo,
    sighting,
    communityMode,
  );
  const showBlurredOnly = isHidden && !canSeeExact;

  const radiusKm =
    typeof sighting.radioProteccionKm === 'number' &&
    Number.isFinite(sighting.radioProteccionKm) &&
    sighting.radioProteccionKm >= 0.5 &&
    sighting.radioProteccionKm <= 10
      ? sighting.radioProteccionKm
      : DEFAULT_PROTECTION_RADIUS_KM;

  const computedApprox =
    typeof sighting.latitudAproximada === 'number' &&
    Number.isFinite(sighting.latitudAproximada) &&
    typeof sighting.longitudAproximada === 'number' &&
    Number.isFinite(sighting.longitudAproximada)
      ? {
          latitudAproximada: sighting.latitudAproximada,
          longitudAproximada: sighting.longitudAproximada,
        }
      : calcularCentroAproximado1KmCBLS(
          sighting.id,
          sighting.latitude,
          sighting.longitude,
          radiusKm,
        );

  const approxLat = computedApprox.latitudAproximada;
  const approxLng = computedApprox.longitudAproximada;
  const displayLat = showBlurredOnly ? approxLat : sighting.latitude;
  const displayLng = showBlurredOnly ? approxLng : sighting.longitude;

  const cantonFallback = sighting.canton
    ? `${sighting.canton}, CBLS`
    : 'Corredor Biológico Los Santos';

  const coordsLabel = showBlurredOnly
    ? `Zona aproximada (~${radiusKm} km): ~${approxLat.toFixed(2)}° N, ${approxLng.toFixed(2)}° W`
    : `${sighting.latitude.toFixed(6)}° N, ${sighting.longitude.toFixed(6)}° W`;

  const shortCoordsLabel = showBlurredOnly
    ? `Ubicación protegida · Radio ~${radiusKm} km`
    : `${sighting.latitude.toFixed(5)}°, ${sighting.longitude.toFixed(5)}°`;

  const localityLabel = showBlurredOnly
    ? `Área protegida (~${radiusKm} km a la redonda) · ${cantonFallback}`
    : sighting.locality;

  return {
    isHidden,
    canSeeExact,
    showBlurredOnly,
    displayLat,
    displayLng,
    approxLat,
    approxLng,
    radiusKm,
    radiusMeters: Math.round(radiusKm * 1000),
    coordsLabel,
    shortCoordsLabel,
    localityLabel,
  };
}
