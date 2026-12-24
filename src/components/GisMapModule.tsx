import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowUpRight,
  Camera,
  Check,
  Copy,
  Crosshair,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Globe2,
  Map as MapIcon,
  MapPin,
  Mountain,
  Plus,
  Satellite,
  Shield,
  Star,
  Trash2,
  Video,
  Volume2,
} from 'lucide-react';
import type {
  HoldridgeZoneId,
  SightingCanton,
  SightingEntry,
  SpeciesRecord,
  TaxonGroup,
  UserSession,
} from '../types/cbls';
import {
  clasificarAvistamientosCBLS,
  etiquetaRegistroExterno,
} from '../utils/corredoresCr';
import {
  estimateCblsElevationFromCoords,
  getHoldridgeZoneInfo,
  TAXON_COLOR_MAP,
  TAXON_GROUPS,
} from '../utils/ecology';
import {
  esAvistamientoBorradorPendiente,
  esAvistamientoVerificado,
  puedeEliminarAvistamientosCBLS,
} from '../utils/brigadistas';
import {
  descargarFotoTemporalCBLS,
  esAvistamientoPorCompletarCBLS,
  obtenerNombreAvistamientoCBLS,
  puedeDescargarFotoTemporalCBLS,
} from '../utils/expressPhoto';
import { idbGetMediaCapture } from '../utils/indexedDb';
import {
  estimarHoldridgeIdPorAltitudCBLS,
  inferirCantonPorCoordsCBLS,
  normalizarAltitudCBLS,
  obtenerAltitudRespaldoPorCoordsCBLS,
  setPuntoMapaActualCBLS,
} from '../utils/mapPointSync';
import {
  esHallazgoImportanteEnMapaCBLS,
  obtenerCoordenadasVisiblesCBLS,
  puedeDescartarBorradorPropioCBLS,
  puedeDestacarHallazgoEnMapaCBLS,
  puedeEditarAvistamientoCBLS,
  puedeEditarCoordenadasAvistamientoCBLS,
  puedeOcultarUbicacionCBLS,
} from '../utils/locationPrivacy';
import {
  esEspecieRegistroRaroCBLS,
  RARE_SPECIES_BADGE,
  RARE_SPECIES_LABEL,
} from '../utils/rareSpeciesCatalog';
import { Button, SpecimenImage, Surface } from './ui';

interface GisMapModuleProps {
  species: SpeciesRecord[];
  sightings: SightingEntry[];
  currentUser: UserSession | null;
  communityMode?: boolean;
  focusSightingId?: string | null;
  onClearFocusSighting?: () => void;
  onOpenSpeciesDetail: (speciesId: string) => void;
  onRegisterAtPoint: (coords: {
    latitude: number;
    longitude: number;
    elevationM: number;
    holdridgeZone: HoldridgeZoneId;
    canton?: SightingCanton;
    localityHint: string;
  }) => void;
  onEditSighting: (sighting: SightingEntry) => void;
  onEditCoordinates?: (sighting: SightingEntry) => void;
  onToggleLocationPrivacy?: (
    sighting: SightingEntry,
    hide: boolean,
  ) => Promise<{ ok: boolean; error?: string }>;
  onToggleMapHighlight?: (
    sighting: SightingEntry,
    destacado: boolean,
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteSighting: (sightingId: string) => Promise<boolean> | void;
}

type GisLayerOption = 'hybrid' | 'satellite' | 'roadmap' | 'terrain';

const MAP_TYPES: Array<{
  id: GisLayerOption;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'hybrid', label: 'Híbrido', icon: Globe2 },
  { id: 'satellite', label: 'Satelital', icon: Satellite },
  { id: 'roadmap', label: 'Calles', icon: MapIcon },
  { id: 'terrain', label: 'Terreno', icon: Mountain },
];

// Coordenadas verificadas del Parque Central de San Marcos de Tarrazú (OpenStreetMap)
const PARQUE_CENTRAL_SAN_MARCOS = {
  lat: 9.659503,
  lng: -84.022267,
  zoom: 16,
};

const CBLS_SECTORS = [
  {
    name: 'San Marcos (Parque Central)',
    lat: PARQUE_CENTRAL_SAN_MARCOS.lat,
    lng: PARQUE_CENTRAL_SAN_MARCOS.lng,
    zoom: PARQUE_CENTRAL_SAN_MARCOS.zoom,
  },
  { name: 'San Gerardo de Dota', lat: 9.5525, lng: -83.8065, zoom: 14 },
  { name: 'Santa María de Dota', lat: 9.6531, lng: -83.9708, zoom: 14 },
  { name: 'San Pablo de León Cortés', lat: 9.6855, lng: -84.0419, zoom: 14 },
  { name: 'Cerro Buenavista', lat: 9.5562, lng: -83.7536, zoom: 14 },
];

interface ProbePoint {
  lat: number;
  lng: number;
  elevationM: number;
  holdridgeZone: HoldridgeZoneId;
  canton: SightingCanton;
  elevationSource: 'dem' | 'modelo';
  originLabel: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createPinIcon(
  fill: string,
  isSelected: boolean,
  isProbe = false,
  isRare = false,
): L.DivIcon {
  const size = isSelected || isProbe ? 34 : isRare ? 32 : 28;
  const ring = isSelected ? '#FFFFFF' : isRare ? '#E9D5FF' : '#030F0A';
  const strokeWidth = isSelected ? 2.6 : 2;
  const centerDot = isProbe ? '#030F0A' : '#030F0A';
  const rareRingSvg =
    isRare && !isProbe
      ? `<circle cx="14" cy="11.2" r="11.4" fill="rgba(168, 85, 247, 0.14)" stroke="#C084FC" stroke-width="1.6" />`
      : '';

  return L.divIcon({
    className: isRare ? 'cbls-leaflet-pin cbls-leaflet-pin-rare' : 'cbls-leaflet-pin',
    iconSize: [size, size],
    iconAnchor: [size / 2, size - 2],
    popupAnchor: [0, -(size - 6)],
    html: `<svg width="${size}" height="${size}" viewBox="-2 -2 32 32" xmlns="http://www.w3.org/2000/svg" style="filter: ${
      isRare && !isProbe
        ? 'drop-shadow(0 0 5px rgba(192,132,252,0.7)) drop-shadow(0 2px 4px rgba(0,0,0,0.65))'
        : 'drop-shadow(0 2px 4px rgba(0,0,0,0.65))'
    }; display:block;">
      ${rareRingSvg}
      <path d="M14 2C8.9 2 4.8 6.1 4.8 11.2c0 6.8 9.2 14.8 9.2 14.8s9.2-8 9.2-14.8C23.2 6.1 19.1 2 14 2z" fill="${escapeHtml(fill)}" stroke="${ring}" stroke-width="${strokeWidth}"/>
      <circle cx="14" cy="11" r="3.4" fill="${centerDot}" />
    </svg>`,
  });
}

function createExternalPinIcon(isSelected: boolean, isRare = false): L.DivIcon {
  const size = isSelected ? 38 : isRare ? 34 : 32;
  const strokeColor = isSelected ? '#FFFFFF' : isRare ? '#E9D5FF' : '#FDE68A';
  const rareOuterRing = isRare
    ? `<circle cx="16" cy="13" r="13.8" fill="none" stroke="#C084FC" stroke-width="1.5" />`
    : '';

  return L.divIcon({
    className: isRare
      ? 'cbls-leaflet-pin-external cbls-leaflet-pin-rare'
      : 'cbls-leaflet-pin-external',
    iconSize: [size, size],
    iconAnchor: [size / 2, size - 3],
    popupAnchor: [0, -(size - 6)],
    html: `<svg width="${size}" height="${size}" viewBox="-1 -1 34 34" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 2px 5px rgba(0,0,0,0.75)); display:block;">
      ${rareOuterRing}
      <circle cx="16" cy="13" r="11.5" fill="rgba(245, 158, 11, 0.16)" stroke="#F59E0B" stroke-width="1.6" stroke-dasharray="3.5 2.5" />
      <path d="M16 4C11.3 4 7.5 7.8 7.5 12.5c0 6.2 8.5 13.5 8.5 13.5s8.5-7.3 8.5-13.5C24.5 7.8 20.7 4 16 4z" fill="#F59E0B" stroke="${strokeColor}" stroke-width="${isSelected ? 2.5 : 2}"/>
      <rect x="13.2" y="9.8" width="5.6" height="5.6" transform="rotate(45 16 12.6)" fill="#030F0A" />
    </svg>`,
  });
}

function createLandmarkIcon(): L.DivIcon {
  return L.divIcon({
    className: 'cbls-leaflet-landmark',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -10],
    html: `<div style="width:22px;height:22px;border-radius:9999px;background:#071912;border:2px solid #86E5B0;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.6);">
      <div style="width:7px;height:7px;border-radius:9999px;background:#86E5B0;"></div>
    </div>`,
  });
}

