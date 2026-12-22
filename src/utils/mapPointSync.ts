import type { HoldridgeZoneId, SightingCanton } from '../types/cbls';
import {
  detectHoldridgeZoneByElevation,
  getHoldridgeZoneInfo,
} from './ecology';

export type FuenteElevacionCBLS = 'dem' | 'open-elevation' | 'gps' | 'modelo' | null;

export interface PuntoMapaActualCBLS {
  lat: number | null;
  lng: number | null;
  altitud: number | null;
  zonaVida: HoldridgeZoneId | null;
  zonaVidaNombre: string;
  canton: SightingCanton | null;
  localidad: string;
  fuenteElevacion: FuenteElevacionCBLS;
  actualizadoEn: number;
}

type PuntoMapaListener = (punto: PuntoMapaActualCBLS) => void;

let puntoMapaActual: PuntoMapaActualCBLS = {
  lat: null,
  lng: null,
  altitud: null,
  zonaVida: null,
  zonaVidaNombre: '',
  canton: null,
  localidad: '',
  fuenteElevacion: null,
  actualizadoEn: 0,
};

const listeners = new Set<PuntoMapaListener>();

/**
 * Limpia y normaliza cualquier entrada de altitud (número o texto con unidades)
 * a un entero redondeado válido entre 0 y 4000 m s.n.m.
 */
export function normalizarAltitudCBLS(valor: unknown): number | null {
  if (valor === null || valor === undefined || valor === '') return null;
  if (typeof valor === 'number') {
    if (!Number.isFinite(valor)) return null;
    const rounded = Math.round(valor);
    if (rounded < 0 || rounded > 4000) return null;
    return rounded;
  }
  const texto = String(valor)
    .replace(/\s+/g, '')
    .replace(/,/g, '.')
    .replace(/[^\d.-]/g, '');
  if (!texto || texto === '-' || texto === '.') return null;
  const n = Number(texto);
  if (!Number.isFinite(n)) return null;
  const rounded = Math.round(n);
  if (rounded < 0 || rounded > 4000) return null;
  return rounded;
}

/**
 * Resuelve el identificador oficial de Zona de Vida Holdridge del CBLS
 * a partir de la altitud en m s.n.m.
 */
export function estimarHoldridgeIdPorAltitudCBLS(
  altitudMetros: number,
): HoldridgeZoneId {
  return detectHoldridgeZoneByElevation(altitudMetros);
}

/**
 * Devuelve el nombre descriptivo de Zona de Vida Holdridge estimado
 * según la altitud en m s.n.m.
 */
export function estimarZonaVidaPorAltitudCBLS(altitudMetros: number): string {
  const id = estimarHoldridgeIdPorAltitudCBLS(altitudMetros);
  return getHoldridgeZoneInfo(id).name;
}

/**
 * Verifica si unas coordenadas WGS84 están dentro de la envolvente geográfica
 * del Corredor Biológico Los Santos (Tarrazú, Dota y León Cortés Castro).
 */
export function estaDentroDelCBLSPorCoords(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  const inBoundingBox =
    lat >= 9.42 && lat <= 9.77 && lng >= -84.22 && lng <= -83.68;
  if (!inBoundingBox) return false;
  // Excluir vertiente Caribe noreste (Parque Nacional Tapantí, Orosi, Río Macho, Paraíso de Cartago)
  if (lat >= 9.695 && lng >= -83.88) return false;
  return true;
}

/**
 * Infiere el cantón más probable del Corredor Biológico Los Santos
 * (Tarrazú, Dota o León Cortés Castro) a partir de coordenadas WGS84.
 */
export function inferirCantonPorCoordsCBLS(
  lat: number,
  lng: number,
): SightingCanton {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return 'Tarrazú';
  // León Cortés Castro (San Pablo, San Andrés, Llano Bonito, San Isidro): sector norte-noroeste
  if (lat >= 9.675 && lng <= -83.995) {
    return 'León Cortés Castro';
  }
  if (lng <= -84.035 && lat >= 9.64) {
    return 'León Cortés Castro';
  }
  // Dota (Santa María, Copey, San Gerardo, Jardín): sector este y sur-este
  if (lng >= -83.99) {
    return 'Dota';
  }
  // Tarrazú (San Marcos, San Lorenzo, San Carlos): sector central-oeste y sur-oeste
  return 'Tarrazú';
}

