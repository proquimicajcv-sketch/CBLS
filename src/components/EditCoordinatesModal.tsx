import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertTriangle,
  Compass,
  Crosshair,
  EyeOff,
  Globe2,
  MapPin,
  Minus,
  Plus,
  Shield,
  X,
} from 'lucide-react';
import type {
  AmbitoRegistroCBLS,
  HoldridgeZoneId,
  SightingCanton,
  SightingEntry,
  SpeciesRecord,
  UserSession,
} from '../types/cbls';
import {
  AMBITO_REGISTRO_CBLS,
  esUbicacionExternaCBLS,
  resolverAmbitoRegistroCBLS,
} from '../utils/biogeographicRegion';
import {
  estimateCblsElevationFromCoords,
  HOLDRIDGE_ZONES,
} from '../utils/ecology';
import { obtenerNombreAvistamientoCBLS } from '../utils/expressPhoto';
import {
  calcularCentroAproximado1KmCBLS,
  DEFAULT_PROTECTION_RADIUS_KM,
  puedeOcultarUbicacionCBLS,
} from '../utils/locationPrivacy';
import {
  estimarHoldridgeIdPorAltitudCBLS,
  getPuntoMapaActualCBLS,
  inferirCantonPorCoordsCBLS,
  normalizarAltitudCBLS,
  obtenerAltitudRespaldoPorCoordsCBLS,
} from '../utils/mapPointSync';
import { Button, Field, inputClassName, Surface } from './ui';

interface EditCoordinatesModalProps {
  open: boolean;
  sighting: SightingEntry | null;
  species?: SpeciesRecord | null;
  currentUser: UserSession | null;
  onClose: () => void;
  onSave: (
    sightingId: string,
    input: {
      latitude: number;
      longitude: number;
      elevationM: number;
      holdridgeZone: HoldridgeZoneId;
      locality: string;
      canton?: SightingCanton | null;
      ambitoRegistro?: AmbitoRegistroCBLS;
      sitioExterno?: string | null;
      ocultarUbicacion?: boolean;
      radioProteccionKm?: number;
    },
  ) => Promise<{ ok: boolean; error?: string }>;
}

const CANTON_OPTIONS: SightingCanton[] = [
  'Tarrazú',
  'Dota',
  'León Cortés Castro',
  'Zona de amortiguamiento',
];

