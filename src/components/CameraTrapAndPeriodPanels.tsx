import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarRange,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  HelpCircle,
  ImagePlus,
  MapPin,
  Plus,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import type { SightingMediaInput } from '../hooks/useCblsStore';
import type {
  BrigadistaProfile,
  EstatusMigratorioCBLS,
  HoldridgeZoneId,
  SightingCanton,
  SightingEntry,
  SpeciesRecord,
  UserSession,
} from '../types/cbls';
import {
  ESTADOS_VALIDACION_CBLS,
  obtenerPermisosUsuarioCBLS,
} from '../utils/brigadistas';
import { NOMBRE_CORREDOR_CBLS } from '../utils/corredoresCr';
import {
  detectHoldridgeZoneByElevation,
  estimateCblsElevationFromCoords,
} from '../utils/ecology';
import {
  armarRegistroCapturaExpressCBLS,
  comprimirFotoTemporalCBLS,
  esAvistamientoPorIdentificar,
  generarNombreFotoTemporalCBLS,
  obtenerNombreAvistamientoCBLS,
  UNIDENTIFIED_SPECIES_ID,
} from '../utils/expressPhoto';
import {
  DEFAULT_PROTECTION_RADIUS_KM,
  obtenerCoordenadasVisiblesCBLS,
  puedeOcultarUbicacionCBLS,
} from '../utils/locationPrivacy';
import {
  estaDentroDelCBLSPorCoords,
  getPuntoMapaActualCBLS,
  obtenerAltitudRespaldoPorCoordsCBLS,
} from '../utils/mapPointSync';
import {
  BRIGADAS_TERRITORIALES_CBLS,
  construirPanelCamaraTrampaCBLS,
  construirResumenPortadaCBLS,
  obtenerGeolocalizacionForzadaCBLS,
  procesarArchivoMultimediaCBLS,
  resolverEstacionCamaraTrampaCBLS,
  validarPesoMultimediaCBLS,
  type BrigadaTerritorialCBLS,
  type PeriodoConteoCBLS,
} from '../utils/platformCore';
import {
  contarVerificadosPorEstatusMigratorioCBLS,
  ESTATUS_MIGRATORIO_OPTIONS,
} from '../utils/migratoryStatus';
import { Button, inputClassName, Surface } from './ui';

const BRIGADA_TO_CANTON: Record<BrigadaTerritorialCBLS, SightingCanton> = {
  Tarrazú: 'Tarrazú',
  Dota: 'Dota',
  'León Cortés': 'León Cortés Castro',
};

const BRIGADA_ANCHORS: Record<
  BrigadaTerritorialCBLS,
  { lat: number; lng: number; alt: number; prefix: string; label: string }
> = {
  Tarrazú: {
    lat: 9.6596,
    lng: -84.0225,
    alt: 1450,
    prefix: 'CT-TZ',
    label: 'Sector Tarrazú',
  },
  Dota: {
    lat: 9.6562,
    lng: -83.9722,
    alt: 1550,
    prefix: 'CT-DT',
    label: 'Sector Dota',
  },
  'León Cortés': {
    lat: 9.6878,
    lng: -84.0431,
    alt: 1560,
    prefix: 'CT-LC',
    label: 'Sector León Cortés',
  },
};

// =========================================================================
// 1. RESUMEN DE CONTEOS VERIFICADOS POR PERIODO (SEMANA / MES / TRIMESTRE)
// =========================================================================

interface PortadaPeriodSummaryCardProps {
  sightings: SightingEntry[];
  brigadistas?: BrigadistaProfile[];
}

