import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  GraduationCap,
  HelpCircle,
  Layers,
  Microscope,
  Mountain,
  Pencil,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  AcademiaNavigationTarget,
  AcademiaSalamandrasContent,
  AcademiaSalamandrasProgress,
  AcademiaStationId,
} from '../types/academia';
import type { UserSession } from '../types/cbls';
import {
  ACADEMIA_CONTENT_KEY,
  ACADEMIA_PROGRESS_KEY,
  createDefaultAcademiaProgress,
  createDefaultAcademiaSalamandrasContent,
} from '../utils/academiaSalamandrasData';
import { esAdministradorCatalogoCBLS } from '../utils/brigadistas';
import {
  idbGetAcademiaRecord,
  idbSaveAcademiaRecord,
} from '../utils/indexedDb';
import { refrescarFotoEspecieCacheCBLS } from '../utils/platformCore';
import { AcademiaEditorModal } from './AcademiaEditorModal';
import { PhotoCreditStrip } from './PhotoCreditStrip';
import { SpecimenImage, Surface } from './ui';

interface AcademiaModuleProps {
  currentUser: UserSession | null;
  communityMode?: boolean;
  navigationTarget?: AcademiaNavigationTarget | null;
  onClearNavigationTarget?: () => void;
}

const STATION_ORDER: AcademiaStationId[] = [
  'estacion-1',
  'estacion-2',
  'estacion-3',
  'estacion-4',
  'estacion-5',
];

