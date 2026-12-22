import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  FileText,
  Filter,
} from 'lucide-react';
import type {
  BrigadistaProfile,
  EstatusMigratorioCBLS,
  RegionBiogeograficaCBLS,
  SightingEntry,
  SpeciesRecord,
  UserSession,
} from '../types/cbls';
import {
  generateDarwinCoreCsv,
  HOLDRIDGE_ZONES,
  TAXON_COLOR_MAP,
  TAXON_GROUPS,
} from '../utils/ecology';
import {
  esAvistamientoVerificado,
  formatBrigadaLabel,
} from '../utils/brigadistas';
import {
  AMBITO_REGISTRO_CBLS,
  esEspeciePropiaCBLS,
  normalizarRegionBiogeograficaCBLS,
  REGION_BIOGEOGRAFICA_OPTIONS,
  resolverAmbitoRegistroCBLS,
  type ScopeInventarioCBLS,
} from '../utils/biogeographicRegion';
import { formatElevationAmplitude } from '../utils/fieldGuide';
import { obtenerNombreAvistamientoCBLS } from '../utils/expressPhoto';
import { buildBrigadistaLeaderboard } from '../utils/ranks';
import {
  contarVerificadosPorEstatusMigratorioCBLS,
  ESTATUS_MIGRATORIO_OPTIONS,
  normalizarEstatusMigratorioCBLS,
  obtenerEtiquetaEstatusMigratorioCBLS,
} from '../utils/migratoryStatus';
import {
  coincideFiltroTipoEvidenciaCBLS,
  esEvidenciaIndirectaCBLS,
  getTipoEvidenciaBadgeClass,
  normalizarTipoEvidenciaCBLS,
  TIPOS_EVIDENCIA_CBLS,
  type FiltroTipoEvidenciaCBLS,
} from '../utils/evidencia';
import {
  BRIGADAS_TERRITORIALES_CBLS,
  type BrigadaTerritorialCBLS,
  type PeriodoConteoCBLS,
} from '../utils/platformCore';
import { BrigadeChallengeCard, BrigadistaLeaderboard } from './BrigadistaBadges';
import { Button, Surface } from './ui';

interface StatsModuleProps {
  species: SpeciesRecord[];
  sightings: SightingEntry[];
  brigadistas?: BrigadistaProfile[];
  currentUser?: UserSession | null;
  communityMode?: boolean;
  onOpenExpress?: () => void;
  onDeleteBrigadista?: (
    usuarioIdOrName: string,
  ) => Promise<{ ok: boolean; error?: string }>;
}

function computeDiversityMetrics(sightings: SightingEntry[]): {
  shannonH: number;
  pielouJ: number;
  observedRichness: number;
} {
  const countsBySpecies = new Map<string, number>();
  let totalN = 0;

  sightings.forEach((s) => {
    if (s.individualCount > 0) {
      countsBySpecies.set(
        s.speciesId,
        (countsBySpecies.get(s.speciesId) ?? 0) + s.individualCount,
      );
      totalN += s.individualCount;
    }
  });

  const richness = countsBySpecies.size;
  if (totalN === 0 || richness === 0) {
    return { shannonH: 0, pielouJ: 0, observedRichness: 0 };
  }

  let h = 0;
  countsBySpecies.forEach((count) => {
    const p = count / totalN;
    if (p > 0) {
      h -= p * Math.log(p);
    }
  });

  const j = richness > 1 ? h / Math.log(richness) : 1;
  return {
    shannonH: h,
    pielouJ: j,
    observedRichness: richness,
  };
}

