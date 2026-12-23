import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bird,
  Bug,
  Camera,
  Droplets,
  Hexagon,
  LayoutGrid,
  Leaf,
  PawPrint,
  Pencil,
  Plus,
  Search,
  Shell,
  Shuffle,
  Snail,
  Sprout,
  Trash2,
  Turtle,
  User,
  X,
} from 'lucide-react';
import dantaBackdrop from '../assets/images/danta_hero_backdrop_1795926062268.jpg';
import pumaBackdrop from '../assets/images/puma_hero_backdrop_1794610659168.jpg';
import quetzalBackdrop from '../assets/images/quetzal_hero_backdrop_1795926061504.jpg';
import ranaBackdrop from '../assets/images/rana_hero_backdrop_1795926066775.jpg';
import type {
  CurationStatus,
  EstatusMigratorioCBLS,
  RegionBiogeograficaCBLS,
  SightingEntry,
  SpeciesRecord,
  TaxonGroup,
  UserSession,
} from '../types/cbls';
import {
  aplicarPermisosEnInterfazCBLS,
  esAdministradorCatalogoCBLS,
  obtenerPermisosUsuarioCBLS,
} from '../utils/brigadistas';
import { clasificarAvistamientosCBLS } from '../utils/corredoresCr';
import {
  esEspeciePropiaCBLS,
  normalizarRegionBiogeograficaCBLS,
  REGION_BIOGEOGRAFICA_OPTIONS,
  type ScopeInventarioCBLS,
} from '../utils/biogeographicRegion';
import {
  getHoldridgeZoneInfo,
  getKingdomSchema,
  TAXON_COLOR_MAP,
  TAXON_GROUPS,
} from '../utils/ecology';
import {
  getSpeciesQuickRole,
  HABITAT_QUICK_FILTERS,
  speciesMatchesHabitat,
  type HabitatQuickFilterId,
} from '../utils/fieldGuide';
import {
  ESTATUS_MIGRATORIO_OPTIONS,
  normalizarEstatusMigratorioCBLS,
  obtenerEtiquetaEstatusMigratorioCBLS,
} from '../utils/migratoryStatus';
import { resolverFotoUrlEspecieCBLS } from '../utils/platformCore';
import { buildSpeciesPhotoGallery } from '../utils/sexualDimorphismCatalog';
import {
  contarCreditosPendientesCBLS,
  PendingCreditsAdminModal,
} from './PendingCreditsAdminModal';
import {
  Button,
  inputClassName,
  SpecimenImage,
  Surface,
} from './ui';

type CollectionSortMode = 'random' | 'scientific' | 'common';
const COLLECTION_BATCH_SIZE = 24;

const TAXON_ICON_MAP: Record<
  TaxonGroup,
  React.ComponentType<{ className?: string }>
> = {
  Aves: Bird,
  Anfibios: Droplets,
  Reptiles: Turtle,
  Mamíferos: PawPrint,
  Plantas: Leaf,
  Hongos: Sprout,
  Insectos: Bug,
  Arácnidos: Hexagon,
  Crustáceos: Shell,
  Moluscos: Snail,
};

interface TaxonBackdropConfig {
  image: string;
  objectPosition: string;
  scientificName: string;
}

const TODOS_BACKDROP: TaxonBackdropConfig = {
  image: pumaBackdrop,
  objectPosition: 'object-[center_32%]',
  scientificName: 'Puma concolor',
};

const TAXON_BACKDROP_MAP: Record<TaxonGroup, TaxonBackdropConfig> = {
  Aves: {
    image: quetzalBackdrop,
    objectPosition: 'object-[center_32%]',
    scientificName: 'Pharomachrus mocinno',
  },
  Anfibios: {
    image: ranaBackdrop,
    objectPosition: 'object-[center_42%]',
    scientificName: 'Agalychnis annae',
  },
  Reptiles: {
    image: '/species/bothriechis-schlegelii.jpg',
    objectPosition: 'object-center',
    scientificName: 'Bothriechis nubestris',
  },
  Mamíferos: {
    image: dantaBackdrop,
    objectPosition: 'object-[center_36%]',
    scientificName: 'Tapirus bairdii',
  },
  Plantas: {
    image: '/species/quercus-costaricensis.jpg',
    objectPosition: 'object-center',
    scientificName: 'Quercus costaricensis',
  },
  Hongos: {
    image: '/species/amanita-garabitoana.jpg',
    objectPosition: 'object-center',
    scientificName: 'Amanita garabitoana',
  },
  Insectos: {
    image: '/species/morpho-peleides.jpg',
    objectPosition: 'object-center',
    scientificName: 'Morpho peleides',
  },
  Arácnidos: {
    image: '/species/sericopelma-dota.jpg',
    objectPosition: 'object-center',
    scientificName: 'Sericopelma dota',
  },
  Crustáceos: {
    image:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/189730876/medium.jpg',
    objectPosition: 'object-center',
    scientificName: 'Potamocarcinus magnus',
  },
  Moluscos: {
    image:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/27732782/medium.jpeg',
    objectPosition: 'object-center',
    scientificName: 'Drymaeus bugabensis',
  },
};

