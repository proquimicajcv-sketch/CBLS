import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  CheckCircle2,
  Compass,
  Database,
  Download,
  GraduationCap,
  HelpCircle,
  Home,
  Layers,
  Microscope,
  Plus,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  Users,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { AcademiaModule } from './components/AcademiaModule';
import { AdminPinModal } from './components/AdminPinModal';
import { BackupModule } from './components/BackupModule';
import { CatalogModule } from './components/CatalogModule';
import { CollectionModule } from './components/CollectionModule';
import { CurationModule } from './components/CurationModule';
import { DashboardModule } from './components/DashboardModule';
import { EditCoordinatesModal } from './components/EditCoordinatesModal';
import {
  ActiveEmergencyBanner,
  EmergencyAlertModal,
  NotificationsModal,
} from './components/EmergencyAndNotificationsUI';
import { ExpressSightingModal } from './components/ExpressSightingModal';
import { GisMapModule } from './components/GisMapModule';
import { ModuleWildlifeBanner } from './components/ModuleWildlifeBanner';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QuickTourModal } from './components/QuickTourModal';
import { RankUpCelebrationModal } from './components/RankUpCelebrationModal';
import { ShareSightingModal } from './components/ShareSightingModal';
import { SightingModal } from './components/SightingModal';
import { StatsModule } from './components/StatsModule';
import { Button } from './components/ui';
import { UserSessionModal } from './components/UserSessionModal';
import { useCblsStore, type SightingMediaInput } from './hooks/useCblsStore';
import type { AcademiaNavigationTarget } from './types/academia';
import type {
  AppModuleId,
  HoldridgeZoneId,
  SightingCanton,
  SightingEntry,
  SpeciesRecord,
} from './types/cbls';
import {
  ALIADO_COMUNITARIO_LABEL,
  aplicarPermisosEnInterfazCBLS,
  COORDINADOR_GENERAL_LABEL,
  esAdministradorCatalogoCBLS,
  esAvistamientoBorradorPendiente,
  esAvistamientoVerificado,
  ESTADOS_VALIDACION_CBLS,
  MENSAJE_SOLO_ADMIN_CATALOGO_CBLS,
  puedeEliminarAvistamientosCBLS,
  ROLES_CBLS,
} from './utils/brigadistas';
import {
  AMBITO_REGISTRO_CBLS,
  esAvistamientoOficialCBLS,
  resolverAmbitoRegistroCBLS,
} from './utils/biogeographicRegion';
import {
  EXPRESS_PENDING_MICROHABITAT,
  obtenerNombreAvistamientoCBLS,
  UNIDENTIFIED_SPECIES_ID,
} from './utils/expressPhoto';
import {
  puedeDescartarBorradorPropioCBLS,
  puedeEditarAvistamientoCBLS,
  puedeEditarCoordenadasAvistamientoCBLS,
} from './utils/locationPrivacy';
import {
  estimarHoldridgeIdPorAltitudCBLS,
  getPuntoMapaActualCBLS,
  normalizarAltitudCBLS,
  setPuntoMapaActualCBLS,
} from './utils/mapPointSync';
import {
  puedeEmitirAlertaEmergenciaCBLS,
  puedeSupervisarAlertasCBLS,
} from './utils/platformCore';
import {
  calcularRangoBrigadista,
  countVerifiedSightingsForObserver,
  type RangoCBLS,
} from './utils/ranks';
import {
  applyPwaUpdate,
  checkForPwaUpdate,
  dismissPwaUpdateBanner,
  getPwaUpdateState,
  subscribePwaUpdate,
  type PwaUpdateState,
} from './utils/registerSw';

const LEFT_NAV_ITEMS: Array<{
  id: AppModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'portada', label: 'Portada', icon: Home },
  { id: 'fichas', label: 'Ficha', icon: BookOpen },
  { id: 'mapa', label: 'Mapa SIG', icon: Compass },
];

const RIGHT_NAV_ITEMS: Array<{
  id: AppModuleId;
  label: string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'coleccion', label: 'Colección', icon: Layers },
  {
    id: 'academia',
    label: 'Academia',
    subtitle: 'Laboratorio Plethodontidae',
    icon: GraduationCap,
  },
  { id: 'estadistica', label: 'Estadística', icon: BarChart3 },
  { id: 'respaldo', label: 'Respaldo', icon: Database },
];