export const StatsModule: React.FC<StatsModuleProps> = ({
  species,
  sightings,
  brigadistas,
  currentUser,
  communityMode = false,
  onOpenExpress,
  onDeleteBrigadista,
}) => {
  const [copiedCsv, setCopiedCsv] = useState<boolean>(false);
  const [inventoryScope, setInventoryScope] =
    useState<ScopeInventarioCBLS>('cbls');
  const [regionFilter, setRegionFilter] = useState<
    RegionBiogeograficaCBLS | 'Todas'
  >('Todas');
  const [validationFilter, setValidationFilter] = useState<
    'todos' | 'verificados'
  >('todos');
  const [migratoryFilter, setMigratoryFilter] = useState<
    'todos' | EstatusMigratorioCBLS
  >('todos');
  const [evidenciaFilter, setEvidenciaFilter] =
    useState<FiltroTipoEvidenciaCBLS>('todos');
  const [migratoryCardPeriodo, setMigratoryCardPeriodo] = useState<
    'todos' | PeriodoConteoCBLS
  >('todos');
  const [migratoryCardBrigada, setMigratoryCardBrigada] =
    useState<BrigadaTerritorialCBLS | null>(null);

  const speciesMap = useMemo(
    () => new Map(species.map((s) => [s.id, s])),
    [species],
  );

  const cblsOnlySpeciesCount = useMemo(
    () => species.filter((s) => esEspeciePropiaCBLS(s)).length,
    [species],
  );

  const scopedSpecies = useMemo(() => {
    return species.filter((s) => {
      if (inventoryScope === 'cbls' && !esEspeciePropiaCBLS(s)) return false;
      if (
        regionFilter !== 'Todas' &&
        normalizarRegionBiogeograficaCBLS(s.regionBiogeografica) !== regionFilter
      ) {
        return false;
      }
      return true;
    });
  }, [species, inventoryScope, regionFilter]);

  const scopedSightings = useMemo(() => {
    return sightings.filter((s) => {
      if (
        inventoryScope === 'cbls' &&
        resolverAmbitoRegistroCBLS(s) !== AMBITO_REGISTRO_CBLS.CBLS
      ) {
        return false;
      }
      if (regionFilter !== 'Todas') {
        const sp = speciesMap.get(s.speciesId);
        const reg = normalizarRegionBiogeograficaCBLS(
          s.regionBiogeografica ?? sp?.regionBiogeografica,
        );
        if (reg !== regionFilter) return false;
      }
      return true;
    });
  }, [sightings, inventoryScope, regionFilter, speciesMap]);

  const verifiedSightingsCount = useMemo(
    () => scopedSightings.filter((s) => esAvistamientoVerificado(s)).length,
    [scopedSightings],
  );

  const evidenciaSummary = useMemo(() => {
    let direct = 0;
    let indirect = 0;
    const byType: Record<string, number> = {};
    for (const t of TIPOS_EVIDENCIA_CBLS) {
      byType[t] = 0;
    }
    for (const s of scopedSightings) {
      if (validationFilter === 'verificados' && !esAvistamientoVerificado(s)) {
        continue;
      }
      const tipo = normalizarTipoEvidenciaCBLS(s.tipoEvidencia);
      byType[tipo] = (byType[tipo] ?? 0) + 1;
      if (esEvidenciaIndirectaCBLS(tipo)) {
        indirect += 1;
      } else {
        direct += 1;
      }
    }
    return { direct, indirect, total: direct + indirect, byType };
  }, [scopedSightings, validationFilter]);

  const filteredSightings = useMemo(() => {
    return scopedSightings.filter((s) => {
      if (validationFilter === 'verificados' && !esAvistamientoVerificado(s)) {
        return false;
      }
      if (migratoryFilter !== 'todos') {
        const sp = speciesMap.get(s.speciesId);
        const est = normalizarEstatusMigratorioCBLS(
          s.estatusMigratorio ?? sp?.estatusMigratorio,
        );
        if (est !== migratoryFilter) return false;
      }
      if (!coincideFiltroTipoEvidenciaCBLS(s, evidenciaFilter)) {
        return false;
      }
      return true;
    });
  }, [
    scopedSightings,
    validationFilter,
    migratoryFilter,
    evidenciaFilter,
    speciesMap,
  ]);

  const verifiedMigratoryBreakdown = useMemo(
    () =>
      contarVerificadosPorEstatusMigratorioCBLS(scopedSightings, {
        brigada: migratoryCardBrigada,
        periodo: migratoryCardPeriodo === 'todos' ? null : migratoryCardPeriodo,
        brigadistas,
        soloCbls: inventoryScope === 'cbls',
      }),
    [
      scopedSightings,
      migratoryCardBrigada,
      migratoryCardPeriodo,
      brigadistas,
      inventoryScope,
    ],
  );

  const verifiedMigratoryTotal = useMemo(
    () =>
      Object.values(verifiedMigratoryBreakdown).reduce(
        (sum, count) => sum + count,
        0,
      ),
    [verifiedMigratoryBreakdown],
  );

  const diversity = useMemo(
    () => computeDiversityMetrics(filteredSightings),
    [filteredSightings],
  );

  const elevationDisplay = useMemo(
    () => formatElevationAmplitude(filteredSightings),
    [filteredSightings],
  );

  const totalIndividualsCount = useMemo(
    () => filteredSightings.reduce((sum, s) => sum + s.individualCount, 0),
    [filteredSightings],
  );

  const taxonSeries = useMemo(() => {
    return TAXON_GROUPS.map((taxon) => {
      const individuals = filteredSightings.reduce((acc, s) => {
        const sp = speciesMap.get(s.speciesId);
        return sp?.taxon === taxon ? acc + s.individualCount : acc;
      }, 0);
      const obsCount = filteredSightings.filter(
        (s) => speciesMap.get(s.speciesId)?.taxon === taxon,
      ).length;
      return { taxon, individuals, obsCount };
    });
  }, [filteredSightings, speciesMap]);

  const maxTaxonIndividuals = Math.max(
    5,
    ...taxonSeries.map((d) => d.individuals),
  );

  const holdridgeSeries = useMemo(() => {
    return HOLDRIDGE_ZONES.map((zone) => {
      const obsCount = filteredSightings.filter(
        (s) => s.holdridgeZone === zone.id,
      ).length;
      const individuals = filteredSightings
        .filter((s) => s.holdridgeZone === zone.id)
        .reduce((acc, s) => acc + s.individualCount, 0);
      return { zone, obsCount, individuals };
    });
  }, [filteredSightings]);

  const maxZoneObs = Math.max(5, ...holdridgeSeries.map((d) => d.obsCount));

  const iucnSummary = useMemo(() => {
    const order: Array<{ code: SpeciesRecord['iucn']; name: string }> = [
      { code: 'CR', name: 'En peligro crítico (CR)' },
      { code: 'EN', name: 'En peligro (EN)' },
      { code: 'VU', name: 'Vulnerable (VU)' },
      { code: 'NT', name: 'Casi amenazada (NT)' },
      { code: 'LC', name: 'Preocupación menor (LC)' },
    ];
    return order.map((item) => ({
      ...item,
      count: scopedSpecies.filter((s) => s.iucn === item.code).length,
    }));
  }, [scopedSpecies]);

  const triggerDownload = (
    filename: string,
    content: string,
    mimeType: string,
  ) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadDarwinCore = () => {
    const csv = generateDarwinCoreCsv(
      species,
      filteredSightings,
      currentUser,
      communityMode,
    );
    const suffix =
      validationFilter === 'verificados' ? '_GradoCientifico' : '';
    triggerDownload(
      `Bitacora_CBLS_DarwinCore${suffix}_${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      'text/csv;charset=utf-8;',
    );
  };

  const handleDownloadAnalyticalReport = () => {
    const totalInd = filteredSightings.reduce(
      (sum, s) => sum + s.individualCount,
      0,
    );
    const rankedBrigadistas = buildBrigadistaLeaderboard(
      filteredSightings,
      species,
      {
        includeRegisteredTeam: false,
        brigadistas,
      },
    );
    const filterLabel =
      validationFilter === 'verificados'
        ? 'Solo Grado Científico (Verificados por Curador)'
        : 'Todos los registros (Verificados + Observaciones de campo)';
    const lines = [
      'INFORME CIENTÍFICO Y AUDITORÍA DE BIODIVERSIDAD — BITÁCORA CBLS',
      'Corredor Biológico Los Santos (Tarrazú · Dota · León Cortés, Costa Rica)',
      `Fecha de emisión: ${new Date().toISOString().slice(0, 10)}`,
      `Filtro de calidad: ${filterLabel}`,
      '------------------------------------------------------------------------',
      `Ámbito ecológico: ${inventoryScope === 'cbls' ? 'Inventario exclusivo CBLS' : 'Inventario nacional completo (Costa Rica)'}`,
      `Especies catalogadas en ámbito: ${scopedSpecies.length} taxones`,
      `Riqueza observada: ${diversity.observedRichness} especies`,
      `Avistamientos incluidos: ${filteredSightings.length} entradas (${verifiedSightingsCount} verificados en ámbito)`,
      `Individuos contabilizados (N): ${totalInd} especímenes`,
      `Índice de Shannon-Wiener (H'): ${diversity.shannonH.toFixed(3)} nats`,
      `Equitatividad de Pielou (J'): ${diversity.pielouJ.toFixed(3)}`,
      '',
      'RANKING DE BRIGADISTAS CBLS (CONTEOS E INSIGNIAS):',
      ...(rankedBrigadistas.length > 0
        ? rankedBrigadistas.map(
            (b, i) =>
              `#${i + 1} ${b.name} [${formatBrigadaLabel(b.brigada)}] — ${b.progress.actual.titulo} (N${b.progress.actual.nivel}): ${b.sightingsCount} avistamientos | ${b.individualsCount} individuos | ${b.distinctSpeciesCount} especies`,
          )
        : ['- Sin avistamientos en el conjunto filtrado.']),
      '',
      'DISTRIBUCIÓN POR GRUPO TAXONÓMICO:',
      ...taxonSeries.map(
        (t) =>
          `- ${t.taxon}: ${t.obsCount} avistamientos | ${t.individuals} individuos`,
      ),
      '',
      'DISTRIBUCIÓN ALTITUDINAL POR ZONA DE VIDA HOLDRIDGE:',
      ...holdridgeSeries.map(
        (h) =>
          `- ${h.zone.name} (${h.zone.minElevation}-${h.zone.maxElevation} m): ${h.obsCount} avistamientos | ${h.individuals} individuos`,
      ),
      '',
      'DESGLOSE VERIFICADO POR ESTATUS MIGRATORIO (SOLO VERIFICADOS):',
      ...ESTATUS_MIGRATORIO_OPTIONS.map(
        (opt) =>
          `- ${opt.label}: ${verifiedMigratoryBreakdown[opt.value] ?? 0} verificados`,
      ),
    ];
    triggerDownload(
      `Informe_Auditoria_CBLS_${new Date().toISOString().slice(0, 10)}.txt`,
      lines.join('\n'),
      'text/plain;charset=utf-8;',
    );
  };

  const handleCopyCsv = async () => {
    try {
      await navigator.clipboard.writeText(
        generateDarwinCoreCsv(
          species,
          filteredSightings,
          currentUser,
          communityMode,
        ),
      );
      setCopiedCsv(true);
      window.setTimeout(() => setCopiedCsv(false), 2200);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      {/* Filtro de Ámbito Ecológico (Exclusivo CBLS vs Nacional CR) + Calidad Científica */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-800/70 bg-[#091a14] px-4 py-3 text-emerald-50">
        <div className="flex w-full flex-wrap items-center justify-between gap-2 border-b border-emerald-900/60 pb-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Filter className="h-4 w-4 text-emerald-400" />
            <span className="font-semibold text-white">Ámbito de inventario:</span>
            <span className="text-[11px] text-emerald-200/75">
              {inventoryScope === 'cbls'
                ? 'Inventario ecológico exclusivo del CBLS (sin registros externos)'
                : 'Inventario nacional completo de Costa Rica'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Seleccionar inventario CBLS o Nacional"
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
                    ? 'border border-emerald-400/60 bg-emerald-500/25 text-white'
                    : 'border border-transparent text-emerald-200/75 hover:text-white'
                }`}
              >
                Exclusivo CBLS ({cblsOnlySpeciesCount} esp.)
              </button>
              <button
                type="button"
                onClick={() => setInventoryScope('nacional')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  inventoryScope === 'nacional'
                    ? 'border border-amber-400/60 bg-amber-500/20 text-amber-50'
                    : 'border border-transparent text-emerald-200/75 hover:text-white'
                }`}
              >
                Nacional CR ({species.length} esp.)
              </button>
            </div>
            {inventoryScope === 'nacional' && (
              <select
                aria-label="Filtrar estadísticas por región biogeográfica"
                value={regionFilter}
                onChange={(e) =>
                  setRegionFilter(
                    e.target.value as RegionBiogeograficaCBLS | 'Todas',
                  )
                }
                className="min-h-8 rounded-lg border border-emerald-800/80 bg-[#071711] px-2.5 text-xs text-emerald-100 focus:border-emerald-400 focus:outline-none"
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

        <div className="flex items-center gap-2 text-xs">
          <Filter className="h-4 w-4 text-emerald-400" />
          <span className="font-semibold text-white">Filtro de calidad científica:</span>
          <span className="hidden text-emerald-200/75 sm:inline">
            Aplica a índices, gráficas y matriz Darwin Core
          </span>
        </div>
        <div
          role="group"
          aria-label="Filtrar registros por estado de validación"
          className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-emerald-900/80 bg-[#071711] p-1"
        >
          <button
            type="button"
            onClick={() => setValidationFilter('todos')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              validationFilter === 'todos'
                ? 'border border-emerald-400/55 bg-emerald-500/20 text-white'
                : 'border border-transparent text-emerald-200/75 hover:text-white'
            }`}
          >
            Todos los registros
            <span className="font-mono text-[11px] opacity-80">({scopedSightings.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setValidationFilter('verificados')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              validationFilter === 'verificados'
                ? 'border border-emerald-400/60 bg-emerald-500/25 text-emerald-100'
                : 'border border-transparent text-emerald-200/75 hover:text-white'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
            Solo Grado Científico (Verificados)
            <span className="font-mono text-[11px] opacity-85">({verifiedSightingsCount})</span>
          </button>
        </div>

        {/* Filtro por Estatus Migratorio */}
        <div className="flex w-full flex-wrap items-center justify-between gap-2 border-t border-emerald-900/60 pt-2.5">
          <span className="text-xs font-medium text-emerald-200/85">
            Filtrar estadísticas por estatus migratorio:
          </span>
          <div
            role="group"
            aria-label="Filtrar estadísticas por estatus migratorio"
            className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-emerald-900/80 bg-[#071711] p-1"
          >
            <button
              type="button"
              onClick={() => setMigratoryFilter('todos')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                migratoryFilter === 'todos'
                  ? 'border border-emerald-400/55 bg-emerald-500/20 text-white'
                  : 'border border-transparent text-emerald-200/75 hover:text-white'
              }`}
            >
              Todos
            </button>
            {ESTATUS_MIGRATORIO_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setMigratoryFilter(opt.value)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  migratoryFilter === opt.value
                    ? 'border border-emerald-400/55 bg-emerald-500/20 text-white'
                    : 'border border-transparent text-emerald-200/75 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Filtro opcional por Tipo de Evidencia (Directo vs. Rastros indirectos) */}
        <div className="flex w-full flex-wrap items-center justify-between gap-2 border-t border-emerald-900/60 pt-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-emerald-200/85">
              Filtrar por tipo de evidencia:
            </span>
            <span className="font-mono text-[11px] text-emerald-300/75">
              {evidenciaSummary.direct} directos · {evidenciaSummary.indirect} rastros/indirectos
            </span>
          </div>
          <div
            role="group"
            aria-label="Filtrar estadísticas por tipo de evidencia"
            className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-emerald-900/80 bg-[#071711] p-1"
          >
            <button
              type="button"
              onClick={() => setEvidenciaFilter('todos')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                evidenciaFilter === 'todos'
                  ? 'border border-emerald-400/55 bg-emerald-500/20 text-white'
                  : 'border border-transparent text-emerald-200/75 hover:text-white'
              }`}
            >
              Todas ({evidenciaSummary.total})
            </button>
            <button
              type="button"
              onClick={() => setEvidenciaFilter('Avistamiento directo')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                evidenciaFilter === 'Avistamiento directo'
                  ? 'border border-emerald-400/55 bg-emerald-500/20 text-white'
                  : 'border border-transparent text-emerald-200/75 hover:text-white'
              }`}
            >
              Directo ({evidenciaSummary.direct})
            </button>
            <button
              type="button"
              onClick={() => setEvidenciaFilter('indirectos')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                evidenciaFilter === 'indirectos'
                  ? 'border border-amber-400/55 bg-amber-500/20 text-amber-100'
                  : 'border border-transparent text-emerald-200/75 hover:text-white'
              }`}
            >
              Rastros / Indirectos ({evidenciaSummary.indirect})
            </button>
            {TIPOS_EVIDENCIA_CBLS.slice(1).map((tipo) => (
              <button
                key={tipo}
                type="button"
                onClick={() => setEvidenciaFilter(tipo)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  evidenciaFilter === tipo
                    ? 'border border-emerald-400/55 bg-emerald-500/20 text-white'
                    : 'border border-transparent text-emerald-200/75 hover:text-white'
                }`}
              >
                {tipo} ({evidenciaSummary.byType[tipo] ?? 0})
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Desglose Estricto por Estatus Migratorio (Solo Verificados) */}
      <Surface className="divide-y divide-border">
        <div className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Desglose por Estatus Migratorio (Solo Verificados)
            </h2>
            <p className="text-xs text-muted">
              Conteo estricto de registros en estado verificado ({verifiedMigratoryTotal} en el filtro activo) · Sin requisito de canto/audio
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-emerald-800/80 bg-[#071711] p-1">
              {(
                [
                  { id: 'todos', label: 'Histórico' },
                  { id: 'semana', label: 'Semana' },
                  { id: 'mes', label: 'Mes' },
                  { id: 'trimestre', label: 'Trimestre' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setMigratoryCardPeriodo(p.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    migratoryCardPeriodo === p.id
                      ? 'bg-emerald-500/25 text-white'
                      : 'text-emerald-200/75 hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="inline-flex flex-wrap rounded-xl border border-emerald-800/80 bg-[#071711] p-1">
              <button
                type="button"
                onClick={() => setMigratoryCardBrigada(null)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  migratoryCardBrigada === null
                    ? 'bg-emerald-500/25 text-white'
                    : 'text-emerald-200/75 hover:text-white'
                }`}
              >
                Todas
              </button>
              {BRIGADAS_TERRITORIALES_CBLS.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() =>
                    setMigratoryCardBrigada((prev) => (prev === b ? null : b))
                  }
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    migratoryCardBrigada === b
                      ? 'bg-emerald-500/25 text-white'
                      : 'text-emerald-200/75 hover:text-white'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 divide-y divide-border sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          {ESTATUS_MIGRATORIO_OPTIONS.map((opt) => {
            const count = verifiedMigratoryBreakdown[opt.value] ?? 0;
            const pct =
              verifiedMigratoryTotal > 0
                ? Math.round((count / verifiedMigratoryTotal) * 100)
                : 0;
            return (
              <div key={opt.value} className="p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-medium text-emerald-200/85">
                    {opt.label}
                  </span>
                  <span className="font-mono text-[11px] text-muted">
                    {pct}%
                  </span>
                </div>
                <p className="mt-1 font-display text-2xl font-bold tabular-nums text-foreground">
                  {count}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  verificado{count === 1 ? '' : 's'}
                </p>
              </div>
            );
          })}
        </div>
      </Surface>

      {/* Summary Metrics */}
      <Surface className="divide-y divide-border md:grid md:grid-cols-3 md:divide-x md:divide-y-0">
        <div className="p-5">
          <p className="text-xs font-medium text-muted">
            Índice de Shannon-Wiener (H&apos;)
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold tabular-nums text-foreground">
              {diversity.observedRichness === 0
                ? 'Sin datos aún'
                : diversity.shannonH.toFixed(2)}
            </span>
            {diversity.observedRichness > 0 && (
              <span className="font-mono text-xs text-secondary">nats</span>
            )}
          </div>
          <p className="mt-1.5 text-xs text-muted">
            {diversity.observedRichness === 0
              ? 'Registra avistamientos en campo para calcular diversidad'
              : `Sobre N = ${totalIndividualsCount.toLocaleString('es-CR')} individuo${totalIndividualsCount === 1 ? '' : 's'} en S = ${diversity.observedRichness} especie${diversity.observedRichness === 1 ? '' : 's'}`}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-muted">
            Equitatividad de Pielou (J&apos;)
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold tabular-nums text-foreground">
              {diversity.observedRichness === 0
                ? 'Sin datos aún'
                : diversity.observedRichness === 1
                  ? 'Dato único'
                  : diversity.pielouJ.toFixed(2)}
            </span>
            {diversity.observedRichness > 1 && (
              <span className="font-mono text-xs text-muted">escala 0–1</span>
            )}
          </div>
          <p className="mt-1.5 text-xs text-muted">
            {diversity.observedRichness === 0
              ? 'Uniformidad relativa entre especies observadas'
              : diversity.observedRichness === 1
                ? 'Requiere al menos 2 especies distintas para comparar uniformidad'
                : 'Uniformidad relativa entre especies registradas'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-muted">
            Amplitud altitudinal
          </p>
          <div className="mt-2 flex flex-wrap items-baseline gap-2">
            <span className="font-display text-3xl font-bold tabular-nums text-primary">
              {elevationDisplay.mainText}
            </span>
            {elevationDisplay.unitText && (
              <span className="font-mono text-xs text-muted">
                {elevationDisplay.unitText}
                {elevationDisplay.isSinglePoint ? ' (dato único)' : ''}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-xs text-muted">
            {elevationDisplay.helperText}
          </p>
        </div>
      </Surface>

      {/* Active Collective Brigade Challenge */}
      <BrigadeChallengeCard
        sightings={sightings}
        brigadistas={brigadistas}
        currentUserBrigada={currentUser?.brigada}
        onQuickExpress={onOpenExpress}
      />

      {/* Real-Time Brigadista Ranking + 13 Badges Showcase */}
      <BrigadistaLeaderboard
        species={species}
        sightings={sightings}
        brigadistas={brigadistas}
        currentUser={currentUser}
        onDeleteBrigadista={onDeleteBrigadista}
      />

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Surface className="divide-y divide-border">
          <div className="p-5">
            <h2 className="text-base font-semibold text-foreground">
              Abundancia por grupo taxonómico
            </h2>
            <p className="text-xs text-muted">Total de individuos registrados</p>
          </div>
          <div className="p-5">
            <svg viewBox="0 0 540 240" className="h-auto w-full">
              {taxonSeries.map((row, index) => {
                const yTop = 20 + index * 34;
                const barWidth = Math.max(
                  row.individuals > 0 ? 4 : 0,
                  Math.round((row.individuals / maxTaxonIndividuals) * 350),
                );
                return (
                  <g key={row.taxon}>
                    <text
                      x={110}
                      y={yTop + 14}
                      textAnchor="end"
                      fill="#FFF5D1"
                      fontSize="12"
                    >
                      {row.taxon}
                    </text>
                    <rect
                      x={120}
                      y={yTop}
                      width={barWidth}
                      height={18}
                      rx={3}
                      fill={TAXON_COLOR_MAP[row.taxon]}
                    />
                    <text
                      x={120 + barWidth + 8}
                      y={yTop + 14}
                      fill="#FFF5D1"
                      fontSize="11"
                      fontFamily="JetBrains Mono"
                    >
                      {row.individuals}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </Surface>

        <Surface className="divide-y divide-border">
          <div className="p-5">
            <h2 className="text-base font-semibold text-foreground">
              Frecuencia por Zona de Vida Holdridge
            </h2>
            <p className="text-xs text-muted">Número de avistamientos georreferenciados</p>
          </div>
          <div className="p-5">
            <svg viewBox="0 0 540 240" className="h-auto w-full">
              {holdridgeSeries.map((row, index) => {
                const yTop = 20 + index * 38;
                const barWidth = Math.max(
                  row.obsCount > 0 ? 4 : 0,
                  Math.round((row.obsCount / maxZoneObs) * 310),
                );
                return (
                  <g key={row.zone.id}>
                    <text
                      x={150}
                      y={yTop + 14}
                      textAnchor="end"
                      fill="#FFF5D1"
                      fontSize="11"
                    >
                      {row.zone.shortName}
                    </text>
                    <rect
                      x={160}
                      y={yTop}
                      width={barWidth}
                      height={18}
                      rx={3}
                      fill="#55CB45"
                    />
                    <text
                      x={160 + barWidth + 8}
                      y={yTop + 14}
                      fill="#FFF5D1"
                      fontSize="11"
                      fontFamily="JetBrains Mono"
                    >
                      {row.obsCount}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </Surface>
      </div>

      {/* IUCN Audit */}
      <Surface className="divide-y divide-border">
        <div className="px-5 py-4">
          <h2 className="text-base font-semibold text-foreground">
            Auditoría de Categorías UICN
          </h2>
          <p className="text-xs text-muted">
            Distribución de riesgo de extinción entre las {scopedSpecies.length} especies (
            {inventoryScope === 'cbls' ? 'Inventario exclusivo CBLS' : 'Inventario nacional CR'})
          </p>
        </div>
        <div className="divide-y divide-border sm:grid sm:grid-cols-5 sm:divide-x sm:divide-y-0">
          {iucnSummary.map((item) => (
            <div key={item.code} className="p-4">
              <span
                className={`font-mono text-xs font-semibold ${
                  ['CR', 'EN', 'VU'].includes(item.code)
                    ? 'text-coral'
                    : 'text-secondary'
                }`}
              >
                {item.code}
              </span>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-foreground">
                {item.count}
              </p>
              <p className="mt-0.5 text-xs text-muted">{item.name}</p>
            </div>
          ))}
        </div>
      </Surface>

      {/* Darwin Core Matrix Export */}
      <Surface className="divide-y divide-border">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Matriz estándar Simple Darwin Core (TDWG)
            </h2>
            <p className="text-xs text-muted">
              Incluye nombre de la persona observadora y enlaces multimedia por URL
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button tone="primary" onClick={handleDownloadDarwinCore}>
              <FileSpreadsheet className="h-4 w-4" />
              Exportar CSV
            </Button>
            <Button tone="secondary" onClick={handleDownloadAnalyticalReport}>
              <FileText className="h-4 w-4" />
              Informe .TXT
            </Button>
            <Button tone="quiet" onClick={handleCopyCsv}>
              {copiedCsv ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />}
              {copiedCsv ? 'Copiado' : 'Copiar CSV'}
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border text-muted">
                <th className="px-4 py-3 font-mono">dwc:occurrenceID</th>
                <th className="px-4 py-3">Especie</th>
                <th className="px-4 py-3">Validación</th>
                <th className="px-4 py-3">Estatus migratorio</th>
                <th className="px-4 py-3">Detección</th>
                <th className="px-4 py-3 font-mono">Conteo</th>
                <th className="px-4 py-3">Localidad</th>
                <th className="px-4 py-3">Observador</th>
                <th className="px-4 py-3">Multimedia</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredSightings.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-6 text-center text-muted">
                    {validationFilter === 'verificados'
                      ? 'Aún no hay avistamientos validados como Grado Científico para este filtro.'
                      : 'No hay avistamientos registrados que coincidan con el filtro actual.'}
                  </td>
                </tr>
              ) : (
                filteredSightings.map((obs) => {
                  const sp = speciesMap.get(obs.speciesId);
                  const labels = obtenerNombreAvistamientoCBLS(obs, sp);
                  const hasFieldPhoto = Boolean(obs.fotoTemporal || obs.localPhotoId);
                  const hasMedia = obs.photoUrl || obs.videoUrl || obs.audioUrl;
                  const isVerified = esAvistamientoVerificado(obs);
                  const migratoryLabel = obtenerEtiquetaEstatusMigratorioCBLS(
                    obs.estatusMigratorio ?? sp?.estatusMigratorio,
                  );
                  return (
                    <tr key={obs.id} className="hover:bg-foreground/5">
                      <td className="px-4 py-3 font-mono text-muted">{obs.occurrenceId}</td>
                      <td className="px-4 py-3 italic text-foreground">
                        {labels.isPorIdentificar
                          ? 'Por identificar (Taxonomía pendiente)'
                          : labels.scientificName}
                      </td>
                      <td className="px-4 py-3">
                        {isVerified ? (
                          <span className="inline-flex items-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-200 whitespace-nowrap">
                            <CheckCircle2 className="h-3 w-3 text-emerald-300" />
                            Verificado · {obs.validadoPor || 'Curador'}
                          </span>
                        ) : labels.isPorIdentificar ? (
                          <span className="font-mono text-[10px] text-amber-200/90 whitespace-nowrap">
                            Por identificar
                          </span>
                        ) : (
                          <span className="font-mono text-[10px] text-emerald-200/65 whitespace-nowrap">
                            Observación de campo
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-emerald-200/90 whitespace-nowrap">
                        {migratoryLabel}
                      </td>
                      <td className="px-4 py-3 text-secondary">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium whitespace-nowrap ${getTipoEvidenciaBadgeClass(
                              obs.tipoEvidencia,
                            )}`}
                          >
                            {normalizarTipoEvidenciaCBLS(obs.tipoEvidencia)}
                          </span>
                          <span className="text-[11px] text-secondary/85">
                            {obs.observationMethod || 'En persona'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-primary font-semibold">
                        {obs.individualCount} ind.
                      </td>
                      <td className="px-4 py-3 text-muted">{obs.locality}</td>
                      <td className="px-4 py-3 font-semibold text-orange-400">{obs.observer}</td>
                      <td className="px-4 py-3 text-xs text-muted">
                        {hasFieldPhoto
                          ? 'Foto de campo'
                          : hasMedia
                            ? 'Adjunto por URL'
                            : 'Sin enlace'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Surface>
    </div>
  );
};