function createProtectedZoneIcon(isSelected: boolean, isRare = false): L.DivIcon {
  const size = isSelected ? 30 : isRare ? 26 : 24;
  const border = isSelected ? '#FFFFFF' : '#F59E0B';
  const rareRingShadow = isRare
    ? '0 0 0 3px rgba(192,132,252,0.65), 0 2px 8px rgba(0,0,0,0.65)'
    : '0 2px 8px rgba(0,0,0,0.65)';
  return L.divIcon({
    className: isRare
      ? 'cbls-leaflet-protected-zone cbls-leaflet-pin-rare'
      : 'cbls-leaflet-protected-zone',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2)],
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:rgba(120,53,15,0.88);border:2px solid ${border};display:flex;align-items:center;justify-content:center;box-shadow:${rareRingShadow};">
      <svg width="${Math.round(size * 0.56)}" height="${Math.round(size * 0.56)}" viewBox="0 0 24 24" fill="none" stroke="#FDE68A" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
      </svg>
    </div>`,
  });
}

function createImportantPinIcon(isSelected: boolean): L.DivIcon {
  const size = isSelected ? 42 : 36;
  const strokeColor = isSelected ? '#FFFFFF' : '#FEF3C7';
  return L.divIcon({
    className: 'cbls-leaflet-pin-important',
    iconSize: [size, size],
    iconAnchor: [size / 2, size - 3],
    popupAnchor: [0, -(size - 6)],
    html: `<svg width="${size}" height="${size}" viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 0 8px rgba(251,191,36,0.85)) drop-shadow(0 2px 5px rgba(0,0,0,0.75)); display:block;">
      <circle cx="18" cy="14" r="13" fill="rgba(251,191,36,0.22)" stroke="#FBBF24" stroke-width="1.6"/>
      <path d="M18 3C12.2 3 7.5 7.7 7.5 13.5c0 7.7 10.5 17.5 10.5 17.5s10.5-9.8 10.5-17.5C28.5 7.7 23.8 3 18 3z" fill="#F59E0B" stroke="${strokeColor}" stroke-width="${isSelected ? 2.6 : 2.1}"/>
      <polygon points="18,7.4 19.7,11.1 23.8,11.6 20.8,14.3 21.6,18.3 18,16.3 14.4,18.3 15.2,14.3 12.2,11.6 16.3,11.1" fill="#FEF9C3" stroke="#78350F" stroke-width="0.7"/>
    </svg>`,
  });
}

function createImportantProtectedZoneIcon(isSelected: boolean): L.DivIcon {
  const size = isSelected ? 34 : 28;
  const border = isSelected ? '#FFFFFF' : '#FDE047';
  return L.divIcon({
    className: 'cbls-leaflet-protected-important',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2)],
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:rgba(180,83,9,0.95);border:2.5px solid ${border};display:flex;align-items:center;justify-content:center;box-shadow:0 0 10px rgba(251,191,36,0.85),0 2px 6px rgba(0,0,0,0.7);">
      <svg width="${Math.round(size * 0.62)}" height="${Math.round(size * 0.62)}" viewBox="0 0 24 24" fill="#FEF08A" stroke="#78350F" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
      </svg>
    </div>`,
  });
}

function buildLayerGroup(layerType: GisLayerOption): L.LayerGroup {
  if (layerType === 'satellite') {
    return L.layerGroup([
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Imágenes © Esri, Maxar, Earthstar Geographics',
          maxZoom: 19,
        },
      ),
    ]);
  }

  if (layerType === 'roadmap') {
    return L.layerGroup([
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19,
      }),
    ]);
  }

  if (layerType === 'terrain') {
    return L.layerGroup([
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Topografía © Esri, USGS, OpenStreetMap',
          maxZoom: 19,
        },
      ),
    ]);
  }

  // Híbrido: satélite Esri + calles/límites/lugares de referencia
  return L.layerGroup([
    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Satélite © Esri · Referencia © Esri / OSM',
        maxZoom: 19,
      },
    ),
    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19,
        opacity: 0.85,
      },
    ),
    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19,
      },
    ),
  ]);
}