const normalizeSortText = (value?: string | null): string =>
  (value || '').replace(/\s+/g, ' ').trim();

const hashSpeciesForShuffle = (id: string, seed: number): number => {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  for (let i = 0; i < id.length; i++) {
    h = Math.imul(h ^ id.charCodeAt(i), 0x85ebca6b) >>> 0;
    h = ((h << 13) | (h >>> 19)) >>> 0;
  }
  h = Math.imul(h ^ (h >>> 16), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
};

interface CollectionModuleProps {
  species: SpeciesRecord[];
  sightings: SightingEntry[];
  currentUser: UserSession | null;
  communityMode?: boolean;
  onOpenSpeciesDetail: (speciesId: string) => void;
  onEditSpecies?: (speciesId: string) => void;
  onQuickSighting: (speciesId: string) => void;
  onOpenNewSpecies: () => void;
  onSaveSpecies?: (
    record: SpeciesRecord,
    overrideAdminCode?: string,
  ) => Promise<boolean> | void;
  onDeleteSpecies: (speciesId: string) => Promise<boolean> | void;
}

export const CollectionModule: React.FC<CollectionModuleProps> = ({
  species,
  sightings,
  currentUser,
  communityMode = false,
  onOpenSpeciesDetail,
  onEditSpecies,
  onQuickSighting,
  onOpenNewSpecies,
  onSaveSpecies,
  onDeleteSpecies,
}) => {
  const [selectedTaxon, setSelectedTaxon] = useState<TaxonGroup | 'Todos'>(
    'Todos',
  );
  const [habitatFilter, setHabitatFilter] =
    useState<HabitatQuickFilterId>('todos');
  const [curationFilter, setCurationFilter] = useState<CurationStatus | 'Todos'>(
    'Todos',
  );
  const [migratoryFilter, setMigratoryFilter] = useState<
    EstatusMigratorioCBLS | 'Todos'
  >('Todos');
  const [inventoryScope, setInventoryScope] =
    useState<ScopeInventarioCBLS>('cbls');
  const [regionFilter, setRegionFilter] = useState<
    RegionBiogeograficaCBLS | 'Todas'
  >('Todas');
  const [sortBy, setSortBy] = useState<CollectionSortMode>('common');
  const [shuffleSeed, setShuffleSeed] = useState<number>(() =>
    Math.floor(Math.random() * 2147483647),
  );
  const [pendingCreditsOpen, setPendingCreditsOpen] = useState<boolean>(false);
  const pendingCreditsCounts = useMemo(
    () => contarCreditosPendientesCBLS(species),
    [species],
  );
  const permisos = useMemo(
    () => obtenerPermisosUsuarioCBLS(currentUser),
    [currentUser],
  );
  const isCatalogAdmin = esAdministradorCatalogoCBLS(currentUser) && !communityMode;
  const canAddSpecies = isCatalogAdmin && permisos.puedeAgregarEspecies;
  const canEditSpecies = isCatalogAdmin && permisos.puedeEditarEspecies;
  const canDeleteSpecies = isCatalogAdmin && permisos.puedeBorrarEspecies;

  useEffect(() => {
    aplicarPermisosEnInterfazCBLS(communityMode ? null : currentUser);
  }, [currentUser, communityMode, species.length]);
  const [query, setQuery] = useState<string>('');
  const [includeExternal, setIncludeExternal] = useState<boolean>(false);

  const { delCbls, externosCr, todos } = useMemo(
    () => clasificarAvistamientosCBLS(sightings),
    [sightings],
  );

  const activeSightings = includeExternal ? todos : delCbls;

  const sightingStatsBySpecies = useMemo(() => {
    const map = new Map<
      string,
      { sightingsCount: number; individuals: number; latestSighting?: SightingEntry }
    >();
    activeSightings.forEach((s) => {
      const prev = map.get(s.speciesId) ?? { sightingsCount: 0, individuals: 0 };
      const curKey = `${s.observedDate || ''} ${s.observedTime || ''} ${s.createdAt || ''}`;
      const prevKey = prev.latestSighting
        ? `${prev.latestSighting.observedDate || ''} ${prev.latestSighting.observedTime || ''} ${prev.latestSighting.createdAt || ''}`
        : '';
      const latestSighting =
        !prev.latestSighting || curKey.localeCompare(prevKey) > 0
          ? s
          : prev.latestSighting;
      map.set(s.speciesId, {
        sightingsCount: prev.sightingsCount + 1,
        individuals: prev.individuals + s.individualCount,
        latestSighting,
      });
    });
    return map;
  }, [activeSightings]);

  const cblsOnlySpeciesCount = useMemo(
    () => species.filter((sp) => esEspeciePropiaCBLS(sp)).length,
    [species],
  );

  const scopedSpecies = useMemo(() => {
    return species.filter((sp) => {
      if (inventoryScope === 'cbls' && !esEspeciePropiaCBLS(sp)) return false;
      if (
        regionFilter !== 'Todas' &&
        normalizarRegionBiogeograficaCBLS(sp.regionBiogeografica) !== regionFilter
      ) {
        return false;
      }
      return true;
    });
  }, [species, inventoryScope, regionFilter]);

  const taxonBreakdown = useMemo(() => {
    const total = Math.max(1, scopedSpecies.length);
    return TAXON_GROUPS.map((taxon) => {
      const spInTaxon = scopedSpecies.filter((s) => s.taxon === taxon);
      const count = spInTaxon.length;
      const pct = scopedSpecies.length > 0 ? Math.round((count / total) * 100) : 0;
      const individuals = spInTaxon.reduce(
        (acc, sp) => acc + (sightingStatsBySpecies.get(sp.id)?.individuals ?? 0),
        0,
      );
      return { taxon, count, pct, individuals };
    });
  }, [scopedSpecies, sightingStatsBySpecies]);

  const totalScopedIndividuals = useMemo(
    () => taxonBreakdown.reduce((acc, item) => acc + item.individuals, 0),
    [taxonBreakdown],
  );

  const filteredSpecies = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const filtered = scopedSpecies.filter((sp) => {
      if (selectedTaxon !== 'Todos' && sp.taxon !== selectedTaxon) return false;
      if (!speciesMatchesHabitat(sp, habitatFilter)) return false;
      if (curationFilter !== 'Todos' && sp.curationStatus !== curationFilter)
        return false;
      if (migratoryFilter !== 'Todos') {
        if (sp.taxon === 'Plantas' || sp.taxon === 'Hongos') return false;
        if (normalizarEstatusMigratorioCBLS(sp.estatusMigratorio) !== migratoryFilter)
          return false;
      }
      if (!normalized) return true;
      const zoneName = sp.holdridgeZone
        ? getHoldridgeZoneInfo(sp.holdridgeZone).name.toLowerCase()
        : '';
      return (
        sp.scientificName.toLowerCase().includes(normalized) ||
        sp.commonName.toLowerCase().includes(normalized) ||
        normalizarRegionBiogeograficaCBLS(sp.regionBiogeografica)
          .toLowerCase()
          .includes(normalized) ||
        (sp.botanicalGroup || '').toLowerCase().includes(normalized) ||
        (sp.locality || '').toLowerCase().includes(normalized) ||
        sp.catalogCode.toLowerCase().includes(normalized) ||
        zoneName.includes(normalized) ||
        getSpeciesQuickRole(sp).toLowerCase().includes(normalized)
      );
    });

    if (sortBy === 'random') {
      return [...filtered].sort(
        (a, b) =>
          hashSpeciesForShuffle(a.id, shuffleSeed) -
          hashSpeciesForShuffle(b.id, shuffleSeed),
      );
    }

    return [...filtered].sort((a, b) => {
      const primaryA = normalizeSortText(
        sortBy === 'scientific' ? a.scientificName : a.commonName,
      );
      const primaryB = normalizeSortText(
        sortBy === 'scientific' ? b.scientificName : b.commonName,
      );
      const primaryCmp = primaryA.localeCompare(primaryB, 'es', {
        sensitivity: 'base',
      });
      if (primaryCmp !== 0) return primaryCmp;

      const secondaryA = normalizeSortText(
        sortBy === 'scientific' ? a.commonName : a.scientificName,
      );
      const secondaryB = normalizeSortText(
        sortBy === 'scientific' ? b.commonName : b.scientificName,
      );
      return secondaryA.localeCompare(secondaryB, 'es', {
        sensitivity: 'base',
      });
    });
  }, [
    scopedSpecies,
    selectedTaxon,
    habitatFilter,
    curationFilter,
    migratoryFilter,
    query,
    sortBy,
    shuffleSeed,
  ]);

  const [visibleCount, setVisibleCount] = useState<number>(COLLECTION_BATCH_SIZE);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisibleCount(COLLECTION_BATCH_SIZE);
  }, [
    selectedTaxon,
    habitatFilter,
    curationFilter,
    migratoryFilter,
    inventoryScope,
    regionFilter,
    query,
    sortBy,
    shuffleSeed,
  ]);

  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el || visibleCount >= filteredSpecies.length) return;
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) =>
            Math.min(filteredSpecies.length, prev + COLLECTION_BATCH_SIZE),
          );
        }
      },
      { rootMargin: '360px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visibleCount, filteredSpecies.length]);

  const visibleSpecies = useMemo(
    () => filteredSpecies.slice(0, visibleCount),
    [filteredSpecies, visibleCount],
  );

  return (
    <div className="space-y-6">
      {/* Taxonomic percentage count */}
      <Surface className="divide-y divide-border">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Panel de conteo y representación taxonómica
            </h2>
            <p className="text-xs text-muted">
              Filtra la colección por grupo (% sobre {scopedSpecies.length} especies en{' '}
              {inventoryScope === 'cbls' ? 'CBLS' : 'CR'})
              {externosCr.length > 0 && !includeExternal && (
                <span className="ml-1.5 text-amber-200/85">
                  · +{externosCr.length} avist. fuera del CBLS
                </span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Ámbito del catálogo en colección"
              className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-emerald-900/80 bg-[#071711] p-1"
            >
              <button
                type="button"
                onClick={() => {
                  setInventoryScope('cbls');
                  setRegionFilter('Todas');
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  inventoryScope === 'cbls'
                    ? 'border border-emerald-400/55 bg-emerald-500/20 text-white'
                    : 'border border-transparent text-emerald-200/75 hover:text-white'
                }`}
              >
                Solo CBLS ({cblsOnlySpeciesCount})
              </button>
              <button
                type="button"
                onClick={() => setInventoryScope('nacional')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  inventoryScope === 'nacional'
                    ? 'border border-amber-400/55 bg-amber-500/15 text-amber-50'
                    : 'border border-transparent text-emerald-200/75 hover:text-white'
                }`}
              >
                Nacional CR ({species.length})
              </button>
            </div>
            <label className="inline-flex cursor-pointer select-none items-center gap-2 text-xs text-emerald-100">
              <span className="text-[11px] text-emerald-200/80">
                Incluir registros fuera del CBLS
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={includeExternal}
                onClick={() => setIncludeExternal((prev) => !prev)}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                  includeExternal
                    ? 'border-amber-400/70 bg-amber-500/35'
                    : 'border-emerald-700/70 bg-[#071711]'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                    includeExternal
                      ? 'translate-x-4 bg-amber-300'
                      : 'translate-x-0.5 bg-emerald-400/70'
                  }`}
                />
              </button>
            </label>
            {canEditSpecies && onSaveSpecies && (
              <button
                type="button"
                onClick={() => setPendingCreditsOpen(true)}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-orange-500/50 bg-orange-500/15 px-2.5 py-1 text-xs font-semibold text-orange-300 transition hover:border-orange-400 hover:bg-orange-500/25 hover:text-orange-200"
              >
                <Camera className="h-3.5 w-3.5 text-orange-400" />
                Créditos pendientes ({pendingCreditsCounts.totalPendientes})
              </button>
            )}
            {selectedTaxon !== 'Todos' && (
              <Button tone="quiet" onClick={() => setSelectedTaxon('Todos')}>
                Mostrar todos ({scopedSpecies.length})
              </Button>
            )}
          </div>
        </div>

        <div className="divide-y divide-border sm:grid sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-6">
          {/* Tarjeta "Todos" — seleccionada por defecto en color naranja */}
          {(() => {
            const isAllActive = selectedTaxon === 'Todos';
            return (
              <button
                key="Todos"
                type="button"
                onClick={() => setSelectedTaxon('Todos')}
                aria-pressed={isAllActive}
                className={`group relative flex min-h-[124px] w-full flex-col justify-between overflow-hidden bg-[#040706] p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-orange-400 ${
                  isAllActive
                    ? 'text-foreground ring-1 ring-inset ring-orange-500/50'
                    : 'hover:ring-1 hover:ring-inset hover:ring-emerald-400/25'
                }`}
              >
                <div className="pointer-events-none absolute inset-0 select-none overflow-hidden">
                  <img
                    src={TODOS_BACKDROP.image}
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                    className={`h-full w-full object-cover ${TODOS_BACKDROP.objectPosition} brightness-110 contrast-105 saturate-100 transition-all duration-300 ${
                      isAllActive
                        ? 'scale-[1.03] opacity-95'
                        : 'opacity-80 group-hover:scale-[1.03] group-hover:opacity-95'
                    }`}
                  />
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(4,7,6,0.02)_0%,rgba(4,7,6,0.28)_74%,rgba(3,10,7,0.58)_100%)]" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#030F0A]/80 via-[#030F0A]/15 to-[#040807]/45" />
                  {isAllActive && (
                    <div className="absolute inset-0 bg-orange-500/[0.07]" />
                  )}
                </div>

                <div className="relative z-10 flex items-center justify-between gap-2 [text-shadow:0_1px_4px_rgba(0,0,0,0.9)]">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md backdrop-blur-[2px] transition-colors ${
                        isAllActive
                          ? 'bg-orange-500/25 text-orange-400'
                          : 'bg-black/45 text-emerald-100/90'
                      }`}
                    >
                      <LayoutGrid className="h-4 w-4 shrink-0" />
                    </span>
                    <span
                      className={`truncate text-sm font-semibold transition-colors ${
                        isAllActive ? 'text-orange-400' : 'text-white'
                      }`}
                    >
                      Todos
                    </span>
                  </div>
                  <span
                    className={`font-mono text-xs font-medium ${
                      isAllActive ? 'text-orange-300' : 'text-emerald-100/95'
                    }`}
                  >
                    100%
                  </span>
                </div>

                <div className="relative z-10 mt-2 flex items-baseline gap-1.5 [text-shadow:0_1px_5px_rgba(0,0,0,0.95)]">
                  <span className="font-display text-2xl font-bold tabular-nums text-white">
                    {scopedSpecies.length}
                  </span>
                  <span className="text-xs font-medium text-emerald-50/90">
                    {totalScopedIndividuals > 0
                      ? `esp. · ${totalScopedIndividuals} ind.`
                      : 'esp. en vista'}
                  </span>
                </div>

                <div className="relative z-10 mt-3 space-y-1.5">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/65">
                    <div
                      className="h-full rounded-full transition-[width,background-color] duration-200"
                      style={{
                        width: scopedSpecies.length > 0 ? '100%' : '0%',
                        backgroundColor: isAllActive ? '#fb923c' : '#34d399',
                      }}
                    />
                  </div>
                  <p
                    className={`truncate text-right text-[10px] font-medium italic tracking-wide [text-shadow:0_1px_4px_rgba(0,0,0,0.95)] ${
                      isAllActive ? 'text-orange-200' : 'text-[#A7E8C3]'
                    }`}
                  >
                    {TODOS_BACKDROP.scientificName}
                  </p>
                </div>
              </button>
            );
          })()}

          {taxonBreakdown.map(({ taxon, count, pct, individuals }) => {
            const isActive = selectedTaxon === taxon;
            const TaxonIcon = TAXON_ICON_MAP[taxon];
            const backdrop = TAXON_BACKDROP_MAP[taxon];
            return (
              <button
                key={taxon}
                type="button"
                onClick={() =>
                  setSelectedTaxon((prev) => (prev === taxon ? 'Todos' : taxon))
                }
                aria-pressed={isActive}
                className={`group relative flex min-h-[124px] w-full flex-col justify-between overflow-hidden bg-[#040706] p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-orange-400 ${
                  isActive
                    ? 'text-foreground ring-1 ring-inset ring-orange-500/50'
                    : 'hover:ring-1 hover:ring-inset hover:ring-emerald-400/25'
                }`}
              >
                <div className="pointer-events-none absolute inset-0 select-none overflow-hidden">
                  <img
                    src={backdrop.image}
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                    className={`h-full w-full object-cover ${backdrop.objectPosition} brightness-110 contrast-105 saturate-100 transition-all duration-300 ${
                      isActive
                        ? 'scale-[1.03] opacity-95'
                        : 'opacity-80 group-hover:scale-[1.03] group-hover:opacity-95'
                    }`}
                  />
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(4,7,6,0.02)_0%,rgba(4,7,6,0.28)_74%,rgba(3,10,7,0.58)_100%)]" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#030F0A]/80 via-[#030F0A]/15 to-[#040807]/45" />
                  {isActive && (
                    <div className="absolute inset-0 bg-orange-500/[0.07]" />
                  )}
                </div>

                <div className="relative z-10 flex items-center justify-between gap-2 [text-shadow:0_1px_4px_rgba(0,0,0,0.9)]">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md backdrop-blur-[2px] transition-colors ${
                        isActive
                          ? 'bg-orange-500/25 text-orange-400'
                          : 'bg-black/45 text-emerald-100/90'
                      }`}
                    >
                      <TaxonIcon className="h-4 w-4 shrink-0" />
                    </span>
                    <span
                      className={`truncate text-sm font-semibold transition-colors ${
                        isActive ? 'text-orange-400' : 'text-white'
                      }`}
                    >
                      {taxon}
                    </span>
                  </div>
                  <span
                    className={`font-mono text-xs font-medium ${
                      isActive ? 'text-orange-300' : 'text-emerald-100/95'
                    }`}
                  >
                    {pct}%
                  </span>
                </div>

                <div className="relative z-10 mt-2 flex items-baseline gap-1.5 [text-shadow:0_1px_5px_rgba(0,0,0,0.95)]">
                  <span className="font-display text-2xl font-bold tabular-nums text-white">
                    {count}
                  </span>
                  <span className="text-xs font-medium text-emerald-50/90">
                    {individuals > 0 ? `esp. · ${individuals} ind.` : 'esp. de muestra'}
                  </span>
                </div>

                <div className="relative z-10 mt-3 space-y-1.5">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/65">
                    <div
                      className="h-full rounded-full transition-[width,background-color] duration-200"
                      style={{
                        width: `${Math.max(count > 0 ? 8 : 0, pct)}%`,
                        backgroundColor: isActive ? '#fb923c' : TAXON_COLOR_MAP[taxon],
                      }}
                    />
                  </div>
                  <p
                    className={`truncate text-right text-[10px] font-medium italic tracking-wide [text-shadow:0_1px_4px_rgba(0,0,0,0.95)] ${
                      isActive ? 'text-orange-200' : 'text-[#A7E8C3]'
                    }`}
                  >
                    {backdrop.scientificName}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </Surface>

      {/* Search Bar, Habitat Quick Guide & Curation Filter */}
      <Surface className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-emerald-300/85">
            ¿Dónde lo viste?:
          </span>
          {HABITAT_QUICK_FILTERS.map((h) => {
            const active = habitatFilter === h.id;
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => setHabitatFilter(h.id)}
                title={h.hint}
                className={`min-h-8 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-emerald-400 bg-emerald-500/20 text-white'
                    : 'border-emerald-900/80 bg-[#0b1f18] text-emerald-200/80 hover:border-emerald-600/60 hover:text-white'
                }`}
              >
                {h.label}
              </button>
            );
          })}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <select
              id="collection-sort-select"
              aria-label="Ordenar especies en colección"
              value={sortBy}
              onChange={(e) => {
                const next = e.target.value as CollectionSortMode;
                if (next === 'random') {
                  setShuffleSeed(Math.floor(Math.random() * 2147483647));
                }
                setSortBy(next);
              }}
              className="min-h-8 rounded-lg border border-emerald-800/80 bg-[#0b1f18] px-2.5 text-xs text-emerald-100 focus:border-emerald-400 focus:outline-none"
            >
              <option value="random">Ordenar: Aleatorio (mezclado)</option>
              <option value="scientific">Ordenar: Nombre científico (A–Z)</option>
              <option value="common">Ordenar: Nombre común (A–Z)</option>
            </select>
            {sortBy === 'random' && (
              <button
                type="button"
                onClick={() =>
                  setShuffleSeed(Math.floor(Math.random() * 2147483647))
                }
                title="Mezclar especies nuevamente"
                aria-label="Mezclar especies nuevamente"
                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-emerald-800/80 bg-[#0b1f18] px-2.5 text-xs text-emerald-200 transition-colors hover:border-emerald-500 hover:text-white"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Mezclar
              </button>
            )}
            {inventoryScope === 'nacional' && (
              <select
                aria-label="Filtrar por región biogeográfica"
                value={regionFilter}
                onChange={(e) =>
                  setRegionFilter(
                    e.target.value as RegionBiogeograficaCBLS | 'Todas',
                  )
                }
                className="min-h-8 rounded-lg border border-emerald-800/80 bg-[#0b1f18] px-2.5 text-xs text-emerald-100 focus:border-emerald-400 focus:outline-none"
              >
                <option value="Todas">Región: Todas</option>
                {REGION_BIOGEOGRAFICA_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className={canAddSpecies ? 'relative md:col-span-5' : 'relative md:col-span-6'}>
            <label htmlFor="collection-search" className="sr-only">
              Buscar por nombre científico, nombre común, localidad o código
            </label>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="collection-search"
              type="search"
              placeholder="Buscar por nombre científico, común, familia o código..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className={`${inputClassName} pl-10 pr-10`}
            />
            {query && (
              <button
                type="button"
                aria-label="Limpiar búsqueda"
                onClick={() => setQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className={canAddSpecies ? 'md:col-span-3' : 'md:col-span-3'}>
            <label htmlFor="migratory-select" className="sr-only">
              Filtrar por estatus migratorio
            </label>
            <select
              id="migratory-select"
              value={migratoryFilter}
              onChange={(e) =>
                setMigratoryFilter(
                  e.target.value as EstatusMigratorioCBLS | 'Todos',
                )
              }
              className={inputClassName}
            >
              <option value="Todos">Estatus migratorio: Todos</option>
              {ESTATUS_MIGRATORIO_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Estatus: {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className={canAddSpecies ? 'md:col-span-2' : 'md:col-span-3'}>
            <label htmlFor="curation-select" className="sr-only">
              Filtrar por estado de curaduría
            </label>
            <select
              id="curation-select"
              value={curationFilter}
              onChange={(e) =>
                setCurationFilter(e.target.value as CurationStatus | 'Todos')
              }
              className={inputClassName}
            >
              <option value="Todos">Curaduría: Todos</option>
              <option value="Validado">Curaduría: Validado</option>
              <option value="En revisión">Curaduría: En revisión</option>
              <option value="Borrador local">Curaduría: Borrador local</option>
            </select>
          </div>

          {canAddSpecies && (
            <div className="md:col-span-2">
              <Button
                id="btn-agregar-especie"
                data-accion="agregar-especie"
                tone="primary"
                onClick={onOpenNewSpecies}
                className="w-full"
              >
                <Plus className="h-4 w-4" />
                Nueva especie
              </Button>
            </div>
          )}
        </div>
      </Surface>

      {/* Filtered Specimen Cards (incremental lightweight thumbnails; secondary photos, tracks & sounds deferred to Ficha/Lightbox) */}
      {filteredSpecies.length > 0 ? (
        <>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visibleSpecies.map((sp) => {
            const stats = sightingStatsBySpecies.get(sp.id) ?? {
              sightingsCount: 0,
              individuals: 0,
              latestSighting: undefined,
            };
            const latestZone = stats.latestSighting
              ? getHoldridgeZoneInfo(stats.latestSighting.holdridgeZone)
              : null;

            const photoGallery = buildSpeciesPhotoGallery(sp);
            const deferredSlidesLabel =
              photoGallery.slides && photoGallery.slides.length >= 2
                ? photoGallery.variantKind === 'dimorfismo'
                  ? '♂ / ♀ · 2 fotos'
                  : 'Melánico · 2 fotos'
                : undefined;

            return (
              <Surface
                key={sp.id}
                className="flex flex-col justify-between divide-y divide-border overflow-hidden"
              >
                <div>
                  <div className="relative aspect-[4/3] w-full border-b border-border bg-[#040D09]">
                    <SpecimenImage
                      src={resolverFotoUrlEspecieCBLS(sp)}
                      resetKey={`${sp.id}:${sp.updatedAt}`}
                      alt={sp.commonName}
                      scientificName={sp.scientificName}
                      title={sp.commonName}
                      subtitle={`${sp.catalogCode} · ${sp.photoTag}`}
                      photoCredit={sp.fotoCredito}
                      photoLicense={sp.fotoLicencia}
                      photoSourceUrl={sp.fotoFuenteUrl}
                      lightboxSlides={photoGallery.slides}
                      deferredSlidesLabel={deferredSlidesLabel}
                      slideBadgePosition="top-right"
                      thumbnailMode
                      sexualDifferences={photoGallery.noteBody}
                      sexualDifferencesTitle={photoGallery.noteTitle}
                      className="h-full w-full"
                    />
                    <span className="pointer-events-none absolute left-2.5 top-2.5 z-[3] rounded-full border border-primary/35 bg-[#04110B]/90 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                      {sp.taxon === 'Plantas'
                        ? 'Flora · Fijada'
                        : sp.taxon === 'Hongos'
                          ? 'Fungi · Fijada'
                          : 'Muestra · Fijada'}
                    </span>
                    {!esEspeciePropiaCBLS(sp) && (
                      <span className="pointer-events-none absolute bottom-2.5 left-2.5 z-[3] rounded-full border border-amber-400/55 bg-[#120d05]/90 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                        {normalizarRegionBiogeograficaCBLS(sp.regionBiogeografica)}
                      </span>
                    )}
                  </div>

                  <div className="space-y-2 p-4">
                    <p className="text-xs text-muted">
                      <span className="font-mono">{sp.catalogCode}</span>
                      {' · '}
                      <span>{sp.taxon}</span>
                      {' · '}
                      <span
                        className={
                          sp.curationStatus === 'Validado'
                            ? 'text-secondary'
                            : 'text-muted'
                        }
                      >
                        {sp.curationStatus}
                      </span>
                      {' · '}
                      <span
                        className={
                          ['CR', 'EN', 'VU'].includes(sp.iucn) || sp.medicalAlert
                            ? 'font-mono font-semibold text-coral'
                            : 'font-mono text-muted'
                        }
                      >
                        {sp.medicalAlert
                          ? `UICN ${sp.iucn} · ${getKingdomSchema(sp.taxon).alertBadgeShort}`
                          : `UICN ${sp.iucn}`}
                      </span>
                    </p>

                    <div>
                      <h3 className="text-lg font-semibold text-foreground">
                        {sp.commonName}
                      </h3>
                      <p className="text-sm italic text-muted">
                        {sp.scientificName}
                      </p>
                      {(sp.botanicalGroup ||
                        (sp.estatusMigratorio &&
                          sp.estatusMigratorio !== 'por_confirmar')) && (
                        <p className="mt-0.5 text-[11px] font-medium text-secondary">
                          {[
                            sp.botanicalGroup,
                            sp.estatusMigratorio &&
                            sp.estatusMigratorio !== 'por_confirmar'
                              ? obtenerEtiquetaEstatusMigratorioCBLS(
                                  sp.estatusMigratorio,
                                )
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </div>

                    <p className="line-clamp-2 text-xs leading-relaxed text-foreground/85">
                      <span className="font-semibold text-emerald-300">Dato clave:</span>{' '}
                      {getSpeciesQuickRole(sp)}
                    </p>

                    <div className="space-y-1 pt-1 font-mono text-xs text-muted">
                      {stats.latestSighting && latestZone ? (
                        <>
                          <div>
                            <span>{stats.latestSighting.elevationM} m s.n.m.</span>
                            {' · '}
                            <span className="font-sans">{latestZone.shortName}</span>
                          </div>
                          {stats.latestSighting.observer && (
                            <p className="flex items-center gap-1 font-sans text-[11px] text-primary">
                              <User className="h-3 w-3 shrink-0 text-orange-400" />
                              <span className="truncate">
                                Avistado por:{' '}
                                <strong className="font-semibold text-orange-400">
                                  {stats.latestSighting.observer}
                                </strong>
                              </span>
                            </p>
                          )}
                        </>
                      ) : (
                        <span className="font-sans text-primary/85">
                          Especie de muestra · Lista para registrar avistamientos
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <div className="font-mono text-xs">
                    {stats.sightingsCount > 0 ? (
                      <>
                        <span className="font-semibold text-primary">
                          {stats.sightingsCount} avist.
                        </span>
                        <span className="text-muted">
                          {' '}
                          · {stats.individuals} ind.
                        </span>
                      </>
                    ) : (
                      <span className="font-semibold text-primary">
                        Solo muestra
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {canDeleteSpecies && (
                      <button
                        type="button"
                        data-accion="borrar-especie"
                        title="Eliminar especie (solo Administrador · Prof. Jorge Carvajal Vanegas)"
                        onClick={() => void onDeleteSpecies(sp.id)}
                        className="p-2 text-muted hover:text-coral transition-colors"
                        aria-label="Eliminar especie"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                    {canEditSpecies && onEditSpecies && (
                      <Button
                        tone="quiet"
                        data-accion="editar-especie"
                        title="Editar foto o datos sin salir de Colección"
                        onClick={() => onEditSpecies(sp.id)}
                        className="min-h-9 px-2.5 text-xs"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Editar
                      </Button>
                    )}
                    <Button
                      tone="quiet"
                      onClick={() => onQuickSighting(sp.id)}
                      className="min-h-9 px-2.5 text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Avist.
                    </Button>
                    <Button
                      tone="secondary"
                      onClick={() => onOpenSpeciesDetail(sp.id)}
                      className="min-h-9 px-3 text-xs"
                    >
                      Ficha
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </Surface>
            );
          })}
        </div>
        {visibleCount < filteredSpecies.length && (
          <div
            ref={loadMoreRef}
            className="flex flex-col items-center justify-center gap-2 pt-2"
          >
            <Button
              tone="quiet"
              onClick={() =>
                setVisibleCount((prev) =>
                  Math.min(filteredSpecies.length, prev + COLLECTION_BATCH_SIZE),
                )
              }
              className="min-h-10 px-5 text-xs"
            >
              Mostrar más especies ({filteredSpecies.length - visibleCount} restantes)
            </Button>
          </div>
        )}
        </>
      ) : (
        <Surface className="p-8 text-center">
          <h3 className="text-lg font-semibold text-foreground">
            No hay especies registradas en esta vista
          </h3>
          <p className="mt-1 text-sm text-muted">
            Inicia catalogando las especies observadas en el Corredor Biológico Los Santos.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            {species.length > 0 && (
              <Button
                tone="quiet"
                onClick={() => {
                  setQuery('');
                  setSelectedTaxon('Todos');
                  setHabitatFilter('todos');
                  setCurationFilter('Todos');
                  setMigratoryFilter('Todos');
                  setRegionFilter('Todas');
                }}
              >
                Restablecer filtros
              </Button>
            )}
            {canAddSpecies && (
              <Button
                data-accion="agregar-especie"
                tone="primary"
                onClick={onOpenNewSpecies}
              >
                Agregar especie manualmente
              </Button>
            )}
          </div>
        </Surface>
      )}

      {canEditSpecies && onSaveSpecies && (
        <PendingCreditsAdminModal
          open={pendingCreditsOpen}
          species={species}
          isAdmin={canEditSpecies}
          onSaveSpecies={onSaveSpecies}
          onClose={() => setPendingCreditsOpen(false)}
        />
      )}
    </div>
  );
};