/**
 * Consulta opcional y no bloqueante del nombre del lugar (cantón/distrito/provincia)
 * para mostrar la ubicación real cuando el usuario está fuera del CBLS o desea confirmar el punto.
 */
export async function obtenerLugarPorCoordsCBLS(
  lat: number,
  lng: number,
  timeoutMs = 3000,
): Promise<string | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;

  try {
    const resp = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        lat.toFixed(6),
      )}&lon=${encodeURIComponent(lng.toFixed(6))}&zoom=13&addressdetails=1&accept-language=es`,
      timeoutMs,
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      address?: {
        village?: string;
        town?: string;
        city?: string;
        suburb?: string;
        municipality?: string;
        county?: string;
        state?: string;
      };
    };
    const addr = data.address;
    if (!addr) return null;
    const parts = [
      addr.village || addr.suburb || addr.town || addr.city,
      addr.county || addr.municipality || addr.state,
    ].filter((v): v is string => Boolean(v && v.trim()));
    const unique = Array.from(new Set(parts));
    return unique.length > 0 ? unique.join(', ') : null;
  } catch {
    return null;
  }
}

async function fetchWithTimeout(
  url: string,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Consulta la elevación real por coordenadas usando Open-Meteo DEM
 * con respaldo automático en Open-Elevation. No bloquea si el dispositivo
 * está offline o si las APIs superan el tiempo límite.
 */
export async function obtenerAltitudRespaldoPorCoordsCBLS(
  lat: number,
  lng: number,
  timeoutMs = 3500,
): Promise<{ altitud: number; fuente: 'dem' | 'open-elevation' } | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;

  // 1. Primario: Open-Meteo Elevation (DEM Copernicus/SRTM)
  try {
    const resp = await fetchWithTimeout(
      `https://api.open-meteo.com/v1/elevation?latitude=${encodeURIComponent(
        lat.toFixed(6),
      )}&longitude=${encodeURIComponent(lng.toFixed(6))}`,
      timeoutMs,
    );
    if (resp.ok) {
      const payload = (await resp.json()) as { elevation?: number[] };
      const clean = normalizarAltitudCBLS(payload?.elevation?.[0]);
      if (clean !== null) {
        return { altitud: clean, fuente: 'dem' };
      }
    }
  } catch {
    // Continúa al proveedor de respaldo
  }

  // 2. Respaldo: Open-Elevation API
  try {
    const resp = await fetchWithTimeout(
      `https://api.open-elevation.com/api/v1/lookup?locations=${encodeURIComponent(
        `${lat.toFixed(6)},${lng.toFixed(6)}`,
      )}`,
      timeoutMs,
    );
    if (resp.ok) {
      const payload = (await resp.json()) as {
        results?: Array<{ elevation?: number }>;
      };
      const clean = normalizarAltitudCBLS(payload?.results?.[0]?.elevation);
      if (clean !== null) {
        return { altitud: clean, fuente: 'open-elevation' };
      }
    }
  } catch {
    // Sin señal o servicio no disponible: el formulario queda editable
  }

  return null;
}

export function getPuntoMapaActualCBLS(): PuntoMapaActualCBLS {
  return { ...puntoMapaActual };
}

export function setPuntoMapaActualCBLS(
  partial: Partial<PuntoMapaActualCBLS>,
): PuntoMapaActualCBLS {
  const nextLat =
    partial.lat !== undefined ? partial.lat : puntoMapaActual.lat;
  const nextLng =
    partial.lng !== undefined ? partial.lng : puntoMapaActual.lng;
  const nextAlt =
    partial.altitud !== undefined
      ? normalizarAltitudCBLS(partial.altitud)
      : puntoMapaActual.altitud;

  let nextZona: HoldridgeZoneId | null =
    partial.zonaVida !== undefined ? partial.zonaVida : puntoMapaActual.zonaVida;

  if (!nextZona && nextAlt !== null) {
    nextZona = estimarHoldridgeIdPorAltitudCBLS(nextAlt);
  }

  const nextZonaNombre =
    partial.zonaVidaNombre !== undefined
      ? partial.zonaVidaNombre
      : nextZona
        ? getHoldridgeZoneInfo(nextZona).name
        : nextAlt !== null
          ? estimarZonaVidaPorAltitudCBLS(nextAlt)
          : '';

  const nextCanton =
    partial.canton !== undefined
      ? partial.canton
      : nextLat !== null && nextLng !== null
        ? estaDentroDelCBLSPorCoords(nextLat, nextLng)
          ? inferirCantonPorCoordsCBLS(nextLat, nextLng)
          : null
        : puntoMapaActual.canton;

  const nextLocalidad =
    partial.localidad !== undefined
      ? partial.localidad
      : puntoMapaActual.localidad;

  const nextFuente =
    partial.fuenteElevacion !== undefined
      ? partial.fuenteElevacion
      : puntoMapaActual.fuenteElevacion;

  puntoMapaActual = {
    lat: nextLat !== null && Number.isFinite(nextLat) ? Number(nextLat.toFixed(6)) : null,
    lng: nextLng !== null && Number.isFinite(nextLng) ? Number(nextLng.toFixed(6)) : null,
    altitud: nextAlt,
    zonaVida: nextZona,
    zonaVidaNombre: nextZonaNombre,
    canton: nextCanton,
    localidad: nextLocalidad,
    fuenteElevacion: nextFuente,
    actualizadoEn: Date.now(),
  };

  listeners.forEach((fn) => {
    try {
      fn({ ...puntoMapaActual });
    } catch {
      // Avoid breaking other listeners
    }
  });

  return { ...puntoMapaActual };
}

export function subscribePuntoMapaActualCBLS(
  listener: PuntoMapaListener,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function dispatchNativeFieldSync(
  element: HTMLInputElement | HTMLSelectElement | null,
  value: string,
): void {
  if (!element) return;
  try {
    const proto =
      element instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter && element.value !== value) {
      setter.call(element, value);
    } else if (element.value !== value) {
      element.value = value;
    }
    if (typeof element.setCustomValidity === 'function') {
      element.setCustomValidity('');
    }
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  } catch {
    // Ignore DOM dispatch errors in detached containers
  }
}

/**
 * Sincroniza los valores limpios del punto del Mapa SIG hacia el estado centralizado
 * y dispara eventos `input` y `change` en los campos del formulario de avistamiento
 * para que la validación nativa y React reconozcan los datos al instante.
 */
export function aplicarDatosPuntoAFormularioCBLS(datos: {
  lat?: number | null;
  lng?: number | null;
  altitud?: number | string | null;
  zonaVida?: HoldridgeZoneId | null;
  canton?: SightingCanton | null;
  localidad?: string | null;
  fuenteElevacion?: FuenteElevacionCBLS;
  root?: ParentNode | null;
}): PuntoMapaActualCBLS {
  const cleanAlt = normalizarAltitudCBLS(datos.altitud);
  const resolvedZone =
    datos.zonaVida ??
    (cleanAlt !== null ? estimarHoldridgeIdPorAltitudCBLS(cleanAlt) : null);

  const updated = setPuntoMapaActualCBLS({
    lat: datos.lat ?? undefined,
    lng: datos.lng ?? undefined,
    altitud: cleanAlt,
    zonaVida: resolvedZone,
    canton: datos.canton ?? undefined,
    localidad: datos.localidad ?? undefined,
    fuenteElevacion: datos.fuenteElevacion ?? undefined,
  });

  const scope: ParentNode | null =
    datos.root ?? (typeof document !== 'undefined' ? document : null);
  if (!scope) return updated;

  if (updated.lat !== null) {
    dispatchNativeFieldSync(
      scope.querySelector<HTMLInputElement>('[data-campo="latitud"]'),
      String(updated.lat),
    );
  }
  if (updated.lng !== null) {
    dispatchNativeFieldSync(
      scope.querySelector<HTMLInputElement>('[data-campo="longitud"]'),
      String(updated.lng),
    );
  }
  if (updated.altitud !== null) {
    dispatchNativeFieldSync(
      scope.querySelector<HTMLInputElement>('[data-campo="altitud"]'),
      String(updated.altitud),
    );
  }
  if (updated.zonaVida) {
    dispatchNativeFieldSync(
      scope.querySelector<HTMLSelectElement>('[data-campo="zonaVida"]'),
      updated.zonaVida,
    );
  }
  if (updated.localidad) {
    dispatchNativeFieldSync(
      scope.querySelector<HTMLInputElement>('[data-campo="localidad"]'),
      updated.localidad,
    );
  }

  return updated;
}