const AcademiaMediaSlot: React.FC<{
  imageUrl?: string;
  imageCredit?: string;
  title: string;
  subtitle?: string;
  fallbackCaption: string;
  isAdmin: boolean;
  onEditClick?: () => void;
  compact?: boolean;
}> = ({
  imageUrl,
  imageCredit,
  title,
  subtitle,
  fallbackCaption,
  isAdmin,
  onEditClick,
  compact = false,
}) => {
  const cleanUrl = (imageUrl || '').trim();

  if (cleanUrl) {
    return (
      <div className="overflow-hidden rounded-lg border border-emerald-900/70 bg-[#040D09]">
        <div className={compact ? 'aspect-[16/10] w-full' : 'aspect-[4/3] w-full'}>
          <SpecimenImage
            src={cleanUrl}
            alt={title}
            scientificName={subtitle || title}
            title={title}
            subtitle={subtitle}
            photoCredit={imageCredit}
            className="h-full w-full"
          />
        </div>
        <PhotoCreditStrip credit={imageCredit} />
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col items-center justify-center rounded-lg border border-dashed border-emerald-800/70 bg-gradient-to-br from-[#081d15] via-[#05120d] to-[#040c09] px-4 text-center ${
        compact ? 'min-h-[118px] py-4' : 'min-h-[152px] py-5'
      }`}
    >
      <Camera className="mb-2 h-5 w-5 text-emerald-400/65" />
      <p className="text-xs font-medium text-emerald-100/85">{fallbackCaption}</p>
      <p className="mt-1 text-[11px] text-emerald-200/55">
        {isAdmin
          ? 'Espacio listo para fotografía propia desde «Editar módulo»'
          : 'Ilustración de campo administrada por coordinación CBLS'}
      </p>
      {isAdmin && onEditClick && (
        <button
          type="button"
          onClick={onEditClick}
          className="mt-2.5 inline-flex items-center gap-1 rounded-md border border-emerald-600/50 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-200 transition hover:bg-emerald-500/20"
        >
          <Pencil className="h-3 w-3" />
          Cargar imagen
        </button>
      )}
    </div>
  );
};

const ALTITUDE_TRANSECT_IMAGE_URL =
  '/assets/aistudio/Gemini_Generated_Image_f61a20ff9ce0455f_6e1d4f28.jpeg';

const TRANSECT_ANCHORS: ReadonlyArray<{ m: number; x: number; y: number }> = [
  { m: 1200, x: 148, y: 534 },
  { m: 1550, x: 306, y: 502 },
  { m: 1850, x: 554, y: 484 },
  { m: 2200, x: 800, y: 432 },
  { m: 2800, x: 1046, y: 384 },
  { m: 3400, x: 1292, y: 336 },
  { m: 3500, x: 1320, y: 330 },
];

function interpolateTransectPoint(elevationM: number): { x: number; y: number } {
  const clamped = Math.max(1200, Math.min(3500, elevationM));
  for (let i = 0; i < TRANSECT_ANCHORS.length - 1; i++) {
    const a = TRANSECT_ANCHORS[i];
    const b = TRANSECT_ANCHORS[i + 1];
    if (clamped >= a.m && clamped <= b.m) {
      const t = (clamped - a.m) / (b.m - a.m);
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
      };
    }
  }
  const last = TRANSECT_ANCHORS[TRANSECT_ANCHORS.length - 1];
  return { x: last.x, y: last.y };
}

function getShortTransectZoneLabel(elevationM: number): string {
  if (elevationM < 1900) return 'Los Santos / Rivas';
  if (elevationM < 2900) return 'El Empalme';
  return 'Cerro de la Muerte';
}

/**
 * Interactive elevation profile for Station 1 («Islas en el Cielo»)
 * layered directly over the Holdridge altitudinal corridor illustration.
 */
const AltitudeTransectSvg: React.FC<{
  elevationM: number;
  onSelectElevation?: (m: number) => void;
}> = ({ elevationM, onSelectElevation }) => {
  const { x: markerX, y: markerY } = interpolateTransectPoint(elevationM);
  const zoneLabel = getShortTransectZoneLabel(elevationM);

  const handleSvgClick = (event: React.MouseEvent<SVGSVGElement>) => {
    if (!onSelectElevation) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const svgX = ((event.clientX - rect.left) / rect.width) * 1600;
    const minX = TRANSECT_ANCHORS[0].x;
    const maxX = TRANSECT_ANCHORS[TRANSECT_ANCHORS.length - 1].x;
    const ratio = Math.max(0, Math.min(1, (svgX - minX) / (maxX - minX)));
    const rawM = 1200 + ratio * (3500 - 1200);
    const snappedM = Math.max(1200, Math.min(3500, Math.round(rawM / 50) * 50));
    onSelectElevation(snappedM);
  };

  return (
    <svg
      viewBox="0 0 1600 754"
      role="img"
      aria-label={`Perfil altitudinal interactivo de Holdridge a ${elevationM} metros sobre el nivel del mar (${zoneLabel})`}
      onClick={handleSvgClick}
      className="h-auto w-full cursor-pointer select-none rounded-lg"
    >
      <defs>
        <filter id="cblsMarkerGlow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id="cblsActiveBandTint" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#34d399" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* Base illustrated Holdridge altitudinal profile (cropped cleanly above static bottom bar) */}
      <image
        href={ALTITUDE_TRANSECT_IMAGE_URL}
        x="0"
        y="0"
        width="1600"
        height="900"
        preserveAspectRatio="xMidYMin slice"
      />

      {/* Live top-center altitude pill synced with the slider (replaces static 2.200 m badge) */}
      <g>
        <rect
          x="616"
          y="148"
          width="368"
          height="58"
          rx="14"
          fill="#0c261d"
          stroke="#5eead4"
          strokeWidth="2.5"
          filter="url(#cblsMarkerGlow)"
        />
        <text
          x="800"
          y="185"
          textAnchor="middle"
          fill="#f0fdf4"
          fontSize="26"
          fontWeight="700"
          fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
        >
          {elevationM.toLocaleString('es-CR')} m — {zoneLabel}
        </text>
      </g>

      {/* Soft luminous active zone column highlight */}
      <rect
        x={elevationM < 1900 ? 60 : elevationM < 2900 ? 554 : 1046}
        y="222"
        width={elevationM < 1900 ? 494 : elevationM < 2900 ? 492 : 494}
        height="474"
        fill="url(#cblsActiveBandTint)"
        className="pointer-events-none transition-all duration-300"
      />

      {/* Live sliding vertical elevation drop-line along the transect */}
      <line
        x1={markerX}
        y1={markerY + 14}
        x2={markerX}
        y2="695"
        stroke="#a7f3d0"
        strokeWidth="3.5"
        strokeDasharray="8 7"
        opacity="0.92"
      />

      {/* Glowing interactive position marker gliding along the mountain curve */}
      <circle
        cx={markerX}
        cy={markerY}
        r="24"
        fill="#34d399"
        opacity="0.24"
        filter="url(#cblsMarkerGlow)"
      />
      <circle
        cx={markerX}
        cy={markerY}
        r="13"
        fill="#10b981"
        stroke="#ffffff"
        strokeWidth="4.5"
        filter="url(#cblsMarkerGlow)"
      />

      {/* Floating readout tag right above the moving marker */}
      <g>
        <rect
          x={Math.min(1380, Math.max(80, markerX - 78))}
          y={Math.max(220, markerY - 62)}
          width="156"
          height="36"
          rx="9"
          fill="#04120c"
          fillOpacity="0.92"
          stroke="#6ee7b7"
          strokeWidth="2"
        />
        <text
          x={Math.min(1458, Math.max(158, markerX))}
          y={Math.max(244, markerY - 38)}
          textAnchor="middle"
          fill="#ecfdf5"
          fontSize="19"
          fontWeight="700"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
        >
          {elevationM.toLocaleString('es-CR')} m
        </text>
      </g>
    </svg>
  );
};

/**
 * Clean schematic diagram illustrating costal grooves between axilla and groin.
 */
const CostalGroovesSchematicSvg: React.FC = () => (
  <svg
    viewBox="0 0 460 118"
    role="img"
    aria-label="Esquema lateral de surcos costales entre axila e ingle en salamandras Plethodontidae"
    className="h-auto w-full max-w-md select-none"
  >
    {/* Stylized lateral salamander silhouette */}
    <path
      d="M 38 56 C 42 42, 68 38, 92 43 L 315 44 C 360 44, 410 49, 438 57 C 410 64, 360 66, 315 66 L 92 67 C 68 71, 42 68, 38 56 Z"
      fill="rgba(16,185,129,0.16)"
      stroke="#6ee7b7"
      strokeWidth="1.6"
    />
    {/* Eye & nasolabial groove */}
    <circle cx="62" cy="50" r="3" fill="#ecfdf5" />
    <line x1="46" y1="53" x2="46" y2="62" stroke="#fbbf24" strokeWidth="1.6" />
    {/* Forelimb (axilla) and hindlimb (groin) */}
    <path d="M 108 66 L 100 84 M 108 66 L 114 83" stroke="#6ee7b7" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M 288 66 L 281 84 M 288 66 L 296 83" stroke="#6ee7b7" strokeWidth="2.2" strokeLinecap="round" />

    {/* Costal grooves between axilla and groin */}
    {Array.from({ length: 13 }).map((_, i) => {
      const x = 122 + i * 12.6;
      return (
        <line
          key={i}
          x1={x}
          y1="45"
          x2={x}
          y2="65"
          stroke="#A7E8C3"
          strokeWidth="1.3"
          strokeOpacity="0.85"
        />
      );
    })}

    {/* Bracket showing Axilla -> Groin measurement zone */}
    <path
      d="M 116 32 L 116 26 L 282 26 L 282 32"
      fill="none"
      stroke="#fbbf24"
      strokeWidth="1.3"
    />
    <text
      x="199"
      y="19"
      textAnchor="middle"
      fill="#fde68a"
      fontSize="10"
      fontFamily="ui-monospace, SFMono-Regular, monospace"
    >
      Axila → Ingle: 13 (Bolitoglossa/Nototriton) · 17–21+ (Oedipina)
    </text>

    <text x="46" y="84" textAnchor="middle" fill="#fde68a" fontSize="9">
      Surco nasolabial
    </text>
    <text x="108" y="102" textAnchor="middle" fill="rgba(209,250,229,0.75)" fontSize="9">
      Axila
    </text>
    <text x="288" y="102" textAnchor="middle" fill="rgba(209,250,229,0.75)" fontSize="9">
      Ingle
    </text>
  </svg>
);

export const AcademiaModule: React.FC<AcademiaModuleProps> = ({
  currentUser,
  communityMode = false,
  navigationTarget = null,
  onClearNavigationTarget,
}) => {
  const isAdmin = esAdministradorCatalogoCBLS(currentUser) && !communityMode;

  const [content, setContent] = useState<AcademiaSalamandrasContent>(() =>
    createDefaultAcademiaSalamandrasContent(),
  );
  const [progress, setProgress] = useState<AcademiaSalamandrasProgress>(() =>
    createDefaultAcademiaProgress(),
  );
  const [activeStation, setActiveStation] =
    useState<AcademiaStationId>('estacion-1');
  const [elevationM, setElevationM] = useState<number>(2200);
  const [expandedAnatomyId, setExpandedAnatomyId] = useState<string | null>(
    'anat-respiracion',
  );
  const [genusFilter, setGenusFilter] = useState<
    'todos' | 'bolitoglossa' | 'nototriton' | 'oedipina'
  >('todos');
  const [highlightedSpeciesName, setHighlightedSpeciesName] = useState<
    string | null
  >(null);
  const [editorOpen, setEditorOpen] = useState<boolean>(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  // Load persisted content & formative progress from IndexedDB on mount (100% offline-ready)
  useEffect(() => {
    let active = true;
    void Promise.all([
      idbGetAcademiaRecord<AcademiaSalamandrasContent>(ACADEMIA_CONTENT_KEY).catch(
        () => undefined,
      ),
      idbGetAcademiaRecord<AcademiaSalamandrasProgress>(ACADEMIA_PROGRESS_KEY).catch(
        () => undefined,
      ),
    ]).then(([savedContent, savedProgress]) => {
      if (!active) return;
      if (savedContent && savedContent.stations) {
        setContent(savedContent);
      } else {
        const defaults = createDefaultAcademiaSalamandrasContent();
        void idbSaveAcademiaRecord(defaults).catch(() => undefined);
      }
      if (savedProgress && Array.isArray(savedProgress.checklistDoneIds)) {
        setProgress(savedProgress);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Respond to contextual "Ver regla de diagnóstico" jumps from Ficha
  useEffect(() => {
    if (!navigationTarget) return;
    setActiveStation(navigationTarget.stationId);
    if (navigationTarget.highlightGenus) {
      setGenusFilter(navigationTarget.highlightGenus);
    } else {
      setGenusFilter('todos');
    }
    setHighlightedSpeciesName(navigationTarget.highlightSpeciesName || null);
    onClearNavigationTarget?.();
  }, [navigationTarget, onClearNavigationTarget]);

  const persistProgress = useCallback(
    (updater: (prev: AcademiaSalamandrasProgress) => AcademiaSalamandrasProgress) => {
      setProgress((prev) => {
        const next = {
          ...updater(prev),
          updatedAt: new Date().toISOString(),
        };
        void idbSaveAcademiaRecord(next).catch(() => undefined);
        return next;
      });
    },
    [],
  );

  const handleSelectStation = (stationId: AcademiaStationId) => {
    setActiveStation(stationId);
    setHighlightedSpeciesName(null);
    persistProgress((prev) => ({
      ...prev,
      visitedStations: prev.visitedStations.includes(stationId)
        ? prev.visitedStations
        : [...prev.visitedStations, stationId],
    }));
  };

  const handleSaveContent = async (next: AcademiaSalamandrasContent) => {
    setContent(next);
    await idbSaveAcademiaRecord(next);

    // Opportunistically cache any custom non-data URLs in cbls-especies-v1 when online
    const customUrls = [
      ...next.estacion1Anatomia.map((c) => c.imagenUrl),
      ...next.estacion2Generos.map((c) => c.imagenUrl),
      ...next.estacion3Bolitoglossa.map((c) => c.imagenUrl),
      ...next.estacion4GuiaCautela.map((c) => c.imagenUrl),
      ...next.estacion4SimuladorCasos.map((c) => c.imagenUrl),
      next.estacion5BioseguridadImagenUrl,
      ...next.estacion5FotografiaPasos.map((c) => c.imagenUrl),
    ].filter(
      (u): u is string =>
        typeof u === 'string' &&
        Boolean(u.trim()) &&
        !u.trim().startsWith('data:'),
    );
    customUrls.forEach((url) => {
      void refrescarFotoEspecieCacheCBLS(url);
    });

    setSaveNotice('Cambios guardados en IndexedDB (disponibles offline).');
    window.setTimeout(() => setSaveNotice(null), 3500);
  };

  const handleRestoreDefaults = async () => {
    const defaults = createDefaultAcademiaSalamandrasContent();
    setContent(defaults);
    await idbSaveAcademiaRecord(defaults);
    setSaveNotice('Contenido base de Academia restaurado en IndexedDB.');
    window.setTimeout(() => setSaveNotice(null), 3500);
  };

  const activeAltitudeBand = useMemo(() => {
    return (
      content.altitudeBands.find(
        (b) => elevationM >= b.minM && elevationM <= b.maxM,
      ) ??
      content.altitudeBands[content.altitudeBands.length - 1]
    );
  }, [content.altitudeBands, elevationM]);

  const filteredGenera = useMemo(() => {
    if (genusFilter === 'todos') return content.estacion2Generos;
    return content.estacion2Generos.filter(
      (g) =>
        g.generoKey === genusFilter ||
        g.titulo.toLowerCase().includes(genusFilter),
    );
  }, [content.estacion2Generos, genusFilter]);

  const checklistDoneCount = content.estacion5BioseguridadChecklist.filter((i) =>
    progress.checklistDoneIds.includes(i.id),
  ).length;
  const simulatorCorrectCount = content.estacion4SimuladorCasos.filter((c) => {
    const chosenId = progress.simulatorAnswers[c.id];
    return c.opciones.some((o) => o.id === chosenId && o.esCorrecta);
  }).length;
  const mythCorrectCount = content.estacion5Mitos.filter((m) => {
    const ans = progress.mythAnswers[m.id];
    return ans !== undefined && ans === m.esVerdadero;
  }).length;

  const currentStationMeta = content.stations[activeStation];

  return (
    <div className="space-y-6 pb-8">
      {/* Top Academic Header & Admin Trigger */}
      <Surface className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-emerald-300/85">
              <span className="font-semibold text-primary">
                {content.subtituloGeneral}
              </span>
              <span aria-hidden="true">·</span>
              <span>{content.ejeGeografico}</span>
              <span aria-hidden="true">·</span>
              <span>Disponible offline</span>
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl [text-wrap:balance]">
              {content.tituloGeneral}
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              Curso interactivo autoguiado para brigadistas, curadores y comunidad del Corredor Biológico Los Santos. Los checklists, simuladores y retos de esta sección son estrictamente formativos y no modifican los conteos oficiales ni los rangos de la bitácora.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setEditorOpen(true)}
                className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-control border border-primary/50 bg-primary/15 px-4 text-xs font-semibold text-primary transition hover:bg-primary/25 focus-visible:outline-2 focus-visible:outline-primary"
              >
                <Pencil className="h-3.5 w-3.5" />
                Editar módulo
              </button>
            )}
          </div>
        </div>

        {/* Quiet Formative Progress Strip (tabular numbers, unboxed metadata) */}
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-3.5 text-xs text-muted">
          <span className="font-mono tabular-nums text-foreground">
            Estaciones exploradas: {progress.visitedStations.length}/5
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            Simulador sp.: {simulatorCorrectCount}/
            {content.estacion4SimuladorCasos.length}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            Bioseguridad 60 s: {checklistDoneCount}/
            {content.estacion5BioseguridadChecklist.length}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            Mitos en vereda: {mythCorrectCount}/{content.estacion5Mitos.length}
          </span>
        </div>

        {saveNotice && (
          <div
            role="status"
            className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-100"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{saveNotice}</span>
          </div>
        )}
      </Surface>

      {/* 5-Station Navigation Stepper */}
      <div
        role="tablist"
        aria-label="Estaciones de Academia CBLS: Salamandras"
        className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5"
      >
        {STATION_ORDER.map((stId) => {
          const st = content.stations[stId];
          const isActive = activeStation === stId;
          const isVisited = progress.visitedStations.includes(stId);
          return (
            <button
              key={stId}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleSelectStation(stId)}
              className={`flex min-h-12 flex-col justify-between rounded-card border p-3.5 text-left transition focus-visible:outline-2 focus-visible:outline-primary ${
                isActive
                  ? 'border-primary/70 bg-[#0d2a1f] text-white'
                  : 'border-border bg-surface text-foreground hover:border-emerald-600/50 hover:bg-[#091c15]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    isActive ? 'text-primary' : 'text-emerald-300/75'
                  }`}
                >
                  Estación {st.numero}
                </span>
                {isVisited && (
                  <span className="text-[10px] text-emerald-300/80">
                    {isActive ? 'Activa' : 'Vista'}
                  </span>
                )}
              </div>
              <p className="mt-1 line-clamp-2 text-xs font-semibold leading-snug">
                {st.titulo}
              </p>
            </button>
          );
        })}
      </div>

      {/* Contextual Deep-Link Notice from Ficha */}
      {highlightedSpeciesName && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-emerald-500/45 bg-[#092017] px-4 py-2.5 text-xs text-emerald-100">
          <span>
            Regla de diagnóstico abierta desde la ficha de{' '}
            <strong className="italic text-white">
              {highlightedSpeciesName}
            </strong>
            .
          </span>
          <button
            type="button"
            onClick={() => setHighlightedSpeciesName(null)}
            className="text-xs text-emerald-300 underline hover:text-white"
          >
            Ocultar aviso
          </button>
        </div>
      )}

      {/* Active Station Intro Header */}
      <div className="space-y-2 border-b border-border pb-4">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-xs text-emerald-300/80">
          <span className="font-mono font-semibold text-primary">
            Estación {currentStationMeta.numero}
          </span>
          <span aria-hidden="true">·</span>
          <span>{currentStationMeta.subtitulo}</span>
        </div>
        <h3 className="text-lg font-semibold text-foreground sm:text-xl">
          {currentStationMeta.titulo}
        </h3>
        <p className="max-w-3xl text-sm leading-relaxed text-muted">
          {currentStationMeta.resumen}
        </p>
        {currentStationMeta.notaDestacada && (
          <p className="pt-1 text-xs font-medium text-emerald-200/90">
            Clave de estación: {currentStationMeta.notaDestacada}
          </p>
        )}
      </div>

      {/* ===================================================================== */}
      {/* ESTACIÓN 1: GRADIENTE ALTITUDINAL Y ANATOMÍA                          */}
      {/* ===================================================================== */}
      {activeStation === 'estacion-1' && (
        <div className="space-y-8">
          {/* Interactive Altitude Gradient Sandbox */}
          <Surface className="p-5 sm:p-6">
            <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-base font-semibold text-foreground">
                      Gradiente altitudinal («Islas en el Cielo»)
                    </h4>
                    <p className="text-xs text-muted">
                      Desliza la altitud para recorrer el eje Los Santos – El Empalme – Cerro de la Muerte
                    </p>
                  </div>
                  <span className="font-mono text-lg font-semibold tabular-nums text-primary">
                    {elevationM.toLocaleString('es-CR')} m s. n. m.
                  </span>
                </div>

                <div className="overflow-hidden rounded-xl border border-emerald-900/70 bg-[#05120d]">
                  <AltitudeTransectSvg
                    elevationM={elevationM}
                    onSelectElevation={setElevationM}
                  />
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="academia-altitude-slider"
                    className="flex items-center justify-between text-xs text-emerald-200/85"
                  >
                    <span>Altitud simulada en el corredor</span>
                    <span className="font-mono tabular-nums text-primary">
                      {elevationM.toLocaleString('es-CR')} m
                    </span>
                  </label>
                  <input
                    id="academia-altitude-slider"
                    type="range"
                    min={1200}
                    max={3500}
                    step={50}
                    value={elevationM}
                    onChange={(e) => setElevationM(Number(e.target.value))}
                    className="h-2.5 w-full cursor-pointer accent-emerald-400"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {[
                      { label: 'Los Santos / Rivas (1.550 m)', m: 1550 },
                      { label: 'El Empalme (2.200 m)', m: 2200 },
                      { label: 'Cerro de la Muerte (3.400 m)', m: 3400 },
                    ].map((preset) => (
                      <button
                        key={preset.m}
                        type="button"
                        onClick={() => setElevationM(preset.m)}
                        className={`min-h-9 rounded-lg border px-2.5 text-xs font-medium transition ${
                          Math.abs(elevationM - preset.m) <= 100
                            ? 'border-primary/70 bg-primary/15 text-primary'
                            : 'border-border bg-background text-muted hover:text-foreground'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Dynamic Altitude Band Deck */}
              {activeAltitudeBand && (
                <div className="flex flex-col justify-between space-y-4 rounded-xl border border-emerald-800/60 bg-[#071812] p-4 sm:p-5 lg:col-span-5">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs text-emerald-300/85">
                      <Mountain className="h-4 w-4 text-primary" />
                      <span className="font-mono tabular-nums">
                        {activeAltitudeBand.minM.toLocaleString('es-CR')}–
                        {activeAltitudeBand.maxM.toLocaleString('es-CR')} m s. n. m.
                      </span>
                    </div>
                    <h5 className="text-base font-semibold text-white">
                      {activeAltitudeBand.nombre}
                    </h5>
                    <div className="space-y-2.5 border-t border-emerald-900/70 pt-3 text-xs leading-relaxed">
                      <div>
                        <p className="font-semibold text-emerald-200">
                          Microclima
                        </p>
                        <p className="text-emerald-100/80">
                          {activeAltitudeBand.clima}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-emerald-200">
                          Vegetación y refugios
                        </p>
                        <p className="text-emerald-100/80">
                          {activeAltitudeBand.vegetacion}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-emerald-200">
                          Ensamblaje esperado
                        </p>
                        <p className="text-emerald-100/85">
                          {activeAltitudeBand.especiesClave}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-emerald-900/70 pt-3 text-xs text-amber-200/90">
                    <span className="font-semibold">Nota de campo: </span>
                    {activeAltitudeBand.notasCampo}
                  </div>
                </div>
              )}
            </div>
          </Surface>

          {/* 5 Expandable Anatomy Cards */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="text-base font-semibold text-foreground">
                Anatomía diagnóstica de Plethodontidae
              </h4>
              <span className="text-xs text-muted">
                Toca cada rasgo para desplegar detalle y nota de campo
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {content.estacion1Anatomia.map((card, index) => {
                const isExpanded = expandedAnatomyId === card.id;
                return (
                  <Surface
                    key={card.id}
                    className="overflow-hidden transition-colors"
                  >
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedAnatomyId((curr) =>
                          curr === card.id ? null : card.id,
                        )
                      }
                      className="flex w-full items-start justify-between gap-3 p-4 text-left hover:bg-[#0a2118] focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 text-xs text-emerald-300/75">
                          <span className="font-mono font-semibold tabular-nums text-primary">
                            0{index + 1}
                          </span>
                          {card.etiqueta && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{card.etiqueta}</span>
                            </>
                          )}
                        </div>
                        <h5 className="text-sm font-semibold text-foreground sm:text-base">
                          {card.titulo}
                        </h5>
                        {card.subtitulo && (
                          <p className="text-xs text-muted">{card.subtitulo}</p>
                        )}
                      </div>
                      <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border text-emerald-200">
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="space-y-3 border-t border-border px-4 pb-4 pt-3.5">
                        <AcademiaMediaSlot
                          imageUrl={card.imagenUrl}
                          imageCredit={card.imagenCredito}
                          title={card.titulo}
                          subtitle={card.subtitulo}
                          fallbackCaption={`Referencia visual: ${card.titulo}`}
                          isAdmin={isAdmin}
                          onEditClick={() => setEditorOpen(true)}
                          compact
                        />
                        <p className="text-sm leading-relaxed text-foreground/90">
                          {card.descripcion}
                        </p>
                        {card.notasCampo && (
                          <p className="rounded-lg border border-emerald-900/70 bg-[#061610] px-3 py-2 text-xs leading-relaxed text-amber-100/90">
                            <strong className="text-amber-200">En vereda: </strong>
                            {card.notasCampo}
                          </p>
                        )}
                      </div>
                    )}
                  </Surface>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ESTACIÓN 2: COMPARADOR DE GÉNEROS Y MICROHÁBITATS                     */}
      {/* ===================================================================== */}
      {activeStation === 'estacion-2' && (
        <div className="space-y-6">
          {/* Interactive Genus Filter */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-surface p-1.5">
            {(
              [
                { id: 'todos', label: 'Todos los géneros (3)' },
                { id: 'bolitoglossa', label: 'Bolitoglossa' },
                { id: 'nototriton', label: 'Nototriton' },
                { id: 'oedipina', label: 'Oedipina' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setGenusFilter(opt.id)}
                className={`min-h-10 whitespace-nowrap rounded-lg px-3.5 text-xs font-medium transition ${
                  genusFilter === opt.id
                    ? 'bg-primary text-primary-foreground font-semibold'
                    : 'text-muted hover:text-foreground'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Genus Cards */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {filteredGenera.map((gen) => (
              <Surface
                key={gen.id}
                className="flex flex-col justify-between space-y-4 p-4 sm:p-5"
              >
                <div className="space-y-3.5">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-emerald-300/80">
                      <span>{gen.etiqueta || 'Género Plethodontidae'}</span>
                      {gen.rangoAltitudinal && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {gen.rangoAltitudinal}
                          </span>
                        </>
                      )}
                    </div>
                    <h4 className="text-lg font-semibold italic text-white">
                      {gen.titulo}
                    </h4>
                    {gen.subtitulo && (
                      <p className="text-xs text-muted">{gen.subtitulo}</p>
                    )}
                  </div>

                  <AcademiaMediaSlot
                    imageUrl={gen.imagenUrl}
                    imageCredit={gen.imagenCredito}
                    title={gen.titulo}
                    subtitle={gen.subtitulo}
                    fallbackCaption={`Morfología de ${gen.titulo}`}
                    isAdmin={isAdmin}
                    onEditClick={() => setEditorOpen(true)}
                    compact
                  />

                  <p className="text-sm leading-relaxed text-foreground/90">
                    {gen.descripcion}
                  </p>

                  <dl className="space-y-2 border-t border-border pt-3 text-xs">
                    {gen.tamano && (
                      <div>
                        <dt className="font-semibold text-emerald-200">Tamaño</dt>
                        <dd className="text-muted">{gen.tamano}</dd>
                      </div>
                    )}
                    {gen.extremidades && (
                      <div>
                        <dt className="font-semibold text-emerald-200">
                          Extremidades y dedos
                        </dt>
                        <dd className="text-muted">{gen.extremidades}</dd>
                      </div>
                    )}
                    {gen.surcosCostales && (
                      <div>
                        <dt className="font-semibold text-emerald-200">
                          Surcos costales
                        </dt>
                        <dd className="font-mono tabular-nums text-emerald-100">
                          {gen.surcosCostales}
                        </dd>
                      </div>
                    )}
                    {gen.microhabitat && (
                      <div>
                        <dt className="font-semibold text-emerald-200">
                          Microhábitat típico
                        </dt>
                        <dd className="text-muted">{gen.microhabitat}</dd>
                      </div>
                    )}
                  </dl>
                </div>

                {gen.notasCampo && (
                  <p className="border-t border-border pt-3 text-xs text-amber-100/90">
                    <strong className="text-amber-200">Clave de campo: </strong>
                    {gen.notasCampo}
                  </p>
                )}
              </Surface>
            ))}
          </div>

          {/* Comparative Matrix Table */}
          <Surface className="overflow-x-auto p-4 sm:p-5">
            <h4 className="mb-3 text-sm font-semibold text-foreground">
              Matriz rápida de diferenciación en campo
            </h4>
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-emerald-200/80">
                  <th className="py-2 pr-4 font-semibold">Género</th>
                  <th className="py-2 pr-4 font-semibold">Tamaño y cuerpo</th>
                  <th className="py-2 pr-4 font-semibold">Surcos costales</th>
                  <th className="py-2 pr-4 font-semibold">Extremidades</th>
                  <th className="py-2 font-semibold">Microhábitat clave</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 text-foreground/90">
                {content.estacion2Generos.map((g) => (
                  <tr key={g.id}>
                    <td className="py-2.5 pr-4 font-semibold italic text-white">
                      {g.titulo}
                    </td>
                    <td className="py-2.5 pr-4 text-muted">{g.tamano || '—'}</td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-primary">
                      {g.surcosCostales || '—'}
                    </td>
                    <td className="py-2.5 pr-4 text-muted">
                      {g.extremidades || '—'}
                    </td>
                    <td className="py-2.5 text-muted">{g.microhabitat || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Surface>

          {/* Highlighted Field Key: Costal Grooves */}
          <Surface className="p-5 sm:p-6">
            <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
              <div className="space-y-2.5 lg:col-span-6">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
                  <Microscope className="h-4 w-4" />
                  <span>Clave morfológica obligatoria</span>
                </div>
                <h4 className="text-base font-semibold text-white">
                  {content.estacion2NotaSurcos.titulo}
                </h4>
                <p className="text-sm leading-relaxed text-foreground/90">
                  {content.estacion2NotaSurcos.descripcion}
                </p>
                <p className="text-xs leading-relaxed text-emerald-200/85">
                  {content.estacion2NotaSurcos.notasCampo}
                </p>
              </div>
              <div className="flex justify-center rounded-xl border border-emerald-900/70 bg-[#05120d] p-4 lg:col-span-6">
                <CostalGroovesSchematicSvg />
              </div>
            </div>
          </Surface>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ESTACIÓN 3: FICHAS TÉCNICAS DE BOLITOGLOSSA                           */}
      {/* ===================================================================== */}
      {activeStation === 'estacion-3' && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {content.estacion3Bolitoglossa.map((sp) => {
            const isHighlighted =
              Boolean(highlightedSpeciesName) &&
              sp.titulo
                .toLowerCase()
                .includes(
                  (highlightedSpeciesName || '')
                    .toLowerCase()
                    .replace('bolitoglossa ', '')
                    .trim(),
                );

            return (
              <Surface
                key={sp.id}
                className={`flex flex-col justify-between space-y-4 p-5 ${
                  isHighlighted ? 'border-primary ring-1 ring-primary/40' : ''
                }`}
              >
                <div className="space-y-3.5">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-emerald-300/80">
                      {sp.rangoAltitudinal && (
                        <span className="font-mono font-semibold tabular-nums text-primary">
                          {sp.rangoAltitudinal}
                        </span>
                      )}
                      {sp.etiqueta && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{sp.etiqueta}</span>
                        </>
                      )}
                    </div>
                    <h4 className="text-lg font-semibold italic text-white">
                      {sp.titulo}
                    </h4>
                    {sp.subtitulo && (
                      <p className="text-xs text-muted">{sp.subtitulo}</p>
                    )}
                  </div>

                  <AcademiaMediaSlot
                    imageUrl={sp.imagenUrl}
                    imageCredit={sp.imagenCredito}
                    title={sp.titulo}
                    subtitle={sp.rangoAltitudinal}
                    fallbackCaption={`Fotografía diagnóstica: ${sp.titulo}`}
                    isAdmin={isAdmin}
                    onEditClick={() => setEditorOpen(true)}
                  />

                  <p className="text-sm leading-relaxed text-foreground/90">
                    {sp.descripcion}
                  </p>
                </div>

                {sp.notasCampo && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 px-3.5 py-2.5 text-xs leading-relaxed text-amber-100/95">
                    <strong className="text-amber-200">Regla de diagnóstico: </strong>
                    {sp.notasCampo}
                  </div>
                )}
              </Surface>
            );
          })}
        </div>
      )}

      {/* ===================================================================== */}
      {/* ESTACIÓN 4: ESPECIES CRÍPTICAS Y SIMULADOR DE CURADURÍA sp.           */}
      {/* ===================================================================== */}
      {activeStation === 'estacion-4' && (
        <div className="space-y-7">
          {/* Taxonomic Caution Guide */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {content.estacion4GuiaCautela.map((guide) => (
              <Surface key={guide.id} className="space-y-3 p-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-emerald-300/80">
                    <Compass className="h-3.5 w-3.5 text-primary" />
                    <span>{guide.etiqueta || 'Cautela taxonómica'}</span>
                  </div>
                  <h4 className="text-base font-semibold text-white">
                    {guide.titulo}
                  </h4>
                  {guide.subtitulo && (
                    <p className="text-xs text-muted">{guide.subtitulo}</p>
                  )}
                </div>
                {guide.imagenUrl && (
                  <AcademiaMediaSlot
                    imageUrl={guide.imagenUrl}
                    imageCredit={guide.imagenCredito}
                    title={guide.titulo}
                    subtitle={guide.subtitulo}
                    fallbackCaption={guide.titulo}
                    isAdmin={isAdmin}
                    onEditClick={() => setEditorOpen(true)}
                    compact
                  />
                )}
                <p className="text-sm leading-relaxed text-foreground/90">
                  {guide.descripcion}
                </p>
                {guide.notasCampo && (
                  <p className="border-t border-border pt-2.5 text-xs text-emerald-200/85">
                    {guide.notasCampo}
                  </p>
                )}
              </Surface>
            ))}
          </div>

          {/* Interactive Curation Simulator */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-base font-semibold text-foreground">
                  Simulador interactivo: «¿Especie exacta o sp.?»
                </h4>
                <p className="text-xs text-muted">
                  Elige la decisión curatorial correcta para cada escenario de campo ({simulatorCorrectCount}/{content.estacion4SimuladorCasos.length} acertados)
                </p>
              </div>
              {Object.keys(progress.simulatorAnswers).length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    persistProgress((prev) => ({
                      ...prev,
                      simulatorAnswers: {},
                    }))
                  }
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-border bg-surface px-3 text-xs font-medium text-muted hover:text-foreground"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reiniciar simulador
                </button>
              )}
            </div>

            <div className="space-y-4">
              {content.estacion4SimuladorCasos.map((simCase) => {
                const chosenId = progress.simulatorAnswers[simCase.id];
                const chosenOption = simCase.opciones.find(
                  (o) => o.id === chosenId,
                );

                return (
                  <Surface key={simCase.id} className="space-y-4 p-5">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-emerald-300/80">
                        <span className="font-semibold text-primary">
                          {simCase.titulo}
                        </span>
                        {simCase.altitud && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {simCase.altitud}
                            </span>
                          </>
                        )}
                      </div>
                      <p className="text-sm leading-relaxed text-foreground">
                        {simCase.contexto}
                      </p>
                      <p className="text-xs text-muted">
                        Evidencia disponible: {simCase.evidenciaDisponible}
                      </p>
                    </div>

                    {simCase.imagenUrl && (
                      <div className="max-w-md">
                        <AcademiaMediaSlot
                          imageUrl={simCase.imagenUrl}
                          imageCredit={simCase.imagenCredito}
                          title={simCase.titulo}
                          fallbackCaption={simCase.titulo}
                          isAdmin={isAdmin}
                          onEditClick={() => setEditorOpen(true)}
                          compact
                        />
                      </div>
                    )}

                    <div className="space-y-2">
                      {simCase.opciones.map((opt) => {
                        const isSelected = chosenId === opt.id;
                        const stateClass = !isSelected
                          ? 'border-border bg-background text-foreground hover:border-emerald-500/50'
                          : opt.esCorrecta
                            ? 'border-emerald-400 bg-emerald-500/15 text-white'
                            : 'border-rose-400 bg-rose-500/15 text-rose-100';

                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              persistProgress((prev) => ({
                                ...prev,
                                simulatorAnswers: {
                                  ...prev.simulatorAnswers,
                                  [simCase.id]: opt.id,
                                },
                              }))
                            }
                            className={`flex min-h-11 w-full items-start justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left text-xs leading-relaxed transition focus-visible:outline-2 focus-visible:outline-primary ${stateClass}`}
                          >
                            <span>{opt.texto}</span>
                            {isSelected &&
                              (opt.esCorrecta ? (
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                              ) : (
                                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                              ))}
                          </button>
                        );
                      })}
                    </div>

                    {chosenOption && (
                      <div
                        role="status"
                        className={`rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed ${
                          chosenOption.esCorrecta
                            ? 'border-emerald-500/45 bg-emerald-950/45 text-emerald-100'
                            : 'border-amber-500/45 bg-amber-950/35 text-amber-100'
                        }`}
                      >
                        <strong className="mr-1.5">
                          {chosenOption.esCorrecta
                            ? 'Decisión recomendada:'
                            : 'Criterio a corregir:'}
                        </strong>
                        {chosenOption.retroalimentacion}
                      </div>
                    )}
                  </Surface>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ESTACIÓN 5: BIOSEGURIDAD, FOTOGRAFÍA DIAGNÓSTICA Y MITOS              */}
      {/* ===================================================================== */}
      {activeStation === 'estacion-5' && (
        <div className="space-y-8">
          {/* 60-Second Biosecurity Checklist */}
          <Surface className="space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-emerald-300/85">
                  <ShieldCheck className="h-4 w-4 text-primary" />
                  <span>Prevención de Bd / Bsal · Estado guardado offline</span>
                </div>
                <h4 className="text-base font-semibold text-white">
                  Checklist de Bioseguridad en 60 segundos
                </h4>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="font-mono font-semibold tabular-nums text-primary">
                  {checklistDoneCount}/{content.estacion5BioseguridadChecklist.length} listos
                </span>
                {checklistDoneCount > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      persistProgress((prev) => ({
                        ...prev,
                        checklistDoneIds: [],
                      }))
                    }
                    className="text-xs text-muted underline hover:text-foreground"
                  >
                    Limpiar
                  </button>
                )}
              </div>
            </div>

            {content.estacion5BioseguridadImagenUrl && (
              <div className="max-w-lg">
                <AcademiaMediaSlot
                  imageUrl={content.estacion5BioseguridadImagenUrl}
                  imageCredit={content.estacion5BioseguridadImagenCredito}
                  title="Protocolo de bioseguridad en campo"
                  fallbackCaption="Referencia de bioseguridad Bd / Bsal"
                  isAdmin={isAdmin}
                  onEditClick={() => setEditorOpen(true)}
                  compact
                />
              </div>
            )}

            <div className="space-y-2.5">
              {content.estacion5BioseguridadChecklist.map((item) => {
                const checked = progress.checklistDoneIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() =>
                      persistProgress((prev) => ({
                        ...prev,
                        checklistDoneIds: checked
                          ? prev.checklistDoneIds.filter((id) => id !== item.id)
                          : [...prev.checklistDoneIds, item.id],
                      }))
                    }
                    className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition focus-visible:outline-2 focus-visible:outline-primary ${
                      checked
                        ? 'border-emerald-500/60 bg-emerald-950/40'
                        : 'border-border bg-background hover:border-emerald-700/60'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${
                        checked
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-emerald-600/70 bg-transparent'
                      }`}
                    >
                      {checked && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p
                        className={`text-sm font-semibold ${
                          checked ? 'text-emerald-200' : 'text-foreground'
                        }`}
                      >
                        {item.titulo}
                      </p>
                      <p className="text-xs leading-relaxed text-muted">
                        {item.descripcion}
                      </p>
                      {item.notasCampo && (
                        <p className="text-[11px] text-emerald-300/80">
                          {item.notasCampo}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </Surface>

          {/* 4-Step Diagnostic Photography Sequence */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="text-base font-semibold text-foreground">
                Secuencia de Fotografía Diagnóstica (4 tomas)
              </h4>
              <span className="text-xs text-muted">
                Sin manipular al individuo · Luz suave o con difusor
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {content.estacion5FotografiaPasos.map((step) => (
                <Surface key={step.id} className="space-y-3 p-4">
                  <div className="space-y-0.5">
                    {step.etiqueta && (
                      <p className="font-mono text-[11px] text-primary">
                        {step.etiqueta}
                      </p>
                    )}
                    <h5 className="text-sm font-semibold text-white">
                      {step.titulo}
                    </h5>
                    {step.subtitulo && (
                      <p className="text-xs text-muted">{step.subtitulo}</p>
                    )}
                  </div>

                  <AcademiaMediaSlot
                    imageUrl={step.imagenUrl}
                    imageCredit={step.imagenCredito}
                    title={step.titulo}
                    subtitle={step.subtitulo}
                    fallbackCaption={`Ejemplo visual: ${step.titulo}`}
                    isAdmin={isAdmin}
                    onEditClick={() => setEditorOpen(true)}
                    compact
                  />

                  <p className="text-xs leading-relaxed text-foreground/90">
                    {step.descripcion}
                  </p>
                  {step.notasCampo && (
                    <p className="text-[11px] text-amber-200/90">
                      {step.notasCampo}
                    </p>
                  )}
                </Surface>
              ))}
            </div>
          </div>

          {/* Myth Buster Challenge («Caza de Mitos en Vereda») */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-base font-semibold text-foreground">
                  Reto «Caza de Mitos en Vereda» (Verdadero / Falso)
                </h4>
                <p className="text-xs text-muted">
                  Evalúa 5 ideas frecuentes en campo ({mythCorrectCount}/{content.estacion5Mitos.length} aciertos · solo formativo)
                </p>
              </div>
              {Object.keys(progress.mythAnswers).length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    persistProgress((prev) => ({
                      ...prev,
                      mythAnswers: {},
                    }))
                  }
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-border bg-surface px-3 text-xs font-medium text-muted hover:text-foreground"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reintentar reto
                </button>
              )}
            </div>

            <div className="space-y-3">
              {content.estacion5Mitos.map((myth, idx) => {
                const chosen = progress.mythAnswers[myth.id];
                const answered = chosen !== undefined;
                const isCorrect = answered && chosen === myth.esVerdadero;

                return (
                  <Surface key={myth.id} className="space-y-3 p-4">
                    <div className="flex items-start gap-2.5">
                      <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <div className="space-y-1">
                        <span className="font-mono text-[11px] text-muted">
                          Tarjeta {idx + 1} de {content.estacion5Mitos.length}
                        </span>
                        <p className="text-sm font-medium leading-relaxed text-foreground">
                          {myth.afirmacion}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pl-6">
                      {[
                        { label: 'Verdadero', value: true },
                        { label: 'Falso', value: false },
                      ].map((btn) => {
                        const selected = chosen === btn.value;
                        const toneClass = !selected
                          ? 'border-border bg-background text-foreground hover:border-emerald-500/60'
                          : isCorrect
                            ? 'border-emerald-400 bg-emerald-500/20 text-white'
                            : 'border-rose-400 bg-rose-500/20 text-rose-100';
                        return (
                          <button
                            key={btn.label}
                            type="button"
                            onClick={() =>
                              persistProgress((prev) => ({
                                ...prev,
                                mythAnswers: {
                                  ...prev.mythAnswers,
                                  [myth.id]: btn.value,
                                },
                              }))
                            }
                            className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-4 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-primary ${toneClass}`}
                          >
                            {btn.label}
                          </button>
                        );
                      })}
                    </div>

                    {answered && (
                      <div
                        role="status"
                        className={`ml-6 rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed ${
                          isCorrect
                            ? 'border-emerald-500/45 bg-emerald-950/45 text-emerald-100'
                            : 'border-amber-500/45 bg-amber-950/35 text-amber-100'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {isCorrect ? (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                          ) : (
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                          )}
                          <span>
                            <strong>
                              {isCorrect ? 'Correcto.' : 'Revisemos este mito:'}
                            </strong>{' '}
                            {myth.explicacion}
                          </span>
                        </div>
                      </div>
                    )}
                  </Surface>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Station Stepper Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <span className="flex items-center gap-2 text-xs text-muted">
          <GraduationCap className="h-4 w-4 text-primary" />
          <span>
            Formación CBLS · Los avances educativos se guardan localmente y no alteran conteos oficiales
          </span>
        </span>
        <div className="flex items-center gap-2">
          {STATION_ORDER.indexOf(activeStation) > 0 && (
            <button
              type="button"
              onClick={() =>
                handleSelectStation(
                  STATION_ORDER[STATION_ORDER.indexOf(activeStation) - 1],
                )
              }
              className="min-h-10 rounded-control border border-border bg-surface px-3.5 text-xs font-medium text-foreground hover:border-primary/50"
            >
              Estación anterior
            </button>
          )}
          {STATION_ORDER.indexOf(activeStation) < STATION_ORDER.length - 1 && (
            <button
              type="button"
              onClick={() =>
                handleSelectStation(
                  STATION_ORDER[STATION_ORDER.indexOf(activeStation) + 1],
                )
              }
              className="inline-flex min-h-10 items-center gap-1.5 rounded-control bg-primary px-4 text-xs font-semibold text-primary-foreground hover:brightness-95"
            >
              <Layers className="h-3.5 w-3.5" />
              Siguiente estación
            </button>
          )}
        </div>
      </div>

      {/* Admin-Only Full Module Editor Modal */}
      {isAdmin && (
        <AcademiaEditorModal
          open={editorOpen}
          activeStation={activeStation}
          content={content}
          onSave={handleSaveContent}
          onRestoreDefaults={handleRestoreDefaults}
          onClose={() => setEditorOpen(false)}
        />
      )}
    </div>
  );
};
