import React, { useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Camera,
  CheckCircle2,
  Compass,
  Edit3,
  FilePlus2,
  HelpCircle,
  History,
  LayoutGrid,
  MapPin,
  Microscope,
  Plus,
  Send,
  Share2,
  Shield,
  Sprout,
  Square,
  Star,
  Trash2,
  UserCheck,
  Users,
  Video,
  Volume2,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import pumaBackdrop from '../assets/images/puma_hero_backdrop_1794610659168.jpg';
import type {
  AppModuleId,
  BrigadistaProfile,
  ChangeLogEntry,
  SightingEntry,
  SpeciesRecord,
  UserSession,
} from '../types/cbls';
import {
  getHoldridgeZoneInfo,
  HOLDRIDGE_ZONES,
  playBioacousticPreview,
} from '../utils/ecology';
import {
  ALIADO_COMUNITARIO_LABEL,
  COORDINADOR_GENERAL_LABEL,
  esAdministradorCatalogoCBLS,
  esAvistamientoBorradorPendiente,
  esAvistamientoVerificado,
  formatBrigadaLabel,
  normalizeBrigadistaKey,
  obtenerPermisosUsuarioCBLS,
  puedeEliminarAvistamientosCBLS,
  resolveRolForObserver,
  ROLES_CBLS,
} from '../utils/brigadistas';
import { formatElevationAmplitude } from '../utils/fieldGuide';
import {
  esAvistamientoPorCompletarCBLS,
  obtenerEtiquetaBorradorCBLS,
  obtenerNombreAvistamientoCBLS,
} from '../utils/expressPhoto';
import { esAvistamientoDevueltoOPendienteSp } from '../utils/curationReasons';
import { CurationReturnBanner } from './CurationReturnBanner';
import {
  coincideFiltroTipoEvidenciaCBLS,
  esEvidenciaIndirectaCBLS,
  getTipoEvidenciaBadgeClass,
  normalizarTipoEvidenciaCBLS,
  TIPOS_EVIDENCIA_CBLS,
  type FiltroTipoEvidenciaCBLS,
} from '../utils/evidencia';
import {
  esHallazgoImportanteEnMapaCBLS,
  obtenerCoordenadasVisiblesCBLS,
  puedeDescartarBorradorPropioCBLS,
  puedeDestacarHallazgoEnMapaCBLS,
  puedeEditarAvistamientoCBLS,
  puedeEditarCoordenadasAvistamientoCBLS,
} from '../utils/locationPrivacy';
import type { SightingMediaInput } from '../hooks/useCblsStore';
import {
  countPendingSightingsForObserver,
  countVerifiedSightingsForObserver,
} from '../utils/ranks';
import { esEspeciePropiaCBLS } from '../utils/biogeographicRegion';
import {
  esEspecieRegistroRaroCBLS,
  RARE_SPECIES_BADGE,
  RARE_SPECIES_LABEL,
} from '../utils/rareSpeciesCatalog';
import { BrigadeChallengeCard, BrigadistaRankCard } from './BrigadistaBadges';
import {
  CameraTrapBrigadePanel,
  PortadaPeriodSummaryCard,
} from './CameraTrapAndPeriodPanels';
import { OfflineSpeciesCacheBar } from './EmergencyAndNotificationsUI';
import { Button, SpecimenImage, Surface } from './ui';
import {
  obtenerContadorPortadaEstrictoCBLS,
  puedeEmitirAlertaEmergenciaCBLS,
} from '../utils/platformCore';

interface DashboardModuleProps {
  species: SpeciesRecord[];
  sightings: SightingEntry[];
  brigadistas?: BrigadistaProfile[];
  changeLogs: ChangeLogEntry[];
  totalIndividuals: number;
  currentUser: UserSession | null;
  pendingBrigadistasCount?: number;
  pendingValidationCount?: number;
  viewMode: 'brigadista' | 'comunidad';
  onChangeViewMode: (mode: 'brigadista' | 'comunidad') => void;
  effectiveOffline: boolean;
  wsConnected: boolean;
  pendingSyncCount: number;
  checksum: string;
  pwaInstallSlot?: React.ReactNode;
  showTourBanner?: boolean;
  onDismissTourBanner?: () => void;
  onOpenQuickTour: () => void;
  onRequestUserSession: () => void;
  onNavigate: (module: AppModuleId) => void;
  onOpenSpeciesDetail: (speciesId: string) => void;
  onOpenNewSpecies: () => void;
  onQuickSighting: (speciesId?: string) => void;
  onOpenExpressSighting: (speciesId?: string) => void;
  onEditSighting: (sighting: SightingEntry) => void;
  onSendSightingAsIs?: (sighting: SightingEntry) => Promise<boolean> | void;
  onEditCoordinates?: (sighting: SightingEntry) => void;
  onDeleteSighting: (sightingId: string) => Promise<boolean> | void;
  onShareSighting: (sighting: SightingEntry, species: SpeciesRecord | null) => void;
  onAddSighting: (
    entry: Omit<SightingEntry, 'id' | 'occurrenceId' | 'synced' | 'createdAt'>,
    mediaInput?: SightingMediaInput,
  ) => Promise<void> | void;
  onValidateSighting?: (
    sightingId: string,
    input: {
      especieIdConfirmada?: string | null;
      notaCurador?: string;
      estatusMigratorio?: 'residente' | 'migratoria_boreal' | 'de_paso' | 'por_confirmar';
      ocultarUbicacion?: boolean;
      radioProteccionKm?: number;
      destacarEnMapa?: boolean;
    },
  ) => Promise<{ ok: boolean; error?: string }>;
  onToggleMapHighlight?: (
    sighting: SightingEntry,
    destacado: boolean,
  ) => Promise<{ ok: boolean; error?: string }>;
  onFocusSightingOnMap?: (sightingId: string) => void;
  unreadNotificationsCount?: number;
  onOpenNotifications?: () => void;
  onOpenEmergencyAlert?: () => void;
}

export const DashboardModule: React.FC<DashboardModuleProps> = ({
  species,
  sightings,
  brigadistas,
  changeLogs,
  totalIndividuals,
  currentUser,
  pendingBrigadistasCount = 0,
  pendingValidationCount = 0,
  viewMode,
  onChangeViewMode,
  effectiveOffline,
  wsConnected,
  pendingSyncCount,
  checksum,
  pwaInstallSlot,
  showTourBanner = false,
  onDismissTourBanner,
  onOpenQuickTour,
  onRequestUserSession,
  onNavigate,
  onOpenSpeciesDetail,
  onOpenNewSpecies,
  onQuickSighting,
  onOpenExpressSighting,
  onEditSighting,
  onSendSightingAsIs,
  onEditCoordinates,
  onDeleteSighting,
  onShareSighting,
  onAddSighting,
  onValidateSighting,
  onToggleMapHighlight,
  onFocusSightingOnMap,
  unreadNotificationsCount = 0,
  onOpenNotifications,
  onOpenEmergencyAlert,
}) => {
  const isCommunityMode = viewMode === 'comunidad';
  const permisos = React.useMemo(
    () => obtenerPermisosUsuarioCBLS(currentUser),
    [currentUser],
  );
  const canAddSpecies =
    esAdministradorCatalogoCBLS(currentUser) &&
    permisos.puedeAgregarEspecies &&
    !isCommunityMode;
  const canApproveUsers = permisos.puedeAprobarUsuarios && !isCommunityMode;
  const canValidateSightings =
    permisos.puedeValidarAvistamientos && !isCommunityMode;
  const canHighlightOnMap =
    !isCommunityMode && puedeDestacarHallazgoEnMapaCBLS(currentUser);
  const isCurrentUserAlly =
    Boolean(currentUser) &&
    (permisos.rol === ROLES_CBLS.ALIADO ||
      currentUser?.brigada === ALIADO_COMUNITARIO_LABEL);
  const portadaStrict = React.useMemo(
    () => obtenerContadorPortadaEstrictoCBLS(sightings),
    [sightings],
  );
  const elevationDisplay = formatElevationAmplitude(
    portadaStrict.registrosVerificados,
  );
  const verifiedIndividualsCount =
    portadaStrict.totalIndividuosVerificados ?? totalIndividuals;
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [stopAudioFn, setStopAudioFn] = useState<(() => void) | null>(null);
  const [activityTab, setActivityTab] = useState<'sightings' | 'history'>(
    'sightings',
  );
  const [selectedBrigadista, setSelectedBrigadista] = useState<string>('Todos');
  const [selectedEvidencia, setSelectedEvidencia] =
    useState<FiltroTipoEvidenciaCBLS>('todos');
  const [selectedWorkFilter, setSelectedWorkFilter] = useState<
    'todos' | 'borradores' | 'pendientes' | 'mios'
  >('todos');
  const [showAllSightings, setShowAllSightings] = useState<boolean>(false);
  const [sendingAsIsId, setSendingAsIsId] = useState<string | null>(null);
  const [togglingHighlightId, setTogglingHighlightId] = useState<string | null>(
    null,
  );

  const handleQuickSendAsIs = async (obs: SightingEntry) => {
    if (!onSendSightingAsIs || sendingAsIsId) return;
    setSendingAsIsId(obs.id);
    try {
      await onSendSightingAsIs(obs);
    } finally {
      setSendingAsIsId(null);
    }
  };

  const handleQuickToggleMapHighlight = async (obs: SightingEntry) => {
    if (!onToggleMapHighlight || togglingHighlightId) return;
    setTogglingHighlightId(obs.id);
    try {
      await onToggleMapHighlight(obs, !esHallazgoImportanteEnMapaCBLS(obs));
    } finally {
      setTogglingHighlightId(null);
    }
  };

  const featuredSpecies = React.useMemo(
    () =>
      species.find(
        (sp) => esEspeciePropiaCBLS(sp) && esEspecieRegistroRaroCBLS(sp),
      ) ??
      species.find((sp) => esEspecieRegistroRaroCBLS(sp)) ??
      species[0] ??
      null,
    [species],
  );
  const featuredIsRare = esEspecieRegistroRaroCBLS(featuredSpecies);

  const speciesMap = React.useMemo(
    () => new Map(species.map((s) => [s.id, s])),
    [species],
  );

  const currentUserKey = React.useMemo(
    () => normalizeBrigadistaKey(currentUser?.observerName || ''),
    [currentUser?.observerName],
  );

  const workFilterCounts = React.useMemo(() => {
    let borradores = 0;
    let localUnsentDrafts = 0;
    let pendientes = 0;
    let mios = 0;
    const myDrafts: SightingEntry[] = [];
    for (const s of sightings) {
      const sp = speciesMap.get(s.speciesId);
      const isLocalDraft = esAvistamientoBorradorPendiente(s);
      const isDraft = esAvistamientoPorCompletarCBLS(s, sp);
      if (isDraft) borradores += 1;
      if (isLocalDraft) localUnsentDrafts += 1;
      if (!esAvistamientoVerificado(s) && !isLocalDraft) pendientes += 1;
      const isMine = Boolean(
        currentUserKey && normalizeBrigadistaKey(s.observer || '') === currentUserKey,
      );
      if (isMine) {
        mios += 1;
        if (isDraft) myDrafts.push(s);
      }
    }
    myDrafts.sort(
      (a, b) =>
        (esAvistamientoBorradorPendiente(b) ? 1 : 0) -
        (esAvistamientoBorradorPendiente(a) ? 1 : 0),
    );
    return { borradores, localUnsentDrafts, pendientes, mios, myDrafts };
  }, [sightings, speciesMap, currentUserKey]);

  const evidenciaCounts = React.useMemo(() => {
    let direct = 0;
    let indirect = 0;
    const byType: Record<string, number> = {};
    for (const t of TIPOS_EVIDENCIA_CBLS) {
      byType[t] = 0;
    }
    for (const s of sightings) {
      const tipo = normalizarTipoEvidenciaCBLS(s.tipoEvidencia);
      byType[tipo] = (byType[tipo] ?? 0) + 1;
      if (esEvidenciaIndirectaCBLS(tipo)) {
        indirect += 1;
      } else {
        direct += 1;
      }
    }
    return { direct, indirect, byType };
  }, [sightings]);

  const brigadistaSummary = React.useMemo(() => {
    const map = new Map<string, { sightings: number; individuals: number }>();
    for (const s of sightings) {
      const name = (s.observer || 'Observador CBLS').trim();
      const prev = map.get(name) ?? { sightings: 0, individuals: 0 };
      map.set(name, {
        sightings: prev.sightings + 1,
        individuals: prev.individuals + s.individualCount,
      });
    }
    return Array.from(map.entries())
      .map(([name, stats]) => ({ name, ...stats }))
      .sort((a, b) => b.sightings - a.sightings);
  }, [sightings]);

  const filteredTeamSightings = React.useMemo(() => {
    return sightings.filter((s) => {
      if (selectedWorkFilter === 'borradores') {
        if (!esAvistamientoPorCompletarCBLS(s, speciesMap.get(s.speciesId))) {
          return false;
        }
      } else if (selectedWorkFilter === 'pendientes') {
        if (esAvistamientoVerificado(s) || esAvistamientoBorradorPendiente(s)) {
          return false;
        }
      } else if (selectedWorkFilter === 'mios') {
        if (
          !currentUserKey ||
          normalizeBrigadistaKey(s.observer || '') !== currentUserKey
        ) {
          return false;
        }
      }
      if (
        selectedBrigadista !== 'Todos' &&
        (s.observer || 'Observador CBLS').trim() !== selectedBrigadista
      ) {
        return false;
      }
      if (!coincideFiltroTipoEvidenciaCBLS(s, selectedEvidencia)) {
        return false;
      }
      return true;
    });
  }, [
    sightings,
    selectedWorkFilter,
    speciesMap,
    currentUserKey,
    selectedBrigadista,
    selectedEvidencia,
  ]);

  const visibleTeamSightings = showAllSightings
    ? filteredTeamSightings
    : filteredTeamSightings.slice(0, 8);

  const faunaCount = species.filter(
    (s) => s.taxon !== 'Plantas' && s.taxon !== 'Hongos',
  ).length;
  const floraCount = species.filter((s) => s.taxon === 'Plantas').length;
  const fungiCount = species.filter((s) => s.taxon === 'Hongos').length;
  const threatenedCount = species.filter((s) =>
    ['CR', 'EN', 'VU'].includes(s.iucn),
  ).length;

  const handleToggleAudio = (sp: SpeciesRecord) => {
    if (playingId === sp.id && stopAudioFn) {
      stopAudioFn();
      setPlayingId(null);
      setStopAudioFn(null);
      return;
    }
    if (stopAudioFn) stopAudioFn();
    setPlayingId(sp.id);

    if (sp.bioacoustics.audioUrl) {
      const audio = new Audio(sp.bioacoustics.audioUrl);
      audio.play().catch(() => {
        const stop = playBioacousticPreview(
          sp.bioacoustics.pulsePattern ?? 'pulse',
          sp.bioacoustics.dominantFreqKhz ?? 2.35,
          () => {
            setPlayingId(null);
            setStopAudioFn(null);
          },
        );
        setStopAudioFn(() => stop);
      });
      const stop = () => {
        audio.pause();
        audio.currentTime = 0;
      };
      setStopAudioFn(() => stop);
      audio.onended = () => {
        setPlayingId(null);
        setStopAudioFn(null);
      };
      return;
    }

    const stop = playBioacousticPreview(
      sp.bioacoustics.pulsePattern ?? 'pulse',
      sp.bioacoustics.dominantFreqKhz ?? 2.35,
      () => {
        setPlayingId(null);
        setStopAudioFn(null);
      },
    );
    setStopAudioFn(() => stop);
  };

  return (
    <div className="space-y-8 pb-6">
      {/* Hero & Core Dashboard Stage with Prominent Puma Face Backdrop */}
      <section className="relative overflow-hidden border-b border-white/10 bg-[#040706]">
        {/* Background Puma Face Image — higher clarity & less green tint on Portada */}
        <div className="pointer-events-none absolute inset-0 select-none overflow-hidden">
          <img
            src={pumaBackdrop}
            alt=""
            aria-hidden="true"
            className="h-full w-full object-cover object-[center_32%] opacity-90 brightness-110 contrast-110 saturate-[0.72]"
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(4,7,6,0.06)_0%,rgba(4,7,6,0.48)_72%,rgba(3,10,7,0.88)_100%)]" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#040807]/65 via-transparent to-[#030F0A]" />
        </div>

        <div className="relative z-10 mx-auto max-w-6xl space-y-6 px-4 pb-8 pt-5 sm:px-6 sm:pt-7">
          {/* Institutional Header Row + Official CBLS Logo on Portada */}
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
            <div className="min-w-0 flex-1 space-y-4">
              <div className="space-y-1">
                <p className="font-mono text-[11px] font-semibold tracking-widest text-[#A7E8C3]">
                  REPÚBLICA DE COSTA RICA
                </p>
                <p className="text-xs text-foreground/90 sm:text-sm">
                  Sistema de Bitácora de Campo &amp; Taxonomía |{' '}
                  <span className="font-semibold text-[#B8EBD0]">
                    Corredor Biológico Los Santos
                  </span>
                </p>
              </div>

              {/* Compact Status, Role Switch & Tour Action Controls */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onRequestUserSession}
                  title="Abrir Mi Perfil de Brigadista"
                  className="inline-flex min-h-10 items-center gap-2 rounded-full border border-emerald-400/20 bg-[#071711]/85 px-3.5 py-1.5 text-left backdrop-blur-sm transition-colors hover:border-[#A7E8C3]/50"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-[#B8EBD0]">
                    <UserCheck className="h-3.5 w-3.5" />
                  </span>
                  <span className="leading-tight">
                    <span className="block font-mono text-[9px] uppercase tracking-wider text-white/65">
                      {currentUser
                        ? formatBrigadaLabel(currentUser.brigada)
                        : 'Observador activo'}
                    </span>
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <span>
                        {currentUser?.observerName || 'Identificarme'}
                        {!isCommunityMode && permisos.rol === ROLES_CBLS.ADMIN
                          ? ' · Admin'
                          : !isCommunityMode &&
                              permisos.rol === ROLES_CBLS.COORDINADOR &&
                              currentUser?.brigada !== COORDINADOR_GENERAL_LABEL
                            ? ' · Coordinador'
                            : !isCommunityMode &&
                                permisos.rol === ROLES_CBLS.DELEGADO_SECTOR
                              ? ' · Delegado'
                              : !isCommunityMode &&
                                  permisos.rol === ROLES_CBLS.CURADOR
                                ? ' · Curador'
                                : ''}
                      </span>
                      {canApproveUsers && pendingBrigadistasCount > 0 && (
                        <span
                          title={`${pendingBrigadistasCount} solicitud(es) pendiente(s) de aprobación`}
                          className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400/25 px-1 font-mono text-[10px] font-bold text-amber-200 ring-1 ring-amber-400/50"
                        >
                          {pendingBrigadistasCount}
                        </span>
                      )}
                    </span>
                  </span>
                </button>

                {/* Discrete Role Switch: Brigadista vs Comunidad / Explorar */}
                <div
                  role="group"
                  aria-label="Modo de vista"
                  className="inline-flex min-h-10 items-center rounded-full border border-emerald-400/20 bg-[#071711]/85 p-1 backdrop-blur-sm"
                >
                  <button
                    type="button"
                    onClick={() => onChangeViewMode('brigadista')}
                    className={`rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                      !isCommunityMode
                        ? 'bg-emerald-500/25 text-white'
                        : 'text-emerald-200/75 hover:text-white'
                    }`}
                  >
                    Brigadista
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeViewMode('comunidad')}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                      isCommunityMode
                        ? 'bg-emerald-500/25 text-white'
                        : 'text-emerald-200/75 hover:text-white'
                    }`}
                  >
                    <Users className="h-3 w-3" />
                    Comunidad
                  </button>
                </div>

                {!isCommunityMode && (
                  <button
                    type="button"
                    onClick={() => onNavigate('respaldo')}
                    className="inline-flex min-h-10 items-center gap-2 rounded-full border border-emerald-400/20 bg-[#071711]/85 px-3.5 py-1.5 text-xs font-medium text-[#B8EBD0] backdrop-blur-sm transition-colors hover:border-[#A7E8C3]/50"
                  >
                    {effectiveOffline ? (
                      <WifiOff className="h-3.5 w-3.5 text-coral" />
                    ) : (
                      <Wifi className="h-3.5 w-3.5 text-[#A7E8C3]" />
                    )}
                    <span>
                      {effectiveOffline
                        ? 'Offline autónomo'
                        : pendingSyncCount > 0
                          ? `${pendingSyncCount} en cola`
                          : wsConnected
                            ? 'En vivo · Sincronizado'
                            : 'Enlazando…'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenQuickTour}
                  title="Cómo usar en 30 segundos"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-emerald-400/25 bg-[#071711]/85 px-3.5 py-1.5 text-xs font-medium text-emerald-100 backdrop-blur-sm transition-colors hover:border-emerald-300/60 hover:text-white"
                >
                  <HelpCircle className="h-3.5 w-3.5 text-emerald-300" />
                  Guía rápida
                </button>

                {pwaInstallSlot}
              </div>

              {/* Hero Title, CBLS Scope Description & Primary Field Capture CTAs */}
              <div className="max-w-2xl space-y-3 pt-1">
                <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#C7F2DA] drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)] sm:text-6xl">
                  Bitácora CBLS
                </h1>
                <p className="text-sm leading-relaxed text-foreground/95 drop-shadow-[0_1px_8px_rgba(0,0,0,0.9)] sm:text-base">
                  Plataforma de campo para el inventario biológico en el{' '}
                  <strong className="font-semibold text-white">
                    Corredor Biológico Los Santos
                  </strong>
                  .
                  <br />
                  Gradiente altitudinal (800 – 3 500 m s.n.m.) y monitoreo de{' '}
                  <span className="italic text-[#B8EBD0]">Puma concolor</span>,
                  flora y fauna en Talamanca.
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenExpressSighting()}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-emerald-300/60 bg-emerald-500 px-4 py-2 text-xs font-bold text-[#04140D] shadow-lg shadow-emerald-950/60 transition hover:bg-emerald-400 sm:text-sm"
                  >
                    <Zap className="h-4 w-4" />
                    Captura Express (15 s)
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickSighting()}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-emerald-400/35 bg-[#091a14]/90 px-4 py-2 text-xs font-semibold text-emerald-100 backdrop-blur-sm transition hover:border-emerald-300/70 hover:bg-[#0d241c] sm:text-sm"
                  >
                    <Plus className="h-4 w-4 text-emerald-300" />
                    + Avistamiento completo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById('camara-trampa-cbls');
                      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-emerald-500/30 bg-[#071711]/90 px-4 py-2 text-xs font-semibold text-emerald-100 backdrop-blur-sm transition hover:border-emerald-300/60 hover:bg-[#0d241c] sm:text-sm"
                  >
                    <Camera className="h-4 w-4 text-emerald-300" />
                    Cámara trampa
                  </button>
                </div>
              </div>
            </div>

            {/* Official Corredor Biológico Los Santos Logo — Harmonious Dark Emerald Frame */}
            <div className="shrink-0 self-start lg:self-center">
              <div className="rounded-2xl border border-emerald-400/25 bg-[#071711]/90 p-2.5 shadow-[0_12px_36px_rgba(0,0,0,0.65)] backdrop-blur-md sm:p-3">
                <div className="overflow-hidden rounded-xl bg-[#e9f5ee]/95 p-1.5 ring-1 ring-emerald-500/25">
                  <img
                    src="/assets/aistudio/WhatsApp_Image_2026-11-12_at_10.43.47_e0604207.jpeg"
                    alt="Logotipo del Corredor Biológico Los Santos"
                    className="h-24 w-auto object-contain mix-blend-multiply sm:h-28 lg:h-32"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Unified 3-Column Translucent Stat Strip with Safe Formatting */}
          <div className="grid grid-cols-1 divide-y divide-white/12 overflow-hidden rounded-xl border border-white/15 bg-[#050A08]/58 backdrop-blur-[2px] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="flex flex-col items-center justify-center px-4 py-6 text-center">
              <span className="font-mono text-[11px] font-medium uppercase tracking-widest text-white/75">
                Especies
              </span>
              <span className="mt-2 font-display text-4xl font-bold tabular-nums text-white drop-shadow sm:text-[2.75rem]">
                {species.length.toLocaleString('es-CR')}
              </span>
              <span className="mt-1.5 text-[11px] text-white/75">
                {faunaCount} fauna · {floraCount} flora · {fungiCount} hongos ·{' '}
                <span className="text-coral">{threatenedCount} UICN</span>
              </span>
            </div>

            <div className="flex flex-col items-center justify-center px-4 py-6 text-center">
              <span className="font-mono text-[11px] font-medium uppercase tracking-widest text-[#B8EBD0]">
                Avistamientos Oficiales
              </span>
              <span className="mt-2 font-display text-4xl font-bold tabular-nums text-white drop-shadow sm:text-[2.75rem]">
                {portadaStrict.totalVerificadosPortada.toLocaleString('es-CR')}
              </span>
              <span className="mt-1.5 text-[11px] text-white/75">
                {portadaStrict.totalPendientesInformativo > 0 ? (
                  <>
                    Verificados ·{' '}
                    <span className="text-amber-200">
                      {portadaStrict.totalPendientesInformativo} pendiente
                      {portadaStrict.totalPendientesInformativo === 1 ? '' : 's'} sin sumar
                    </span>
                  </>
                ) : portadaStrict.totalVerificadosPortada === 0 ? (
                  `Sin verificados aún · ${HOLDRIDGE_ZONES.length} zonas Holdridge`
                ) : (
                  `Verificados · Altitud: ${elevationDisplay.compactText}`
                )}
              </span>
            </div>

            <div className="flex flex-col items-center justify-center px-4 py-6 text-center">
              <span className="font-mono text-[11px] font-medium uppercase tracking-widest text-white/75">
                Individuos Verificados
              </span>
              <span className="mt-2 font-display text-4xl font-bold tabular-nums text-white drop-shadow sm:text-[2.75rem]">
                {verifiedIndividualsCount.toLocaleString('es-CR')}
              </span>
              <span className="mt-1.5 text-[11px] text-white/75">
                {portadaStrict.totalIndividuosPendientes > 0 ? (
                  <>
                    Oficiales ·{' '}
                    <span className="text-amber-200">
                      {portadaStrict.totalIndividuosPendientes} en revisión sin sumar
                    </span>
                  </>
                ) : verifiedIndividualsCount === 0 ? (
                  'Sin especímenes verificados aún'
                ) : verifiedIndividualsCount === 1 ? (
                  '1 espécimen verificado en sitio'
                ) : (
                  'especímenes verificados en sitio'
                )}
              </span>
            </div>
          </div>

          {/* Horizontal Featured Species Card (or Empty State from 0) */}
          {featuredSpecies ? (
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-white/15 bg-[#050A08]/68 px-5 py-4 backdrop-blur-sm md:flex-row md:items-center">
              <div className="flex min-w-0 items-center gap-4">
                <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-white/20 bg-[#0A1410]">
                  <SpecimenImage
                    src={featuredSpecies.photoUrl}
                    alt={`${featuredSpecies.commonName} (${featuredSpecies.scientificName})`}
                    scientificName={featuredSpecies.scientificName}
                    title={featuredSpecies.commonName}
                    subtitle={`${featuredSpecies.catalogCode} · ${featuredSpecies.photoTag}`}
                    showZoomHint={false}
                    className="h-full w-full"
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-base font-bold text-white sm:text-lg">
                      <span className="italic text-[#B8EBD0]">
                        {featuredSpecies.scientificName}
                      </span>{' '}
                      <span className="text-white/40">|</span>{' '}
                      <span>{featuredSpecies.commonName}</span>
                    </p>
                    {featuredIsRare && (
                      <span
                        title={RARE_SPECIES_LABEL}
                        className="inline-flex shrink-0 items-center rounded border border-violet-400/60 bg-violet-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-violet-200"
                      >
                        {RARE_SPECIES_BADGE}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenSpeciesDetail(featuredSpecies.id)}
                      className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-[#A7E8C3]/30 bg-[#123326]/90 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#194735]"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#B8EBD0]" />
                      Abrir Ficha Científica
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickSighting(featuredSpecies.id)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#09120F]/90 px-3 py-1.5 text-xs font-medium text-[#B8EBD0] transition-colors hover:border-[#A7E8C3]/45"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Avistamiento
                    </button>
                    {(featuredSpecies.bioacoustics.hasCall ||
                      featuredSpecies.bioacoustics.audioUrl) && (
                      <button
                        type="button"
                        onClick={() => handleToggleAudio(featuredSpecies)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#09120F]/90 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:border-[#A7E8C3]/45"
                      >
                        {playingId === featuredSpecies.id ? (
                          <>
                            <Square className="h-3 w-3 text-coral" />
                            Detener
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3.5 w-3.5 text-[#B8EBD0]" />
                            Canto
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-between gap-3 md:flex-col md:items-end">
                <span className="rounded-full border border-white/15 bg-[#08120F]/90 px-3.5 py-1.5 font-mono text-xs text-white/80">
                  CAT. {featuredSpecies.catalogCode}
                </span>
                <span className="font-mono text-[11px] text-[#B8EBD0]">
                  Muestra · UICN {featuredSpecies.iucn}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-white/15 bg-[#050A08]/68 px-5 py-4 backdrop-blur-sm md:flex-row md:items-center">
              <div className="flex min-w-0 items-center gap-4">
                <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-[#0C1D16] text-[#B8EBD0]">
                  <FilePlus2 className="h-6 w-6" />
                </div>
                <div className="min-w-0 space-y-2">
                  <p className="text-base font-bold text-white sm:text-lg">
                    <span className="italic text-[#B8EBD0]">
                      Inventario desde 0
                    </span>{' '}
                    <span className="text-white/40">|</span>{' '}
                    <span>
                      {canAddSpecies
                        ? 'Comienza tu catálogo de campo'
                        : 'Esperando fichas del administrador del catálogo'}
                    </span>
                  </p>
                  {canAddSpecies ? (
                    <button
                      type="button"
                      data-accion="agregar-especie"
                      onClick={onOpenNewSpecies}
                      className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-[#A7E8C3]/30 bg-[#123326]/90 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#194735]"
                    >
                      <FilePlus2 className="h-3.5 w-3.5 text-[#B8EBD0]" />
                      Agregar Primera Especie (URL y Ficha)
                    </button>
                  ) : (
                    <p className="text-xs text-white/75">
                      Las fichas agregadas por el Administrador del catálogo (Prof. Jorge Carvajal Vanegas) aparecerán aquí automáticamente en tiempo real.
                    </p>
                  )}
                </div>
              </div>

              <span className="self-start rounded-full border border-white/15 bg-[#08120F]/90 px-3.5 py-1.5 font-mono text-xs text-white/75 md:self-center">
                CAT. CBLS-0000
              </span>
            </div>
          )}

          {/* 4-Card Quick Action Grid — softened green tint so puma shows through */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => onNavigate('mapa')}
              className="flex items-center gap-3.5 rounded-xl border border-white/15 bg-[#060C0A]/72 px-4 py-4 text-left backdrop-blur-sm transition-colors hover:border-white/35"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-[#0E1814] text-white/80">
                <Compass className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-white">
                  Mapa SIG
                </span>
                <span className="block truncate text-xs text-white/70">
                  Satélite, calles y GPS exacto
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={
                canAddSpecies
                  ? onOpenNewSpecies
                  : () => onNavigate('fichas')
              }
              className="flex items-center gap-3.5 rounded-xl border border-[#A7E8C3]/25 bg-[#0A2017]/74 px-4 py-4 text-left backdrop-blur-sm transition-colors hover:border-[#A7E8C3]/50 hover:bg-[#0E2B1F]/85"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#A7E8C3]/25 bg-[#123326] text-[#B8EBD0]">
                <FilePlus2 className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-white">
                  {canAddSpecies ? '+ Agregar Especie' : 'Fichas Técnicas'}
                </span>
                <span className="block truncate text-xs text-white/70">
                  {canAddSpecies
                    ? 'Nueva ficha en lista'
                    : 'Observar especies fijadas'}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('coleccion')}
              className="flex items-center gap-3.5 rounded-xl border border-white/15 bg-[#060C0A]/72 px-4 py-4 text-left backdrop-blur-sm transition-colors hover:border-white/35"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-[#0E1814] text-white/80">
                <LayoutGrid className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-white">
                  Colección
                </span>
                <span className="block truncate text-xs text-white/70">
                  {species.length} especies catalogadas
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('estadistica')}
              className="flex items-center gap-3.5 rounded-xl border border-[#A7E8C3]/25 bg-[#0A2017]/74 px-4 py-4 text-left backdrop-blur-sm transition-colors hover:border-[#A7E8C3]/50 hover:bg-[#0E2B1F]/85"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#A7E8C3]/25 bg-[#123326] text-[#B8EBD0]">
                <BarChart3 className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-white">
                  Estadística
                </span>
                <span className="block truncate text-xs text-white/70">
                  Conteos e índices Darwin Core
                </span>
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Lower Workspace: First-Visit Tour Hint + Brigade Challenge + Active Brigadista Rank + Recent Sightings */}
      <div className="mx-auto max-w-6xl space-y-5 px-4 sm:px-6">
        {showTourBanner && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-[#0b1f18] px-4 py-3 text-emerald-50">
            <div className="flex items-center gap-2.5 min-w-0">
              <HelpCircle className="h-4 w-4 shrink-0 text-emerald-300" />
              <p className="text-xs text-emerald-100">
                <strong className="font-semibold text-white">¿Primera vez en Bitácora CBLS?</strong>{' '}
                Conoce cómo buscar especies, usar Captura Express y subir de rango en 30 segundos.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenQuickTour}
                className="min-h-8 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-3 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/30"
              >
                Ver guía (3 pasos)
              </button>
              {onDismissTourBanner && (
                <button
                  type="button"
                  onClick={onDismissTourBanner}
                  aria-label="Ocultar aviso de guía rápida"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-emerald-300/75 hover:bg-emerald-900/50 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {canValidateSightings && (
          <div
            data-seccion="curaduria-avistamientos"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-[#091e16] px-4 py-3 text-emerald-50"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
                <Microscope className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-bold text-white sm:text-sm">
                    Curaduría Taxonómica CBLS
                  </p>
                  {pendingValidationCount > 0 ? (
                    <span className="rounded-full border border-amber-400/45 bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                      {pendingValidationCount} pendiente{pendingValidationCount === 1 ? '' : 's'}
                    </span>
                  ) : (
                    <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-200">
                      Al día ✓
                    </span>
                  )}
                </div>
                <p className="text-xs text-emerald-200/80">
                  Valida especies observadas en campo para elevarlas a Grado Científico.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('curaduria')}
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3.5 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/30"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
              Abrir Curaduría
            </button>
          </div>
        )}

        <PortadaPeriodSummaryCard
          sightings={sightings}
          brigadistas={brigadistas}
        />

        <BrigadeChallengeCard
          sightings={sightings}
          brigadistas={brigadistas}
          currentUserBrigada={currentUser?.brigada}
          onQuickExpress={() => onOpenExpressSighting()}
        />

        {isCurrentUserAlly && currentUser ? (
          <div className="flex flex-col gap-3 rounded-2xl border border-teal-500/35 bg-[#091a14] p-4 text-emerald-50 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-teal-400/45 bg-teal-500/15 text-teal-300">
                <Sprout className="h-7 w-7" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-teal-300">
                    Perfil Aliado Comunitario
                  </span>
                  <span className="text-[11px] font-medium text-teal-200/80">
                    · {ALIADO_COMUNITARIO_LABEL}
                  </span>
                </div>
                <h4 className="mt-0.5 truncate text-base font-bold text-white">
                  {currentUser.observerName}
                </h4>
                <p className="mt-0.5 text-xs text-emerald-200/80">
                  Tus avistamientos suman a la ciencia ciudadana del corredor una vez verificados por curaduría (sin participar en el escalafón oficial de brigadistas).
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-start gap-0.5 self-start text-right sm:items-end sm:self-center">
              <span className="font-mono text-sm font-bold tabular-nums text-teal-200">
                {countVerifiedSightingsForObserver(sightings, currentUser.observerName)}{' '}
                {countVerifiedSightingsForObserver(sightings, currentUser.observerName) === 1
                  ? 'aporte verificado'
                  : 'aportes verificados'}
              </span>
              {countPendingSightingsForObserver(sightings, currentUser.observerName) > 0 && (
                <span className="font-mono text-[11px] tabular-nums text-amber-200/85">
                  {countPendingSightingsForObserver(sightings, currentUser.observerName)}{' '}
                  pendiente
                  {countPendingSightingsForObserver(sightings, currentUser.observerName) === 1
                    ? ''
                    : 's'}{' '}
                  sin sumar
                </span>
              )}
            </div>
          </div>
        ) : (
          <BrigadistaRankCard
            memberName={currentUser?.observerName || 'Brigadista CBLS'}
            memberBrigada={currentUser ? currentUser.brigada || 'Tarrazú' : undefined}
            totalSightings={
              currentUser
                ? countVerifiedSightingsForObserver(sightings, currentUser.observerName)
                : 0
            }
            pendingSightings={
              currentUser
                ? countPendingSightingsForObserver(sightings, currentUser.observerName)
                : 0
            }
            isCurrentUser
            showSignInPrompt={!currentUser}
            onRequestSignIn={onRequestUserSession}
          />
        )}

        {/* Sección dedicada de Cámara Trampa organizada por Brigada (Tarrazú / Dota / León Cortés) */}
        <CameraTrapBrigadePanel
          species={species}
          sightings={sightings}
          brigadistas={brigadistas}
          currentUser={currentUser}
          communityMode={isCommunityMode}
          onRequestUserSession={onRequestUserSession}
          onOpenSpeciesDetail={onOpenSpeciesDetail}
          onAddSighting={onAddSighting}
          onValidateSighting={onValidateSighting}
        />

        {/* Seguridad en campo (SOS), Notificaciones y Paquete Offline de 370 especies */}
        <div className="space-y-3">
          {currentUser && (onOpenEmergencyAlert || onOpenNotifications) && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-emerald-800/70 bg-[#091a14] px-4 py-3 text-emerald-50">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">
                  Seguridad en montaña y avisos internos
                </p>
                <p className="text-[11px] text-emerald-300/75">
                  Recibe confirmaciones de curaduría y emite tu ubicación GPS exacta en caso de emergencia.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onOpenNotifications && (
                  <button
                    type="button"
                    onClick={onOpenNotifications}
                    className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-500/40 bg-[#071711] px-3 text-xs font-semibold text-emerald-100 transition hover:border-emerald-400"
                  >
                    <span>Notificaciones</span>
                    {unreadNotificationsCount > 0 && (
                      <span className="font-mono text-amber-300">
                        ({unreadNotificationsCount})
                      </span>
                    )}
                  </button>
                )}
                {onOpenEmergencyAlert && puedeEmitirAlertaEmergenciaCBLS(currentUser) && (
                  <button
                    type="button"
                    onClick={onOpenEmergencyAlert}
                    className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-coral/60 bg-coral/15 px-3 text-xs font-bold text-coral transition hover:bg-coral/25"
                  >
                    Alerta de Emergencia (SOS)
                  </button>
                )}
              </div>
            </div>
          )}

          <OfflineSpeciesCacheBar species={species} />
        </div>

        <Surface className="divide-y divide-border overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 p-5">
            <div>
              <h2 className="text-lg font-semibold text-foreground">
                Avistamientos Consolidados del Equipo
              </h2>
              <p className="text-xs text-muted">
                Registros centralizados de todos los brigadistas ·{' '}
                <span className="font-mono text-secondary">
                  {brigadistaSummary.length} brigadista(s) · {sightings.filter((s) => s.synced).length}/{sightings.length} sincronizados
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activityTab === 'sightings' && sightings.length > 0 && (
                <select
                  aria-label="Filtrar por tipo de evidencia"
                  value={selectedEvidencia}
                  onChange={(e) =>
                    setSelectedEvidencia(
                      e.target.value as FiltroTipoEvidenciaCBLS,
                    )
                  }
                  className="min-h-9 rounded-control border border-border bg-input px-2.5 text-xs text-foreground"
                >
                  <option value="todos">
                    Evidencia: Todas ({sightings.length})
                  </option>
                  <option value="Avistamiento directo">
                    Directos ({evidenciaCounts.direct})
                  </option>
                  <option value="indirectos">
                    Rastros / Indirectos ({evidenciaCounts.indirect})
                  </option>
                  {TIPOS_EVIDENCIA_CBLS.slice(1).map((tipo) => (
                    <option key={tipo} value={tipo}>
                      {tipo} ({evidenciaCounts.byType[tipo] ?? 0})
                    </option>
                  ))}
                </select>
              )}

              {activityTab === 'sightings' && brigadistaSummary.length > 0 && (
                <select
                  aria-label="Filtrar por brigadista"
                  value={selectedBrigadista}
                  onChange={(e) => setSelectedBrigadista(e.target.value)}
                  className="min-h-9 rounded-control border border-border bg-input px-2.5 text-xs text-foreground"
                >
                  <option value="Todos">
                    Todos los brigadistas ({sightings.length})
                  </option>
                  {brigadistaSummary.map((b) => (
                    <option key={b.name} value={b.name}>
                      {b.name} ({b.sightings} avist. · {b.individuals} ind.)
                    </option>
                  ))}
                </select>
              )}

              <div
                className="flex items-center gap-2"
                role="tablist"
                aria-label="Vista de actividad"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activityTab === 'sightings'}
                  onClick={() => setActivityTab('sightings')}
                  className={`min-h-9 rounded-control border px-3 text-xs font-medium transition-colors ${
                    activityTab === 'sightings'
                      ? 'border-primary bg-primary font-semibold text-primary-foreground'
                      : 'border-border bg-input text-muted hover:text-foreground'
                  }`}
                >
                  Equipo ({sightings.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activityTab === 'history'}
                  onClick={() => setActivityTab('history')}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-control border px-3 text-xs font-medium transition-colors ${
                    activityTab === 'history'
                      ? 'border-primary bg-primary font-semibold text-primary-foreground'
                      : 'border-border bg-input text-muted hover:text-foreground'
                  }`}
                >
                  <History className="h-3.5 w-3.5" />
                  Historial ({changeLogs.length})
                </button>
              </div>
            </div>
          </div>

          {activityTab === 'sightings' && (
            <div className="space-y-2.5 bg-[#04140D] px-5 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    {
                      id: 'todos' as const,
                      label: `Todos (${sightings.length})`,
                      highlight: false,
                    },
                    {
                      id: 'borradores' as const,
                      label: `Borradores / Por completar (${workFilterCounts.borradores})`,
                      highlight: workFilterCounts.borradores > 0,
                    },
                    {
                      id: 'pendientes' as const,
                      label: `Pendientes de curaduría (${workFilterCounts.pendientes})`,
                      highlight: false,
                    },
                    ...(currentUser
                      ? [
                          {
                            id: 'mios' as const,
                            label: `Mis registros (${workFilterCounts.mios})`,
                            highlight: false,
                          },
                        ]
                      : []),
                  ] as const
                ).map((item) => {
                  const active = selectedWorkFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setSelectedWorkFilter(item.id);
                        setShowAllSightings(item.id !== 'todos');
                      }}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        active
                          ? item.id === 'borradores'
                            ? 'border-amber-400 bg-amber-500/20 font-semibold text-amber-100'
                            : 'border-primary bg-primary/20 font-semibold text-primary'
                          : item.highlight
                            ? 'border-amber-400/45 bg-amber-500/10 text-amber-200 hover:border-amber-400/80'
                            : 'border-border bg-surface text-foreground/85 hover:border-primary/40'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {!isCommunityMode && workFilterCounts.myDrafts.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-950/25 px-3 py-2 text-xs text-amber-100">
                  <div className="flex items-center gap-2 min-w-0">
                    <Zap className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                    <span className="leading-snug">
                      Tienes <strong>{workFilterCounts.myDrafts.length}</strong>{' '}
                      {workFilterCounts.myDrafts.length === 1
                        ? 'borrador local o entrada rápida'
                        : 'borradores locales o entradas rápidas'}{' '}
                      para revisar, editar y enviar a Curaduría desde casa.
                    </span>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onEditSighting(workFilterCounts.myDrafts[0])}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-400/60 bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/30"
                    >
                      <Edit3 className="h-3 w-3" />
                      {esAvistamientoBorradorPendiente(workFilterCounts.myDrafts[0])
                        ? 'Revisar y enviar'
                        : 'Completar última'}
                    </button>
                    {onSendSightingAsIs &&
                      !esAvistamientoVerificado(workFilterCounts.myDrafts[0]) && (
                        <button
                          type="button"
                          disabled={sendingAsIsId === workFilterCounts.myDrafts[0].id}
                          onClick={() =>
                            void handleQuickSendAsIs(workFilterCounts.myDrafts[0])
                          }
                          title="Enviar este registro tal como está, sin completar campos adicionales"
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/55 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-60"
                        >
                          <Send className="h-3 w-3" />
                          {sendingAsIsId === workFilterCounts.myDrafts[0].id
                            ? 'Enviando…'
                            : 'Enviar así'}
                        </button>
                      )}
                    {selectedWorkFilter !== 'borradores' && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedWorkFilter('borradores');
                          setSelectedBrigadista('Todos');
                          setShowAllSightings(true);
                        }}
                        className="rounded-lg border border-amber-400/35 bg-transparent px-2 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-500/15"
                      >
                        Ver todas
                      </button>
                    )}
                  </div>
                </div>
              )}

              {brigadistaSummary.length > 1 && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    Brigadistas:
                  </span>
                  {brigadistaSummary.map((b) => {
                    const active = selectedBrigadista === b.name;
                    return (
                      <button
                        key={b.name}
                        type="button"
                        onClick={() =>
                          setSelectedBrigadista((prev) => (prev === b.name ? 'Todos' : b.name))
                        }
                        className={`rounded-md border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                          active
                            ? 'border-primary bg-primary/20 text-primary'
                            : 'border-border bg-surface text-foreground/85 hover:border-primary/40'
                        }`}
                      >
                        {b.name}: {b.sightings}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="divide-y divide-border">
            {activityTab === 'sightings' ? (
              filteredTeamSightings.length === 0 ? (
                <div className="space-y-2 p-6 text-center text-xs text-muted">
                  <p>
                    {sightings.length === 0
                      ? 'No hay avistamientos registrados todavía. Usa el botón + en la barra inferior o selecciona un punto exacto en el Mapa SIG.'
                      : 'No hay registros que coincidan con el filtro seleccionado.'}
                  </p>
                  {sightings.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedWorkFilter('todos');
                        setSelectedBrigadista('Todos');
                        setSelectedEvidencia('todos');
                      }}
                      className="rounded-control border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-medium text-primary hover:bg-primary/20"
                    >
                      Mostrar todos los avistamientos
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {visibleTeamSightings.map((obs) => {
                    const rawSp = speciesMap.get(obs.speciesId);
                    const { commonName, scientificName, isPorIdentificar } =
                      obtenerNombreAvistamientoCBLS(obs, rawSp);
                    const sp = isPorIdentificar ? undefined : rawSp;
                    const isVerified = esAvistamientoVerificado(obs);
                    const isLocalDraft = esAvistamientoBorradorPendiente(obs);
                    const draftBadgeLabel = obtenerEtiquetaBorradorCBLS(obs, rawSp);
                    const isDraftEntry = esAvistamientoPorCompletarCBLS(obs, rawSp);
                    const obsRol =
                      obs.rolObservador ??
                      resolveRolForObserver(obs.observer, brigadistas);
                    const isAllyObs =
                      obsRol === ROLES_CBLS.ALIADO ||
                      obs.brigadaUsuario === ALIADO_COMUNITARIO_LABEL;
                    const vis = obtenerCoordenadasVisiblesCBLS(
                      obs,
                      currentUser,
                      isCommunityMode,
                    );
                    const canEditCoords =
                      !isCommunityMode &&
                      Boolean(onEditCoordinates) &&
                      puedeEditarCoordenadasAvistamientoCBLS(currentUser, obs);
                    const canEditSighting =
                      !isCommunityMode &&
                      puedeEditarAvistamientoCBLS(currentUser, obs);
                    const isMapImportant = esHallazgoImportanteEnMapaCBLS(obs);
                    const canDiscardOwnDraft =
                      !isCommunityMode &&
                      isLocalDraft &&
                      puedeDescartarBorradorPropioCBLS(currentUser, obs);
                    const canAdminDeleteObs =
                      !isCommunityMode &&
                      puedeEliminarAvistamientosCBLS(currentUser);
                    const isReturnedOrPendingSp =
                      esAvistamientoDevueltoOPendienteSp(obs);
                    return (
                      <div
                        key={obs.id}
                        className="flex w-full flex-col gap-2.5 px-5 py-3.5 transition-colors hover:bg-foreground/5"
                      >
                        <div className="flex w-full items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => sp && onOpenSpeciesDetail(sp.id)}
                          className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-primary"
                        >
                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="max-w-[210px] truncate font-semibold text-primary">
                              {isAllyObs ? 'Aliado' : 'Brigadista'}:{' '}
                              <span className="text-orange-400">{obs.observer}</span>
                            </span>
                            {isAllyObs && (
                              <span className="inline-flex items-center gap-1 rounded border border-teal-400/40 bg-teal-500/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-teal-200">
                                <Sprout className="h-2.5 w-2.5" />
                                {ALIADO_COMUNITARIO_LABEL}
                              </span>
                            )}
                            <span className="text-muted">·</span>
                            <span className="text-muted">{vis.localityLabel}</span>
                          </div>
                          <p className="mt-0.5 text-sm font-semibold text-foreground">
                            {commonName}{' '}
                            <span className="font-normal italic text-muted">
                              ({scientificName})
                            </span>
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                            {isMapImportant && (
                              <span className="inline-flex items-center gap-1 rounded border border-amber-400/70 bg-amber-400/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                                <Star className="h-2.5 w-2.5 fill-amber-300 text-amber-300" />
                                Hallazgo de importancia · En mapa
                              </span>
                            )}
                            {draftBadgeLabel && (
                              <span className="inline-flex items-center gap-1 rounded border border-amber-400/55 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                                <Zap className="h-2.5 w-2.5 text-amber-300" />
                                {draftBadgeLabel}
                              </span>
                            )}
                            {isVerified ? (
                              <span className="inline-flex items-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-200">
                                <CheckCircle2 className="h-3 w-3 text-emerald-300" />
                                Verificado · Curador: {obs.validadoPor || 'CBLS'}
                              </span>
                            ) : isLocalDraft ? (
                              <span className="rounded border border-amber-400/60 bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-100">
                                Sin enviar a Curaduría
                              </span>
                            ) : isPorIdentificar ? (
                              <span className="rounded border border-amber-400/50 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                                Pendiente de curaduría
                              </span>
                            ) : (
                              <span className="rounded border border-emerald-900/70 bg-[#071711] px-1.5 py-0.5 font-mono text-[10px] text-emerald-200/70">
                                Observación de campo
                              </span>
                            )}
                            <span
                              className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium ${getTipoEvidenciaBadgeClass(
                                obs.tipoEvidencia,
                              )}`}
                            >
                              {normalizarTipoEvidenciaCBLS(obs.tipoEvidencia)}
                            </span>
                            <span className="rounded border border-primary/25 bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-primary">
                              {obs.observationMethod || 'En persona'}
                            </span>
                            {obs.vitalStatus && obs.vitalStatus !== 'Vivo' && (
                              <span
                                className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                                  obs.vitalStatus === 'Muerto / Atropellado' ||
                                  obs.vitalStatus === 'Herido / Rescate'
                                    ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                                    : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                                }`}
                              >
                                {obs.vitalStatus}
                              </span>
                            )}
                            {obs.canton && (
                              <span className="rounded border border-border bg-background/70 px-1.5 py-0.5 font-mono text-[10px] text-foreground/85">
                                {obs.canton}
                              </span>
                            )}
                            {obs.synced ? (
                              <span className="rounded border border-secondary/30 bg-secondary/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-secondary">
                                Sincronizado Firebase
                              </span>
                            ) : isLocalDraft ? (
                              <span className="rounded border border-amber-400/45 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-amber-200">
                                Guardado solo local
                              </span>
                            ) : (
                              <span className="rounded border border-coral/40 bg-coral/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-coral">
                                Offline · Pendiente
                              </span>
                            )}
                            {obs.sourceDetail && (
                              <span className="truncate max-w-[180px] text-foreground/80">
                                {obs.sourceDetail}
                              </span>
                            )}
                            <span>· {obs.weatherCondition}</span>
                            {(obs.fotoTemporal || obs.photoUrl || obs.localPhotoId) && (
                              <Camera className="h-3 w-3 text-secondary" />
                            )}
                            {(obs.videoUrl || obs.localVideoId) && (
                              <Video className="h-3 w-3 text-primary" />
                            )}
                            {(obs.audioUrl || obs.localAudioId) && (
                              <Volume2 className="h-3 w-3 text-coral" />
                            )}
                            {vis.isHidden && (
                              <span className="inline-flex items-center gap-1 rounded border border-amber-400/50 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                                <Shield className="h-2.5 w-2.5 text-amber-300" />
                                Protegida (~{vis.radiusKm} km)
                              </span>
                            )}
                            {obs.localMediaSummary && (
                              <span className="font-mono text-[11px] text-secondary">
                                · {obs.localMediaSummary}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 font-mono text-[11px] text-muted">
                            GPS: {vis.shortCoordsLabel} · {obs.elevationM} m
                            {!vis.showBlurredOnly && typeof obs.gpsAccuracyM === 'number'
                              ? ` (±${obs.gpsAccuracyM} m)`
                              : ''}
                          </p>
                          {obs.notes && (
                            <p className="mt-1 line-clamp-2 text-xs text-foreground/80">
                              Notas: {obs.notes}
                            </p>
                          )}
                          {obs.notaCurador && (
                            <p className="mt-1 line-clamp-2 text-xs italic text-emerald-300/90">
                              Dictamen del curador: {obs.notaCurador}
                            </p>
                          )}
                        </button>

                        <div className="flex shrink-0 flex-col items-end gap-2 text-right font-mono text-xs">
                          <div>
                            <span className="font-semibold text-primary">
                              {obs.individualCount} ind.
                            </span>
                            <p className="mt-0.5 text-muted">{obs.elevationM} m</p>
                            <p className="text-muted/80">
                              {obs.observedDate} · {obs.observedTime}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center justify-end gap-1.5 font-sans">
                            {isMapImportant && onFocusSightingOnMap && (
                              <button
                                type="button"
                                onClick={() => onFocusSightingOnMap(obs.id)}
                                title="Ver este hallazgo de importancia en el Mapa SIG"
                                className="inline-flex items-center gap-1 rounded border border-amber-400/65 bg-amber-500/20 px-2 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/30"
                              >
                                <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                                Ver en mapa
                              </button>
                            )}
                            {canHighlightOnMap &&
                              !isLocalDraft &&
                              onToggleMapHighlight && (
                                <button
                                  type="button"
                                  disabled={togglingHighlightId === obs.id}
                                  onClick={() =>
                                    void handleQuickToggleMapHighlight(obs)
                                  }
                                  title={
                                    isMapImportant
                                      ? 'Quitar de hallazgos destacados en el mapa (solo Admin, Coordinadores y Curadores)'
                                      : 'Mostrar en el mapa como hallazgo de importancia para que todos lo vean'
                                  }
                                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium disabled:opacity-60 ${
                                    isMapImportant
                                      ? 'border-amber-400/60 bg-amber-500/20 font-semibold text-amber-100 hover:bg-amber-500/30'
                                      : 'border-amber-500/35 bg-[#071711] text-amber-200/90 hover:border-amber-400/60 hover:bg-amber-500/15'
                                  }`}
                                >
                                  <Star
                                    className={`h-3 w-3 ${
                                      isMapImportant
                                        ? 'fill-amber-300 text-amber-300'
                                        : 'text-amber-300'
                                    }`}
                                  />
                                  {togglingHighlightId === obs.id
                                    ? 'Guardando…'
                                    : isMapImportant
                                      ? 'En mapa ★'
                                      : 'Destacar en mapa'}
                                </button>
                              )}
                            <button
                              type="button"
                              onClick={() => onShareSighting(obs, sp ?? null)}
                              title="Compartir tarjeta de hallazgo"
                              className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/25"
                            >
                              <Share2 className="h-3 w-3" />
                              Compartir
                            </button>
                            {canEditCoords && onEditCoordinates && (
                              <button
                                type="button"
                                onClick={() => onEditCoordinates(obs)}
                                title="Editar coordenadas y ubicación"
                                className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-[#071711] px-2 py-1 text-[11px] font-medium text-emerald-200 hover:border-emerald-400/60 hover:bg-emerald-500/15"
                              >
                                <MapPin className="h-3 w-3" />
                                Editar coords
                              </button>
                            )}
                            {canEditSighting && isDraftEntry && !isVerified && onSendSightingAsIs && (
                              <button
                                type="button"
                                disabled={sendingAsIsId === obs.id}
                                onClick={() => void handleQuickSendAsIs(obs)}
                                title="Enviar el registro tal como está, aunque no esté completo"
                                className="inline-flex items-center gap-1 rounded border border-emerald-400/55 bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-100 hover:bg-emerald-500/25 disabled:opacity-60"
                              >
                                <Send className="h-3 w-3" />
                                {sendingAsIsId === obs.id ? 'Enviando…' : 'Enviar así'}
                              </button>
                            )}
                            {canEditSighting && (
                              <button
                                type="button"
                                onClick={() => onEditSighting(obs)}
                                title={
                                  isLocalDraft
                                    ? 'Revisar y editar borrador antes de enviar a Curaduría'
                                    : isDraftEntry
                                      ? 'Abrir para completar y editar registro'
                                      : 'Editar avistamiento'
                                }
                                className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium ${
                                  isDraftEntry
                                    ? 'border-amber-400/55 bg-amber-500/15 font-semibold text-amber-100 hover:bg-amber-500/25'
                                    : 'border-secondary/35 bg-secondary/10 text-secondary hover:bg-secondary/20'
                                }`}
                              >
                                <Edit3 className="h-3 w-3" />
                                {isReturnedOrPendingSp
                                  ? 'Completar borrador'
                                  : isLocalDraft
                                    ? 'Revisar y enviar'
                                    : isDraftEntry
                                      ? 'Completar'
                                      : 'Editar'}
                              </button>
                            )}
                            {(canDiscardOwnDraft || canAdminDeleteObs) && (
                              <button
                                type="button"
                                onClick={() => void onDeleteSighting(obs.id)}
                                title={
                                  canDiscardOwnDraft
                                    ? 'Descartar tu borrador local antes de enviarlo'
                                    : 'Eliminar avistamiento (requiere código personal del Administrador Jorge C)'
                                }
                                className="inline-flex items-center gap-1 rounded border border-coral/35 bg-coral/10 px-2 py-1 text-[11px] font-medium text-coral hover:bg-coral/20"
                              >
                                <Trash2 className="h-3 w-3" />
                                {canDiscardOwnDraft ? 'Descartar' : 'Eliminar'}
                              </button>
                            )}
                          </div>
                        </div>
                        </div>
                        {isReturnedOrPendingSp && (
                          <CurationReturnBanner
                            sighting={obs}
                            canComplete={canEditSighting}
                            onCompleteDraft={onEditSighting}
                          />
                        )}
                      </div>
                    );
                  })}
                  {filteredTeamSightings.length > 8 && (
                    <div className="flex justify-center p-3">
                      <Button
                        tone="quiet"
                        onClick={() => setShowAllSightings((v) => !v)}
                        className="min-h-9 text-xs"
                      >
                        {showAllSightings
                          ? 'Mostrar solo recientes (8)'
                          : `Ver todos los avistamientos del equipo (${filteredTeamSightings.length})`}
                      </Button>
                    </div>
                  )}
                </>
              )
            ) : changeLogs.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted">
                Aún no hay cambios registrados en el historial. Cada alta,
                edición o avistamiento guardará únicamente el nombre de la
                persona.
              </div>
            ) : (
              changeLogs.slice(0, 12).map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between gap-3 px-5 py-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground">
                      {log.actorName}{' '}
                      <span className="font-normal text-primary">
                        · {log.action}
                      </span>
                    </p>
                    <p className="mt-0.5 text-foreground/90">{log.target}</p>
                    {log.details && (
                      <p className="mt-0.5 text-muted">{log.details}</p>
                    )}
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-muted">
                    {new Date(log.timestamp).toLocaleString('es-CR', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>
              ))
            )}
          </div>
        </Surface>

        {/* Altitudinal Gradient Strip of Corredor Biológico Los Santos */}
        <Surface className="divide-y divide-border overflow-hidden">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-4">
            <div>
              <h2 className="text-lg font-semibold text-foreground">
                Zonas de vida Holdridge monitoreadas en Los Santos
              </h2>
              <p className="text-xs text-muted">
                Gradiente altitudinal (800 – 3 500 m s.n.m.) con conteo actual de
                especies y avistamientos
              </p>
            </div>
            <span className="font-mono text-xs text-muted">
              Holdridge 1967 · CBLS
            </span>
          </div>

          <div className="divide-y divide-border sm:grid sm:grid-cols-5 sm:divide-x sm:divide-y-0">
            {HOLDRIDGE_ZONES.map((zone) => {
              const zoneSightings = portadaStrict.registrosVerificados.filter(
                (o) => o.holdridgeZone === zone.id,
              );
              const zoneSightingCount = zoneSightings.length;
              const zoneSpeciesCount = new Set(
                zoneSightings.map((o) => o.speciesId),
              ).size;
              return (
                <div key={zone.id} className="p-4">
                  <p className="font-mono text-xs text-primary">
                    {zone.minElevation}–{zone.maxElevation} m
                  </p>
                  <h3 className="mt-1 text-sm font-semibold text-foreground">
                    {zone.name}
                  </h3>
                  <p className="mt-1 text-xs text-muted">
                    {zone.meanTempC} · {zone.annualRainMm}
                  </p>
                  <p className="mt-2.5 font-mono text-xs text-foreground">
                    {zoneSpeciesCount} esp. · {zoneSightingCount} avist.
                  </p>
                </div>
              );
            })}
          </div>
        </Surface>
      </div>
    </div>
  );
};