export const PortadaPeriodSummaryCard: React.FC<PortadaPeriodSummaryCardProps> = ({
  sightings,
  brigadistas = [],
}) => {
  const [periodo, setPeriodo] = useState<PeriodoConteoCBLS>('mes');
  const [brigadaFiltro, setBrigadaFiltro] = useState<BrigadaTerritorialCBLS | null>(
    null,
  );

  const resumen = useMemo(
    () => construirResumenPortadaCBLS(sightings, periodo, brigadaFiltro, brigadistas),
    [sightings, periodo, brigadaFiltro, brigadistas],
  );

  const maxSerieValue = useMemo(
    () => Math.max(1, ...resumen.seriePeriodos.map((s) => s.verificados)),
    [resumen.seriePeriodos],
  );

  const desgloseMigratorioPeriodo = useMemo(
    () =>
      contarVerificadosPorEstatusMigratorioCBLS(sightings, {
        brigada: brigadaFiltro,
        periodo,
        clavePeriodo: resumen.clavePeriodoActual,
        brigadistas,
      }),
    [sightings, brigadaFiltro, periodo, resumen.clavePeriodoActual, brigadistas],
  );

  const periodoLabels: Array<{ id: PeriodoConteoCBLS; label: string }> = [
    { id: 'semana', label: 'Semana' },
    { id: 'mes', label: 'Mes' },
    { id: 'trimestre', label: 'Trimestre' },
  ];

  return (
    <Surface className="overflow-hidden border border-emerald-800/70 bg-[#091a14] text-emerald-50">
      <div className="space-y-4 p-5">
        {/* Header + Controls */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <CalendarRange className="h-4 w-4 shrink-0 text-emerald-400" />
              <h2 className="text-base font-bold text-white sm:text-lg">
                Conteos Oficiales por Periodo
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-emerald-200/75">
              Solo contabiliza registros con estado verificado · Filtra por semana, mes o trimestre y brigada
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Period Segmented Control */}
            <div
              role="tablist"
              aria-label="Seleccionar periodo de conteo"
              className="inline-flex rounded-xl border border-emerald-800/80 bg-[#071711] p-1"
            >
              {periodoLabels.map((item) => {
                const active = periodo === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPeriodo(item.id)}
                    className={`min-h-9 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-emerald-500/25 text-white'
                        : 'text-emerald-200/75 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* Brigade Segmented Control */}
            <div
              role="group"
              aria-label="Filtrar conteos por brigada"
              className="inline-flex flex-wrap items-center rounded-xl border border-emerald-800/80 bg-[#071711] p-1"
            >
              <button
                type="button"
                aria-pressed={brigadaFiltro === null}
                onClick={() => setBrigadaFiltro(null)}
                className={`min-h-9 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                  brigadaFiltro === null
                    ? 'bg-emerald-500/25 text-white'
                    : 'text-emerald-200/75 hover:text-white'
                }`}
              >
                Todas
              </button>
              {BRIGADAS_TERRITORIALES_CBLS.map((b) => {
                const active = brigadaFiltro === b;
                return (
                  <button
                    key={b}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setBrigadaFiltro(active ? null : b)}
                    className={`min-h-9 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-emerald-500/25 text-white'
                        : 'text-emerald-200/75 hover:text-white'
                    }`}
                  >
                    {b}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Strict Official vs Informative Pending Metrics */}
        <div className="grid grid-cols-1 divide-y divide-emerald-900/70 rounded-xl border border-emerald-900/75 bg-[#071711] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="px-4 py-3.5">
            <p className="text-xs text-emerald-300/80">
              Periodo actual · {resumen.etiquetaPeriodoActual}
            </p>
            <p className="mt-1 font-display text-3xl font-bold tabular-nums text-emerald-300">
              {resumen.totalPeriodoActual.toLocaleString('es-CR')}
            </p>
            <p className="mt-0.5 text-[11px] text-emerald-200/70">
              Verificados · {resumen.brigadaFiltro === 'Todas' ? 'Corredor completo' : `Brigada ${resumen.brigadaFiltro}`}
            </p>
          </div>

          <div className="px-4 py-3.5">
            <p className="text-xs text-emerald-300/80">Total oficial verificado</p>
            <p className="mt-1 font-display text-3xl font-bold tabular-nums text-white">
              {resumen.totalOficialVerificado.toLocaleString('es-CR')}
            </p>
            <p className="mt-0.5 text-[11px] text-emerald-200/70">
              Acumulado histórico validado
            </p>
          </div>

          <div className="px-4 py-3.5">
            <p className="text-xs text-amber-200/85">
              Pendientes de curaduría (sin sumar)
            </p>
            <p className="mt-1 font-display text-3xl font-bold tabular-nums text-amber-200">
              {resumen.pendientesSinSumar.toLocaleString('es-CR')}
            </p>
            <p className="mt-0.5 text-[11px] text-amber-100/70">
              Informativo · Se suman al validarse
            </p>
          </div>
        </div>

        {/* Comparative Breakdown by Brigade + Period Timeline */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* By Brigade in Active Period */}
          <div className="space-y-2.5 rounded-xl border border-emerald-900/70 bg-[#071711] p-4">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-white">
                Por brigada ({resumen.etiquetaPeriodoActual})
              </span>
              <span className="font-mono text-[11px] text-emerald-300/75">
                Solo verificados
              </span>
            </div>
            <div className="divide-y divide-emerald-900/60">
              {resumen.porBrigadaEnPeriodoActual.map((item) => {
                const isSelected = brigadaFiltro === item.brigada;
                return (
                  <button
                    key={item.brigada}
                    type="button"
                    onClick={() =>
                      setBrigadaFiltro(isSelected ? null : item.brigada)
                    }
                    className={`flex min-h-12 w-full items-center justify-between gap-3 px-2 py-2.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-emerald-500/15 text-white'
                        : 'hover:bg-emerald-950/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white">
                        Brigada {item.brigada}
                      </p>
                      <p className="text-[11px] text-emerald-200/75">
                        {item.verificadosTotal} acumulados · {item.pendientesTotal} pendiente{item.pendientesTotal === 1 ? '' : 's'} sin sumar
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="font-mono text-lg font-bold tabular-nums text-emerald-300">
                        {item.verificadosPeriodo}
                      </span>
                      <span className="block text-[10px] text-emerald-300/70">
                        en periodo
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recent Periods Series */}
          <div className="space-y-2.5 rounded-xl border border-emerald-900/70 bg-[#071711] p-4">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-white">
                Evolución verificada ({periodo === 'semana' ? 'semanal' : periodo === 'trimestre' ? 'trimestral' : 'mensual'})
              </span>
              <span className="font-mono text-[11px] text-emerald-300/75">
                Últimos {resumen.seriePeriodos.length} periodos
              </span>
            </div>

            <div className="space-y-2.5 pt-1">
              {resumen.seriePeriodos.map((row) => {
                const pct =
                  row.verificados > 0
                    ? Math.max(8, Math.round((row.verificados / maxSerieValue) * 100))
                    : 0;
                const isCurrent = row.periodo === resumen.clavePeriodoActual;
                return (
                  <div key={row.periodo} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className={
                          isCurrent
                            ? 'font-semibold text-white'
                            : 'text-emerald-200/80'
                        }
                      >
                        {row.etiqueta}
                        {isCurrent ? ' · Actual' : ''}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-emerald-300">
                        {row.verificados}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#04100b]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isCurrent
                            ? 'bg-gradient-to-r from-emerald-500 to-green-300'
                            : 'bg-emerald-600/70'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Verified-only Migratory Status Breakdown for active period & brigade */}
        <div className="rounded-xl border border-emerald-900/70 bg-[#071711] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-white">
              Desglose por estatus migratorio (Solo verificados · {resumen.etiquetaPeriodoActual})
            </span>
            <span className="font-mono text-[10px] text-emerald-300/75">
              Sin requisito de canto/audio
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ESTATUS_MIGRATORIO_OPTIONS.map((opt) => (
              <div
                key={opt.value}
                className="rounded-lg border border-emerald-900/70 bg-[#091a14] px-3 py-2"
              >
                <span className="block text-[11px] text-emerald-200/75">
                  {opt.label}
                </span>
                <span className="mt-0.5 block font-display text-lg font-bold tabular-nums text-emerald-100">
                  {desgloseMigratorioPeriodo[opt.value] ?? 0}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Surface>
  );
};

// =========================================================================
// 2. PANEL DEDICADO DE CÁMARA TRAMPA POR BRIGADA (TARRAZÚ / DOTA / LEÓN CORTÉS)
// =========================================================================

interface CameraTrapBrigadePanelProps {
  species: SpeciesRecord[];
  sightings: SightingEntry[];
  brigadistas?: BrigadistaProfile[];
  currentUser: UserSession | null;
  communityMode?: boolean;
  onRequestUserSession: () => void;
  onOpenSpeciesDetail: (speciesId: string) => void;
  onAddSighting: (
    entry: Omit<SightingEntry, 'id' | 'occurrenceId' | 'synced' | 'createdAt'>,
    mediaInput?: SightingMediaInput,
  ) => Promise<void> | void;
  onValidateSighting?: (
    sightingId: string,
    input: {
      especieIdConfirmada?: string | null;
      notaCurador?: string;
      ocultarUbicacion?: boolean;
      radioProteccionKm?: number;
      estatusMigratorio?: EstatusMigratorioCBLS;
    },
  ) => Promise<{ ok: boolean; error?: string }>;
}

export const CameraTrapBrigadePanel: React.FC<CameraTrapBrigadePanelProps> = ({
  species,
  sightings,
  brigadistas = [],
  currentUser,
  communityMode = false,
  onRequestUserSession,
  onOpenSpeciesDetail,
  onAddSighting,
  onValidateSighting,
}) => {
  const defaultBrigada: BrigadaTerritorialCBLS =
    currentUser?.brigada === 'Dota'
      ? 'Dota'
      : currentUser?.brigada === 'León Cortés'
        ? 'León Cortés'
        : 'Tarrazú';

  const [selectedBrigada, setSelectedBrigada] =
    useState<BrigadaTerritorialCBLS>(defaultBrigada);
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [validatingId, setValidatingId] = useState<string | null>(null);
  const [valSpeciesId, setValSpeciesId] = useState<string>('');
  const [valSpeciesQuery, setValSpeciesQuery] = useState<string>('');
  const [valNote, setValNote] = useState<string>('');
  const [valHideLocation, setValHideLocation] = useState<boolean>(false);
  const [valBusy, setValBusy] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    tone: 'ok' | 'err';
    text: string;
  } | null>(null);

  const permisos = useMemo(
    () => obtenerPermisosUsuarioCBLS(currentUser),
    [currentUser],
  );
  const canValidate =
    !communityMode &&
    permisos.puedeValidarAvistamientos &&
    Boolean(onValidateSighting);
  const canHideLocation = useMemo(
    () => puedeOcultarUbicacionCBLS(currentUser),
    [currentUser],
  );

  const panel = useMemo(
    () => construirPanelCamaraTrampaCBLS(sightings, selectedBrigada, brigadistas),
    [sightings, selectedBrigada, brigadistas],
  );

  const speciesMap = useMemo(
    () => new Map(species.map((s) => [s.id, s])),
    [species],
  );

  const valSpeciesMatches = useMemo(() => {
    const q = valSpeciesQuery.trim().toLowerCase();
    if (!q) return species.slice(0, 12);
    return species
      .filter(
        (sp) =>
          sp.commonName.toLowerCase().includes(q) ||
          sp.scientificName.toLowerCase().includes(q) ||
          sp.catalogCode.toLowerCase().includes(q) ||
          sp.taxon.toLowerCase().includes(q),
      )
      .slice(0, 20);
  }, [species, valSpeciesQuery]);

  const openInlineValidation = (rec: SightingEntry) => {
    if (validatingId === rec.id) {
      setValidatingId(null);
      return;
    }
    const isPorId = esAvistamientoPorIdentificar(rec, speciesMap.get(rec.speciesId));
    setValidatingId(rec.id);
    setValSpeciesId(isPorId ? '' : rec.speciesId);
    setValSpeciesQuery('');
    setValNote(rec.notaCurador || '');
    setValHideLocation(rec.ubicacionOculta === true);
    setFeedback(null);
  };

  const handleConfirmValidation = async (rec: SightingEntry) => {
    if (!onValidateSighting) return;
    if (!valSpeciesId || valSpeciesId === UNIDENTIFIED_SPECIES_ID) {
      setFeedback({
        tone: 'err',
        text: 'Selecciona una especie del catálogo antes de validar este registro de cámara trampa.',
      });
      return;
    }
    setValBusy(true);
    setFeedback(null);
    const res = await onValidateSighting(rec.id, {
      especieIdConfirmada: valSpeciesId,
      notaCurador: valNote,
      ocultarUbicacion: canHideLocation ? valHideLocation : undefined,
      radioProteccionKm: DEFAULT_PROTECTION_RADIUS_KM,
    });
    setValBusy(false);
    if (!res.ok) {
      setFeedback({
        tone: 'err',
        text: res.error || 'No se pudo validar el registro de cámara trampa.',
      });
      return;
    }
    const confirmedSp = speciesMap.get(valSpeciesId);
    setValidatingId(null);
    setFeedback({
      tone: 'ok',
      text: `Registro de cámara trampa verificado (${confirmedSp?.commonName || 'especie'}). Ya suma al contador oficial de la portada y se notificó a ${rec.observer}.`,
    });
  };

  return (
    <Surface
      id="camara-trampa-cbls"
      className="overflow-hidden border border-emerald-800/70 bg-[#091a14] text-emerald-50"
    >
      <div className="space-y-4 p-5">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Camera className="h-4 w-4 shrink-0 text-emerald-400" />
              <h2 className="text-base font-bold text-white sm:text-lg">
                Cámara Trampa por Brigada
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-emerald-200/75">
              {panel.totalGlobalVerificados} verificados oficiales ·{' '}
              {panel.totalGlobalPendientes} pendiente
              {panel.totalGlobalPendientes === 1 ? '' : 's'} de validación · Cada registro requiere curaduría antes de sumar a la portada
            </p>
          </div>

          {!communityMode && (
            <Button
              tone="primary"
              onClick={() => {
                if (!currentUser) {
                  onRequestUserSession();
                  return;
                }
                setModalOpen(true);
              }}
              className="min-h-11 shrink-0 whitespace-nowrap text-xs"
            >
              <Plus className="h-4 w-4" />
              Registrar cámara trampa
            </Button>
          )}
        </div>

        {/* Brigade Selector Tabs */}
        <div
          role="tablist"
          aria-label="Brigadas de cámara trampa"
          className="grid grid-cols-1 gap-2 sm:grid-cols-3"
        >
          {panel.brigadas.map((b) => {
            const active = panel.brigadaActiva === b.brigada;
            return (
              <button
                key={b.brigada}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedBrigada(b.brigada);
                  setValidatingId(null);
                }}
                className={`flex min-h-14 items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                  active
                    ? 'border-emerald-400 bg-emerald-500/20 text-white'
                    : 'border-emerald-900/80 bg-[#071711] text-emerald-200/85 hover:border-emerald-600/60'
                }`}
              >
                <div className="min-w-0">
                  <span className="block truncate text-sm font-bold">
                    Brigada {b.brigada}
                  </span>
                  <span className="block text-[11px] text-emerald-200/75">
                    {b.totalVerificados} oficial{b.totalVerificados === 1 ? '' : 'es'} ·{' '}
                    {b.totalPendientes} pendiente{b.totalPendientes === 1 ? '' : 's'}
                  </span>
                </div>
                <span className="font-mono text-xl font-bold tabular-nums text-emerald-300">
                  {b.totalVerificados}
                </span>
              </button>
            );
          })}
        </div>

        {feedback && (
          <div
            role="status"
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              feedback.tone === 'ok'
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100'
                : 'border-coral/50 bg-coral/10 text-coral'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Active Brigade Content: Pending Queue + Verified Records */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Pending Camera Trap Records */}
          <div className="space-y-3 rounded-xl border border-emerald-900/75 bg-[#071711] p-4">
            <div className="flex items-center justify-between gap-2 border-b border-emerald-900/60 pb-2.5">
              <div className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-amber-300" />
                <h3 className="text-xs font-bold text-amber-100">
                  Pendientes de validación · {panel.brigadaActiva}
                </h3>
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums text-amber-200">
                {panel.registrosPendientes.length}
              </span>
            </div>

            {panel.registrosPendientes.length === 0 ? (
              <p className="py-4 text-xs text-emerald-200/70">
                No hay registros de cámara trampa pendientes en Brigada {panel.brigadaActiva}.
              </p>
            ) : (
              <div className="divide-y divide-emerald-900/60">
                {panel.registrosPendientes.map((rec) => {
                  const rawSp = speciesMap.get(rec.speciesId);
                  const { commonName, scientificName, isPorIdentificar } =
                    obtenerNombreAvistamientoCBLS(rec, rawSp);
                  const estacion = resolverEstacionCamaraTrampaCBLS(rec);
                  const isOpen = validatingId === rec.id;
                  const vis = obtenerCoordenadasVisiblesCBLS(
                    rec,
                    currentUser,
                    communityMode,
                  );

                  return (
                    <div key={rec.id} className="space-y-2.5 py-3 first:pt-1 last:pb-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <p className="text-sm font-bold text-white">
                            {commonName}{' '}
                            {scientificName && !isPorIdentificar && (
                              <span className="font-normal italic text-emerald-200/80">
                                ({scientificName})
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-emerald-200/75">
                            {estacion ? `Estación ${estacion} · ` : ''}
                            <strong className="font-semibold text-orange-400">{rec.observer}</strong> · {rec.observedDate} {rec.observedTime}
                          </p>
                          <p className="font-mono text-[11px] text-emerald-300/70">
                            {vis.shortCoordsLabel} · {rec.elevationM.toLocaleString('es-CR')} m s.n.m. · No suma aún a portada
                          </p>
                          {rec.notes && (
                            <p className="text-xs text-emerald-100/80">{rec.notes}</p>
                          )}
                        </div>

                        {canValidate && (
                          <button
                            type="button"
                            onClick={() => openInlineValidation(rec)}
                            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-3 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/30"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                            {isOpen ? 'Cerrar' : 'Validar'}
                          </button>
                        )}
                      </div>

                      {rec.fotoTemporal && (
                        <img
                          src={rec.fotoTemporal}
                          alt={`Evidencia cámara trampa ${commonName}`}
                          className="h-32 w-full rounded-lg border border-emerald-800/70 object-cover"
                        />
                      )}

                      {isOpen && canValidate && (
                        <div className="space-y-2.5 rounded-xl border border-emerald-700/60 bg-[#091a14] p-3">
                          <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-emerald-400/70" />
                            <input
                              type="search"
                              value={valSpeciesQuery}
                              onChange={(e) => setValSpeciesQuery(e.target.value)}
                              placeholder="Confirmar o buscar especie del catálogo..."
                              className={`${inputClassName} min-h-10 pl-9 text-xs`}
                            />
                          </div>

                          <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-emerald-900/80 bg-[#05100c] p-1">
                            {valSpeciesMatches.map((cand) => {
                              const picked = valSpeciesId === cand.id;
                              return (
                                <button
                                  key={cand.id}
                                  type="button"
                                  onClick={() => setValSpeciesId(cand.id)}
                                  className={`flex min-h-9 w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition ${
                                    picked
                                      ? 'bg-emerald-500/25 font-semibold text-white'
                                      : 'text-emerald-100/85 hover:bg-emerald-950/70'
                                  }`}
                                >
                                  <span className="truncate">
                                    {cand.commonName}{' '}
                                    <span className="italic text-emerald-300/80">
                                      ({cand.scientificName})
                                    </span>
                                  </span>
                                  {picked && (
                                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                                  )}
                                </button>
                              );
                            })}
                          </div>

                          <input
                            type="text"
                            maxLength={400}
                            value={valNote}
                            onChange={(e) => setValNote(e.target.value)}
                            placeholder="Nota de curaduría (opcional, se enviará al autor)..."
                            className={`${inputClassName} min-h-10 text-xs`}
                          />

                          {canHideLocation && (
                            <label className="flex cursor-pointer items-center gap-2 text-xs text-amber-100">
                              <input
                                type="checkbox"
                                checked={valHideLocation}
                                onChange={(e) => setValHideLocation(e.target.checked)}
                                className="h-4 w-4 rounded border-amber-400/60 bg-[#05120d] accent-amber-400"
                              />
                              <Shield className="h-3.5 w-3.5 text-amber-300" />
                              Ocultar ubicación exacta (radio aprox. 1 km)
                            </label>
                          )}

                          <div className="flex justify-end gap-2">
                            <Button
                              tone="quiet"
                              onClick={() => setValidatingId(null)}
                              className="min-h-9 text-xs"
                            >
                              Cancelar
                            </Button>
                            <Button
                              tone="primary"
                              disabled={valBusy || !valSpeciesId}
                              onClick={() => void handleConfirmValidation(rec)}
                              className="min-h-9 text-xs"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              {valBusy ? 'Validando…' : 'Confirmar y verificar'}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Verified Official Camera Trap Records */}
          <div className="space-y-3 rounded-xl border border-emerald-900/75 bg-[#071711] p-4">
            <div className="flex items-center justify-between gap-2 border-b border-emerald-900/60 pb-2.5">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                <h3 className="text-xs font-bold text-emerald-100">
                  Verificados oficiales · {panel.brigadaActiva}
                </h3>
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums text-emerald-300">
                {panel.registrosVerificados.length}
              </span>
            </div>

            {panel.registrosVerificados.length === 0 ? (
              <p className="py-4 text-xs text-emerald-200/70">
                Aún no hay registros de cámara trampa verificados en Brigada {panel.brigadaActiva}. Al validarse en curaduría aparecerán aquí y sumarán a la portada.
              </p>
            ) : (
              <div className="divide-y divide-emerald-900/60">
                {panel.registrosVerificados.slice(0, 8).map((rec) => {
                  const rawSp = speciesMap.get(rec.speciesId);
                  const { commonName, scientificName, isPorIdentificar } =
                    obtenerNombreAvistamientoCBLS(rec, rawSp);
                  const sp = isPorIdentificar ? undefined : rawSp;
                  const estacion = resolverEstacionCamaraTrampaCBLS(rec);
                  return (
                    <div key={rec.id} className="py-3 first:pt-1 last:pb-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-0.5">
                          {sp ? (
                            <button
                              type="button"
                              onClick={() => onOpenSpeciesDetail(sp.id)}
                              className="text-left text-sm font-bold text-white hover:text-emerald-300"
                            >
                              {commonName}
                            </button>
                          ) : (
                            <p className="text-sm font-bold text-white">{commonName}</p>
                          )}
                          <p className="text-xs italic text-emerald-200/80">
                            {scientificName}
                          </p>
                          <p className="text-[11px] text-emerald-200/75">
                            {estacion ? `Estación ${estacion} · ` : ''}
                            <strong className="font-semibold text-orange-400">{rec.observer}</strong> · Validó: {rec.validadoPor || 'Curaduría CBLS'}
                          </p>
                          {rec.notaCurador && (
                            <p className="text-[11px] text-emerald-300/85">
                              Nota: {rec.notaCurador}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 font-mono text-[11px] tabular-nums text-emerald-300/80">
                          {rec.observedDate}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Camera Trap Registration Modal */}
      {modalOpen && (
        <CameraTrapCaptureModal
          open={modalOpen}
          initialBrigada={selectedBrigada}
          speciesList={species}
          currentUser={currentUser}
          onClose={() => setModalOpen(false)}
          onSave={async (entry, mediaInput) => {
            await onAddSighting(entry, mediaInput);
            setSelectedBrigada(
              entry.brigadaUsuario === 'Dota'
                ? 'Dota'
                : entry.brigadaUsuario === 'León Cortés'
                  ? 'León Cortés'
                  : 'Tarrazú',
            );
            setFeedback({
              tone: 'ok',
              text: 'Registro de cámara trampa guardado como Pendiente de validación. Sumará al contador oficial de portada al ser verificado.',
            });
          }}
        />
      )}
    </Surface>
  );
};

// =========================================================================
// 3. MODAL DE REGISTRO DE CÁMARA TRAMPA (MULTIMEDIA + GPS FORZADO)
// =========================================================================

const CameraTrapCaptureModal: React.FC<{
  open: boolean;
  initialBrigada: BrigadaTerritorialCBLS;
  speciesList: SpeciesRecord[];
  currentUser: UserSession | null;
  onClose: () => void;
  onSave: (
    entry: Omit<SightingEntry, 'id' | 'occurrenceId' | 'synced' | 'createdAt'>,
    mediaInput?: SightingMediaInput,
  ) => Promise<void> | void;
}> = ({ open, initialBrigada, speciesList, currentUser, onClose, onSave }) => {
  const anchor = BRIGADA_ANCHORS[initialBrigada];
  const [brigada, setBrigada] = useState<BrigadaTerritorialCBLS>(initialBrigada);
  const [estacionId, setEstacionId] = useState<string>(`${anchor.prefix}-01`);
  const [observedDate, setObservedDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [observedTime, setObservedTime] = useState<string>(() =>
    new Date().toTimeString().slice(0, 5),
  );
  const [individualCount, setIndividualCount] = useState<number>(1);
  const [locality, setLocality] = useState<string>(anchor.label);
  const [notes, setNotes] = useState<string>('');

  // Species picker
  const [speciesSearch, setSpeciesSearch] = useState<string>('');
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<string>('');
  const [unknownMode, setUnknownMode] = useState<boolean>(false);

  // Forced GPS + manual adjustment
  const [latitude, setLatitude] = useState<number>(anchor.lat);
  const [longitude, setLongitude] = useState<number>(anchor.lng);
  const [latInput, setLatInput] = useState<string>(anchor.lat.toFixed(5));
  const [lngInput, setLngInput] = useState<string>(anchor.lng.toFixed(5));
  const [elevationM, setElevationM] = useState<number>(anchor.alt);
  const [elevInput, setElevInput] = useState<string>(String(anchor.alt));
  const [holdridgeZone, setHoldridgeZone] = useState<HoldridgeZoneId>(
    detectHoldridgeZoneByElevation(anchor.alt),
  );
  const [gpsAccuracyM, setGpsAccuracyM] = useState<number | undefined>(undefined);
  const [gpsStatus, setGpsStatus] = useState<string>('Obteniendo GPS satelital…');
  const [locating, setLocating] = useState<boolean>(false);
  const [isCoarseGps, setIsCoarseGps] = useState<boolean>(false);
  const [showCoordsEdit, setShowCoordsEdit] = useState<boolean>(false);

  // Media (photo compressed 1280px JPEG 0.8, video <=15MB, audio <=8MB)
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [fotoTemporal, setFotoTemporal] = useState<string | null>(null);
  const [fotoNombreArchivo, setFotoNombreArchivo] = useState<string | null>(null);
  const [compressingPhoto, setCompressingPhoto] = useState<boolean>(false);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const gpsReqRef = useRef<number>(0);

  const fetchGps = () => {
    const reqId = ++gpsReqRef.current;
    setLocating(true);
    setGpsStatus('Refinando lectura GPS de alta precisión…');
    void obtenerGeolocalizacionForzadaCBLS()
      .then((ubic) => {
        if (reqId !== gpsReqRef.current) return;
        const elev =
          ubic.altitud > 0
            ? ubic.altitud
            : estimateCblsElevationFromCoords(ubic.lat, ubic.lng);
        const acc = ubic.precisionMetros > 0 ? ubic.precisionMetros : undefined;
        const coarse = Boolean(
          ubic.esAproximadaPorRed || (acc !== undefined && acc > 250),
        );
        const inside = estaDentroDelCBLSPorCoords(ubic.lat, ubic.lng);
        setLatitude(ubic.lat);
        setLongitude(ubic.lng);
        setLatInput(ubic.lat.toFixed(5));
        setLngInput(ubic.lng.toFixed(5));
        setElevationM(elev);
        setElevInput(String(elev));
        setHoldridgeZone(detectHoldridgeZoneByElevation(elev));
        setGpsAccuracyM(acc);
        setIsCoarseGps(coarse || !inside);
        setGpsStatus(
          `${ubic.lat.toFixed(5)}, ${ubic.lng.toFixed(5)} · ${elev.toLocaleString('es-CR')} m${
            acc !== undefined ? ` (±${acc} m)` : ''
          }`,
        );
        if (ubic.altitud <= 0) {
          void obtenerAltitudRespaldoPorCoordsCBLS(ubic.lat, ubic.lng).then((res) => {
            if (!res || reqId !== gpsReqRef.current) return;
            setElevationM(res.altitud);
            setElevInput(String(res.altitud));
            setHoldridgeZone(detectHoldridgeZoneByElevation(res.altitud));
            setGpsStatus(
              `${ubic.lat.toFixed(5)}, ${ubic.lng.toFixed(5)} · ${res.altitud.toLocaleString('es-CR')} m${
                acc !== undefined ? ` (±${acc} m)` : ''
              }`,
            );
          });
        }
      })
      .catch(() => {
        if (reqId !== gpsReqRef.current) return;
        setGpsStatus('Sin señal GPS ahora · Ajusta las coordenadas de la estación');
        setShowCoordsEdit(true);
      })
      .finally(() => {
        if (reqId === gpsReqRef.current) setLocating(false);
      });
  };

  useEffect(() => {
    if (!open) return;
    fetchGps();
    return () => {
      gpsReqRef.current += 1;
    };
  }, [open]);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    };
  }, [photoPreviewUrl, videoPreviewUrl, audioPreviewUrl]);

  const matchingSpecies = useMemo(() => {
    const q = speciesSearch.trim().toLowerCase();
    if (!q) return speciesList.slice(0, 6);
    return speciesList
      .filter(
        (sp) =>
          sp.commonName.toLowerCase().includes(q) ||
          sp.scientificName.toLowerCase().includes(q) ||
          sp.catalogCode.toLowerCase().includes(q) ||
          sp.taxon.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [speciesList, speciesSearch]);

  const selectedSpecies = useMemo(
    () =>
      !unknownMode && selectedSpeciesId
        ? speciesList.find((s) => s.id === selectedSpeciesId) ?? null
        : null,
    [speciesList, selectedSpeciesId, unknownMode],
  );

  const handleMediaFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMediaError(null);

    if (file.type.startsWith('image/')) {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
      setPhotoFile(file);
      setPhotoPreviewUrl(URL.createObjectURL(file));
      setFotoTemporal(null);
      setFotoNombreArchivo(
        generarNombreFotoTemporalCBLS(
          file.name,
          selectedSpecies?.commonName || 'camara_trampa',
        ),
      );
      setCompressingPhoto(true);
      void procesarArchivoMultimediaCBLS(file)
        .then(async (processed) => {
          const compressedFile = processed?.archivoProcesado || file;
          setPhotoFile(compressedFile);
          const temp = await comprimirFotoTemporalCBLS(compressedFile, 1280, 0.8);
          setFotoTemporal(temp);
        })
        .catch(async () => {
          const temp = await comprimirFotoTemporalCBLS(file, 1280, 0.8);
          setFotoTemporal(temp);
        })
        .finally(() => setCompressingPhoto(false));
      e.target.value = '';
      return;
    }

    if (file.type.startsWith('video/')) {
      const check = validarPesoMultimediaCBLS(file, 'video');
      if (!check.ok) {
        setMediaError(check.error);
        e.target.value = '';
        return;
      }
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
      setVideoFile(file);
      setVideoPreviewUrl(URL.createObjectURL(file));
      e.target.value = '';
      return;
    }

    if (file.type.startsWith('audio/')) {
      const check = validarPesoMultimediaCBLS(file, 'audio');
      if (!check.ok) {
        setMediaError(check.error);
        e.target.value = '';
        return;
      }
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
      setAudioFile(file);
      setAudioPreviewUrl(URL.createObjectURL(file));
      e.target.value = '';
      return;
    }

    setMediaError('Formato no compatible. Selecciona foto, video o audio.');
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setSaving(true);
    try {
      const sinEspecie = unknownMode || !selectedSpecies;
      let resolvedFoto = fotoTemporal;
      if (photoFile && !resolvedFoto) {
        resolvedFoto = await comprimirFotoTemporalCBLS(photoFile, 1280, 0.8);
      }
      const expressFields = armarRegistroCapturaExpressCBLS({
        especieSeleccionada: sinEspecie ? null : selectedSpecies,
        esPorIdentificar: sinEspecie,
        fotoTemporal: resolvedFoto,
        fotoNombreArchivo: resolvedFoto
          ? fotoNombreArchivo ||
            generarNombreFotoTemporalCBLS(
              photoFile?.name,
              sinEspecie ? 'camara_trampa' : selectedSpecies?.commonName,
            )
          : null,
      });

      const cleanEstacion = estacionId.trim() || `${BRIGADA_ANCHORS[brigada].prefix}-01`;
      const mediaInput: SightingMediaInput | undefined =
        photoFile || videoFile || audioFile
          ? {
              photoFile: photoFile ?? undefined,
              videoFile: videoFile ?? undefined,
              audioBlob: audioFile ?? undefined,
              audioMimeType: audioFile?.type || undefined,
            }
          : undefined;

      await onSave(
        {
          ...expressFields,
          individualCount: Math.max(1, Math.min(500, individualCount)),
          observationMethod: 'Cámara trampa',
          origen: 'camara_trampa',
          estacionId: cleanEstacion,
          sourceDetail: cleanEstacion,
          vitalStatus: 'Vivo',
          enCbls: true,
          corredorNombre: NOMBRE_CORREDOR_CBLS,
          canton: BRIGADA_TO_CANTON[brigada],
          brigadaUsuario: brigada,
          estadoValidacion: ESTADOS_VALIDACION_CBLS.PENDIENTE_REVISION,
          gpsAccuracyM,
          idCertainty: sinEspecie
            ? 'Requiere revisión curatorial'
            : 'Confirmada en campo',
          observedDate,
          observedTime,
          observer: currentUser.observerName,
          observerCode: currentUser.observerCode,
          latitude,
          longitude,
          elevationM,
          locality: locality.trim() || `Cámara Trampa ${cleanEstacion} · ${brigada}`,
          holdridgeZone,
          microhabitat: `Estación de fototrampeo ${cleanEstacion}`,
          notes: notes.trim()
            ? `[Cámara Trampa · ${cleanEstacion}] ${notes.trim()}`
            : `[Cámara Trampa · ${cleanEstacion}] Registro capturado para validación curatorial.`,
          weatherCondition: 'Despejado',
        },
        mediaInput,
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  const mapPoint = getPuntoMapaActualCBLS();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-trap-modal-title"
      className="fixed inset-0 z-[75] flex items-end justify-center bg-[#020805]/85 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-emerald-700/60 bg-[#071711] text-emerald-50 shadow-2xl sm:rounded-2xl">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-emerald-900/70 bg-[#091a14] px-5 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
              <Camera className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h3
                id="camera-trap-modal-title"
                className="truncate text-base font-bold text-white"
              >
                Registrar Cámara Trampa
              </h3>
              <p className="truncate text-xs text-emerald-200/75">
                Entra como pendiente hasta ser validado en curaduría
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar registro de cámara trampa"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-800/70 bg-[#0b1f18] text-emerald-200 hover:border-emerald-400/50 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="space-y-4 overflow-y-auto px-5 py-4">
            {/* Brigade & Station */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-emerald-100">
                1. Brigada y estación de fototrampeo
              </p>
              <div className="grid grid-cols-3 gap-2">
                {BRIGADAS_TERRITORIALES_CBLS.map((b) => {
                  const active = brigada === b;
                  return (
                    <button
                      key={b}
                      type="button"
                      onClick={() => {
                        setBrigada(b);
                        const nextAnchor = BRIGADA_ANCHORS[b];
                        setEstacionId((prev) =>
                          /^CT-(TZ|DT|LC)-/.test(prev)
                            ? prev.replace(/^CT-(TZ|DT|LC)/, nextAnchor.prefix)
                            : `${nextAnchor.prefix}-01`,
                        );
                        setLocality(nextAnchor.label);
                      }}
                      className={`min-h-10 rounded-xl border px-2 text-xs font-semibold transition ${
                        active
                          ? 'border-emerald-400 bg-emerald-500/20 text-white'
                          : 'border-emerald-900/80 bg-[#0b1f18] text-emerald-200 hover:border-emerald-600/60'
                      }`}
                    >
                      {b}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="ct-station-id"
                    className="mb-1 block text-[11px] text-emerald-300/80"
                  >
                    Código de estación
                  </label>
                  <input
                    id="ct-station-id"
                    type="text"
                    required
                    maxLength={40}
                    value={estacionId}
                    onChange={(e) => setEstacionId(e.target.value)}
                    placeholder="CT-TZ-01"
                    className={`${inputClassName} min-h-10 font-mono text-xs`}
                  />
                </div>
                <div>
                  <label
                    htmlFor="ct-date"
                    className="mb-1 block text-[11px] text-emerald-300/80"
                  >
                    Fecha captura
                  </label>
                  <input
                    id="ct-date"
                    type="date"
                    required
                    value={observedDate}
                    onChange={(e) => setObservedDate(e.target.value)}
                    className={`${inputClassName} min-h-10 text-xs`}
                  />
                </div>
                <div>
                  <label
                    htmlFor="ct-time"
                    className="mb-1 block text-[11px] text-emerald-300/80"
                  >
                    Hora captura
                  </label>
                  <input
                    id="ct-time"
                    type="time"
                    required
                    value={observedTime}
                    onChange={(e) => setObservedTime(e.target.value)}
                    className={`${inputClassName} min-h-10 text-xs`}
                  />
                </div>
              </div>
            </div>

            {/* GPS Block */}
            <div className="space-y-2 rounded-xl border border-emerald-800/60 bg-[#0b1f18] p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-emerald-300/85">
                    Ubicación GPS · Brigada {brigada}
                  </p>
                  <p className="break-words font-mono text-xs text-emerald-100">
                    {gpsStatus}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowCoordsEdit((p) => !p)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-700/60 bg-[#071711] px-2 text-[11px] font-medium text-emerald-200 hover:border-emerald-400/60"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Ajustar
                  </button>
                  <button
                    type="button"
                    onClick={fetchGps}
                    disabled={locating}
                    title="Actualizar GPS"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-700/60 bg-[#071711] text-emerald-300 hover:border-emerald-400/60 disabled:opacity-50"
                  >
                    <Compass className={`h-4 w-4 ${locating ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {isCoarseGps && (
                <p className="flex items-start gap-1.5 rounded-lg border border-amber-400/40 bg-amber-950/30 px-2.5 py-1.5 text-[11px] text-amber-100">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                  Señal aproximada o fuera del CBLS: verifica o ingresa las coordenadas reales de la cámara trampa.
                </p>
              )}

              {showCoordsEdit && (
                <div className="space-y-2 border-t border-emerald-800/60 pt-2">
                  {mapPoint.lat !== null && mapPoint.lng !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        gpsReqRef.current += 1;
                        const mLat = mapPoint.lat!;
                        const mLng = mapPoint.lng!;
                        const mAlt =
                          mapPoint.altitud ?? estimateCblsElevationFromCoords(mLat, mLng);
                        setLatitude(mLat);
                        setLongitude(mLng);
                        setLatInput(mLat.toFixed(5));
                        setLngInput(mLng.toFixed(5));
                        setElevationM(mAlt);
                        setElevInput(String(mAlt));
                        setHoldridgeZone(detectHoldridgeZoneByElevation(mAlt));
                        setIsCoarseGps(false);
                        setGpsStatus(`${mLat.toFixed(5)}, ${mLng.toFixed(5)} · ${mAlt} m`);
                      }}
                      className="flex w-full items-center justify-between rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-100"
                    >
                      <span className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-emerald-300" />
                        Usar último punto del Mapa SIG
                      </span>
                      <span className="font-mono text-[10px]">
                        {mapPoint.lat.toFixed(4)}, {mapPoint.lng.toFixed(4)}
                      </span>
                    </button>
                  )}

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label htmlFor="ct-lat" className="mb-1 block text-[10px] text-emerald-300/80">
                        Latitud
                      </label>
                      <input
                        id="ct-lat"
                        type="text"
                        inputMode="decimal"
                        value={latInput}
                        onChange={(e) => {
                          setLatInput(e.target.value);
                          const n = Number.parseFloat(e.target.value.replace(',', '.'));
                          if (Number.isFinite(n) && n >= -90 && n <= 90) {
                            gpsReqRef.current += 1;
                            setLatitude(n);
                            setIsCoarseGps(false);
                            setGpsStatus(`${n.toFixed(5)}, ${longitude.toFixed(5)} · ${elevationM} m`);
                          }
                        }}
                        className="w-full rounded-lg border border-emerald-800 bg-[#071711] px-2 py-1.5 font-mono text-xs text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="ct-lng" className="mb-1 block text-[10px] text-emerald-300/80">
                        Longitud
                      </label>
                      <input
                        id="ct-lng"
                        type="text"
                        inputMode="decimal"
                        value={lngInput}
                        onChange={(e) => {
                          setLngInput(e.target.value);
                          const n = Number.parseFloat(e.target.value.replace(',', '.'));
                          if (Number.isFinite(n) && n >= -180 && n <= 180) {
                            gpsReqRef.current += 1;
                            setLongitude(n);
                            setIsCoarseGps(false);
                            setGpsStatus(`${latitude.toFixed(5)}, ${n.toFixed(5)} · ${elevationM} m`);
                          }
                        }}
                        className="w-full rounded-lg border border-emerald-800 bg-[#071711] px-2 py-1.5 font-mono text-xs text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="ct-alt" className="mb-1 block text-[10px] text-emerald-300/80">
                        Altitud (m)
                      </label>
                      <input
                        id="ct-alt"
                        type="text"
                        inputMode="numeric"
                        value={elevInput}
                        onChange={(e) => {
                          setElevInput(e.target.value);
                          const n = Number.parseInt(e.target.value, 10);
                          if (Number.isFinite(n) && n >= 0 && n <= 3820) {
                            setElevationM(n);
                            setHoldridgeZone(detectHoldridgeZoneByElevation(n));
                            setGpsStatus(`${latitude.toFixed(5)}, ${longitude.toFixed(5)} · ${n} m`);
                          }
                        }}
                        className="w-full rounded-lg border border-emerald-800 bg-[#071711] px-2 py-1.5 font-mono text-xs text-white"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Media from SD Card / Gallery / Files */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <p className="text-xs font-semibold text-emerald-100">
                  2. Evidencia de cámara trampa (foto, video o audio)
                </p>
                <span className="font-mono text-[10px] text-emerald-300/70">
                  1280 px · Vid ≤15 MB · Aud ≤8 MB
                </span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*,audio/*"
                onChange={handleMediaFile}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-emerald-700/80 bg-[#0b1f18] px-3 py-2 text-xs font-semibold text-emerald-100 transition hover:border-emerald-400/60"
              >
                <ImagePlus className="h-4 w-4 text-emerald-300" />
                Seleccionar foto, video o audio desde carrete / tarjeta SD
              </button>

              {mediaError && (
                <p role="alert" className="text-xs text-rose-300">
                  {mediaError}
                </p>
              )}

              {(photoPreviewUrl || videoPreviewUrl || audioPreviewUrl) && (
                <div className="space-y-2 rounded-xl border border-emerald-800/60 bg-[#091a14] p-2.5">
                  {photoPreviewUrl && (
                    <div className="flex items-center gap-2.5">
                      <img
                        src={photoPreviewUrl}
                        alt="Evidencia cámara trampa"
                        className="h-14 w-14 shrink-0 rounded-lg border border-emerald-500/40 object-cover"
                      />
                      <div className="min-w-0 flex-1 text-[11px]">
                        <p className="font-semibold text-emerald-200">
                          {compressingPhoto
                            ? 'Comprimiendo imagen (1280 px)…'
                            : 'Imagen lista para validación'}
                        </p>
                        <p className="truncate text-emerald-300/70">
                          {fotoNombreArchivo || photoFile?.name}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoFile(null);
                          setPhotoPreviewUrl(null);
                          setFotoTemporal(null);
                        }}
                        aria-label="Quitar fotografía"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/40 bg-rose-500/15 text-rose-200"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {videoPreviewUrl && videoFile && (
                    <div className="flex items-center gap-2.5">
                      <Video className="h-5 w-5 shrink-0 text-emerald-300" />
                      <div className="min-w-0 flex-1 text-[11px]">
                        <p className="truncate font-semibold text-emerald-200">
                          {videoFile.name}
                        </p>
                        <p className="font-mono text-emerald-300/70">
                          {(videoFile.size / (1024 * 1024)).toFixed(1)} MB
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setVideoFile(null);
                          setVideoPreviewUrl(null);
                        }}
                        aria-label="Quitar video"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/40 bg-rose-500/15 text-rose-200"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {audioPreviewUrl && (
                    <div className="flex items-center gap-2">
                      <audio controls preload="none" src={audioPreviewUrl} className="h-8 w-full" />
                      <button
                        type="button"
                        onClick={() => {
                          setAudioFile(null);
                          setAudioPreviewUrl(null);
                        }}
                        aria-label="Quitar audio"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-500/40 bg-rose-500/15 text-rose-200"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Species Picker */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-emerald-100">
                  3. Especie tentativa
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setUnknownMode((prev) => {
                      const next = !prev;
                      if (next) setSelectedSpeciesId('');
                      return next;
                    });
                  }}
                  className={`inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition ${
                    unknownMode
                      ? 'border-amber-400/70 bg-amber-500/20 text-amber-100'
                      : 'border-emerald-800/80 bg-[#0b1f18] text-emerald-200 hover:border-emerald-500/50'
                  }`}
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  Por identificar
                </button>
              </div>

              {!unknownMode && (
                <>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-300/60" />
                    <input
                      type="search"
                      value={speciesSearch}
                      onChange={(e) => setSpeciesSearch(e.target.value)}
                      placeholder="Ej. Puma, danta, tigrillo, tepezcuintle…"
                      className={`${inputClassName} min-h-10 pl-9 text-xs`}
                    />
                  </div>
                  <div className="grid max-h-32 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
                    {matchingSpecies.map((sp) => {
                      const active = sp.id === selectedSpeciesId;
                      return (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() => setSelectedSpeciesId(sp.id)}
                          className={`rounded-lg border px-2.5 py-2 text-left transition ${
                            active
                              ? 'border-emerald-400 bg-emerald-900/50 text-white'
                              : 'border-emerald-900/70 bg-[#0b1f18] text-emerald-100 hover:border-emerald-600/60'
                          }`}
                        >
                          <span className="block truncate text-xs font-semibold">
                            {sp.commonName}
                          </span>
                          <span className="block truncate text-[10px] italic text-emerald-300/75">
                            {sp.scientificName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Locality, Count & Notes */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="ct-loc" className="mb-1 block text-[11px] text-emerald-300/80">
                  Sector / Finca / Sendero
                </label>
                <input
                  id="ct-loc"
                  type="text"
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  placeholder="Ej. Finca El Roble, fila alta"
                  className={`${inputClassName} min-h-10 text-xs`}
                />
              </div>
              <div>
                <label htmlFor="ct-ind" className="mb-1 block text-[11px] text-emerald-300/80">
                  Individuos
                </label>
                <input
                  id="ct-ind"
                  type="number"
                  min={1}
                  max={500}
                  value={individualCount}
                  onChange={(e) =>
                    setIndividualCount(Math.max(1, Number.parseInt(e.target.value, 10) || 1))
                  }
                  className={`${inputClassName} min-h-10 font-mono text-xs`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="ct-notes" className="mb-1 block text-[11px] text-emerald-300/80">
                Nota de estación (opcional)
              </label>
              <input
                id="ct-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ej. Paso nocturno hacia naciente, individuo adulto…"
                className={`${inputClassName} min-h-10 text-xs`}
              />
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-emerald-900/70 bg-[#091a14] px-5 py-3.5">
            <Button tone="quiet" onClick={onClose} disabled={saving}>
              Cancelar
            </Button>
            <Button
              type="submit"
              tone="primary"
              disabled={saving || compressingPhoto}
              className="min-h-11 flex-1 sm:flex-none sm:px-6"
            >
              <Camera className="h-4 w-4" />
              {saving ? 'Guardando…' : 'Guardar para validación'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