function createEditMarkerIcon(): L.DivIcon {
  return L.divIcon({
    className: 'cbls-edit-coord-marker',
    html: `<div style="width:26px;height:26px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#10b981;border:2.5px solid #ecfdf5;box-shadow:0 3px 10px rgba(0,0,0,0.65);display:flex;align-items:center;justify-content:center;">
      <div style="width:8px;height:8px;border-radius:50%;background:#042f2e;transform:rotate(45deg);"></div>
    </div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 26],
  });
}

export const EditCoordinatesModal: React.FC<EditCoordinatesModalProps> = ({
  open,
  sighting,
  species,
  currentUser,
  onClose,
  onSave,
}) => {
  const canManagePrivacy = puedeOcultarUbicacionCBLS(currentUser);
  const [latInput, setLatInput] = useState<string>('');
  const [lngInput, setLngInput] = useState<string>('');
  const [elevationInput, setElevationInput] = useState<string>('');
  const [holdridgeZone, setHoldridgeZone] = useState<HoldridgeZoneId>('bp-MB');
  const [canton, setCanton] = useState<SightingCanton | ''>('');
  const [sitioExterno, setSitioExterno] = useState<string>('');
  const [locality, setLocality] = useState<string>('');
  const [ocultarUbicacion, setOcultarUbicacion] = useState<boolean>(false);
  const [fetchingElev, setFetchingElev] = useState<boolean>(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const privacyCircleRef = useRef<L.Circle | null>(null);
  const elevSeqRef = useRef<number>(0);

  // Sync state when opening modal
  useEffect(() => {
    if (!open || !sighting) return;
    setLatInput(sighting.latitude.toFixed(6));
    setLngInput(sighting.longitude.toFixed(6));
    const cleanAlt = normalizarAltitudCBLS(sighting.elevationM);
    setElevationInput(cleanAlt !== null ? String(cleanAlt) : '');
    setHoldridgeZone(sighting.holdridgeZone || 'bp-MB');
    const initialLocality = sighting.locality || '';
    const initialSitioExterno = sighting.sitioExterno || '';
    const initialExternal = esUbicacionExternaCBLS({
      ambitoRegistro: resolverAmbitoRegistroCBLS(sighting),
      enCbls: sighting.enCbls,
      latitude: sighting.latitude,
      longitude: sighting.longitude,
      locality: initialLocality,
      sitioExterno: initialSitioExterno,
      corredorNombre: sighting.corredorNombre,
    }).esExterno;
    setCanton(
      initialExternal
        ? ''
        : sighting.canton ||
            inferirCantonPorCoordsCBLS(sighting.latitude, sighting.longitude),
    );
    setSitioExterno(initialSitioExterno);
    setLocality(initialLocality);
    setOcultarUbicacion(sighting.ubicacionOculta === true);
    setGpsStatus(null);
    setErrorMsg(null);
    setSaving(false);
    setFetchingElev(false);
  }, [open, sighting]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const applyNewCoords = async (
    rawLat: number,
    rawLng: number,
    sourceNote: string,
    gpsAlt?: number | null,
  ) => {
    const cleanLat = Number(rawLat.toFixed(6));
    const cleanLng = Number(rawLng.toFixed(6));
    setLatInput(cleanLat.toFixed(6));
    setLngInput(cleanLng.toFixed(6));
    const isExternalAtNewPoint = sighting
      ? esUbicacionExternaCBLS({
          ambitoRegistro: resolverAmbitoRegistroCBLS(sighting),
          enCbls: sighting.enCbls,
          latitude: cleanLat,
          longitude: cleanLng,
          locality,
          sitioExterno,
          corredorNombre: sighting.corredorNombre,
        }).esExterno
      : false;
    setCanton(
      isExternalAtNewPoint ? '' : inferirCantonPorCoordsCBLS(cleanLat, cleanLng),
    );
    setErrorMsg(null);

    const parsedGpsAlt = normalizarAltitudCBLS(gpsAlt);
    if (parsedGpsAlt !== null) {
      setElevationInput(String(parsedGpsAlt));
      setHoldridgeZone(estimarHoldridgeIdPorAltitudCBLS(parsedGpsAlt));
      setGpsStatus(
        `${sourceNote} · ${parsedGpsAlt} m s.n.m.${
          isExternalAtNewPoint ? ' · Zona externa (fuera del CBLS)' : ''
        }`,
      );
      return;
    }

    const seq = ++elevSeqRef.current;
    setFetchingElev(true);
    setGpsStatus(`${sourceNote} · consultando altitud…`);
    const resolved = await obtenerAltitudRespaldoPorCoordsCBLS(cleanLat, cleanLng);
    if (seq !== elevSeqRef.current) return;
    setFetchingElev(false);
    if (resolved) {
      setElevationInput(String(resolved.altitud));
      setHoldridgeZone(estimarHoldridgeIdPorAltitudCBLS(resolved.altitud));
      setGpsStatus(`${sourceNote} · ${resolved.altitud} m s.n.m. (elevación real)`);
    } else {
      const est = normalizarAltitudCBLS(
        estimateCblsElevationFromCoords(cleanLat, cleanLng),
      );
      if (est !== null) {
        setElevationInput(String(est));
        setHoldridgeZone(estimarHoldridgeIdPorAltitudCBLS(est));
        setGpsStatus(`${sourceNote} · ${est} m s.n.m. (estimado CBLS)`);
      } else {
        setGpsStatus(`${sourceNote} · ingresa la altitud manualmente.`);
      }
    }
  };

  // Initialize mini-map when modal opens
  useEffect(() => {
    if (!open || !sighting) return;
    const container = mapContainerRef.current;
    if (!container) return;

    const map = L.map(container, {
      center: [sighting.latitude, sighting.longitude],
      zoom: 15,
      zoomControl: true,
    });

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19,
        attribution: 'Satélite © Esri',
      },
    ).addTo(map);
    L.tileLayer(
      'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 19 },
    ).addTo(map);

    const marker = L.marker([sighting.latitude, sighting.longitude], {
      icon: createEditMarkerIcon(),
      draggable: true,
      title: 'Arrastra el pin o haz clic en el mapa para reubicar',
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      void applyNewCoords(pos.lat, pos.lng, 'Pin ajustado en el mapa');
    });

    map.on('click', (ev: L.LeafletMouseEvent) => {
      marker.setLatLng(ev.latlng);
      void applyNewCoords(ev.latlng.lat, ev.latlng.lng, 'Punto seleccionado en el mapa');
    });

    mapRef.current = map;
    markerRef.current = marker;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 160);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      privacyCircleRef.current = null;
    };
  }, [open, sighting]);

  // Sync marker & 1 km protection circle preview when inputs or toggle change
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker || !sighting) return;

    const lat = Number(latInput);
    const lng = Number(lngInput);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return;

    marker.setLatLng([lat, lng]);

    if (privacyCircleRef.current) {
      map.removeLayer(privacyCircleRef.current);
      privacyCircleRef.current = null;
    }

    if (ocultarUbicacion) {
      const approx = calcularCentroAproximado1KmCBLS(
        sighting.id,
        lat,
        lng,
        DEFAULT_PROTECTION_RADIUS_KM,
      );
      privacyCircleRef.current = L.circle(
        [approx.latitudAproximada, approx.longitudAproximada],
        {
          radius: 1000,
          color: '#f59e0b',
          fillColor: '#f59e0b',
          fillOpacity: 0.14,
          weight: 2,
          dashArray: '6 5',
          interactive: false,
        },
      ).addTo(map);
    }
  }, [latInput, lngInput, ocultarUbicacion, sighting]);

  if (!open || !sighting) return null;

  const labels = obtenerNombreAvistamientoCBLS(sighting, species ?? undefined);
  const puntoMapa = getPuntoMapaActualCBLS();
  const hasMapPoint = puntoMapa.lat !== null && puntoMapa.lng !== null;

  const parsedLatForScope = Number(latInput);
  const parsedLngForScope = Number(lngInput);
  const ambitoOriginal = resolverAmbitoRegistroCBLS(sighting);
  const evaluacionExterna = esUbicacionExternaCBLS({
    ambitoRegistro: ambitoOriginal,
    enCbls: sighting.enCbls,
    latitude: Number.isFinite(parsedLatForScope)
      ? parsedLatForScope
      : sighting.latitude,
    longitude: Number.isFinite(parsedLngForScope)
      ? parsedLngForScope
      : sighting.longitude,
    locality,
    sitioExterno,
    corredorNombre: sighting.corredorNombre,
  });
  const mostrarSelectorCantonCBLS = !evaluacionExterna.esExterno;
  const movedFromCblsToExternal =
    ambitoOriginal === AMBITO_REGISTRO_CBLS.CBLS && evaluacionExterna.esExterno;

  const handleUseGps = () => {
    if (!('geolocation' in navigator)) {
      setGpsStatus('GPS no disponible en este navegador.');
      return;
    }
    setGpsStatus('Consultando GPS satelital…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        mapRef.current?.flyTo([lat, lng], 16, { duration: 0.5 });
        void applyNewCoords(lat, lng, 'GPS del dispositivo', pos.coords.altitude);
      },
      () => {
        setGpsStatus('No se obtuvo señal GPS. Puedes mover el pin manualmente.');
      },
      { enableHighAccuracy: true, timeout: 6000 },
    );
  };

  const handleUseMapPoint = () => {
    if (puntoMapa.lat === null || puntoMapa.lng === null) return;
    mapRef.current?.flyTo([puntoMapa.lat, puntoMapa.lng], 16, { duration: 0.5 });
    void applyNewCoords(
      puntoMapa.lat,
      puntoMapa.lng,
      'Punto del Mapa SIG',
      puntoMapa.altitud,
    );
  };

  const handleStepAlt = (delta: number) => {
    const base = normalizarAltitudCBLS(elevationInput) ?? sighting.elevationM ?? 1500;
    const next = Math.min(4000, Math.max(0, Math.round(base + delta)));
    setElevationInput(String(next));
    setHoldridgeZone(estimarHoldridgeIdPorAltitudCBLS(next));
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const lat = Number(latInput);
    const lng = Number(lngInput);
    if (
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90 ||
      !Number.isFinite(lng) ||
      lng < -180 ||
      lng > 180
    ) {
      setErrorMsg('Ingresa coordenadas WGS84 válidas.');
      return;
    }

    const cleanAlt = normalizarAltitudCBLS(elevationInput);
    if (elevationInput.trim() === '' || cleanAlt === null) {
      setErrorMsg(
        'No se pudo leer la altitud automáticamente; ingresa los m s.n.m. manualmente',
      );
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    const cleanLat = Number(lat.toFixed(6));
    const cleanLng = Number(lng.toFixed(6));
    const cleanLocality = locality.trim() || sighting.locality;
    const cleanSitioExterno = sitioExterno.trim();
    const isExternalOnSave = esUbicacionExternaCBLS({
      ambitoRegistro: ambitoOriginal,
      enCbls: sighting.enCbls,
      latitude: cleanLat,
      longitude: cleanLng,
      locality: cleanLocality,
      sitioExterno: cleanSitioExterno,
      corredorNombre: sighting.corredorNombre,
    }).esExterno;

    const res = await onSave(sighting.id, {
      latitude: cleanLat,
      longitude: cleanLng,
      elevationM: cleanAlt,
      holdridgeZone,
      locality: cleanLocality,
      canton: isExternalOnSave
        ? null
        : canton || inferirCantonPorCoordsCBLS(cleanLat, cleanLng),
      ambitoRegistro: isExternalOnSave
        ? AMBITO_REGISTRO_CBLS.EXTERNO
        : ambitoOriginal,
      ...(isExternalOnSave
        ? { sitioExterno: cleanSitioExterno || null }
        : {}),
      ...(canManagePrivacy
        ? {
            ocultarUbicacion,
            radioProteccionKm: DEFAULT_PROTECTION_RADIUS_KM,
          }
        : {}),
    });
    setSaving(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'No se pudieron actualizar las coordenadas.');
      return;
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-coords-title"
      className="fixed inset-0 z-[75] flex items-end justify-center bg-background/90 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <Surface
        elevated
        className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border-emerald-700/60 bg-[#071711] sm:rounded-card"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border bg-[#091a14] px-5 py-4">
          <div className="min-w-0">
            <h2
              id="edit-coords-title"
              className="flex items-center gap-2 text-base font-bold text-white"
            >
              <MapPin className="h-4 w-4 text-primary" />
              Editar coordenadas del avistamiento
            </h2>
            <p className="mt-0.5 truncate text-xs text-muted">
              <strong className="text-emerald-200">{labels.commonName}</strong> ·
              Registrado por{' '}
              <strong className="font-semibold text-orange-400">
                {sighting.observer}
              </strong>{' '}
              ({sighting.observedDate})
            </p>
          </div>
          <Button tone="ghost" onClick={onClose} aria-label="Cerrar editor de coordenadas">
            <X className="h-5 w-5" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {/* Interactive mini-map */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-emerald-200/90">
                Haz clic o arrastra el marcador verde para ajustar la ubicación exacta
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  tone="secondary"
                  onClick={handleUseGps}
                  className="min-h-8 px-2.5 py-1 text-xs"
                >
                  <Compass className="h-3.5 w-3.5" />
                  Mi GPS
                </Button>
                {hasMapPoint && (
                  <Button
                    tone="quiet"
                    onClick={handleUseMapPoint}
                    className="min-h-8 border border-emerald-700/60 px-2.5 py-1 text-xs"
                  >
                    <Crosshair className="h-3.5 w-3.5 text-primary" />
                    Punto del Mapa SIG
                  </Button>
                )}
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-emerald-800/70 bg-[#040e0a]">
              <div ref={mapContainerRef} className="h-56 w-full sm:h-64" />
            </div>

            {gpsStatus && (
              <p role="status" className="font-mono text-[11px] text-emerald-300/90">
                {gpsStatus}
              </p>
            )}
          </div>

          {/* Numeric Coordinate & Elevation Inputs */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <Field label="Latitud (°N)" htmlFor="edit-coord-lat">
              <input
                id="edit-coord-lat"
                type="number"
                step="any"
                min={-90}
                max={90}
                required
                value={latInput}
                onChange={(e) => {
                  setLatInput(e.target.value);
                  setErrorMsg(null);
                }}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </Field>

            <Field label="Longitud (°W)" htmlFor="edit-coord-lng">
              <input
                id="edit-coord-lng"
                type="number"
                step="any"
                min={-180}
                max={180}
                required
                value={lngInput}
                onChange={(e) => {
                  setLngInput(e.target.value);
                  setErrorMsg(null);
                }}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </Field>

            <Field label="Altitud (m s.n.m.)" htmlFor="edit-coord-alt">
              <div className="flex min-h-12 items-stretch rounded-control border border-border bg-input">
                <button
                  type="button"
                  aria-label="Disminuir altitud en 20 m"
                  onClick={() => handleStepAlt(-20)}
                  className="flex min-w-10 items-center justify-center border-r border-border text-foreground hover:bg-foreground/10"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <div className="flex flex-1 items-center justify-center gap-1 px-2">
                  <input
                    id="edit-coord-alt"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={4000}
                    step={1}
                    placeholder="Ej. 1437"
                    value={elevationInput}
                    onChange={(e) => {
                      setElevationInput(e.target.value);
                      setErrorMsg(null);
                      const parsed = normalizarAltitudCBLS(e.target.value);
                      if (parsed !== null) {
                        setHoldridgeZone(estimarHoldridgeIdPorAltitudCBLS(parsed));
                      }
                    }}
                    className="w-full bg-transparent text-center font-mono text-sm font-medium tabular-nums text-foreground focus:outline-none"
                  />
                  <span className="font-mono text-xs text-muted">m</span>
                </div>
                <button
                  type="button"
                  aria-label="Aumentar altitud en 20 m"
                  onClick={() => handleStepAlt(20)}
                  className="flex min-w-10 items-center justify-center border-l border-border text-foreground hover:bg-foreground/10"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              {fetchingElev && (
                <p className="mt-1 font-mono text-[10px] text-emerald-300/80">
                  Consultando altitud del punto…
                </p>
              )}
            </Field>
          </div>

          {evaluacionExterna.esExterno && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-amber-400/50 bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-100"
            >
              {movedFromCblsToExternal ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              ) : (
                <Globe2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              )}
              <div className="space-y-0.5 leading-snug">
                <p className="font-semibold text-amber-200">
                  {movedFromCblsToExternal
                    ? 'Ubicación detectada fuera del CBLS (zona externa)'
                    : 'Registro fuera del CBLS (ámbito externo)'}
                </p>
                <p className="text-[11px] text-amber-100/85">
                  {movedFromCblsToExternal
                    ? 'El punto o localidad corresponde a una zona fuera de Los Santos (ej. Tapantí / zona externa). Se ocultó el selector de cantón del CBLS y al guardar se respetará el ámbito externo sin asignar cantón de Los Santos.'
                    : 'No se aplica ni se guarda ningún cantón de Los Santos (Tarrazú, Dota o León Cortés Castro). El registro conservará su ámbito externo al guardar las coordenadas.'}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <Field label="Zona de Vida Holdridge" htmlFor="edit-coord-zone">
              <select
                id="edit-coord-zone"
                value={holdridgeZone}
                onChange={(e) =>
                  setHoldridgeZone(e.target.value as HoldridgeZoneId)
                }
                className={inputClassName}
              >
                {HOLDRIDGE_ZONES.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.shortName}
                  </option>
                ))}
              </select>
            </Field>

            {mostrarSelectorCantonCBLS ? (
              <Field label="Cantón (CBLS)" htmlFor="edit-coord-canton">
                <select
                  id="edit-coord-canton"
                  value={canton || inferirCantonPorCoordsCBLS(
                    Number.isFinite(parsedLatForScope)
                      ? parsedLatForScope
                      : sighting.latitude,
                    Number.isFinite(parsedLngForScope)
                      ? parsedLngForScope
                      : sighting.longitude,
                  )}
                  onChange={(e) => setCanton(e.target.value as SightingCanton)}
                  className={inputClassName}
                >
                  {CANTON_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>
            ) : (
              <Field
                label="Sector / Área protegida externa (opcional)"
                htmlFor="edit-coord-external-sector"
              >
                <input
                  id="edit-coord-external-sector"
                  type="text"
                  maxLength={240}
                  value={sitioExterno}
                  onChange={(e) => setSitioExterno(e.target.value)}
                  placeholder="Fuera del CBLS (ej. PN Tapantí)"
                  className={inputClassName}
                />
              </Field>
            )}

            <Field label="Localidad / Sector" htmlFor="edit-coord-locality">
              <input
                id="edit-coord-locality"
                type="text"
                maxLength={240}
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                placeholder={
                  mostrarSelectorCantonCBLS
                    ? 'Ej. San Gerardo de Dota'
                    : 'Ej. Parque Nacional Tapantí · Sendero Oropéndolas'
                }
                className={inputClassName}
              />
            </Field>
          </div>

          {/* Conservation Privacy Toggle (Admin, ErikS, Curadores only) */}
          {canManagePrivacy && (
            <div
              className={`rounded-xl border p-3.5 transition ${
                ocultarUbicacion
                  ? 'border-amber-400/60 bg-amber-500/12'
                  : 'border-emerald-800/70 bg-[#0b1f18]'
              }`}
            >
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={ocultarUbicacion}
                  onChange={(e) => setOcultarUbicacion(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-amber-400 accent-amber-400"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <span className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-white">
                    <Shield className="h-4 w-4 text-amber-300" />
                    Ocultar ubicación exacta · Mostrar radio aproximado de 1 km
                  </span>
                  <p className="text-[11px] leading-relaxed text-emerald-100/80">
                    Protección anti-extracción y conservación: oculta el punto exacto
                    para terceros y el modo Comunidad, mostrando solo un área aproximada
                    de 1 km a la redonda (el círculo amarillo en el mapa superior). Solo
                    Jorge C, ErikS, Curadores y el brigadista autor podrán ver la ubicación
                    exacta.
                  </p>
                </div>
              </label>
            </div>
          )}

          {!canManagePrivacy && sighting.ubicacionOculta && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100">
              <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>
                Este avistamiento mantiene activa la protección de ubicación (~1 km a la
                redonda) autorizada por curaduría. Al actualizar tus coordenadas exactas,
                el radio protegido se recalculará automáticamente.
              </span>
            </div>
          )}

          {errorMsg && (
            <p
              role="alert"
              className="rounded-xl border border-coral/50 bg-coral/10 px-3.5 py-2 text-xs text-coral"
            >
              {errorMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border pt-4">
            <Button tone="quiet" onClick={onClose}>
              Cancelar
            </Button>
            <Button tone="primary" type="submit" disabled={saving}>
              <MapPin className="h-4 w-4" />
              {saving ? 'Guardando...' : 'Guardar coordenadas'}
            </Button>
          </div>
        </form>
      </Surface>
    </div>
  );
};