export const GisMapModule: React.FC<GisMapModuleProps> = ({
  species,
  sightings,
  currentUser,
  communityMode = false,
  focusSightingId = null,
  onClearFocusSighting,
  onOpenSpeciesDetail,
  onRegisterAtPoint,
  onEditSighting,
  onEditCoordinates,
  onToggleLocationPrivacy,
  onToggleMapHighlight,
  onDeleteSighting,
}) => {
  const [taxonFilter, setTaxonFilter] = useState<TaxonGroup | 'Todos'>('Todos');
  const [scopeFilter, setScopeFilter] = useState<'solo_cbls' | 'todos_cr'>(
    'solo_cbls',
  );
  const [importantOnly, setImportantOnly] = useState<boolean>(false);
  const [rareOnly, setRareOnly] = useState<boolean>(false);
  const [mapType, setMapType] = useState<GisLayerOption>('hybrid');
  const [selectedSightingId, setSelectedSightingId] = useState<string | null>(
    null,
  );
  const [probePoint, setProbePoint] = useState<ProbePoint | null>(null);
  const [copiedCoords, setCopiedCoords] = useState<boolean>(false);
  const [localFieldPhotoUrl, setLocalFieldPhotoUrl] = useState<string | null>(null);
  const [downloadFeedback, setDownloadFeedback] = useState<string | null>(null);
  const [togglingPrivacyId, setTogglingPrivacyId] = useState<string | null>(null);
  const [togglingHighlightId, setTogglingHighlightId] = useState<string | null>(
    null,
  );

  const canDownloadFieldPhoto = useMemo(
    () => puedeDescargarFotoTemporalCBLS(currentUser),
    [currentUser],
  );
  const canProtectLocation = useMemo(
    () => !communityMode && puedeOcultarUbicacionCBLS(currentUser),
    [communityMode, currentUser],
  );
  const canHighlightOnMap = useMemo(
    () => !communityMode && puedeDestacarHallazgoEnMapaCBLS(currentUser),
    [communityMode, currentUser],
  );

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const baseLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const probeLayerRef = useRef<L.LayerGroup | null>(null);
  const probeRequestSeqRef = useRef<number>(0);

  const speciesLookup = useMemo<Record<string, SpeciesRecord>>(() => {
    const record: Record<string, SpeciesRecord> = {};
    for (const sp of species) {
      record[sp.id] = sp;
    }
    return record;
  }, [species]);

  const { delCbls: cblsSightings, externosCr: externalSightings, todos: allNormalizedSightings } =
    useMemo(() => clasificarAvistamientosCBLS(sightings), [sightings]);

  const importantSightings = useMemo(
    () => allNormalizedSightings.filter((obs) => esHallazgoImportanteEnMapaCBLS(obs)),
    [allNormalizedSightings],
  );

  const scopedSightings =
    scopeFilter === 'solo_cbls' ? cblsSightings : allNormalizedSightings;

  const rareSightingsInScope = useMemo(
    () =>
      scopedSightings.filter((obs) =>
        esEspecieRegistroRaroCBLS(speciesLookup[obs.speciesId]),
      ),
    [scopedSightings, speciesLookup],
  );

  const filteredSightings = useMemo(() => {
    const base = importantOnly
      ? allNormalizedSightings.filter((obs) => esHallazgoImportanteEnMapaCBLS(obs))
      : scopedSightings;
    return base.filter((obs) => {
      const sp = speciesLookup[obs.speciesId];
      if (rareOnly && !esEspecieRegistroRaroCBLS(sp)) return false;
      if (taxonFilter === 'Todos') return true;
      return sp?.taxon === taxonFilter;
    });
  }, [
    importantOnly,
    rareOnly,
    allNormalizedSightings,
    scopedSightings,
    speciesLookup,
    taxonFilter,
  ]);

  const activeSighting =
    filteredSightings.find((s) => s.id === selectedSightingId) ??
    filteredSightings[0] ??
    null;

  const handleFocusSighting = useCallback(
    (obs: SightingEntry) => {
      if (obs.enCbls === false && scopeFilter === 'solo_cbls') {
        setScopeFilter('todos_cr');
      }
      if (taxonFilter !== 'Todos') {
        setTaxonFilter('Todos');
      }
      if (rareOnly && !esEspecieRegistroRaroCBLS(speciesLookup[obs.speciesId])) {
        setRareOnly(false);
      }
      setSelectedSightingId(obs.id);
      const map = mapInstanceRef.current;
      if (map) {
        const vis = obtenerCoordenadasVisiblesCBLS(obs, currentUser, communityMode);
        const targetLat = vis.showBlurredOnly ? vis.approxLat : obs.latitude;
        const targetLng = vis.showBlurredOnly ? vis.approxLng : obs.longitude;
        map.flyTo([targetLat, targetLng], vis.showBlurredOnly ? 14 : 16, {
          duration: 0.75,
        });
      }
    },
    [communityMode, currentUser, rareOnly, scopeFilter, speciesLookup, taxonFilter],
  );

  useEffect(() => {
    if (!focusSightingId) return;
    const target = allNormalizedSightings.find((s) => s.id === focusSightingId);
    if (target) {
      handleFocusSighting(target);
    }
    onClearFocusSighting?.();
  }, [focusSightingId, allNormalizedSightings, handleFocusSighting, onClearFocusSighting]);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setDownloadFeedback(null);

    if (
      activeSighting &&
      !activeSighting.fotoTemporal &&
      !activeSighting.photoUrl &&
      activeSighting.localPhotoId
    ) {
      void idbGetMediaCapture(activeSighting.localPhotoId)
        .then((cap) => {
          if (!active || !cap?.blob) return;
          createdUrl = URL.createObjectURL(cap.blob);
          setLocalFieldPhotoUrl(createdUrl);
        })
        .catch(() => undefined);
    } else {
      setLocalFieldPhotoUrl(null);
    }

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [
    activeSighting?.id,
    activeSighting?.fotoTemporal,
    activeSighting?.photoUrl,
    activeSighting?.localPhotoId,
  ]);

  const handleDownloadActivePhoto = useCallback(
    async (sighting: SightingEntry, resolvedUrl?: string | null) => {
      const res = await descargarFotoTemporalCBLS(
        sighting,
        currentUser,
        resolvedUrl || localFieldPhotoUrl || null,
      );
      if (!res.ok) {
        setDownloadFeedback(
          res.error || 'No se pudo descargar la fotografía de campo.',
        );
        return;
      }
      setDownloadFeedback(
        `Fotografía descargada (${res.fileName || 'foto_campo.jpg'}).`,
      );
    },
    [currentUser, localFieldPhotoUrl],
  );
  const activeSpecies = activeSighting
    ? speciesLookup[activeSighting.speciesId]
    : null;

  const resolveElevationAndSetProbe = useCallback(
    async (
      rawLat: number,
      rawLng: number,
      originLabel: string,
      gpsAltitude?: number | null,
    ) => {
      const requestSeq = ++probeRequestSeqRef.current;
      const lat = Number(rawLat.toFixed(6));
      const lng = Number(rawLng.toFixed(6));
      const canton = inferirCantonPorCoordsCBLS(lat, lng);
      const gpsElev = normalizarAltitudCBLS(gpsAltitude);
      const fallbackElev =
        gpsElev !== null
          ? gpsElev
          : (normalizarAltitudCBLS(estimateCblsElevationFromCoords(lat, lng)) ??
            1500);
      const initialZone = estimarHoldridgeIdPorAltitudCBLS(fallbackElev);
      const initialLocality = `Punto SIG (${getHoldridgeZoneInfo(initialZone).shortName})`;

      setProbePoint({
        lat,
        lng,
        elevationM: fallbackElev,
        holdridgeZone: initialZone,
        canton,
        elevationSource: 'modelo',
        originLabel,
      });

      setPuntoMapaActualCBLS({
        lat,
        lng,
        altitud: fallbackElev,
        zonaVida: initialZone,
        canton,
        localidad: initialLocality,
        fuenteElevacion: gpsElev !== null ? 'gps' : 'modelo',
      });

      const resolved = await obtenerAltitudRespaldoPorCoordsCBLS(lat, lng);
      if (requestSeq !== probeRequestSeqRef.current || !resolved) return;

      const resolvedZone = estimarHoldridgeIdPorAltitudCBLS(resolved.altitud);
      const resolvedLocality = `Punto SIG (${getHoldridgeZoneInfo(resolvedZone).shortName})`;

      setProbePoint({
        lat,
        lng,
        elevationM: resolved.altitud,
        holdridgeZone: resolvedZone,
        canton,
        elevationSource: 'dem',
        originLabel,
      });

      setPuntoMapaActualCBLS({
        lat,
        lng,
        altitud: resolved.altitud,
        zonaVida: resolvedZone,
        canton,
        localidad: resolvedLocality,
        fuenteElevacion: resolved.fuente,
      });
    },
    [],
  );

  // Initialize Leaflet map once, always centered on Parque Central, San Marcos de Tarrazú
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    const map = L.map(container, {
      center: [PARQUE_CENTRAL_SAN_MARCOS.lat, PARQUE_CENTRAL_SAN_MARCOS.lng],
      zoom: PARQUE_CENTRAL_SAN_MARCOS.zoom,
      zoomControl: true,
    });

    L.control.scale({ imperial: false, metric: true }).addTo(map);

    const baseGroup = buildLayerGroup('hybrid').addTo(map);
    const markersGroup = L.layerGroup().addTo(map);
    const probeGroup = L.layerGroup().addTo(map);

    // Reference marker on Parque Central, San Marcos de Tarrazú
    L.marker([PARQUE_CENTRAL_SAN_MARCOS.lat, PARQUE_CENTRAL_SAN_MARCOS.lng], {
      icon: createLandmarkIcon(),
      title: 'Parque Central, San Marcos de Tarrazú',
    })
      .bindPopup(
        `<div style="font-family:sans-serif;color:#0f172a;">
          <strong style="font-size:13px;">Parque Central, San Marcos de Tarrazú</strong><br/>
          <span style="font-size:11px;color:#334155;">Punto de referencia inicial · CBLS</span><br/>
          <span style="font-family:monospace;font-size:11px;">${PARQUE_CENTRAL_SAN_MARCOS.lat.toFixed(6)}, ${PARQUE_CENTRAL_SAN_MARCOS.lng.toFixed(6)}</span>
        </div>`,
      )
      .addTo(map);

    map.on('click', (ev: L.LeafletMouseEvent) => {
      void resolveElevationAndSetProbe(
        ev.latlng.lat,
        ev.latlng.lng,
        'Punto marcado en el mapa',
      );
    });

    mapInstanceRef.current = map;
    baseLayerGroupRef.current = baseGroup;
    markersLayerRef.current = markersGroup;
    probeLayerRef.current = probeGroup;

    // Ensure tiles size cleanly once container settles
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapInstanceRef.current = null;
      baseLayerGroupRef.current = null;
      markersLayerRef.current = null;
      probeLayerRef.current = null;
    };
  }, [resolveElevationAndSetProbe]);

  // Swap basemap layer without losing map position or markers
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (baseLayerGroupRef.current) {
      map.removeLayer(baseLayerGroupRef.current);
    }
    const nextGroup = buildLayerGroup(mapType);
    nextGroup.addTo(map);
    baseLayerGroupRef.current = nextGroup;
  }, [mapType]);

  // Sync filtered sighting markers onto the map
  useEffect(() => {
    const markersGroup = markersLayerRef.current;
    if (!markersGroup) return;

    markersGroup.clearLayers();

    for (const obs of filteredSightings) {
      const sp = speciesLookup[obs.speciesId];
      const obsLabels = obtenerNombreAvistamientoCBLS(obs, sp);
      const vis = obtenerCoordenadasVisiblesCBLS(obs, currentUser, communityMode);
      const color = obsLabels.isPorIdentificar
        ? '#F59E0B'
        : sp
          ? TAXON_COLOR_MAP[sp.taxon]
          : '#86E5B0';
      const isSelected = selectedSightingId === obs.id;
      const isExternal = obs.enCbls === false;
      const isImportant = esHallazgoImportanteEnMapaCBLS(obs);
      const isRare = !obsLabels.isPorIdentificar && esEspecieRegistroRaroCBLS(sp);

      const importantBadgeHtml = isImportant
        ? `<div style="display:inline-block;margin-bottom:4px;padding:2px 7px;border-radius:4px;background:#fef3c7;color:#92400e;border:1px solid #f59e0b;font-size:10px;font-weight:800;letter-spacing:0.02em;">★ HALLAZGO DE IMPORTANCIA</div>`
        : '';

      const rareBadgeHtml = isRare
        ? `<div style="display:inline-block;margin-bottom:4px;padding:2px 6px;border-radius:4px;background:#f3e8ff;color:#6b21a8;border:1px solid #a855f7;font-size:10px;font-weight:700;">${escapeHtml(RARE_SPECIES_BADGE)} · Baja detectabilidad</div>`
        : '';

      const externalBadgeHtml = isExternal
        ? `<div style="display:inline-block;margin-bottom:4px;padding:2px 6px;border-radius:4px;background:#fef3c7;color:#92400e;border:1px solid #f59e0b;font-size:10px;font-weight:700;">${escapeHtml(etiquetaRegistroExterno(obs))}</div>`
        : '';

      const protectedBadgeHtml = vis.isHidden
        ? `<div style="display:inline-block;margin-bottom:4px;padding:2px 6px;border-radius:4px;background:#fef3c7;color:#92400e;border:1px solid #d97706;font-size:10px;font-weight:700;">Ubicación protegida · Radio aprox. ~${vis.radiusKm} km</div>`
        : '';

      if (vis.showBlurredOnly) {
        // Usuario sin permiso o Modo Comunidad: NUNCA mostrar pin exacto; solo área aproximada (~1 km)
        const areaCircle = L.circle([vis.approxLat, vis.approxLng], {
          radius: vis.radiusMeters,
          color: isRare ? '#c084fc' : '#f59e0b',
          fillColor: '#f59e0b',
          fillOpacity: isSelected ? 0.24 : isImportant || isRare ? 0.2 : 0.14,
          weight: isSelected ? 2.5 : isImportant || isRare ? 2 : 1.5,
          dashArray: '6 5',
        });

        const blurredPopupHtml = `
          <div style="min-width:190px;max-width:250px;font-family:sans-serif;color:#0f172a;line-height:1.35;">
            ${importantBadgeHtml}
            ${rareBadgeHtml}
            ${protectedBadgeHtml}
            ${externalBadgeHtml}
            <div style="font-size:13px;font-weight:700;">${escapeHtml(obsLabels.commonName)}</div>
            <div style="font-size:11px;font-style:italic;color:#475569;margin-bottom:4px;">${escapeHtml(obsLabels.scientificName)}</div>
            <div style="font-size:11px;color:#92400e;font-weight:600;">${escapeHtml(vis.coordsLabel)}</div>
            <div style="font-size:11px;color:#334155;">${obs.elevationM} m s.n.m. · ${obs.individualCount} ind.</div>
            <div style="font-size:11px;font-weight:600;color:#065f46;margin-top:2px;">Registró: <span style="color:#ea580c;font-weight:700;">${escapeHtml(obs.observer)}</span></div>
          </div>
        `;

        areaCircle.on('click', () => {
          setSelectedSightingId(obs.id);
        });
        areaCircle.addTo(markersGroup);

        const zoneMarker = L.marker([vis.approxLat, vis.approxLng], {
          icon: isImportant
            ? createImportantProtectedZoneIcon(isSelected)
            : createProtectedZoneIcon(isSelected, isRare),
          zIndexOffset: isImportant ? 650 : isRare ? 450 : 0,
          title: `${isImportant ? '★ Hallazgo de importancia · ' : ''}${isRare ? `${RARE_SPECIES_BADGE} · ` : ''}${obsLabels.commonName} · Ubicación protegida (~${vis.radiusKm} km)`,
        });
        zoneMarker.bindPopup(blurredPopupHtml);
        zoneMarker.on('click', () => {
          setSelectedSightingId(obs.id);
        });
        zoneMarker.addTo(markersGroup);
        if (isSelected) {
          zoneMarker.openPopup();
        }
        continue;
      }

      // Si está protegido y el usuario SÍ tiene permiso (Admin, ErikS, Curador o propio brigadista),
      // mostrar un perímetro punteado de referencia de ~1 km alrededor del centro desplazado
      if (vis.isHidden && vis.canSeeExact) {
        L.circle([vis.approxLat, vis.approxLng], {
          radius: vis.radiusMeters,
          color: '#f59e0b',
          fillColor: '#f59e0b',
          fillOpacity: isSelected ? 0.1 : 0.05,
          weight: isSelected ? 1.8 : 1.2,
          dashArray: '5 5',
          interactive: false,
        }).addTo(markersGroup);
      }

      const marker = L.marker([obs.latitude, obs.longitude], {
        icon: isImportant
          ? createImportantPinIcon(isSelected)
          : isExternal
            ? createExternalPinIcon(isSelected, isRare)
            : createPinIcon(color, isSelected, false, isRare),
        zIndexOffset: isImportant ? 650 : isSelected ? 500 : isRare ? 350 : 0,
        title: `${isImportant ? '★ Hallazgo de importancia · ' : ''}${isRare ? `${RARE_SPECIES_BADGE} · ` : ''}${obsLabels.commonName} · ${isExternal ? etiquetaRegistroExterno(obs) : obs.locality}`,
      });

      const popupHtml = `
        <div style="min-width:190px;max-width:250px;font-family:sans-serif;color:#0f172a;line-height:1.35;">
          ${importantBadgeHtml}
          ${rareBadgeHtml}
          ${protectedBadgeHtml}
          ${externalBadgeHtml}
          <div style="font-size:13px;font-weight:700;">${escapeHtml(obsLabels.commonName)}</div>
          <div style="font-size:11px;font-style:italic;color:#475569;margin-bottom:4px;">${escapeHtml(obsLabels.scientificName)}</div>
          <div style="font-family:monospace;font-size:11px;color:#1e293b;">${obs.latitude.toFixed(6)}, ${obs.longitude.toFixed(6)}</div>
          <div style="font-size:11px;color:#334155;">${obs.elevationM} m s.n.m. · ${obs.individualCount} ind.</div>
          <div style="font-size:11px;font-weight:600;color:#1e293b;margin-top:2px;">Método: ${escapeHtml(obs.observationMethod || 'En persona')}</div>
          <div style="font-size:11px;font-weight:600;color:#065f46;">Registró: <span style="color:#ea580c;font-weight:700;">${escapeHtml(obs.observer)}</span></div>
        </div>
      `;

      marker.bindPopup(popupHtml);
      marker.on('click', () => {
        setSelectedSightingId(obs.id);
      });

      marker.addTo(markersGroup);
      if (isSelected) {
        marker.openPopup();
      }
    }
  }, [filteredSightings, speciesLookup, selectedSightingId, currentUser, communityMode]);

  // Sync user probe pin onto the map (draggable to fine-tune location)
  useEffect(() => {
    const probeGroup = probeLayerRef.current;
    if (!probeGroup) return;

    probeGroup.clearLayers();
    if (!probePoint) return;

    const probeMarker = L.marker([probePoint.lat, probePoint.lng], {
      icon: createPinIcon('#86E5B0', true, true),
      draggable: true,
      title: `Punto seleccionado: ${probePoint.lat.toFixed(6)}, ${probePoint.lng.toFixed(6)} (arrastra para ajustar)`,
    })
      .bindPopup(
        `<div style="font-family:sans-serif;color:#0f172a;">
          <strong style="font-size:12px;">${escapeHtml(probePoint.originLabel)}</strong><br/>
          <span style="font-family:monospace;font-size:11px;">${probePoint.lat.toFixed(6)}, ${probePoint.lng.toFixed(6)}</span><br/>
          <span style="font-size:11px;">${probePoint.elevationM} m s.n.m. · ${escapeHtml(getHoldridgeZoneInfo(probePoint.holdridgeZone).shortName)}</span>
        </div>`,
      )
      .addTo(probeGroup);

    probeMarker.on('dragend', () => {
      const nextPos = probeMarker.getLatLng();
      void resolveElevationAndSetProbe(
        nextPos.lat,
        nextPos.lng,
        'Punto ajustado en el mapa',
      );
    });
  }, [probePoint, resolveElevationAndSetProbe]);

  const handleFocusSector = (lat: number, lng: number, zoom: number) => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.flyTo([lat, lng], zoom, { duration: 0.65 });
  };

  const handleUseDeviceGps = () => {
    const map = mapInstanceRef.current;
    if (!('geolocation' in navigator)) {
      if (map) {
        map.flyTo(
          [PARQUE_CENTRAL_SAN_MARCOS.lat, PARQUE_CENTRAL_SAN_MARCOS.lng],
          16,
        );
      }
      void resolveElevationAndSetProbe(
        PARQUE_CENTRAL_SAN_MARCOS.lat,
        PARQUE_CENTRAL_SAN_MARCOS.lng,
        'Referencia Parque Central San Marcos',
        1430,
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        if (map) {
          map.flyTo([lat, lng], 16, { duration: 0.7 });
        }
        void resolveElevationAndSetProbe(
          lat,
          lng,
          'GPS satelital del dispositivo',
          pos.coords.altitude,
        );
      },
      () => {
        const lat = 9.5525;
        const lng = -83.8065;
        if (map) {
          map.flyTo([lat, lng], 15, { duration: 0.7 });
        }
        void resolveElevationAndSetProbe(
          lat,
          lng,
          'Referencia CBLS (sin permiso GPS)',
          2240,
        );
      },
      { enableHighAccuracy: true, timeout: 6000 },
    );
  };

  const handleCopyProbeCoords = async () => {
    if (!probePoint) return;
    const text = `${probePoint.lat.toFixed(6)}, ${probePoint.lng.toFixed(6)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCoords(true);
      window.setTimeout(() => setCopiedCoords(false), 2000);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <Surface className="divide-y divide-border overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Mapa SIG Interactivo — Corredor Biológico Los Santos
            </h2>
            <p className="text-xs text-muted">
              Haz clic en cualquier punto del mapa para obtener coordenadas WGS84
              exactas (6 decimales), elevación y zona Holdridge
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Basemap Type Switcher: Híbrido, Satélite, Calles, Terreno */}
            <div
              className="flex flex-wrap items-center rounded-lg border border-border bg-input p-1"
              role="group"
              aria-label="Tipo de mapa"
            >
              {MAP_TYPES.map((type) => {
                const Icon = type.icon;
                const active = mapType === type.id;
                return (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => setMapType(type.id)}
                    className={`inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-primary font-semibold text-primary-foreground'
                        : 'text-muted hover:text-foreground'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {type.label}
                  </button>
                );
              })}
            </div>

            <Button
              tone="secondary"
              onClick={handleUseDeviceGps}
              className="min-h-10 px-3 text-xs"
            >
              <Crosshair className="h-4 w-4 text-primary" />
              Mi GPS exacto
            </Button>
          </div>
        </div>

        {/* Scope Filter (Solo CBLS vs Rutas CR) + Taxon Filter Chips + Sector Quick Jumps */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Compact Scope Switcher */}
            <div
              className="mr-1 inline-flex items-center rounded-lg border border-emerald-800/70 bg-[#071711] p-0.5"
              role="group"
              aria-label="Alcance geográfico del mapa"
            >
              <button
                type="button"
                onClick={() => setScopeFilter('solo_cbls')}
                className={`min-h-7 rounded-md px-2.5 text-xs font-medium transition-colors ${
                  scopeFilter === 'solo_cbls'
                    ? 'bg-emerald-500/25 font-semibold text-emerald-100'
                    : 'text-muted hover:text-foreground'
                }`}
              >
                Solo CBLS ({cblsSightings.length})
              </button>
              <button
                type="button"
                onClick={() => setScopeFilter('todos_cr')}
                className={`inline-flex min-h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${
                  scopeFilter === 'todos_cr'
                    ? 'bg-amber-500/25 font-semibold text-amber-100'
                    : 'text-muted hover:text-amber-200'
                }`}
              >
                <span className="h-2 w-2 rounded-full border border-dashed border-amber-300 bg-amber-400" />
                Ver también rutas en CR
                {externalSightings.length > 0 ? ` (+${externalSightings.length})` : ''}
              </button>
            </div>

            {importantSightings.length > 0 && (
              <button
                type="button"
                onClick={() => setImportantOnly((prev) => !prev)}
                className={`inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-semibold transition-colors ${
                  importantOnly
                    ? 'border-amber-300 bg-amber-400 text-[#05100c]'
                    : 'border-amber-400/55 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25'
                }`}
              >
                <Star
                  className={`h-3.5 w-3.5 ${
                    importantOnly
                      ? 'fill-[#05100c] text-[#05100c]'
                      : 'fill-amber-300 text-amber-300'
                  }`}
                />
                Hallazgos de importancia ({importantSightings.length})
              </button>
            )}

            <span className="mr-1 text-xs font-medium text-muted">
              Taxón:
            </span>
            <button
              type="button"
              onClick={() => setTaxonFilter('Todos')}
              className={`min-h-8 whitespace-nowrap rounded-full border px-3 text-xs font-medium transition-colors ${
                taxonFilter === 'Todos'
                  ? 'border-primary bg-primary font-semibold text-primary-foreground'
                  : 'border-border bg-input text-foreground hover:border-foreground/40'
              }`}
            >
              Todos ({scopedSightings.length})
            </button>

            {TAXON_GROUPS.map((taxon) => {
              const count = scopedSightings.filter(
                (s) => speciesLookup[s.speciesId]?.taxon === taxon,
              ).length;
              const active = taxonFilter === taxon;
              return (
                <button
                  key={taxon}
                  type="button"
                  onClick={() => setTaxonFilter(taxon)}
                  className={`inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-medium transition-colors ${
                    active
                      ? 'border-primary bg-primary font-semibold text-primary-foreground'
                      : 'border-border bg-input text-foreground hover:border-foreground/40'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: active
                        ? '#030F0A'
                        : TAXON_COLOR_MAP[taxon],
                    }}
                  />
                  {taxon} ({count})
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-muted">Sectores:</span>
            {CBLS_SECTORS.map((sec) => (
              <button
                key={sec.name}
                type="button"
                onClick={() => handleFocusSector(sec.lat, sec.lng, sec.zoom)}
                className="rounded-md border border-border bg-[#05140D] px-2 py-1 text-[11px] text-muted transition-colors hover:border-primary/45 hover:text-primary"
              >
                {sec.name}
              </button>
            ))}
          </div>
        </div>

        {/* Public Strip of Important Findings (Visible to Everyone: Brigadistas, Aliados & Comunidad) */}
        {importantSightings.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 bg-amber-500/10 px-4 py-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-200">
              <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
              Hallazgos de importancia destacados ({importantSightings.length}):
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {importantSightings.map((obs) => {
                const sp = speciesLookup[obs.speciesId];
                const labels = obtenerNombreAvistamientoCBLS(obs, sp);
                const vis = obtenerCoordenadasVisiblesCBLS(
                  obs,
                  currentUser,
                  communityMode,
                );
                const isSelected = activeSighting?.id === obs.id;
                return (
                  <button
                    key={obs.id}
                    type="button"
                    onClick={() => handleFocusSighting(obs)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      isSelected
                        ? 'border-amber-300 bg-amber-400 font-bold text-[#05100c]'
                        : 'border-amber-400/50 bg-[#071711] text-amber-100 hover:border-amber-300 hover:bg-amber-500/20'
                    }`}
                  >
                    <Star
                      className={`h-3 w-3 ${
                        isSelected
                          ? 'fill-[#05100c] text-[#05100c]'
                          : 'fill-amber-300 text-amber-300'
                      }`}
                    />
                    <span className="max-w-[150px] truncate">
                      {labels.commonName}
                    </span>
                    <span
                      className={`hidden max-w-[120px] truncate sm:inline ${
                        isSelected ? 'text-[#05100c]/80' : 'text-amber-200/75'
                      }`}
                    >
                      · {vis.localityLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Surface>

      {/* Main Split: Interactive Leaflet Map + Exact Coordinate Inspector / Selected Sighting */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Surface inset className="overflow-hidden lg:col-span-8">
          <div className="p-3">
            <div className="relative z-0 h-[460px] w-full overflow-hidden rounded-control border border-primary/20 bg-[#05140D] sm:h-[540px]">
              <div
                ref={mapContainerRef}
                className="h-full w-full"
                aria-label="Mapa SIG interactivo centrado en Parque Central de San Marcos de Tarrazú"
              />
            </div>

            {/* Leyenda del mapa + filtro "Solo registros raros" */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/80 bg-[#05140D] px-3 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-muted">
                <span className="font-semibold text-foreground/85">Leyenda:</span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                  Pin por taxón
                </span>
                <span
                  className="inline-flex items-center gap-1.5 text-violet-200"
                  title={RARE_SPECIES_LABEL}
                >
                  <span className="h-3 w-3 rounded-full border-[1.5px] border-violet-400 bg-violet-500/30 shadow-[0_0_6px_rgba(192,132,252,0.75)]" />
                  {RARE_SPECIES_BADGE}
                </span>
                <span className="inline-flex items-center gap-1.5 text-amber-200/90">
                  <span className="h-3 w-3 rounded-full border border-dashed border-amber-400 bg-amber-500/20" />
                  Ubicación protegida (~1 km)
                </span>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={rareOnly}
                onClick={() => setRareOnly((prev) => !prev)}
                title={`${RARE_SPECIES_LABEL} — filtra únicamente especies de baja detectabilidad`}
                className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${
                  rareOnly
                    ? 'border-violet-300 bg-violet-400 text-[#0d0518]'
                    : 'border-violet-400/50 bg-violet-500/15 text-violet-100 hover:border-violet-300 hover:bg-violet-500/25'
                }`}
              >
                <span>◆</span>
                <span>Solo registros raros ({rareSightingsInScope.length})</span>
              </button>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted">
              <span>
                Inicio: Parque Central, San Marcos de Tarrazú ·{' '}
                {filteredSightings.length} avistamientos · Toca cualquier punto
                para obtener coordenadas
              </span>
              <span className="font-mono text-primary">Datum: WGS84</span>
            </div>
          </div>
        </Surface>

        {/* Right Column: Exact Coordinate Probe + Selected Sighting Inspector */}
        <div className="space-y-4 lg:col-span-4">
          {/* Exact Coordinate Inspector Card */}
          <Surface elevated className="space-y-3 border-primary/30 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">
                  Coordenadas exactas del punto
                </h3>
              </div>
              {probePoint && (
                <span className="rounded-full bg-primary/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
                  {probePoint.elevationSource === 'dem'
                    ? 'Elevación real'
                    : 'Estimado CBLS'}
                </span>
              )}
            </div>

            {probePoint ? (
              <div className="space-y-3">
                <div className="rounded-lg border border-primary/25 bg-[#030F0A] p-3 font-mono text-xs">
                  <p className="text-[11px] text-muted">
                    {probePoint.originLabel}
                  </p>
                  <p className="mt-1 text-sm font-bold tabular-nums text-primary">
                    {probePoint.lat.toFixed(6)}, {probePoint.lng.toFixed(6)}
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2 border-t border-border pt-2 text-[11px] text-foreground/90">
                    <span>Lat: {probePoint.lat.toFixed(6)}° N</span>
                    <span>Lon: {probePoint.lng.toFixed(6)}° W</span>
                    <span>Altitud: {probePoint.elevationM} m s.n.m.</span>
                    <span className="truncate text-secondary">
                      {getHoldridgeZoneInfo(probePoint.holdridgeZone).shortName}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    tone="quiet"
                    onClick={handleCopyProbeCoords}
                    className="min-h-10 flex-1 text-xs"
                  >
                    {copiedCoords ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-primary" />
                        Copiadas
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copiar coords
                      </>
                    )}
                  </Button>
                  <Button
                    tone="primary"
                    onClick={() => {
                      const cleanAlt =
                        normalizarAltitudCBLS(probePoint.elevationM) ??
                        estimateCblsElevationFromCoords(probePoint.lat, probePoint.lng);
                      const resolvedZone =
                        probePoint.holdridgeZone ||
                        estimarHoldridgeIdPorAltitudCBLS(cleanAlt);
                      const localityHint = `Punto SIG (${getHoldridgeZoneInfo(resolvedZone).shortName})`;
                      setPuntoMapaActualCBLS({
                        lat: probePoint.lat,
                        lng: probePoint.lng,
                        altitud: cleanAlt,
                        zonaVida: resolvedZone,
                        canton: probePoint.canton,
                        localidad: localityHint,
                        fuenteElevacion: probePoint.elevationSource,
                      });
                      onRegisterAtPoint({
                        latitude: probePoint.lat,
                        longitude: probePoint.lng,
                        elevationM: cleanAlt,
                        holdridgeZone: resolvedZone,
                        canton: probePoint.canton,
                        localityHint,
                      });
                    }}
                    className="min-h-10 flex-1 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Registrar aquí
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-muted">
                Haz clic sobre cualquier lugar del mapa o presiona{' '}
                <strong className="text-primary">&quot;Mi GPS exacto&quot;</strong>{' '}
                para generar latitud y longitud exactas (6 decimales), altitud y
                zona de vida Holdridge.
              </p>
            )}
          </Surface>

          {/* Selected Sighting Detail Panel */}
          {activeSighting ? (() => {
            const activeLabels = obtenerNombreAvistamientoCBLS(
              activeSighting,
              activeSpecies,
            );
            const activeVis = obtenerCoordenadasVisiblesCBLS(
              activeSighting,
              currentUser,
              communityMode,
            );
            const canEditActiveCoords =
              !communityMode &&
              Boolean(onEditCoordinates) &&
              puedeEditarCoordenadasAvistamientoCBLS(currentUser, activeSighting);
            const fieldPhotoSrc =
              activeSighting.fotoTemporal ||
              activeSighting.photoUrl ||
              localFieldPhotoUrl ||
              '';
            const hasFieldPhoto = Boolean(fieldPhotoSrc);
            const isVerified = esAvistamientoVerificado(activeSighting);
            const activePhotoSrc =
              fieldPhotoSrc ||
              (activeLabels.isPorIdentificar ? undefined : activeSpecies?.photoUrl);
            return (
            <Surface className="divide-y divide-border overflow-hidden">
              <div className="aspect-[4/3] w-full bg-[#040D09]">
                <SpecimenImage
                  src={activePhotoSrc}
                  alt={activeLabels.commonName}
                  scientificName={activeLabels.scientificName}
                  title={activeLabels.commonName}
                  subtitle={`${activeVis.localityLabel} · ${activeSighting.observedDate}`}
                  onDownload={
                    canDownloadFieldPhoto && hasFieldPhoto
                      ? () => void handleDownloadActivePhoto(activeSighting, fieldPhotoSrc)
                      : undefined
                  }
                  downloadLabel="Descargar foto"
                  className="h-full w-full"
                />
              </div>

              <div className="space-y-3 p-5">
                <p className="text-xs text-muted">
                  <span className="font-semibold text-primary">
                    Brigadista:{' '}
                    <span className="text-orange-400">{activeSighting.observer}</span>
                  </span>
                  {' · '}
                  <span>
                    {activeLabels.isPorIdentificar
                      ? 'Por identificar'
                      : activeSpecies?.taxon || 'Taxón'}
                  </span>
                  {' · '}
                  <span className="font-mono">
                    {activeLabels.isPorIdentificar
                      ? 'CURADURÍA'
                      : activeSpecies?.catalogCode || 'CBLS'}
                  </span>
                </p>

                <div>
                  <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                    {esHallazgoImportanteEnMapaCBLS(activeSighting) && (
                      <span className="inline-flex items-center gap-1 rounded border border-amber-400/75 bg-amber-400/20 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-100">
                        <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                        Hallazgo de importancia en el mapa
                        {activeSighting.destacadoEnMapaPor
                          ? ` · ${activeSighting.destacadoEnMapaPor}`
                          : ''}
                      </span>
                    )}
                    {!activeLabels.isPorIdentificar &&
                      esEspecieRegistroRaroCBLS(activeSpecies) && (
                        <span
                          title={RARE_SPECIES_LABEL}
                          className="inline-flex items-center rounded border border-violet-400/60 bg-violet-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-violet-200"
                        >
                          {RARE_SPECIES_BADGE} · Baja detectabilidad
                        </span>
                      )}
                    {activeSighting.enCbls === false && (
                      <span className="inline-block rounded border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                        {etiquetaRegistroExterno(activeSighting)}
                      </span>
                    )}
                    {activeVis.isHidden && (
                      <span className="inline-flex items-center gap-1 rounded border border-amber-400/55 bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                        <Shield className="h-3 w-3 text-amber-300" />
                        Ubicación protegida (~{activeVis.radiusKm} km)
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl font-semibold text-foreground">
                    {activeLabels.commonName}
                  </h3>
                  <p className="text-sm italic text-muted">
                    {activeLabels.scientificName}
                  </p>
                </div>

                <div className="space-y-1.5 border-t border-border pt-3 text-xs text-foreground/90">
                  <p>
                    <span className="text-muted">Localidad:</span>{' '}
                    {activeVis.localityLabel}
                  </p>
                  <p className="font-mono">
                    <span className="font-sans text-muted">Coordenadas:</span>{' '}
                    {activeVis.coordsLabel}
                  </p>
                  {activeVis.isHidden && activeVis.canSeeExact && (
                    <p className="rounded-md border border-amber-400/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-100/90">
                      Protección activa: terceros solo ven un radio aproximado de ~{activeVis.radiusKm} km. Tú ves el punto exacto por tu rol autorizado.
                    </p>
                  )}
                  <p className="font-mono">
                    <span className="font-sans text-muted">Altitud:</span>{' '}
                    {activeSighting.elevationM} m s.n.m.
                  </p>
                  <p>
                    <span className="text-muted">Zona Holdridge:</span>{' '}
                    <span className="text-secondary">
                      {getHoldridgeZoneInfo(activeSighting.holdridgeZone).name}
                    </span>
                  </p>
                  <p>
                    <span className="text-muted">Método de detección:</span>{' '}
                    <span className="font-medium text-primary">
                      {activeSighting.observationMethod || 'En persona'}
                    </span>
                    {activeSighting.sourceDetail ? (
                      <span className="text-muted">
                        {' '}
                        · {activeSighting.sourceDetail}
                      </span>
                    ) : null}
                  </p>
                  <p>
                    <span className="text-muted">Conteo:</span>{' '}
                    <span className="font-mono font-semibold text-primary">
                      {activeSighting.individualCount} ind.
                    </span>{' '}
                    ({activeSighting.observedDate} ·{' '}
                    {activeSighting.observedTime})
                  </p>
                  {activeSighting.notes && (
                    <p className="pt-1 text-foreground/90">
                      <span className="text-muted">Notas:</span>{' '}
                      {activeSighting.notes}
                    </p>
                  )}
                  {activeSighting.localMediaSummary && (
                    <p className="font-mono text-[11px] text-secondary">
                      Evidencia local: {activeSighting.localMediaSummary}
                    </p>
                  )}

                  {hasFieldPhoto && !isVerified && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/35 bg-emerald-950/35 px-2.5 py-2 text-[11px] text-emerald-200/90">
                      <span>
                        Foto temporal de campo · Se eliminará automáticamente al validarse.
                      </span>
                      {canDownloadFieldPhoto && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleDownloadActivePhoto(activeSighting, fieldPhotoSrc)
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 hover:bg-emerald-500/30"
                        >
                          <Download className="h-3 w-3" />
                          Descargar foto
                        </button>
                      )}
                    </div>
                  )}

                  {hasFieldPhoto && isVerified && canDownloadFieldPhoto && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          void handleDownloadActivePhoto(activeSighting, fieldPhotoSrc)
                        }
                        className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-950/40 px-2.5 py-1 text-xs font-medium text-emerald-100 hover:border-emerald-400/70 hover:bg-emerald-900/50"
                      >
                        <Download className="h-3.5 w-3.5 text-emerald-300" />
                        Descargar foto
                      </button>
                    </div>
                  )}

                  {downloadFeedback && (
                    <p
                      role="status"
                      className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-200"
                    >
                      {downloadFeedback}
                    </p>
                  )}

                  {(activeSighting.photoUrl ||
                    activeSighting.videoUrl ||
                    activeSighting.audioUrl) && (
                    <div className="flex flex-wrap gap-2 pt-2 text-xs">
                      {activeSighting.photoUrl && (
                        <a
                          href={activeSighting.photoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-1 text-primary hover:underline"
                        >
                          <Camera className="h-3 w-3" /> Ver Foto
                        </a>
                      )}
                      {activeSighting.videoUrl && (
                        <a
                          href={activeSighting.videoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-1 text-primary hover:underline"
                        >
                          <Video className="h-3 w-3" /> Ver Video
                        </a>
                      )}
                      {activeSighting.audioUrl && (
                        <a
                          href={activeSighting.audioUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-1 text-primary hover:underline"
                        >
                          <Volume2 className="h-3 w-3" /> Escuchar Canto
                        </a>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2.5 pt-2">
                  {activeSpecies && (
                    <Button
                      tone="secondary"
                      onClick={() => onOpenSpeciesDetail(activeSpecies.id)}
                      className="flex-1"
                    >
                      Ver ficha completa
                      <ArrowUpRight className="h-4 w-4" />
                    </Button>
                  )}
                  {!activeVis.showBlurredOnly && (
                    <Button
                      tone="primary"
                      onClick={() => {
                        const cleanAlt =
                          normalizarAltitudCBLS(activeSighting.elevationM) ??
                          estimateCblsElevationFromCoords(
                            activeSighting.latitude,
                            activeSighting.longitude,
                          );
                        const resolvedZone =
                          activeSighting.holdridgeZone ||
                          estimarHoldridgeIdPorAltitudCBLS(cleanAlt);
                        const resolvedCanton =
                          activeSighting.canton ||
                          inferirCantonPorCoordsCBLS(
                            activeSighting.latitude,
                            activeSighting.longitude,
                          );
                        setPuntoMapaActualCBLS({
                          lat: activeSighting.latitude,
                          lng: activeSighting.longitude,
                          altitud: cleanAlt,
                          zonaVida: resolvedZone,
                          canton: resolvedCanton,
                          localidad: activeSighting.locality,
                          fuenteElevacion: 'modelo',
                        });
                        onRegisterAtPoint({
                          latitude: activeSighting.latitude,
                          longitude: activeSighting.longitude,
                          elevationM: cleanAlt,
                          holdridgeZone: resolvedZone,
                          canton: resolvedCanton,
                          localityHint: activeSighting.locality,
                        });
                      }}
                      className="flex-1"
                    >
                      <Plus className="h-4 w-4" />
                      Nuevo en sitio
                    </Button>
                  )}
                </div>

                {(canEditActiveCoords ||
                  (canProtectLocation && Boolean(onToggleLocationPrivacy)) ||
                  (canHighlightOnMap &&
                    !esAvistamientoBorradorPendiente(activeSighting) &&
                    Boolean(onToggleMapHighlight))) && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    {canHighlightOnMap &&
                      !esAvistamientoBorradorPendiente(activeSighting) &&
                      onToggleMapHighlight && (() => {
                        const isImportant =
                          esHallazgoImportanteEnMapaCBLS(activeSighting);
                        return (
                          <Button
                            tone="quiet"
                            disabled={togglingHighlightId === activeSighting.id}
                            onClick={async () => {
                              setTogglingHighlightId(activeSighting.id);
                              const res = await onToggleMapHighlight(
                                activeSighting,
                                !isImportant,
                              );
                              setTogglingHighlightId(null);
                              if (!res.ok && res.error) {
                                setDownloadFeedback(res.error);
                              } else {
                                setDownloadFeedback(
                                  !isImportant
                                    ? '★ Hallazgo destacado en el mapa: visible para todos los usuarios.'
                                    : 'Se quitó la marca de hallazgo destacado en el mapa.',
                                );
                              }
                            }}
                            className={`min-h-9 w-full border text-xs ${
                              isImportant
                                ? 'border-amber-400/70 bg-amber-500/25 font-semibold text-amber-100 hover:bg-amber-500/35'
                                : 'border-amber-500/40 bg-[#071711] text-amber-100 hover:border-amber-400/70 hover:bg-amber-500/15'
                            }`}
                          >
                            <Star
                              className={`h-3.5 w-3.5 ${
                                isImportant
                                  ? 'fill-amber-300 text-amber-300'
                                  : 'text-amber-300'
                              }`}
                            />
                            {togglingHighlightId === activeSighting.id
                              ? 'Actualizando...'
                              : isImportant
                                ? 'Hallazgo destacado en mapa (Quitar)'
                                : 'Mostrar en mapa (Hallazgo de importancia)'}
                          </Button>
                        );
                      })()}
                    {canEditActiveCoords && onEditCoordinates && (
                      <Button
                        tone="secondary"
                        onClick={() => onEditCoordinates(activeSighting)}
                        className="min-h-9 flex-1 text-xs"
                      >
                        <MapPin className="h-3.5 w-3.5 text-emerald-300" />
                        Editar coords
                      </Button>
                    )}
                    {canProtectLocation && onToggleLocationPrivacy && (
                      <Button
                        tone="quiet"
                        disabled={togglingPrivacyId === activeSighting.id}
                        onClick={async () => {
                          setTogglingPrivacyId(activeSighting.id);
                          const res = await onToggleLocationPrivacy(
                            activeSighting,
                            !activeVis.isHidden,
                          );
                          setTogglingPrivacyId(null);
                          if (!res.ok && res.error) {
                            setDownloadFeedback(res.error);
                          } else {
                            setDownloadFeedback(
                              !activeVis.isHidden
                                ? 'Ubicación exacta protegida: terceros solo verán un radio aprox. de ~1 km.'
                                : 'Protección de ubicación desactivada: coordenadas visibles normalmente.',
                            );
                          }
                        }}
                        className={`min-h-9 flex-1 border text-xs ${
                          activeVis.isHidden
                            ? 'border-amber-400/55 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30'
                            : 'border-emerald-500/35 bg-[#071711] text-emerald-100 hover:border-amber-400/50 hover:text-amber-100'
                        }`}
                      >
                        {activeVis.isHidden ? (
                          <>
                            <Eye className="h-3.5 w-3.5 text-amber-300" />
                            Mostrar exacta
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3.5 w-3.5 text-amber-300" />
                            Ocultar (1 km)
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                )}

                {!communityMode && (() => {
                  const canEditActive = puedeEditarAvistamientoCBLS(
                    currentUser,
                    activeSighting,
                  );
                  const canDiscardDraft = puedeDescartarBorradorPropioCBLS(
                    currentUser,
                    activeSighting,
                  );
                  const canAdminDel = puedeEliminarAvistamientosCBLS(currentUser);
                  if (!canEditActive && !canDiscardDraft && !canAdminDel) {
                    return null;
                  }
                  return (
                    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
                      {canEditActive && (
                        <Button
                          tone="secondary"
                          onClick={() => onEditSighting(activeSighting)}
                          className="min-h-9 flex-1 text-xs"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          {esAvistamientoPorCompletarCBLS(
                            activeSighting,
                            activeSpecies,
                          )
                            ? 'Completar / editar'
                            : 'Editar avistamiento'}
                        </Button>
                      )}
                      {(canDiscardDraft || canAdminDel) && (
                        <Button
                          tone="coral"
                          onClick={() => void onDeleteSighting(activeSighting.id)}
                          title={
                            canDiscardDraft
                              ? 'Descartar tu borrador local antes de enviarlo'
                              : 'Eliminar avistamiento (requiere código personal del Administrador Jorge C)'
                          }
                          className="min-h-9 flex-1 text-xs"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {canDiscardDraft
                            ? 'Descartar borrador'
                            : 'Eliminar avistamiento'}
                        </Button>
                      )}
                    </div>
                  );
                })()}
              </div>
            </Surface>
            );
          })() : (
            <Surface className="p-6 text-center">
              <h3 className="text-base font-semibold text-foreground">
                Sin avistamientos filtrados
              </h3>
              <p className="mt-1 text-sm text-muted">
                Toca cualquier punto del mapa satelital o de calles para generar
                coordenadas exactas y registrar tu primer avistamiento.
              </p>
            </Surface>
          )}
        </div>
      </div>
    </div>
  );
};