export default function App() {
  const store = useCblsStore();

  const [activeModule, setActiveModule] = useState<AppModuleId>('portada');
  const [academiaTarget, setAcademiaTarget] =
    useState<AcademiaNavigationTarget | null>(null);
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<string | null>(
    store.species[0]?.id ?? null,
  );
  const [startCatalogInCreate, setStartCatalogInCreate] =
    useState<boolean>(false);
  const [autoOpenSpeciesModal, setAutoOpenSpeciesModal] =
    useState<boolean>(false);
  const [vistaOrigenEdicion, setVistaOrigenEdicion] =
    useState<AppModuleId | null>(null);
  const [collectionOverlayMode, setCollectionOverlayMode] = useState<
    'view' | 'edit' | 'create' | null
  >(null);

  const handleOpenAcademiaDiagnostic = useCallback(
    (target: AcademiaNavigationTarget) => {
      setCollectionOverlayMode(null);
      setVistaOrigenEdicion(null);
      setAutoOpenSpeciesModal(false);
      setAcademiaTarget(target);
      setActiveModule('academia');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [],
  );
  const savedCollectionScrollRef = useRef<number>(0);
  const [collectionToast, setCollectionToast] = useState<{
    message: string;
    tone: 'success' | 'warning';
  } | null>(null);
  const collectionToastTimerRef = useRef<number | null>(null);

  const showCollectionToast = useCallback(
    (message: string, tone: 'success' | 'warning' = 'success') => {
      setCollectionToast({ message, tone });
      if (collectionToastTimerRef.current !== null) {
        window.clearTimeout(collectionToastTimerRef.current);
      }
      collectionToastTimerRef.current = window.setTimeout(() => {
        setCollectionToast(null);
        collectionToastTimerRef.current = null;
      }, tone === 'warning' ? 4200 : 3200);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (collectionToastTimerRef.current !== null) {
        window.clearTimeout(collectionToastTimerRef.current);
      }
    };
  }, []);

  // User session identification modal
  const [userSessionModalOpen, setUserSessionModalOpen] = useState<boolean>(
    () => !store.userSession,
  );
  const [emergencyModalOpen, setEmergencyModalOpen] = useState<boolean>(false);
  const [notificationsModalOpen, setNotificationsModalOpen] =
    useState<boolean>(false);
  const [pwaUpdate, setPwaUpdate] = useState<PwaUpdateState>(() =>
    getPwaUpdateState(),
  );

  useEffect(() => subscribePwaUpdate(setPwaUpdate), []);

  // View Mode: Brigadista (full) vs Comunidad / Explorar (simplified)
  const [viewMode, setViewMode] = useState<'brigadista' | 'comunidad'>(() => {
    try {
      const saved = window.localStorage.getItem('cbls_view_mode_v1');
      return saved === 'comunidad' ? 'comunidad' : 'brigadista';
    } catch {
      return 'brigadista';
    }
  });

  const handleChangeViewMode = useCallback((next: 'brigadista' | 'comunidad') => {
    setViewMode(next);
    try {
      window.localStorage.setItem('cbls_view_mode_v1', next);
    } catch {
      // ignore storage errors
    }
    if (next === 'comunidad') {
      setActiveModule((curr) =>
        curr === 'respaldo' || curr === 'curaduria' ? 'portada' : curr,
      );
    }
  }, []);

  // Guided 3-step quick tour & first-visit banner
  const [quickTourOpen, setQuickTourOpen] = useState<boolean>(false);
  const [showTourBanner, setShowTourBanner] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('cbls_tour_seen_v1') !== '1';
    } catch {
      return true;
    }
  });

  const dismissTourBanner = useCallback(() => {
    setShowTourBanner(false);
    try {
      window.localStorage.setItem('cbls_tour_seen_v1', '1');
    } catch {
      // ignore
    }
  }, []);

  // Express capture modal (15 s field mode)
  const [expressModalOpen, setExpressModalOpen] = useState<boolean>(false);
  const [expressSpeciesId, setExpressSpeciesId] = useState<string | undefined>(
    undefined,
  );

  // Rank-up celebration modal
  const [rankUpCelebration, setRankUpCelebration] = useState<{
    memberName: string;
    newRank: RangoCBLS;
    totalSightings: number;
  } | null>(null);

  // Shareable sighting card modal
  const [shareSightingState, setShareSightingState] = useState<{
    sighting: SightingEntry;
    species: SpeciesRecord | null;
  } | null>(null);

  // Sighting modal states
  const [sightingModalOpen, setSightingModalOpen] = useState<boolean>(false);
  const [sightingModalSpeciesId, setSightingModalSpeciesId] = useState<
    string | undefined
  >(undefined);
  const [editingSighting, setEditingSighting] = useState<SightingEntry | null>(
    null,
  );
  const [editingCoordsSighting, setEditingCoordsSighting] =
    useState<SightingEntry | null>(null);
  const [sightingPresetCoords, setSightingPresetCoords] = useState<{
    latitude: number;
    longitude: number;
    elevationM: number | null;
    holdridgeZone: HoldridgeZoneId;
    canton?: SightingCanton;
    localityHint?: string;
  } | null>(null);

  // Focus a specific highlighted sighting when jumping from Portada to Mapa SIG
  const [focusMapSightingId, setFocusMapSightingId] = useState<string | null>(
    null,
  );

  const handleFocusSightingOnMap = useCallback((sightingId: string) => {
    setFocusMapSightingId(sightingId);
    setActiveModule('mapa');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Exclusive personal admin code gate (Jorge C) for ANY permanent deletion
  const [pendingDelete, setPendingDelete] = useState<
    | {
        kind: 'species' | 'sighting';
        id: string;
        title: string;
        description: string;
        confirmLabel: string;
        resolve: (deleted: boolean) => void;
      }
    | {
        kind: 'brigadista';
        id: string;
        title: string;
        description: string;
        confirmLabel: string;
        resolve: (result: { ok: boolean; error?: string }) => void;
      }
    | null
  >(null);

  const requestDeleteSpecies = useCallback(
    (speciesId: string): Promise<boolean> => {
      if (
        viewMode === 'comunidad' ||
        !esAdministradorCatalogoCBLS(store.userSession)
      ) {
        showCollectionToast(MENSAJE_SOLO_ADMIN_CATALOGO_CBLS, 'warning');
        return Promise.resolve(false);
      }
      const targetSp = store.species.find((s) => s.id === speciesId);
      const label = targetSp
        ? `${targetSp.commonName} (${targetSp.catalogCode})`
        : 'esta especie';
      return new Promise<boolean>((resolve) => {
        setPendingDelete({
          kind: 'species',
          id: speciesId,
          title: 'Autorizar Eliminación de Ficha (Solo Administrador)',
          description: `Vas a eliminar permanentemente la ficha de ${label} y sus avistamientos asociados en todos los dispositivos`,
          confirmLabel: 'Eliminar ficha',
          resolve,
        });
      });
    },
    [store.species, store.userSession, viewMode, showCollectionToast],
  );

  const requestDeleteSighting = useCallback(
    (sightingId: string): Promise<boolean> => {
      const target = store.sightings.find((s) => s.id === sightingId);
      if (target && esAvistamientoBorradorPendiente(target)) {
        // Solo el propio autor puede descartar su borrador local ANTES de enviarlo
        if (puedeDescartarBorradorPropioCBLS(store.userSession, target)) {
          return store.deleteSighting(sightingId);
        }
        // Si no es el autor, únicamente el Admin (Jorge C) con su código personal puede eliminarlo
        if (!puedeEliminarAvistamientosCBLS(store.userSession)) {
          return Promise.resolve(false);
        }
      } else if (!puedeEliminarAvistamientosCBLS(store.userSession)) {
        // Una vez enviado, NADIE excepto el Administrador (Jorge C) con su código personal puede eliminarlo
        return Promise.resolve(false);
      }
      const sp = target
        ? store.species.find((s) => s.id === target.speciesId)
        : undefined;
      const nombre = target
        ? obtenerNombreAvistamientoCBLS(target, sp).commonName
        : 'este avistamiento';
      const label = target
        ? `${nombre}${target.observedDate ? ` (${target.observedDate})` : ''}`
        : 'este avistamiento';
      const statusLabel =
        target && esAvistamientoBorradorPendiente(target)
          ? 'borrador local'
          : target && esAvistamientoVerificado(target)
            ? 'verificado'
            : 'pendiente de curaduría';
      return new Promise<boolean>((resolve) => {
        setPendingDelete({
          kind: 'sighting',
          id: sightingId,
          title: 'Autorizar Eliminación de Avistamiento (Solo Admin)',
          description: `Vas a eliminar permanentemente el avistamiento (${statusLabel}) de ${label} en todos los dispositivos`,
          confirmLabel: 'Eliminar avistamiento',
          resolve,
        });
      });
    },
    [store, store.sightings, store.species, store.userSession],
  );

  const requestDeleteBrigadista = useCallback(
    (usuarioIdOrName: string): Promise<{ ok: boolean; error?: string }> => {
      if (!puedeEliminarAvistamientosCBLS(store.userSession)) {
        return Promise.resolve({
          ok: false,
          error:
            'Solo el Administrador (Jorge C) con su código personal puede eliminar cuentas del padrón.',
        });
      }
      const target = store.brigadistas.find(
        (b) =>
          b.id === usuarioIdOrName ||
          b.nombre.toLowerCase() === usuarioIdOrName.trim().toLowerCase(),
      );
      const label = target ? target.nombre : usuarioIdOrName;
      return new Promise<{ ok: boolean; error?: string }>((resolve) => {
        setPendingDelete({
          kind: 'brigadista',
          id: usuarioIdOrName,
          title: 'Autorizar Eliminación de Usuario (Solo Admin)',
          description: `Vas a eliminar permanentemente a ${label} del padrón de brigadistas en todos los dispositivos`,
          confirmLabel: 'Eliminar usuario',
          resolve,
        });
      });
    },
    [store.brigadistas, store.userSession],
  );

  const restoreCollectionScroll = useCallback(() => {
    const targetY = savedCollectionScrollRef.current;
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: targetY, behavior: 'auto' });
    });
  }, []);

  const handleOpenSpeciesDetail = useCallback((speciesId: string) => {
    setSelectedSpeciesId(speciesId);
    setVistaOrigenEdicion(null);
    setCollectionOverlayMode(null);
    setStartCatalogInCreate(false);
    setAutoOpenSpeciesModal(true);
    setActiveModule('fichas');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenSpeciesDetailFromCollection = useCallback(
    (speciesId: string) => {
      savedCollectionScrollRef.current = window.scrollY;
      setSelectedSpeciesId(speciesId);
      setVistaOrigenEdicion('coleccion');
      setCollectionOverlayMode('view');
    },
    [],
  );

  const handleEditSpeciesFromCollection = useCallback(
    (speciesId: string) => {
      if (
        viewMode === 'comunidad' ||
        !esAdministradorCatalogoCBLS(store.userSession) ||
        !store.userPermissions.puedeEditarEspecies
      ) {
        showCollectionToast(MENSAJE_SOLO_ADMIN_CATALOGO_CBLS, 'warning');
        if (!store.userSession) {
          setUserSessionModalOpen(true);
        }
        return;
      }
      savedCollectionScrollRef.current = window.scrollY;
      setSelectedSpeciesId(speciesId);
      setVistaOrigenEdicion('coleccion');
      setCollectionOverlayMode('edit');
    },
    [
      store.userSession,
      store.userPermissions.puedeEditarEspecies,
      viewMode,
      showCollectionToast,
    ],
  );

  const handleOpenNewSpeciesFromCollection = useCallback(() => {
    if (
      viewMode === 'comunidad' ||
      !esAdministradorCatalogoCBLS(store.userSession) ||
      !store.userPermissions.puedeAgregarEspecies
    ) {
      showCollectionToast(MENSAJE_SOLO_ADMIN_CATALOGO_CBLS, 'warning');
      if (!store.userSession) {
        setUserSessionModalOpen(true);
      }
      return;
    }
    savedCollectionScrollRef.current = window.scrollY;
    setVistaOrigenEdicion('coleccion');
    setCollectionOverlayMode('create');
  }, [
    store.userSession,
    store.userPermissions.puedeAgregarEspecies,
    viewMode,
    showCollectionToast,
  ]);

  const handleCloseCollectionOverlay = useCallback(() => {
    setCollectionOverlayMode(null);
    setVistaOrigenEdicion(null);
    restoreCollectionScroll();
  }, [restoreCollectionScroll]);

  const handleSpeciesSaveComplete = useCallback(
    (_saved: SpeciesRecord, origin: AppModuleId | null) => {
      if (origin === 'coleccion') {
        setCollectionOverlayMode(null);
        setVistaOrigenEdicion(null);
        restoreCollectionScroll();
        showCollectionToast('Cambios guardados en Colección');
      }
    },
    [restoreCollectionScroll, showCollectionToast],
  );

  useEffect(() => {
    aplicarPermisosEnInterfazCBLS(
      viewMode === 'comunidad' ? null : store.userSession,
    );
  }, [store.userSession, activeModule, userSessionModalOpen, viewMode]);

  useEffect(() => {
    if (
      activeModule === 'curaduria' &&
      (!store.userPermissions.puedeValidarAvistamientos ||
        viewMode === 'comunidad')
    ) {
      setActiveModule('portada');
    }
  }, [activeModule, store.userPermissions.puedeValidarAvistamientos, viewMode]);

  const handleOpenNewSpecies = useCallback(() => {
    if (
      viewMode === 'comunidad' ||
      !esAdministradorCatalogoCBLS(store.userSession) ||
      !store.userPermissions.puedeAgregarEspecies
    ) {
      showCollectionToast(MENSAJE_SOLO_ADMIN_CATALOGO_CBLS, 'warning');
      if (!store.userSession) {
        setUserSessionModalOpen(true);
      }
      return;
    }
    setVistaOrigenEdicion('fichas');
    setCollectionOverlayMode(null);
    setAutoOpenSpeciesModal(false);
    setStartCatalogInCreate(true);
    setActiveModule('fichas');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [
    store.userSession,
    store.userPermissions.puedeAgregarEspecies,
    viewMode,
    showCollectionToast,
  ]);

  const handleClearCreateMode = useCallback(() => {
    setStartCatalogInCreate(false);
  }, []);

  const handleClearAutoOpenDetail = useCallback(() => {
    setAutoOpenSpeciesModal(false);
  }, []);

  const handleQuickSighting = useCallback(
    (speciesId?: string) => {
      if (!store.userSession) {
        setUserSessionModalOpen(true);
        return;
      }
      setEditingSighting(null);
      setSightingModalSpeciesId(speciesId);
      const puntoMapa = getPuntoMapaActualCBLS();
      if (
        activeModule === 'mapa' &&
        puntoMapa.lat !== null &&
        puntoMapa.lng !== null
      ) {
        const cleanAlt = normalizarAltitudCBLS(puntoMapa.altitud);
        const resolvedZone =
          puntoMapa.zonaVida ??
          (cleanAlt !== null
            ? estimarHoldridgeIdPorAltitudCBLS(cleanAlt)
            : 'bp-MB');
        setSightingPresetCoords({
          latitude: puntoMapa.lat,
          longitude: puntoMapa.lng,
          elevationM: cleanAlt,
          holdridgeZone: resolvedZone,
          canton: puntoMapa.canton ?? undefined,
          localityHint: puntoMapa.localidad || undefined,
        });
      } else {
        setSightingPresetCoords(null);
      }
      setSightingModalOpen(true);
    },
    [activeModule, store.userSession],
  );

  const handleOpenExpressSighting = useCallback(
    (speciesId?: string) => {
      if (!store.userSession) {
        setUserSessionModalOpen(true);
        return;
      }
      setExpressSpeciesId(speciesId);
      setExpressModalOpen(true);
    },
    [store.userSession],
  );

  const handleAddSightingWithRankCheck = useCallback(
    async (
      entry: Omit<SightingEntry, 'id' | 'occurrenceId' | 'synced' | 'createdAt'>,
      mediaInput?: SightingMediaInput,
    ) => {
      // Regla estricta CBLS: los registros nuevos entran pendientes de curaduría
      // y solo suman al rango cuando son validados a estado "verificado".
      await store.addSighting(entry, mediaInput);
    },
    [store],
  );

  const handleValidateSightingWithRankCheck = useCallback(
    async (
      sightingId: string,
      input: {
        especieIdConfirmada?: string | null;
        notaCurador?: string;
        estatusMigratorio?: 'residente' | 'migratoria_boreal' | 'de_paso' | 'por_confirmar';
        ocultarUbicacion?: boolean;
        radioProteccionKm?: number;
        destacarEnMapa?: boolean;
      },
    ) => {
      const target = store.sightings.find((s) => s.id === sightingId);
      const wasAlreadyVerified = target?.estadoValidacion === 'verificado';
      const isOfficialCblsTarget = target
        ? resolverAmbitoRegistroCBLS(target) === AMBITO_REGISTRO_CBLS.CBLS
        : false;
      const observerName = target?.observer || '';
      const beforeCount = observerName
        ? countVerifiedSightingsForObserver(store.sightings, observerName)
        : 0;
      const beforeProgress = calcularRangoBrigadista(beforeCount);

      const res = await store.validateSighting(sightingId, input);
      if (res.ok && observerName && !wasAlreadyVerified && isOfficialCblsTarget) {
        const afterCount = beforeCount + 1;
        const afterProgress = calcularRangoBrigadista(afterCount);
        const isCurrentObserver =
          store.userSession?.observerName &&
          store.userSession.observerName.trim().toLowerCase() ===
            observerName.trim().toLowerCase();
        if (
          isCurrentObserver &&
          store.userPermissions.participaEnRanking &&
          (beforeCount === 0 ||
            afterProgress.actual.nivel > beforeProgress.actual.nivel)
        ) {
          setRankUpCelebration({
            memberName: observerName,
            newRank: afterProgress.actual,
            totalSightings: afterCount,
          });
        }
      }
      return res;
    },
    [store],
  );

  const handleEditSighting = useCallback(
    (sighting: SightingEntry) => {
      if (!store.userSession) {
        setUserSessionModalOpen(true);
        return;
      }
      if (!puedeEditarAvistamientoCBLS(store.userSession, sighting)) {
        return;
      }
      setEditingSighting(sighting);
      setSightingModalSpeciesId(sighting.speciesId);
      setSightingPresetCoords(null);
      setSightingModalOpen(true);
    },
    [store.userSession],
  );

  const handleSendSightingAsIs = useCallback(
    async (sighting: SightingEntry): Promise<boolean> => {
      if (!store.userSession) {
        setUserSessionModalOpen(true);
        return false;
      }
      if (!puedeEditarAvistamientoCBLS(store.userSession, sighting)) {
        return false;
      }
      const {
        id: _id,
        occurrenceId: _occ,
        synced: _synced,
        createdAt: _created,
        ...rest
      } = sighting;
      const rawMh = (sighting.microhabitat || '').trim();
      const normalizedMh =
        !rawMh || rawMh === EXPRESS_PENDING_MICROHABITAT
          ? 'Observación directa en campo'
          : rawMh;
      const effectiveSpeciesId = sighting.speciesId || UNIDENTIFIED_SPECIES_ID;
      const isPorIdentificar = effectiveSpeciesId === UNIDENTIFIED_SPECIES_ID;
      return await store.updateSighting(sighting.id, {
        ...rest,
        speciesId: effectiveSpeciesId,
        especieId: isPorIdentificar
          ? null
          : sighting.especieId ?? effectiveSpeciesId,
        esPorIdentificar: isPorIdentificar,
        microhabitat: normalizedMh,
        modoCaptura: 'completo',
        estadoValidacion: esAvistamientoVerificado(sighting)
          ? sighting.estadoValidacion
          : ESTADOS_VALIDACION_CBLS.PENDIENTE_REVISION,
      });
    },
    [store],
  );

  const handleEditSightingCoordinates = useCallback(
    (sighting: SightingEntry) => {
      if (!store.userSession) {
        setUserSessionModalOpen(true);
        return;
      }
      if (!puedeEditarCoordenadasAvistamientoCBLS(store.userSession, sighting)) {
        return;
      }
      setEditingCoordsSighting(sighting);
    },
    [store.userSession],
  );

  const handleRegisterAtMapPoint = useCallback(
    (coords: {
      latitude: number;
      longitude: number;
      elevationM: number;
      holdridgeZone: HoldridgeZoneId;
      canton?: SightingCanton;
      localityHint: string;
    }) => {
      if (!store.userSession) {
        setUserSessionModalOpen(true);
        return;
      }
      const cleanAlt = normalizarAltitudCBLS(coords.elevationM);
      const resolvedZone =
        coords.holdridgeZone ||
        (cleanAlt !== null ? estimarHoldridgeIdPorAltitudCBLS(cleanAlt) : 'bp-MB');
      setPuntoMapaActualCBLS({
        lat: coords.latitude,
        lng: coords.longitude,
        altitud: cleanAlt,
        zonaVida: resolvedZone,
        canton: coords.canton ?? undefined,
        localidad: coords.localityHint,
      });
      setEditingSighting(null);
      setSightingModalSpeciesId(selectedSpeciesId ?? store.species[0]?.id);
      setSightingPresetCoords({
        ...coords,
        elevationM: cleanAlt,
        holdridgeZone: resolvedZone,
      });
      setSightingModalOpen(true);
    },
    [selectedSpeciesId, store.species, store.userSession],
  );

  const renderNavButton = (item: {
    id: AppModuleId;
    label: string;
    subtitle?: string;
    icon: React.ComponentType<{ className?: string }>;
  }) => {
    const Icon = item.icon;
    const isCurrent = activeModule === item.id;
    return (
      <li key={item.id} className="min-w-0">
        <button
          type="button"
          title={item.subtitle ? `${item.label} — ${item.subtitle}` : item.label}
          aria-current={isCurrent ? 'page' : undefined}
          onClick={() => {
            setCollectionOverlayMode(null);
            setVistaOrigenEdicion(null);
            if (item.id === 'fichas') {
              setAutoOpenSpeciesModal(false);
              setStartCatalogInCreate(false);
            }
            setActiveModule(item.id);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex min-h-12 w-full flex-col items-center justify-center gap-1 whitespace-nowrap rounded-lg px-0.5 py-1 text-[10px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-orange-400 sm:px-1 sm:text-[11px] ${
            isCurrent
              ? 'text-orange-400 font-semibold'
              : 'text-muted hover:text-foreground'
          }`}
        >
          <span
            className={`flex h-7 w-9 items-center justify-center rounded-md transition-colors ${
              isCurrent ? 'bg-orange-500/15 text-orange-400' : 'bg-transparent'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
          </span>
          <span className="max-w-full truncate">{item.label}</span>
        </button>
      </li>
    );
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh bg-background pb-24 text-foreground">
        {/* Device User Session Modal */}
        <UserSessionModal
          open={userSessionModalOpen}
          currentSession={store.userSession}
          brigadistas={store.brigadistas}
          sightings={store.sightings}
          species={store.species}
          onLogin={(userIdOrName, pin) => {
            const res = store.loginBrigadista(userIdOrName, pin);
            if (res.ok) setUserSessionModalOpen(false);
            return res;
          }}
          onRegister={store.registerNewBrigadista}
          onApproveOrReject={store.approveOrRejectBrigadista}
          onResetPin={store.resetBrigadistaPin}
          onUpdateRole={store.updateBrigadistaRole}
          onAssignCurator={store.assignCuratorRole}
          onUpdateProfile={store.updateBrigadistaProfile}
          onDeleteBrigadista={requestDeleteBrigadista}
          onClose={() => setUserSessionModalOpen(false)}
          canCancel={Boolean(store.userSession)}
        />

        {/* Active Real-Time Emergency Supervision Banner (Admin, Coordinadores, Delegados de Sector) */}
        <ActiveEmergencyBanner
          alerts={store.activeEmergencyAlerts}
          canSupervise={puedeSupervisarAlertasCBLS(store.userSession)}
          onResolve={store.resolveEmergencyAlert}
          onOpenMap={() => setActiveModule('mapa')}
        />

        {/* Compact Institutional Header for non-portada modules */}
        {activeModule !== 'portada' && (
          <header className="sticky top-0 z-30 border-b border-border bg-[#04110B]/92 backdrop-blur-md">
            <div className="mx-auto flex max-w-[90rem] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
              <button
                type="button"
                onClick={() => setActiveModule('portada')}
                className="flex min-w-0 items-center gap-3 text-left"
              >
                <img
                  src="/pwa-192x192.png?v=puma2"
                  alt="BioCBLS"
                  className="h-9 w-9 shrink-0 rounded-lg border border-primary/40 bg-[#040B08] object-cover"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-display text-lg font-bold tracking-tight text-primary">
                      Bitácora CBLS
                    </span>
                    <span className="font-mono text-[11px] text-secondary">
                      Los Santos · CR
                    </span>
                  </div>
                  <p className="max-w-xs truncate text-[11px] text-muted">
                    Sistema de Bitácora de Campo & Taxonomía
                  </p>
                </div>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setUserSessionModalOpen(true)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-[#061810] px-3 py-1 text-xs text-foreground hover:border-primary/50"
                  title="Abrir Mi Perfil de Brigadista"
                >
                  <UserCheck className="h-3.5 w-3.5 text-primary" />
                  <span className="max-w-[130px] truncate font-medium">
                    {store.userSession?.observerName || 'Identificarme'}
                  </span>
                  {store.userSession &&
                    store.userSession.brigada === COORDINADOR_GENERAL_LABEL && (
                      <span className="font-mono font-semibold text-cyan-300">
                        · {COORDINADOR_GENERAL_LABEL}
                      </span>
                    )}
                  {store.userSession &&
                    store.userSession.brigada === ALIADO_COMUNITARIO_LABEL && (
                      <span className="font-mono font-semibold text-teal-300">
                        · {ALIADO_COMUNITARIO_LABEL}
                      </span>
                    )}
                  {store.userSession &&
                    store.userSession.brigada !== COORDINADOR_GENERAL_LABEL &&
                    store.userSession.brigada !== ALIADO_COMUNITARIO_LABEL && (
                      <span className="hidden text-[11px] text-emerald-300/80 sm:inline">
                        · {store.userSession.brigada || 'Tarrazú'}
                      </span>
                    )}
                  {store.userPermissions.rol === ROLES_CBLS.ADMIN &&
                    viewMode === 'brigadista' && (
                      <span className="font-mono font-semibold text-primary">
                        · Admin
                      </span>
                    )}
                  {store.userPermissions.rol === ROLES_CBLS.COORDINADOR &&
                    store.userSession?.brigada !== COORDINADOR_GENERAL_LABEL &&
                    viewMode === 'brigadista' && (
                      <span className="font-mono font-semibold text-cyan-300">
                        · Coord.
                      </span>
                    )}
                  {store.userPermissions.rol === ROLES_CBLS.DELEGADO_SECTOR &&
                    viewMode === 'brigadista' && (
                      <span className="font-mono font-semibold text-sky-300">
                        · Delegado
                      </span>
                    )}
                  {store.userPermissions.rol === ROLES_CBLS.CURADOR &&
                    viewMode === 'brigadista' && (
                      <span className="font-mono font-semibold text-emerald-300">
                        · Curador
                      </span>
                    )}
                  {store.userPermissions.puedeAprobarUsuarios &&
                    viewMode === 'brigadista' &&
                    store.pendingBrigadistasCount > 0 && (
                      <span
                        title={`${store.pendingBrigadistasCount} solicitud(es) pendiente(s) de aprobación`}
                        className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400/25 px-1 font-mono text-[10px] font-bold text-amber-200 ring-1 ring-amber-400/50"
                      >
                        {store.pendingBrigadistasCount}
                      </span>
                    )}
                </button>

                {store.userSession && (
                  <button
                    type="button"
                    onClick={() => setNotificationsModalOpen(true)}
                    title="Centro de Notificaciones CBLS"
                    aria-label="Abrir notificaciones"
                    className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-[#061810] text-emerald-200 hover:border-primary/50 hover:text-white"
                  >
                    <Bell className="h-4 w-4" />
                    {store.unreadNotificationsCount > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 font-mono text-[10px] font-bold text-[#05100c]">
                        {store.unreadNotificationsCount}
                      </span>
                    )}
                  </button>
                )}

                {puedeEmitirAlertaEmergenciaCBLS(store.userSession) &&
                  viewMode === 'brigadista' && (
                    <button
                      type="button"
                      onClick={() => setEmergencyModalOpen(true)}
                      title="Emitir Alerta de Emergencia GPS (SOS)"
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-coral/60 bg-coral/15 px-3 text-xs font-bold text-coral transition hover:bg-coral/25"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      <span>SOS</span>
                    </button>
                  )}

                {store.userPermissions.puedeValidarAvistamientos &&
                  viewMode === 'brigadista' && (
                    <button
                      type="button"
                      data-seccion="curaduria-avistamientos"
                      onClick={() => {
                        setActiveModule('curaduria');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      title="Abrir Bandeja de Curaduría Taxonómica"
                      className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${
                        activeModule === 'curaduria'
                          ? 'border-emerald-400/70 bg-emerald-500/25 text-white'
                          : 'border-emerald-500/40 bg-[#071f16] text-emerald-200 hover:border-emerald-400/70 hover:text-white'
                      }`}
                    >
                      <Microscope className="h-3.5 w-3.5 text-emerald-300" />
                      <span>Curaduría</span>
                      {store.pendingValidationCount > 0 && (
                        <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400/25 px-1 font-mono text-[10px] font-bold text-amber-200 ring-1 ring-amber-400/50">
                          {store.pendingValidationCount}
                        </span>
                      )}
                    </button>
                  )}

                <button
                  type="button"
                  onClick={() =>
                    handleChangeViewMode(
                      viewMode === 'brigadista' ? 'comunidad' : 'brigadista',
                    )
                  }
                  title="Cambiar entre vista Brigadista y Comunidad / Explorar"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-[#061810] px-2.5 text-xs font-medium text-emerald-200 hover:border-primary/50"
                >
                  <Users className="h-3.5 w-3.5 text-emerald-400" />
                  <span>{viewMode === 'comunidad' ? 'Comunidad' : 'Brigadista'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    dismissTourBanner();
                    setQuickTourOpen(true);
                  }}
                  title="Guía rápida (30 segundos)"
                  aria-label="Abrir guía rápida"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-[#061810] text-emerald-200 hover:border-primary/50 hover:text-white"
                >
                  <HelpCircle className="h-4 w-4" />
                </button>

                <PWAInstallButton />

                {viewMode === 'brigadista' && (
                  <button
                    type="button"
                    onClick={() => setActiveModule('respaldo')}
                    className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-[#061810] px-3 text-xs font-medium text-foreground transition-colors hover:border-primary/50"
                  >
                    {store.effectiveOffline ? (
                      <>
                        <WifiOff className="h-3.5 w-3.5 text-coral" />
                        <span className="text-coral">Offline</span>
                      </>
                    ) : store.quotaCacheMode ? (
                      <>
                        <Database className="h-3.5 w-3.5 text-amber-300" />
                        <span className="text-amber-200">Caché local</span>
                      </>
                    ) : (
                      <>
                        <Wifi className="h-3.5 w-3.5 text-primary" />
                        <span className="text-primary">En vivo</span>
                      </>
                    )}
                  </button>
                )}

                <Button
                  tone="secondary"
                  onClick={() => handleOpenExpressSighting()}
                  className="min-h-9 px-3 text-xs"
                >
                  <Zap className="h-3.5 w-3.5 text-emerald-300" />
                  Express
                </Button>

                <Button
                  tone="primary"
                  onClick={() => handleQuickSighting()}
                  className="min-h-9 px-3 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Avistamiento
                </Button>
              </div>
            </div>
          </header>
        )}

        {/* PWA Automatic Update Banner (preserves all IndexedDB records & local media) */}
        {pwaUpdate.updateAvailable && (
          <div
            role="status"
            aria-live="polite"
            className="border-b border-primary/50 bg-[#062418] px-4 py-2.5 text-xs text-foreground sm:px-6"
          >
            <div className="mx-auto flex max-w-[90rem] flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <RefreshCw
                  className={`h-3.5 w-3.5 shrink-0 text-primary ${
                    pwaUpdate.updating ? 'animate-spin' : ''
                  }`}
                />
                <span>
                  <strong className="text-primary">
                    Nueva versión disponible — Actualizar
                  </strong>
                  <span className="ml-1.5 text-muted">
                    {pwaUpdate.reason ||
                      'Actualiza para obtener las últimas especies y mejoras.'}{' '}
                    Tus datos pendientes en IndexedDB se conservan intactos.
                  </span>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pwaUpdate.updating}
                  onClick={() => void applyPwaUpdate()}
                  className="rounded border border-primary/60 bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
                >
                  {pwaUpdate.updating ? 'Actualizando...' : 'Actualizar ahora'}
                </button>
                <button
                  type="button"
                  onClick={dismissPwaUpdateBanner}
                  className="font-mono text-xs text-muted underline hover:text-foreground"
                >
                  Luego
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Non-Intrusive Offline Mountain Field Banner & Auto-Sync Status */}
        {(store.effectiveOffline ||
          store.isAutoSyncing ||
          store.outboxCount > 0 ||
          store.pendingMediaCaptures.length > 0) && (
          <div
            role="status"
            aria-live="polite"
            className={`border-b px-4 py-2 text-xs sm:px-6 ${
              store.effectiveOffline
                ? 'border-coral/40 bg-[#1B0D0B] text-foreground'
                : 'border-primary/40 bg-[#061D14] text-foreground'
            }`}
          >
            <div className="mx-auto flex max-w-[90rem] flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {store.effectiveOffline ? (
                  <WifiOff className="h-3.5 w-3.5 shrink-0 text-coral" />
                ) : (
                  <Wifi className="h-3.5 w-3.5 shrink-0 animate-pulse text-primary" />
                )}
                <span>
                  {store.effectiveOffline
                    ? 'Modo Offline (Sin señal): los avistamientos, notas, GPS y fotos/videos se guardan localmente en IndexedDB.'
                    : store.isAutoSyncing
                      ? `Sincronizando secuencialmente ${
                          store.outboxCount > 0
                            ? `${store.outboxCount} registro(s)`
                            : ''
                        }${
                          store.outboxCount > 0 && store.pendingMediaCaptures.length > 0
                            ? ' y '
                            : ''
                        }${
                          store.pendingMediaCaptures.length > 0
                            ? `${store.pendingMediaCaptures.length} media`
                            : ''
                        } con Firebase...`
                      : store.outboxCount > 0 && store.pendingMediaCaptures.length > 0
                        ? `${store.outboxCount} registro(s) y ${store.pendingMediaCaptures.length} archivo(s) media pendientes de subir a Firebase.`
                        : store.outboxCount > 0
                          ? `${store.outboxCount} registro(s) pendientes de subir a Firebase.`
                          : `${store.pendingMediaCaptures.length} archivo(s) multimedia locales pendientes de subir a Firebase Storage.`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                {store.pendingMediaCaptures.length > 0 ? (
                  <span className="text-secondary">
                    {store.pendingMediaCaptures.length} media pendiente
                  </span>
                ) : store.localMediaStats.count > 0 ? (
                  <span className="text-secondary">
                    {store.localMediaStats.count} media local
                  </span>
                ) : null}
                {(store.outboxCount > 0 || store.pendingMediaCaptures.length > 0) && (
                  <button
                    type="button"
                    onClick={store.downloadBackupJson}
                    className="inline-flex items-center gap-1 rounded border border-amber-400/45 bg-amber-500/15 px-2.5 py-0.5 font-sans font-semibold text-amber-200 transition-colors hover:bg-amber-500/25"
                    title="Descargar respaldo JSON con toda la cola local pendiente"
                  >
                    <Download className="h-3 w-3" />
                    Respaldo JSON
                  </button>
                )}
                {!store.effectiveOffline &&
                  !store.quotaCacheMode &&
                  !store.isAutoSyncing &&
                  (store.outboxCount > 0 || store.pendingMediaCaptures.length > 0) && (
                    <button
                      type="button"
                      onClick={() => void store.syncPendingRecords()}
                      className="rounded border border-primary/40 bg-primary/15 px-2.5 py-0.5 font-semibold text-primary hover:bg-primary/25"
                    >
                      Sincronizar ahora
                    </button>
                  )}
              </div>
            </div>
          </div>
        )}

        {/* Discrete Non-Blocking Local Cache / Firestore Safety Fallback Banner */}
        {store.quotaCacheMode && (
          <div
            role="status"
            aria-live="polite"
            className="border-b border-amber-400/30 bg-[#121a14]/95 px-4 py-2 text-xs sm:px-6"
          >
            <div className="mx-auto flex max-w-[90rem] flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 font-semibold text-amber-200">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full bg-amber-400"
                  />
                  <span>
                    {store.firestoreFallbackReason === 'assertion'
                      ? 'Modo caché local (protección Firestore)'
                      : store.firestoreFallbackReason === 'sync-error'
                        ? 'Modo caché local (pausa de sincronización)'
                        : 'Modo caché local (cuota temporal)'}
                  </span>
                </span>
                <span className="text-[11px] text-emerald-100/75">
                  Reintentos automáticos detenidos · cola en IndexedDB y caché{' '}
                  <code className="font-mono text-amber-200/90">cbls-especies-v1</code> intacta
                  {store.outboxCount > 0 || store.pendingMediaCaptures.length > 0
                    ? ` (${store.outboxCount} reg. · ${store.pendingMediaCaptures.length} media)`
                    : ''}
                  {store.firestoreFallbackDetail
                    ? ` · ${store.firestoreFallbackDetail}`
                    : ''}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={store.downloadBackupJson}
                  className="inline-flex items-center gap-1.5 rounded border border-amber-400/55 bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-100 transition-colors hover:bg-amber-500/30"
                >
                  <Download className="h-3.5 w-3.5" />
                  Exportar respaldo JSON
                </button>
                {viewMode === 'brigadista' && activeModule !== 'respaldo' && (
                  <button
                    type="button"
                    onClick={() => setActiveModule('respaldo')}
                    className="rounded border border-emerald-500/35 bg-[#082217] px-2.5 py-1 text-[11px] font-medium text-emerald-200 transition-colors hover:border-emerald-400/60 hover:text-white"
                  >
                    Ver cola local
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Inline Feedback / Storage Banner */}
        {(store.storageError || store.statusMessage) && (
          <div
            role="status"
            className="border-b border-border bg-surface-elevated px-4 py-2 text-xs sm:px-6"
          >
            <div className="mx-auto flex max-w-[90rem] items-center justify-between gap-3">
              <span
                className={
                  store.storageError ? 'text-coral' : 'text-foreground'
                }
              >
                {store.storageError ?? store.statusMessage}
              </span>
              <button
                type="button"
                onClick={store.clearStatusMessage}
                className="shrink-0 font-mono text-xs text-muted underline hover:text-foreground"
              >
                Ocultar
              </button>
            </div>
          </div>
        )}

        {/* Main Active Module Workspace */}
        <main className="mx-auto max-w-[90rem]">
          {activeModule !== 'portada' && (
            <ModuleWildlifeBanner
              moduleId={activeModule}
              speciesCount={store.species.length}
              sightingsCount={store.sightings.filter(esAvistamientoOficialCBLS).length}
            />
          )}

          {activeModule === 'portada' && (
            <DashboardModule
              species={store.species}
              sightings={store.sightings}
              brigadistas={store.brigadistas}
              changeLogs={store.changeLogs}
              totalIndividuals={store.totalIndividuals}
              currentUser={store.userSession}
              pendingBrigadistasCount={store.pendingBrigadistasCount}
              pendingValidationCount={store.pendingValidationCount}
              viewMode={viewMode}
              onChangeViewMode={handleChangeViewMode}
              effectiveOffline={store.effectiveOffline}
              wsConnected={store.wsConnected}
              pendingSyncCount={store.pendingSyncCount}
              checksum={store.checksum}
              pwaInstallSlot={<PWAInstallButton />}
              showTourBanner={showTourBanner}
              onDismissTourBanner={dismissTourBanner}
              onOpenQuickTour={() => {
                dismissTourBanner();
                setQuickTourOpen(true);
              }}
              onRequestUserSession={() => setUserSessionModalOpen(true)}
              unreadNotificationsCount={store.unreadNotificationsCount}
              onOpenNotifications={() => setNotificationsModalOpen(true)}
              onOpenEmergencyAlert={() => setEmergencyModalOpen(true)}
              onNavigate={setActiveModule}
              onOpenSpeciesDetail={handleOpenSpeciesDetail}
              onOpenNewSpecies={handleOpenNewSpecies}
              onQuickSighting={handleQuickSighting}
              onOpenExpressSighting={handleOpenExpressSighting}
              onEditSighting={handleEditSighting}
              onSendSightingAsIs={handleSendSightingAsIs}
              onEditCoordinates={handleEditSightingCoordinates}
              onDeleteSighting={requestDeleteSighting}
              onShareSighting={(sighting, sp) =>
                setShareSightingState({ sighting, species: sp })
              }
              onAddSighting={handleAddSightingWithRankCheck}
              onValidateSighting={handleValidateSightingWithRankCheck}
              onToggleMapHighlight={(sighting, highlight) =>
                store.toggleSightingMapHighlight(sighting.id, highlight)
              }
              onFocusSightingOnMap={handleFocusSightingOnMap}
            />
          )}

          {activeModule !== 'portada' && (
            <div className="px-4 pt-5 sm:px-6 sm:pt-6">
              {activeModule === 'fichas' && (
            <CatalogModule
              species={store.species}
              sightings={store.sightings}
              brigadistas={store.brigadistas}
              selectedSpeciesId={selectedSpeciesId}
              startInCreateMode={startCatalogInCreate}
              autoOpenDetail={autoOpenSpeciesModal}
              currentUser={store.userSession}
              communityMode={viewMode === 'comunidad'}
              onRequestUserSession={() => setUserSessionModalOpen(true)}
              onSelectSpecies={setSelectedSpeciesId}
              onClearCreateMode={handleClearCreateMode}
              onClearAutoOpenDetail={handleClearAutoOpenDetail}
              onSaveSpecies={store.upsertSpecies}
              onDeleteSpecies={requestDeleteSpecies}
              onQuickSighting={handleQuickSighting}
              onEditSighting={handleEditSighting}
              onEditCoordinates={handleEditSightingCoordinates}
              onDeleteSighting={requestDeleteSighting}
              onShareSighting={(sighting, sp) =>
                setShareSightingState({ sighting, species: sp })
              }
              onOpenAcademiaDiagnostic={handleOpenAcademiaDiagnostic}
            />
          )}

          {activeModule === 'mapa' && (
            <GisMapModule
              species={store.species}
              sightings={store.sightings}
              currentUser={store.userSession}
              communityMode={viewMode === 'comunidad'}
              focusSightingId={focusMapSightingId}
              onClearFocusSighting={() => setFocusMapSightingId(null)}
              onOpenSpeciesDetail={handleOpenSpeciesDetail}
              onRegisterAtPoint={handleRegisterAtMapPoint}
              onEditSighting={handleEditSighting}
              onEditCoordinates={handleEditSightingCoordinates}
              onToggleLocationPrivacy={(sighting, hide) =>
                store.toggleSightingLocationPrivacy(sighting.id, hide)
              }
              onToggleMapHighlight={(sighting, highlight) =>
                store.toggleSightingMapHighlight(sighting.id, highlight)
              }
              onDeleteSighting={requestDeleteSighting}
            />
          )}

          {activeModule === 'coleccion' && (
            <>
              <CollectionModule
                species={store.species}
                sightings={store.sightings}
                currentUser={store.userSession}
                communityMode={viewMode === 'comunidad'}
                onOpenSpeciesDetail={handleOpenSpeciesDetailFromCollection}
                onEditSpecies={handleEditSpeciesFromCollection}
                onQuickSighting={handleQuickSighting}
                onOpenNewSpecies={handleOpenNewSpeciesFromCollection}
                onSaveSpecies={store.upsertSpecies}
                onDeleteSpecies={requestDeleteSpecies}
              />
              {collectionOverlayMode !== null && (
                <CatalogModule
                  key={`collection-overlay-${collectionOverlayMode}-${selectedSpeciesId ?? 'new'}`}
                  overlayOnly
                  vistaOrigenEdicion={vistaOrigenEdicion ?? 'coleccion'}
                  species={store.species}
                  sightings={store.sightings}
                  brigadistas={store.brigadistas}
                  selectedSpeciesId={selectedSpeciesId}
                  startInCreateMode={collectionOverlayMode === 'create'}
                  startInEditMode={collectionOverlayMode === 'edit'}
                  autoOpenDetail={collectionOverlayMode === 'view'}
                  currentUser={store.userSession}
                  communityMode={viewMode === 'comunidad'}
                  onRequestUserSession={() => setUserSessionModalOpen(true)}
                  onSelectSpecies={setSelectedSpeciesId}
                  onClearCreateMode={() => undefined}
                  onClearEditMode={() => undefined}
                  onClearAutoOpenDetail={() => undefined}
                  onCloseOverlay={handleCloseCollectionOverlay}
                  onSaveComplete={handleSpeciesSaveComplete}
                  onSaveSpecies={store.upsertSpecies}
                  onDeleteSpecies={requestDeleteSpecies}
                  onQuickSighting={handleQuickSighting}
                  onEditSighting={handleEditSighting}
                  onEditCoordinates={handleEditSightingCoordinates}
                  onDeleteSighting={requestDeleteSighting}
                  onShareSighting={(sighting, sp) =>
                    setShareSightingState({ sighting, species: sp })
                  }
                  onOpenAcademiaDiagnostic={handleOpenAcademiaDiagnostic}
                />
              )}
            </>
          )}

          {activeModule === 'academia' && (
            <AcademiaModule
              currentUser={store.userSession}
              communityMode={viewMode === 'comunidad'}
              navigationTarget={academiaTarget}
              onClearNavigationTarget={() => setAcademiaTarget(null)}
            />
          )}

          {activeModule === 'estadistica' && (
            <StatsModule
              species={store.species}
              sightings={store.sightings}
              brigadistas={store.brigadistas}
              currentUser={store.userSession}
              communityMode={viewMode === 'comunidad'}
              onOpenExpress={() => handleOpenExpressSighting()}
              onDeleteBrigadista={requestDeleteBrigadista}
            />
          )}

          {activeModule === 'curaduria' &&
            store.userPermissions.puedeValidarAvistamientos &&
            viewMode === 'brigadista' && (
              <CurationModule
                species={store.species}
                sightings={store.sightings}
                brigadistas={store.brigadistas}
                currentUser={store.userSession}
                onValidateSighting={handleValidateSightingWithRankCheck}
                onReturnSighting={store.returnSightingForCuration}
                onToggleMapHighlight={(sighting, highlight) =>
                  store.toggleSightingMapHighlight(sighting.id, highlight)
                }
                onOpenSpeciesDetail={handleOpenSpeciesDetail}
                onEditCoordinates={handleEditSightingCoordinates}
                onDeleteSighting={requestDeleteSighting}
              />
            )}

          {activeModule === 'respaldo' && viewMode === 'brigadista' && (
            <BackupModule
              species={store.species}
              sightings={store.sightings}
              syncLogs={store.syncLogs}
              changeLogs={store.changeLogs}
              userSession={store.userSession}
              onRequestUserSession={() => setUserSessionModalOpen(true)}
              offlineAutonomousMode={store.offlineAutonomousMode}
              isTogglingLiveMode={store.isTogglingLiveMode}
              quotaCacheMode={store.quotaCacheMode}
              firestoreFallbackReason={store.firestoreFallbackReason}
              effectiveOffline={store.effectiveOffline}
              wsConnected={store.wsConnected}
              isAutoSyncing={store.isAutoSyncing}
              outboxCount={store.outboxCount}
              localMediaStats={store.localMediaStats}
              pendingMediaCaptures={store.pendingMediaCaptures}
              onDiscardPendingMedia={(id) => void store.discardPendingMediaCapture(id)}
              lastSyncDiagnostic={store.lastSyncDiagnostic}
              storageError={store.storageError}
              pwaUpdateAvailable={pwaUpdate.updateAvailable}
              onApplyPwaUpdate={() => void applyPwaUpdate()}
              onCheckAppUpdate={checkForPwaUpdate}
              lastSavedIso={store.lastSavedIso}
              pendingSyncCount={store.pendingSyncCount}
              checksum={store.checksum}
              storageBytes={store.storageBytes}
              onToggleAutonomousMode={store.toggleAutonomousMode}
              onSyncNow={store.syncPendingRecords}
              onExportObject={store.exportBackupObject}
              onImportJson={store.importBackupJson}
              onResetAllDataToZero={store.resetAllDataToZero}
            />
          )}
            </div>
          )}
        </main>

        {/* Native-Style Floating Bottom Navigation Bar with Centered + */}
        <nav
          aria-label="Navegación principal de módulos CBLS"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-primary/20 bg-[#04120C]/94 px-2 py-1.5 backdrop-blur-md"
        >
          <ul
            className={`mx-auto grid max-w-5xl items-center gap-0.5 sm:gap-1 ${
              viewMode === 'comunidad' ? 'grid-cols-7' : 'grid-cols-8'
            }`}
          >
            {LEFT_NAV_ITEMS.map(renderNavButton)}

            <li className="flex justify-center">
              <button
                type="button"
                aria-label="Registrar avistamiento rápido"
                title="Captura Express en campo"
                onClick={() => handleOpenExpressSighting()}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-primary/50 bg-[#0B2D1F] text-primary transition-transform hover:scale-105 hover:bg-primary hover:text-primary-foreground active:scale-95 focus-visible:outline-2 focus-visible:outline-primary"
              >
                <Plus className="h-5 w-5" />
              </button>
            </li>

            {(viewMode === 'comunidad'
              ? RIGHT_NAV_ITEMS.filter((i) => i.id !== 'respaldo')
              : RIGHT_NAV_ITEMS
            ).map(renderNavButton)}
          </ul>
        </nav>

        {/* Express 15-Second Field Capture Modal */}
        <ExpressSightingModal
          open={expressModalOpen}
          speciesList={store.species}
          initialSpeciesId={expressSpeciesId}
          currentUser={store.userSession}
          effectiveOffline={store.effectiveOffline}
          onRequestUserSession={() => setUserSessionModalOpen(true)}
          onClose={() => setExpressModalOpen(false)}
          onSave={handleAddSightingWithRankCheck}
        />

        {/* Modal for Georeferenced Sighting Registration & Admin Editing */}
        <SightingModal
          open={sightingModalOpen}
          speciesList={store.species}
          initialSpeciesId={sightingModalSpeciesId}
          editingSighting={editingSighting}
          presetCoords={sightingPresetCoords}
          currentUser={store.userSession}
          effectiveOffline={store.effectiveOffline}
          onRequestUserSession={() => setUserSessionModalOpen(true)}
          onClose={() => {
            setSightingModalOpen(false);
            setEditingSighting(null);
          }}
          onSave={async (entry, mediaInput) => {
            if (editingSighting) {
              return await store.updateSighting(editingSighting.id, entry, mediaInput);
            }
            await handleAddSightingWithRankCheck(entry, mediaInput);
            return true;
          }}
        />

        {/* Modal for Editing Coordinates & Location Protection (~1 km radius) */}
        <EditCoordinatesModal
          open={Boolean(editingCoordsSighting)}
          sighting={editingCoordsSighting}
          species={
            editingCoordsSighting
              ? store.species.find((s) => s.id === editingCoordsSighting.speciesId) ??
                null
              : null
          }
          currentUser={store.userSession}
          onClose={() => setEditingCoordsSighting(null)}
          onSave={store.updateSightingCoordinates}
        />

        {/* Rank-Up Celebration Modal */}
        <RankUpCelebrationModal
          open={Boolean(rankUpCelebration)}
          memberName={rankUpCelebration?.memberName ?? ''}
          newRank={rankUpCelebration?.newRank ?? null}
          totalSightings={rankUpCelebration?.totalSightings ?? 0}
          onClose={() => setRankUpCelebration(null)}
        />

        {/* Shareable Sighting Visual Card Modal */}
        <ShareSightingModal
          open={Boolean(shareSightingState)}
          sighting={shareSightingState?.sighting ?? null}
          species={shareSightingState?.species ?? null}
          allSightings={store.sightings}
          brigadistas={store.brigadistas}
          onClose={() => setShareSightingState(null)}
        />

        {/* 3-Step Quick Onboarding Tour Modal */}
        <QuickTourModal
          open={quickTourOpen}
          speciesCount={store.species.length}
          onClose={() => {
            dismissTourBanner();
            setQuickTourOpen(false);
          }}
          onStartExpress={() => handleOpenExpressSighting()}
        />

        {/* Global Security Gate: Exclusive Personal Admin Code Required (Jorge C) */}
        <AdminPinModal
          open={Boolean(pendingDelete)}
          allowCoordinator={false}
          authMode={
            pendingDelete?.kind === 'species'
              ? 'species_delete'
              : pendingDelete?.kind === 'sighting'
                ? 'sighting_delete'
                : 'admin_only'
          }
          currentUser={store.userSession}
          brigadistas={store.brigadistas}
          title={pendingDelete?.title ?? 'Autorizar Eliminación'}
          actionDescription={
            pendingDelete?.description ??
            'Esta acción eliminará permanentemente el registro seleccionado'
          }
          confirmLabel={pendingDelete?.confirmLabel ?? 'Autorizar eliminación'}
          onSuccess={(verifiedPin) => {
            const current = pendingDelete;
            setPendingDelete(null);
            if (!current) return;
            if (current.kind === 'brigadista') {
              void store
                .deleteBrigadista(current.id, verifiedPin)
                .then((res) => current.resolve(res));
              return;
            }
            const action =
              current.kind === 'species'
                ? store.deleteSpecies(current.id, verifiedPin)
                : store.deleteSighting(current.id, verifiedPin);
            void action.then((ok) => current.resolve(Boolean(ok)));
          }}
          onClose={() => {
            const current = pendingDelete;
            setPendingDelete(null);
            if (!current) return;
            if (current.kind === 'brigadista') {
              current.resolve({ ok: false, error: 'Eliminación cancelada.' });
              return;
            }
            current.resolve(false);
          }}
        />
        {/* Emergency Alert Modal (SOS with Forced High-Accuracy GPS) */}
        <EmergencyAlertModal
          open={emergencyModalOpen}
          currentUser={store.userSession}
          onClose={() => setEmergencyModalOpen(false)}
          onTrigger={store.triggerEmergencyAlert}
        />

        {/* Internal Notifications & Emergency Supervision Modal */}
        <NotificationsModal
          open={notificationsModalOpen}
          notifications={store.myNotifications}
          emergencyAlerts={store.emergencyAlerts}
          canSuperviseAlerts={puedeSupervisarAlertasCBLS(store.userSession)}
          onMarkAllRead={store.markMyNotificationsRead}
          onResolveAlert={store.resolveEmergencyAlert}
          onClose={() => setNotificationsModalOpen(false)}
        />
        {/* Brief Non-Intrusive Toast Confirmation & Catalog Access Notice */}
        {collectionToast && (
          <div
            role={collectionToast.tone === 'warning' ? 'alert' : 'status'}
            aria-live="polite"
            className="pointer-events-none fixed bottom-20 left-1/2 z-[60] max-w-[92vw] -translate-x-1/2 px-4"
          >
            <div
              className={`pointer-events-auto inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold shadow-xl backdrop-blur-md ${
                collectionToast.tone === 'warning'
                  ? 'border-amber-400/60 bg-amber-950/95 text-amber-100'
                  : 'border-emerald-400/60 bg-[#062418]/95 text-emerald-100'
              }`}
            >
              {collectionToast.tone === 'warning' ? (
                <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              )}
              <span>{collectionToast.message}</span>
            </div>
          </div>
        )}
      </div>
    </MotionConfig>
  );
}
