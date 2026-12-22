import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  ImageOff,
  MapPin,
  Microscope,
  Mountain,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Star,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  BrigadistaProfile,
  EstadoCuraduriaAvistamiento,
  EstatusMigratorioCBLS,
  MotivoCuraduriaCodigoCBLS,
  SightingEntry,
  SpeciesRecord,
  UserSession,
} from '../types/cbls';
import {
  ALIADO_COMUNITARIO_LABEL,
  esAdministradorCatalogoCBLS,
  esAvistamientoBorradorPendiente,
  esAvistamientoVerificado,
  formatBrigadaLabel,
  obtenerPermisosUsuarioCBLS,
  puedeEliminarAvistamientosCBLS,
  resolveRolForObserver,
  ROLES_CBLS,
} from '../utils/brigadistas';
import {
  esAvistamientoDevueltoOPendienteSp,
  generarSugerenciaRecapturaCBLS,
  MOTIVOS_CURADURIA_CBLS,
  normalizarMotivosCuraduriaCodigos,
  obtenerEtiquetaEstadoCuraduriaCBLS,
  resolverEstadoCuraduriaCBLS,
} from '../utils/curationReasons';
import { CurationReturnBanner } from './CurationReturnBanner';
import {
  descargarFotoTemporalCBLS,
  esAvistamientoPorIdentificar,
  obtenerNombreAvistamientoCBLS,
  puedeDescargarFotoTemporalCBLS,
  UNIDENTIFIED_SPECIES_ID,
} from '../utils/expressPhoto';
import { idbGetMediaCapture } from '../utils/indexedDb';
import {
  DEFAULT_PROTECTION_RADIUS_KM,
  esHallazgoImportanteEnMapaCBLS,
  puedeDestacarHallazgoEnMapaCBLS,
  puedeEditarCoordenadasAvistamientoCBLS,
  puedeOcultarUbicacionCBLS,
} from '../utils/locationPrivacy';
import {
  esRegistroCamaraTrampaCBLS,
  resolverEstacionCamaraTrampaCBLS,
} from '../utils/platformCore';
import {
  ESTATUS_MIGRATORIO_OPTIONS,
  normalizarEstatusMigratorioCBLS,
  obtenerEtiquetaEstatusMigratorioCBLS,
} from '../utils/migratoryStatus';
import {
  AMBITO_REGISTRO_CBLS,
  normalizarRegionBiogeograficaCBLS,
  resolverAmbitoRegistroCBLS,
} from '../utils/biogeographicRegion';
import {
  coincideFiltroTipoEvidenciaCBLS,
  getTipoEvidenciaBadgeClass,
  normalizarTipoEvidenciaCBLS,
  TIPOS_EVIDENCIA_CBLS,
  type FiltroTipoEvidenciaCBLS,
} from '../utils/evidencia';
import { Button, inputClassName, SpecimenImage, Surface } from './ui';

type CurationQueueFilter =
  | 'pendientes'
  | 'dudosos'
  | 'devueltos'
  | 'camara_trampa'
  | 'verificados';

interface CurationModuleProps {
  species: SpeciesRecord[];
  sightings: SightingEntry[];
  brigadistas: BrigadistaProfile[];
  currentUser: UserSession | null;
  onValidateSighting: (
    sightingId: string,
    input: {
      especieIdConfirmada?: string | null;
      notaCurador?: string;
      ocultarUbicacion?: boolean;
      radioProteccionKm?: number;
      estatusMigratorio?: EstatusMigratorioCBLS;
      destacarEnMapa?: boolean;
    },
  ) => Promise<{ ok: boolean; error?: string }>;
  onReturnSighting?: (
    sightingId: string,
    input: {
      estadoCuraduria: Exclude<EstadoCuraduriaAvistamiento, 'verificado'>;
      motivosCodigos: MotivoCuraduriaCodigoCBLS[];
      motivoDetalle?: string;
      sugerenciaRecaptura?: string;
    },
  ) => Promise<{ ok: boolean; error?: string }>;
  onToggleMapHighlight?: (
    sighting: SightingEntry,
    destacado: boolean,
  ) => Promise<{ ok: boolean; error?: string }>;
  onOpenSpeciesDetail: (speciesId: string) => void;
  onEditCoordinates?: (sighting: SightingEntry) => void;
  onDeleteSighting?: (sightingId: string) => Promise<boolean> | void;
}

const SightingEvidenceThumb: React.FC<{
  sighting: SightingEntry;
  species?: SpeciesRecord;
  canDownloadPhoto: boolean;
  onDownloadPhoto: (resolvedUrl: string) => void;
  onResolvedPhotoChange?: (sightingId: string, url: string | null) => void;
}> = ({
  sighting,
  species,
  canDownloadPhoto,
  onDownloadPhoto,
  onResolvedPhotoChange,
}) => {
  const [localUrl, setLocalUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    if (!sighting.fotoTemporal && !sighting.photoUrl && sighting.localPhotoId) {
      void idbGetMediaCapture(sighting.localPhotoId)
        .then((cap) => {
          if (!active || !cap?.blob) return;
          createdUrl = URL.createObjectURL(cap.blob);
          setLocalUrl(createdUrl);
        })
        .catch(() => undefined);
    } else {
      setLocalUrl(null);
    }
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [sighting.fotoTemporal, sighting.photoUrl, sighting.localPhotoId]);

  // Prioridad estricta: foto tomada en campo (fotoTemporal -> photoUrl -> local IndexedDB).
  // NUNCA mostrar la foto de catálogo de otra especie como sustituto.
  const fieldPhotoSrc = sighting.fotoTemporal || sighting.photoUrl || localUrl || '';
  const { commonName, scientificName } = obtenerNombreAvistamientoCBLS(
    sighting,
    species,
  );

  useEffect(() => {
    onResolvedPhotoChange?.(sighting.id, fieldPhotoSrc || null);
  }, [sighting.id, fieldPhotoSrc, onResolvedPhotoChange]);

  if (!fieldPhotoSrc) {
    return (
      <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-emerald-900/70 bg-[#05100c] px-2 text-center text-[10px] leading-tight text-emerald-300/60">
        <ImageOff className="h-4 w-4 text-emerald-400/45" />
        <span>Sin fotografía adjunta</span>
      </div>
    );
  }

  return (
    <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-emerald-700/50 bg-[#05100c]">
      <SpecimenImage
        src={fieldPhotoSrc}
        alt={commonName}
        scientificName={scientificName}
        title={commonName}
        subtitle={`${sighting.locality} · ${sighting.observedDate}`}
        onDownload={canDownloadPhoto ? () => onDownloadPhoto(fieldPhotoSrc) : undefined}
        downloadLabel="Descargar foto"
        className="h-full w-full"
      />
    </div>
  );
};

function isPriorityUncertain(sighting: SightingEntry, sp?: SpeciesRecord): boolean {
  if (
    esAvistamientoPorIdentificar(sighting, sp) ||
    sighting.revisionPrioritaria === true ||
    sighting.alertaRangoGeografico === true ||
    sighting.requiereCuraduria === true ||
    sighting.idCertainty === 'Requiere revisión curatorial' ||
    sighting.idCertainty === 'Solo género / familia'
  ) {
    return true;
  }
  const common = (sp?.commonName || '').toLowerCase();
  const sci = (sp?.scientificName || '').toLowerCase();
  return (
    !sp ||
    common.includes('por identificar') ||
    common.includes('indeterminad') ||
    sci.includes('sp.')
  );
}

export const CurationModule: React.FC<CurationModuleProps> = ({
  species,
  sightings,
  brigadistas,
  currentUser,
  onValidateSighting,
  onReturnSighting,
  onToggleMapHighlight,
  onOpenSpeciesDetail,
  onEditCoordinates,
  onDeleteSighting,
}) => {
  const permisos = useMemo(
    () => obtenerPermisosUsuarioCBLS(currentUser),
    [currentUser],
  );
  const isAdminCbls = useMemo(
    () => esAdministradorCatalogoCBLS(currentUser),
    [currentUser],
  );
  const canDownloadFieldPhoto = useMemo(
    () => puedeDescargarFotoTemporalCBLS(currentUser),
    [currentUser],
  );
  const canDeleteSighting = useMemo(
    () => puedeEliminarAvistamientosCBLS(currentUser),
    [currentUser],
  );
  const canHideLocation = useMemo(
    () => puedeOcultarUbicacionCBLS(currentUser),
    [currentUser],
  );
  const canHighlightOnMap = useMemo(
    () => puedeDestacarHallazgoEnMapaCBLS(currentUser),
    [currentUser],
  );

  const [queueFilter, setQueueFilter] = useState<CurationQueueFilter>('pendientes');
  const [evidenciaFilter, setEvidenciaFilter] =
    useState<FiltroTipoEvidenciaCBLS>('todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [returnPanelId, setReturnPanelId] = useState<string | null>(null);
  const [returnStatusBySighting, setReturnStatusBySighting] = useState<
    Record<string, Exclude<EstadoCuraduriaAvistamiento, 'verificado'>>
  >({});
  const [returnReasonsBySighting, setReturnReasonsBySighting] = useState<
    Record<string, MotivoCuraduriaCodigoCBLS[]>
  >({});
  const [returnDetailBySighting, setReturnDetailBySighting] = useState<
    Record<string, string>
  >({});
  const [returnSuggestionBySighting, setReturnSuggestionBySighting] = useState<
    Record<string, string>
  >({});
  const [returnSuggestionManualBySighting, setReturnSuggestionManualBySighting] =
    useState<Record<string, boolean>>({});
  const [selectedSpeciesBySighting, setSelectedSpeciesBySighting] = useState<
    Record<string, string>
  >({});
  const [speciesPickerQuery, setSpeciesPickerQuery] = useState<string>('');
  const [noteBySighting, setNoteBySighting] = useState<Record<string, string>>({});
  const [hideLocationBySighting, setHideLocationBySighting] = useState<
    Record<string, boolean>
  >({});
  const [highlightMapBySighting, setHighlightMapBySighting] = useState<
    Record<string, boolean>
  >({});
  const [migratoryBySighting, setMigratoryBySighting] = useState<
    Record<string, EstatusMigratorioCBLS>
  >({});
  const [resolvedFieldPhotos, setResolvedFieldPhotos] = useState<
    Record<string, string>
  >({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [togglingHighlightId, setTogglingHighlightId] = useState<string | null>(
    null,
  );
  const [feedback, setFeedback] = useState<{
    tone: 'ok' | 'err';
    text: string;
  } | null>(null);

  const handleResolvedPhotoChange = React.useCallback(
    (sightingId: string, url: string | null) => {
      setResolvedFieldPhotos((prev) => {
        if (!url) {
          if (!(sightingId in prev)) return prev;
          const next = { ...prev };
          delete next[sightingId];
          return next;
        }
        if (prev[sightingId] === url) return prev;
        return { ...prev, [sightingId]: url };
      });
    },
    [],
  );

  const handleDownloadFieldPhoto = async (
    sighting: SightingEntry,
    resolvedUrl?: string | null,
  ) => {
    const res = await descargarFotoTemporalCBLS(
      sighting,
      currentUser,
      resolvedUrl || resolvedFieldPhotos[sighting.id] || null,
    );
    if (!res.ok) {
      setFeedback({
        tone: 'err',
        text: res.error || 'No se pudo descargar la fotografía de campo.',
      });
      return;
    }
    setFeedback({
      tone: 'ok',
      text: `Fotografía descargada (${res.fileName || 'foto_campo.jpg'}).`,
    });
  };

  const handleDeleteSighting = async (sighting: SightingEntry) => {
    if (!canDeleteSighting || !onDeleteSighting) return;
    setFeedback(null);
    const deleted = await onDeleteSighting(sighting.id);
    if (deleted) {
      if (expandedId === sighting.id) {
        setExpandedId(null);
      }
      setFeedback({
        tone: 'ok',
        text: 'Avistamiento eliminado permanentemente en todos los dispositivos.',
      });
    }
  };

  const handleToggleMapHighlight = async (sighting: SightingEntry) => {
    if (!canHighlightOnMap || !onToggleMapHighlight || togglingHighlightId) return;
    const nextState = !esHallazgoImportanteEnMapaCBLS(sighting);
    setTogglingHighlightId(sighting.id);
    setFeedback(null);
    const res = await onToggleMapHighlight(sighting, nextState);
    setTogglingHighlightId(null);
    if (!res.ok) {
      setFeedback({
        tone: 'err',
        text: res.error || 'No se pudo actualizar el destacado en el mapa.',
      });
      return;
    }
    setHighlightMapBySighting((prev) => ({
      ...prev,
      [sighting.id]: nextState,
    }));
    setFeedback({
      tone: 'ok',
      text: nextState
        ? '★ Hallazgo destacado en el Mapa SIG: ahora es visible para todos los usuarios.'
        : 'Se quitó la marca de hallazgo destacado en el Mapa SIG.',
    });
  };

  const speciesMap = useMemo(
    () => new Map(species.map((s) => [s.id, s])),
    [species],
  );

  // Los borradores locales (`borrador_pendiente`) permanecen en el dispositivo
  // hasta que el autor los revise y pulse "Confirmar y enviar a curaduría".
  const curationEligibleSightings = useMemo(
    () => sightings.filter((s) => !esAvistamientoBorradorPendiente(s)),
    [sightings],
  );

  const stats = useMemo(() => {
    const total = curationEligibleSightings.length;
    const verified = curationEligibleSightings.filter((s) =>
      esAvistamientoVerificado(s),
    ).length;
    const pending = total - verified;
    const uncertainPending = curationEligibleSightings.filter(
      (s) =>
        !esAvistamientoVerificado(s) &&
        isPriorityUncertain(s, speciesMap.get(s.speciesId)),
    ).length;
    const returnedCount = curationEligibleSightings.filter((s) =>
      esAvistamientoDevueltoOPendienteSp(s),
    ).length;
    const cameraTrapRecords = curationEligibleSightings.filter((s) =>
      esRegistroCamaraTrampaCBLS(s),
    );
    const cameraTrapTotal = cameraTrapRecords.length;
    const cameraTrapPending = cameraTrapRecords.filter(
      (s) => !esAvistamientoVerificado(s),
    ).length;
    const pctVerified = total > 0 ? Math.round((verified / total) * 100) : 0;
    return {
      total,
      verified,
      pending,
      uncertainPending,
      returnedCount,
      cameraTrapTotal,
      cameraTrapPending,
      pctVerified,
    };
  }, [curationEligibleSightings, speciesMap]);

  const filteredSightings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return curationEligibleSightings
      .filter((s) => {
        const verified = esAvistamientoVerificado(s);
        const sp = speciesMap.get(s.speciesId);
        if (queueFilter === 'pendientes' && verified) return false;
        if (queueFilter === 'verificados' && !verified) return false;
        if (
          queueFilter === 'dudosos' &&
          (verified || !isPriorityUncertain(s, sp))
        ) {
          return false;
        }
        if (
          queueFilter === 'devueltos' &&
          !esAvistamientoDevueltoOPendienteSp(s)
        ) {
          return false;
        }
        if (queueFilter === 'camara_trampa' && !esRegistroCamaraTrampaCBLS(s)) {
          return false;
        }
        if (!coincideFiltroTipoEvidenciaCBLS(s, evidenciaFilter)) {
          return false;
        }
        if (!q) return true;
        const labels = obtenerNombreAvistamientoCBLS(s, sp);
        const estacion = resolverEstacionCamaraTrampaCBLS(s);
        return (
          labels.commonName.toLowerCase().includes(q) ||
          labels.scientificName.toLowerCase().includes(q) ||
          (sp?.taxon || '').toLowerCase().includes(q) ||
          (s.observer || '').toLowerCase().includes(q) ||
          (s.locality || '').toLowerCase().includes(q) ||
          (s.notes || '').toLowerCase().includes(q) ||
          (s.notaCurador || '').toLowerCase().includes(q) ||
          (s.motivoCuraduriaDetalle || '').toLowerCase().includes(q) ||
          estacion.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        // In camera trap queue, keep pending records at the top
        if (queueFilter === 'camara_trampa') {
          const pendA = esAvistamientoVerificado(a) ? 0 : 1;
          const pendB = esAvistamientoVerificado(b) ? 0 : 1;
          if (pendA !== pendB) return pendB - pendA;
        }
        // Prioritize "Por identificar" / uncertain records first in pending queues
        if (queueFilter !== 'verificados') {
          const prioA = isPriorityUncertain(a, speciesMap.get(a.speciesId)) ? 1 : 0;
          const prioB = isPriorityUncertain(b, speciesMap.get(b.speciesId)) ? 1 : 0;
          if (prioA !== prioB) return prioB - prioA;
        }
        return (b.createdAt || b.observedDate).localeCompare(
          a.createdAt || a.observedDate,
        );
      });
  }, [
    curationEligibleSightings,
    speciesMap,
    queueFilter,
    evidenciaFilter,
    searchQuery,
  ]);

  const pickerSpeciesResults = useMemo(() => {
    const q = speciesPickerQuery.trim().toLowerCase();
    const list = !q
      ? species.slice(0, 30)
      : species
          .filter(
            (sp) =>
              sp.commonName.toLowerCase().includes(q) ||
              sp.scientificName.toLowerCase().includes(q) ||
              sp.taxon.toLowerCase().includes(q) ||
              sp.catalogCode.toLowerCase().includes(q),
          )
          .slice(0, 40);
    return list;
  }, [species, speciesPickerQuery]);

  const handleOpenPanel = (sighting: SightingEntry) => {
    if (expandedId === sighting.id) {
      setExpandedId(null);
      return;
    }
    const isPorId = esAvistamientoPorIdentificar(
      sighting,
      speciesMap.get(sighting.speciesId),
    );
    setExpandedId(sighting.id);
    setReturnPanelId(null);
    setSpeciesPickerQuery('');
    setSelectedSpeciesBySighting((prev) => ({
      ...prev,
      [sighting.id]:
        prev[sighting.id] || (isPorId ? '' : sighting.speciesId),
    }));
    setNoteBySighting((prev) => ({
      ...prev,
      [sighting.id]: prev[sighting.id] ?? sighting.notaCurador ?? '',
    }));
    setHideLocationBySighting((prev) => ({
      ...prev,
      [sighting.id]: prev[sighting.id] ?? sighting.ubicacionOculta === true,
    }));
    setHighlightMapBySighting((prev) => ({
      ...prev,
      [sighting.id]:
        prev[sighting.id] ?? esHallazgoImportanteEnMapaCBLS(sighting),
    }));
    const existingSp = speciesMap.get(sighting.speciesId);
    setMigratoryBySighting((prev) => ({
      ...prev,
      [sighting.id]:
        prev[sighting.id] ??
        normalizarEstatusMigratorioCBLS(
          sighting.estatusMigratorio ?? existingSp?.estatusMigratorio,
        ),
    }));
  };

  const handleOpenReturnPanel = (sighting: SightingEntry) => {
    if (!isAdminCbls || !onReturnSighting) return;
    if (returnPanelId === sighting.id) {
      setReturnPanelId(null);
      return;
    }
    setExpandedId(null);
    setReturnPanelId(sighting.id);
    const existingEstado = resolverEstadoCuraduriaCBLS(sighting);
    const initialEstado: Exclude<EstadoCuraduriaAvistamiento, 'verificado'> =
      existingEstado === 'pendiente_sp' ? 'pendiente_sp' : 'devuelto';
    const existingCodes = normalizarMotivosCuraduriaCodigos(
      sighting.motivoCuraduriaCodigo,
      sighting.motivosCuraduriaCodigos,
    );
    setReturnStatusBySighting((prev) => ({
      ...prev,
      [sighting.id]: prev[sighting.id] ?? initialEstado,
    }));
    setReturnReasonsBySighting((prev) => ({
      ...prev,
      [sighting.id]: prev[sighting.id] ?? existingCodes,
    }));
    setReturnDetailBySighting((prev) => ({
      ...prev,
      [sighting.id]: prev[sighting.id] ?? sighting.motivoCuraduriaDetalle ?? '',
    }));
    setReturnSuggestionBySighting((prev) => ({
      ...prev,
      [sighting.id]:
        prev[sighting.id] ??
        sighting.sugerenciaRecaptura ??
        generarSugerenciaRecapturaCBLS(existingCodes),
    }));
    setReturnSuggestionManualBySighting((prev) => ({
      ...prev,
      [sighting.id]: Boolean(sighting.sugerenciaRecaptura?.trim()),
    }));
  };

  const handleToggleReturnReason = (
    sightingId: string,
    code: MotivoCuraduriaCodigoCBLS,
  ) => {
    setReturnReasonsBySighting((prev) => {
      const current = prev[sightingId] ?? [];
      const next = current.includes(code)
        ? current.filter((c) => c !== code)
        : [...current, code];
      if (!returnSuggestionManualBySighting[sightingId]) {
        setReturnSuggestionBySighting((sPrev) => ({
          ...sPrev,
          [sightingId]: generarSugerenciaRecapturaCBLS(next),
        }));
      }
      return { ...prev, [sightingId]: next };
    });
  };

  const handleSelectReturnStatus = (
    sightingId: string,
    nextEstado: Exclude<EstadoCuraduriaAvistamiento, 'verificado'>,
  ) => {
    setReturnStatusBySighting((prev) => ({ ...prev, [sightingId]: nextEstado }));
    if (nextEstado === 'pendiente_sp') {
      const existing = returnReasonsBySighting[sightingId] ?? [];
      if (existing.length === 0) {
        const seeded: MotivoCuraduriaCodigoCBLS[] = ['complejo_sp'];
        setReturnReasonsBySighting((prev) => ({ ...prev, [sightingId]: seeded }));
        if (!returnSuggestionManualBySighting[sightingId]) {
          setReturnSuggestionBySighting((prev) => ({
            ...prev,
            [sightingId]: generarSugerenciaRecapturaCBLS(seeded),
          }));
        }
      }
    }
  };

  const handleSubmitReturnAction = async (sighting: SightingEntry) => {
    if (!isAdminCbls || !onReturnSighting) return;
    const estadoCuraduria = returnStatusBySighting[sighting.id] ?? 'devuelto';
    const motivosCodigos = returnReasonsBySighting[sighting.id] ?? [];
    if (motivosCodigos.length === 0) {
      setFeedback({
        tone: 'err',
        text: 'Selecciona al menos un motivo de curaduría antes de guardar.',
      });
      return;
    }
    setSavingId(sighting.id);
    setFeedback(null);
    const res = await onReturnSighting(sighting.id, {
      estadoCuraduria,
      motivosCodigos,
      motivoDetalle: returnDetailBySighting[sighting.id] ?? '',
      sugerenciaRecaptura: returnSuggestionBySighting[sighting.id] ?? '',
    });
    setSavingId(null);
    if (!res.ok) {
      setFeedback({
        tone: 'err',
        text: res.error || 'No se pudo registrar la devolución curatorial.',
      });
      return;
    }
    setReturnPanelId(null);
    setFeedback({
      tone: 'ok',
      text: `✓ Registro marcado como "${obtenerEtiquetaEstadoCuraduriaCBLS(estadoCuraduria)}". El autor verá el motivo y podrá completar su borrador.`,
    });
  };

  const handleValidateAction = async (
    sighting: SightingEntry,
    overrideSpeciesId?: string,
  ) => {
    const isPorId = esAvistamientoPorIdentificar(
      sighting,
      speciesMap.get(sighting.speciesId),
    );
    const chosenSpeciesId =
      overrideSpeciesId ||
      selectedSpeciesBySighting[sighting.id] ||
      (isPorId ? '' : sighting.speciesId);

    if (!chosenSpeciesId || chosenSpeciesId === UNIDENTIFIED_SPECIES_ID) {
      setExpandedId(sighting.id);
      setSpeciesPickerQuery('');
      setFeedback({
        tone: 'err',
        text: 'Este registro está "Por identificar". Selecciona primero la especie del catálogo para confirmarlo.',
      });
      return;
    }

    setSavingId(sighting.id);
    setFeedback(null);
    const note = noteBySighting[sighting.id] ?? sighting.notaCurador ?? '';
    const shouldHideLocation =
      hideLocationBySighting[sighting.id] ?? sighting.ubicacionOculta === true;
    const shouldHighlightOnMap =
      highlightMapBySighting[sighting.id] ??
      esHallazgoImportanteEnMapaCBLS(sighting);

    const chosenSp = speciesMap.get(chosenSpeciesId);
    const chosenMigratory =
      migratoryBySighting[sighting.id] ??
      normalizarEstatusMigratorioCBLS(
        sighting.estatusMigratorio ?? chosenSp?.estatusMigratorio,
      );

    const res = await onValidateSighting(sighting.id, {
      especieIdConfirmada: chosenSpeciesId,
      notaCurador: note,
      ocultarUbicacion: canHideLocation ? shouldHideLocation : undefined,
      radioProteccionKm: DEFAULT_PROTECTION_RADIUS_KM,
      estatusMigratorio: chosenMigratory,
      destacarEnMapa: canHighlightOnMap ? shouldHighlightOnMap : undefined,
    });

    setSavingId(null);
    if (!res.ok) {
      setFeedback({
        tone: 'err',
        text: res.error || 'No se pudo completar la validación.',
      });
      return;
    }

    const sp = speciesMap.get(chosenSpeciesId);
    const corrected = chosenSpeciesId !== sighting.speciesId;
    const hadFieldPhoto = Boolean(
      sighting.fotoTemporal ||
        sighting.localPhotoId ||
        sighting.photoUrl?.includes('cbls-sightings/'),
    );
    const suffixParts: string[] = [];
    if (shouldHighlightOnMap && canHighlightOnMap) {
      suffixParts.push('destacado como hallazgo de importancia en el Mapa SIG');
    }
    if (shouldHideLocation && canHideLocation) {
      suffixParts.push('ubicación exacta protegida en radio ~1 km');
    }
    if (hadFieldPhoto) {
      suffixParts.push('fotografía temporal liberada para ahorrar espacio');
    }
    const statusSuffix =
      suffixParts.length > 0 ? ` (${suffixParts.join(' · ')}).` : '.';
    setFeedback({
      tone: 'ok',
      text: isPorId
        ? `✓ Especie identificada como ${sp?.commonName || 'nueva especie'} y sellada como Verificado${statusSuffix}`
        : corrected
          ? `✓ Especie corregida a ${sp?.commonName || 'nueva especie'} y sellada como Verificado (Grado Científico)${statusSuffix}`
          : `✓ ${sp?.commonName || 'Avistamiento'} confirmado y sellado como Verificado (Grado Científico)${statusSuffix}`,
    });
    setExpandedId(null);
  };

  if (!permisos.puedeValidarAvistamientos) {
    return (
      <Surface className="p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-emerald-500/35 bg-emerald-500/10 text-emerald-300">
          <Microscope className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-white">
          Bandeja reservada para Curaduría Taxonómica
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-emerald-200/80">
          Solo un Curador Taxonómico, Delegado de Sector, el Coordinador General (ErikS) o el Administrador (Jorge C) pueden validar o corregir taxonómicamente avistamientos.
        </p>
      </Surface>
    );
  }

  return (
    <div data-seccion="curaduria-avistamientos" className="space-y-6">
      {/* KPI Summary Strip */}
      <Surface className="divide-y divide-border md:grid md:grid-cols-3 md:divide-x md:divide-y-0">
        <div className="p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-muted">
              Pendientes de revisión
            </p>
            <Clock className="h-4 w-4 text-amber-300" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold tabular-nums text-white">
              {stats.pending}
            </span>
            <span className="font-mono text-xs text-amber-300/90">
              {stats.uncertainPending > 0
                ? `${stats.uncertainPending} prioritario${stats.uncertainPending === 1 ? '' : 's'}`
                : 'observaciones de campo'}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted">
            Los reportes marcados “Por identificar” o con duda curatorial aparecen primero
          </p>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-muted">
              Grado Científico (Verificados)
            </p>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold tabular-nums text-emerald-300">
              {stats.verified}
            </span>
            <span className="font-mono text-xs text-emerald-200/80">
              {stats.pctVerified}% del total ({stats.total})
            </span>
          </div>
          <p className="mt-1 text-xs text-muted">
            Avalados con sello curatorial y disponibles en el filtro científico de Estadística
          </p>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-muted">
              Credencial curatorial activa
            </p>
            <Award className="h-4 w-4 text-cyan-300" />
          </div>
          <p className="mt-2 truncate text-base font-bold text-white">
            {currentUser?.observerName || 'Curador CBLS'}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-emerald-200/85">
            <span className="rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-200">
              {permisos.etiqueta}
            </span>
            {currentUser?.especialidadCurador && (
              <span className="rounded-md border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-200">
                Esp.: {currentUser.especialidadCurador}
              </span>
            )}
          </p>
        </div>
      </Surface>

      {/* Queue Controls */}
      <Surface className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filtros de bandeja de curaduría"
            className="flex flex-wrap items-center gap-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={queueFilter === 'pendientes'}
              onClick={() => setQueueFilter('pendientes')}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                queueFilter === 'pendientes'
                  ? 'border-emerald-400 bg-emerald-500/20 text-white'
                  : 'border-emerald-900/80 bg-[#0b1f18] text-emerald-200/80 hover:border-emerald-600/60'
              }`}
            >
              <Clock className="h-3.5 w-3.5 text-amber-300" />
              Pendientes ({stats.pending})
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={queueFilter === 'dudosos'}
              onClick={() => setQueueFilter('dudosos')}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                queueFilter === 'dudosos'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                  : 'border-emerald-900/80 bg-[#0b1f18] text-emerald-200/80 hover:border-amber-500/50'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5 text-amber-300" />
              Por identificar / Dudosos ({stats.uncertainPending})
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={queueFilter === 'devueltos'}
              onClick={() => setQueueFilter('devueltos')}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                queueFilter === 'devueltos'
                  ? 'border-orange-400 bg-orange-500/20 text-orange-100'
                  : 'border-emerald-900/80 bg-[#0b1f18] text-emerald-200/80 hover:border-orange-400/50'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5 text-orange-400" />
              Devueltos / Pend. sp. ({stats.returnedCount})
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={queueFilter === 'camara_trampa'}
              onClick={() => setQueueFilter('camara_trampa')}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                queueFilter === 'camara_trampa'
                  ? 'border-emerald-400 bg-emerald-500/20 text-white'
                  : 'border-emerald-900/80 bg-[#0b1f18] text-emerald-200/80 hover:border-emerald-600/60'
              }`}
            >
              <Camera className="h-3.5 w-3.5 text-emerald-300" />
              Cámara trampa ({stats.cameraTrapPending > 0 ? `${stats.cameraTrapPending} pend.` : stats.cameraTrapTotal})
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={queueFilter === 'verificados'}
              onClick={() => setQueueFilter('verificados')}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                queueFilter === 'verificados'
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                  : 'border-emerald-900/80 bg-[#0b1f18] text-emerald-200/80 hover:border-emerald-600/60'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Verificados ({stats.verified})
            </button>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <select
              aria-label="Filtrar curaduría por tipo de evidencia"
              value={evidenciaFilter}
              onChange={(e) =>
                setEvidenciaFilter(e.target.value as FiltroTipoEvidenciaCBLS)
              }
              className="min-h-9 rounded-xl border border-emerald-900/80 bg-[#0b1f18] px-2.5 text-xs text-emerald-100 focus:border-emerald-400 focus:outline-none"
            >
              <option value="todos">Evidencia: Todas</option>
              <option value="Avistamiento directo">Avistamiento directo</option>
              <option value="indirectos">Rastros / Indirectos</option>
              {TIPOS_EVIDENCIA_CBLS.slice(1).map((tipo) => (
                <option key={tipo} value={tipo}>
                  {tipo}
                </option>
              ))}
            </select>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400/70" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar especie, observador o localidad..."
                className={`${inputClassName} pl-9 pr-8`}
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Limpiar búsqueda"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-emerald-300/70 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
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
      </Surface>

      {/* Queue List */}
      {filteredSightings.length === 0 ? (
        <Surface className="p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
            <FileCheck2 className="h-6 w-6" />
          </div>
          <h3 className="mt-3 text-base font-bold text-white">
            {queueFilter === 'pendientes'
              ? '¡Bandeja al día!'
              : queueFilter === 'dudosos'
                ? 'No hay avistamientos dudosos pendientes'
                : queueFilter === 'devueltos'
                  ? 'No hay registros devueltos ni pendientes sp.'
                  : queueFilter === 'camara_trampa'
                    ? 'Sin registros de cámara trampa con este filtro'
                    : 'Aún no hay avistamientos verificados con este filtro'}
          </h3>
          <p className="mt-1 text-xs text-emerald-200/75">
            {queueFilter === 'pendientes'
              ? 'Todos los avistamientos registrados ya cuentan con validación científica.'
              : queueFilter === 'camara_trampa'
                ? 'Los registros de fototrampeo de Tarrazú, Dota y León Cortés aparecerán aquí para validación previa.'
                : 'Cuando ingresen nuevos reportes de campo, aparecerán aquí en tiempo real.'}
          </p>
        </Surface>
      ) : (
        <div className="space-y-3.5">
          {filteredSightings.map((sighting) => {
            const rawSp = speciesMap.get(sighting.speciesId);
            const { commonName, scientificName, isPorIdentificar } =
              obtenerNombreAvistamientoCBLS(sighting, rawSp);
            const sp = isPorIdentificar ? undefined : rawSp;
            const verified = esAvistamientoVerificado(sighting);
            const uncertain = isPriorityUncertain(sighting, sp);
            const isExpanded = expandedId === sighting.id;
            const isReturnExpanded = returnPanelId === sighting.id;
            const estadoCuraduria = resolverEstadoCuraduriaCBLS(sighting);
            const chosenSpeciesId =
              selectedSpeciesBySighting[sighting.id] ||
              (isPorIdentificar ? '' : sighting.speciesId);
            const chosenSpecies = chosenSpeciesId
              ? speciesMap.get(chosenSpeciesId)
              : undefined;
            const speciesWasChanged =
              Boolean(chosenSpeciesId) && chosenSpeciesId !== sighting.speciesId;
            const busy = savingId === sighting.id;
            const hasFieldPhoto = Boolean(
              sighting.fotoTemporal ||
                sighting.photoUrl ||
                resolvedFieldPhotos[sighting.id],
            );
            const observerRole = resolveRolForObserver(
              sighting.observer,
              brigadistas,
              sighting.rolObservador,
            );
            const isAliado =
              observerRole === ROLES_CBLS.ALIADO ||
              sighting.brigadaUsuario === ALIADO_COMUNITARIO_LABEL;
            const isCameraTrap = esRegistroCamaraTrampaCBLS(sighting);
            const cameraTrapStation = isCameraTrap
              ? resolverEstacionCamaraTrampaCBLS(sighting)
              : '';

            return (
              <Surface
                key={sighting.id}
                className={`overflow-hidden border transition ${
                  verified
                    ? 'border-emerald-500/40 bg-[#091a14]'
                    : uncertain
                      ? 'border-amber-400/45 bg-[#0b1f18]'
                      : 'border-emerald-800/75 bg-[#091a14]'
                }`}
              >
                <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start">
                  <SightingEvidenceThumb
                    sighting={sighting}
                    species={sp}
                    canDownloadPhoto={canDownloadFieldPhoto}
                    onDownloadPhoto={(resolvedUrl) =>
                      void handleDownloadFieldPhoto(sighting, resolvedUrl)
                    }
                    onResolvedPhotoChange={handleResolvedPhotoChange}
                  />

                  <div className="min-w-0 flex-1 space-y-2">
                    {/* Top badges row */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {verified ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-100">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                          Verificado · Curador: {sighting.validadoPor || 'Curador CBLS'}
                        </span>
                      ) : estadoCuraduria === 'devuelto' ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-orange-400/70 bg-orange-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-orange-100">
                          <RotateCcw className="h-3 w-3 text-orange-300" />
                          Devuelto para corregir
                        </span>
                      ) : estadoCuraduria === 'pendiente_sp' ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/70 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-100">
                          <Microscope className="h-3 w-3 text-amber-300" />
                          Pendiente sp.
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-800/80 bg-[#071711] px-2.5 py-0.5 text-[11px] font-medium text-emerald-200/80">
                          Observación de campo
                        </span>
                      )}

                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${getTipoEvidenciaBadgeClass(
                          sighting.tipoEvidencia,
                        )}`}
                      >
                        {normalizarTipoEvidenciaCBLS(sighting.tipoEvidencia)}
                      </span>

                      {(sighting.alertaRangoGeografico || sighting.revisionPrioritaria) && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/65 bg-rose-500/20 px-2.5 py-0.5 text-[10px] font-bold text-rose-100">
                          <AlertTriangle className="h-3 w-3 text-amber-300" />
                          Revisión prioritaria · Fuera de rango CBLS (
                          {normalizarRegionBiogeograficaCBLS(
                            sighting.regionBiogeografica ?? sp?.regionBiogeografica,
                          )}
                          )
                        </span>
                      )}

                      {resolverAmbitoRegistroCBLS(sighting) ===
                        AMBITO_REGISTRO_CBLS.EXTERNO && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                          Otros sitios / Gira externa · No suma a rangos CBLS
                        </span>
                      )}

                      {!verified && uncertain && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                          <AlertTriangle className="h-3 w-3" />
                          {isPorIdentificar
                            ? 'Por identificar · Pendiente de curaduría'
                            : sighting.idCertainty || 'Por identificar'}
                        </span>
                      )}

                      {hasFieldPhoto && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-200">
                          <Camera className="h-3 w-3 text-emerald-300" />
                          Foto de campo
                        </span>
                      )}

                      {sighting.preSugeridaPorIA === true && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/45 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
                          <Sparkles className="h-3 w-3 text-cyan-300" />
                          Pre-sugerida por IA
                          {sighting.confianzaSugerenciaIA
                            ? ` · Confianza ${sighting.confianzaSugerenciaIA}`
                            : ''}
                        </span>
                      )}

                      {isAliado && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-teal-400/45 bg-teal-500/15 px-2 py-0.5 text-[10px] font-semibold text-teal-200">
                          Aliado Comunitario
                        </span>
                      )}

                      {sighting.ubicacionOculta === true && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/55 bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                          <Shield className="h-3 w-3 text-amber-300" />
                          Ubicación protegida (~{sighting.radioProteccionKm ?? 1} km)
                        </span>
                      )}

                      {esHallazgoImportanteEnMapaCBLS(sighting) && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/75 bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-100">
                          <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                          Hallazgo de importancia · En mapa
                        </span>
                      )}
                    </div>

                    {/* Species heading */}
                    <div>
                      <div className="flex flex-wrap items-baseline gap-2">
                        {sp ? (
                          <button
                            type="button"
                            onClick={() => onOpenSpeciesDetail(sp.id)}
                            className="text-left text-base font-bold text-white hover:text-emerald-300"
                          >
                            {commonName}
                          </button>
                        ) : (
                          <span className="text-left text-base font-bold text-amber-100">
                            {commonName}
                          </span>
                        )}
                        <span className="text-sm italic text-emerald-200/85">
                          {scientificName}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-emerald-300/80">
                        {sp?.taxon || (isPorIdentificar ? 'Revisión taxonómica' : 'Biodiversidad')} · {sighting.individualCount} ind. ·{' '}
                        {isCameraTrap
                          ? `Cámara trampa${cameraTrapStation ? ` · Estación ${cameraTrapStation}` : ''}`
                          : sighting.observationMethod || 'En persona'}
                        {' · '}
                        <span className="text-emerald-200/95">
                          Estatus: {obtenerEtiquetaEstatusMigratorioCBLS(sighting.estatusMigratorio ?? sp?.estatusMigratorio)}
                        </span>
                      </p>
                    </div>

                    {/* Metadata */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-emerald-100/80">
                      <span className="inline-flex items-center gap-1">
                        <UserCheck className="h-3.5 w-3.5 text-orange-400" />
                        <strong className="text-orange-400">{sighting.observer}</strong>
                        {sighting.brigadaUsuario && !isAliado && (
                          <span className="text-emerald-300/75">
                            ({formatBrigadaLabel(sighting.brigadaUsuario)})
                          </span>
                        )}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                        {sighting.locality}
                        {sighting.canton ? ` · ${sighting.canton}` : ''}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                        <Mountain className="h-3.5 w-3.5 text-emerald-400" />
                        {sighting.elevationM.toLocaleString('es-CR')} m s.n.m.
                      </span>
                      <span className="font-mono text-[11px] text-emerald-300/75">
                        {sighting.observedDate} · {sighting.observedTime}
                      </span>
                    </div>

                    {sighting.notes && (
                      <p className="rounded-xl border border-emerald-900/70 bg-[#071711] px-3 py-2 text-xs text-emerald-100/85">
                        <span className="font-semibold text-emerald-300">Nota de campo:</span>{' '}
                        {sighting.notes}
                      </p>
                    )}

                    {verified && sighting.notaCurador && (
                      <p className="rounded-xl border border-emerald-500/35 bg-emerald-950/50 px-3 py-2 text-xs text-emerald-100">
                        <span className="font-semibold text-emerald-300">
                          Nota diagnóstica ({sighting.validadoPor}
                          {sighting.especialidadCurador
                            ? ` · ${sighting.especialidadCurador}`
                            : ''}
                          ):
                        </span>{' '}
                        {sighting.notaCurador}
                      </p>
                    )}

                    {!verified && esAvistamientoDevueltoOPendienteSp(sighting) && (
                      <CurationReturnBanner sighting={sighting} compact />
                    )}
                  </div>

                  {/* Quick Actions */}
                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-stretch">
                    {!verified && (
                      <Button
                        tone="primary"
                        disabled={busy}
                        onClick={() => void handleValidateAction(sighting)}
                        className="min-h-9 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {busy
                          ? 'Sellando...'
                          : isPorIdentificar && !chosenSpecies
                            ? 'Asignar especie'
                            : 'Confirmar especie'}
                      </Button>
                    )}
                    <Button
                      tone="secondary"
                      disabled={busy}
                      onClick={() => handleOpenPanel(sighting)}
                      className="min-h-9 text-xs"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      {isExpanded
                        ? 'Cerrar panel'
                        : verified
                          ? 'Revisar / Editar nota'
                          : 'Corregir / Agregar nota'}
                    </Button>
                    {isAdminCbls && onReturnSighting && (
                      <Button
                        tone="quiet"
                        disabled={busy}
                        onClick={() => handleOpenReturnPanel(sighting)}
                        className={`min-h-9 border text-xs ${
                          isReturnExpanded
                            ? 'border-orange-400 bg-orange-500/25 font-semibold text-orange-100'
                            : 'border-orange-400/50 bg-orange-950/35 text-orange-200 hover:border-orange-400 hover:bg-orange-500/20'
                        }`}
                      >
                        <RotateCcw className="h-3.5 w-3.5 text-orange-300" />
                        {isReturnExpanded ? 'Cerrar devolución' : 'Devolver / Pend. sp.'}
                      </Button>
                    )}
                    {onEditCoordinates &&
                      puedeEditarCoordenadasAvistamientoCBLS(
                        currentUser,
                        sighting,
                      ) && (
                        <Button
                          tone="quiet"
                          disabled={busy}
                          onClick={() => onEditCoordinates(sighting)}
                          className="min-h-9 border border-emerald-500/35 bg-[#071711] text-xs text-emerald-100 hover:border-emerald-400/70 hover:bg-[#0b1f18]"
                        >
                          <MapPin className="h-3.5 w-3.5 text-emerald-300" />
                          Editar coords
                        </Button>
                      )}
                    {canDownloadFieldPhoto && hasFieldPhoto && (
                      <Button
                        tone="quiet"
                        disabled={busy}
                        onClick={() => void handleDownloadFieldPhoto(sighting)}
                        className="min-h-9 border border-emerald-500/40 bg-emerald-950/40 text-xs text-emerald-100 hover:border-emerald-400/70 hover:bg-emerald-900/50"
                      >
                        <Download className="h-3.5 w-3.5 text-emerald-300" />
                        Descargar foto
                      </Button>
                    )}
                    {canHighlightOnMap && onToggleMapHighlight && (() => {
                      const isMapImportant =
                        esHallazgoImportanteEnMapaCBLS(sighting);
                      return (
                        <Button
                          tone="quiet"
                          disabled={busy || togglingHighlightId === sighting.id}
                          onClick={() => void handleToggleMapHighlight(sighting)}
                          title={
                            isMapImportant
                              ? 'Quitar de hallazgos de importancia en el Mapa SIG'
                              : 'Mostrar en el Mapa SIG como hallazgo de importancia para todos'
                          }
                          className={`min-h-9 border text-xs ${
                            isMapImportant
                              ? 'border-amber-400/70 bg-amber-500/25 font-semibold text-amber-100 hover:bg-amber-500/35'
                              : 'border-amber-500/40 bg-[#071711] text-amber-100 hover:border-amber-400/70 hover:bg-amber-500/15'
                          }`}
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              isMapImportant
                                ? 'fill-amber-300 text-amber-300'
                                : 'text-amber-300'
                            }`}
                          />
                          {togglingHighlightId === sighting.id
                            ? 'Guardando...'
                            : isMapImportant
                              ? 'En mapa ★'
                              : 'Destacar en mapa'}
                        </Button>
                      );
                    })()}
                    {canDeleteSighting && onDeleteSighting && (
                      <Button
                        tone="coral"
                        disabled={busy}
                        onClick={() => void handleDeleteSighting(sighting)}
                        title="Eliminar avistamiento (requiere código personal del Administrador Jorge C)"
                        className="min-h-9 text-xs"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Eliminar
                      </Button>
                    )}
                  </div>
                </div>

                {/* Expanded Curation Workbench */}
                {isExpanded && (
                  <div className="space-y-4 border-t border-emerald-800/70 bg-[#071711] p-4">
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      {/* Species Catalog Selector (370+ species) */}
                      <div className="space-y-2">
                        <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-300">
                          Confirmar o corregir especie del catálogo ({species.length} especies)
                        </label>
                        <div className="relative">
                          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-emerald-400/70" />
                          <input
                            type="text"
                            value={speciesPickerQuery}
                            onChange={(e) => setSpeciesPickerQuery(e.target.value)}
                            placeholder="Buscar nombre común, científico, grupo o código..."
                            className={`${inputClassName} pl-9 text-xs`}
                          />
                        </div>

                        <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-emerald-900/80 bg-[#05100c] p-1.5">
                          {pickerSpeciesResults.length === 0 ? (
                            <p className="py-4 text-center text-xs text-emerald-300/70">
                              Sin coincidencias en el catálogo.
                            </p>
                          ) : (
                            pickerSpeciesResults.map((candidate) => {
                              const isPicked = chosenSpeciesId === candidate.id;
                              return (
                                <button
                                  key={candidate.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedSpeciesBySighting((prev) => ({
                                      ...prev,
                                      [sighting.id]: candidate.id,
                                    }));
                                    if (candidate.estatusMigratorio) {
                                      setMigratoryBySighting((prev) => ({
                                        ...prev,
                                        [sighting.id]: normalizarEstatusMigratorioCBLS(
                                          candidate.estatusMigratorio,
                                        ),
                                      }));
                                    }
                                  }}
                                  className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                                    isPicked
                                      ? 'border-emerald-400/70 bg-emerald-500/20 text-white'
                                      : 'border-transparent bg-[#091a14]/70 text-emerald-100/85 hover:border-emerald-800 hover:bg-[#0b1f18]'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <span className="block truncate font-semibold">
                                      {candidate.commonName}
                                    </span>
                                    <span className="block truncate text-[11px] italic text-emerald-300/80">
                                      {candidate.scientificName} · {candidate.taxon}
                                    </span>
                                  </div>
                                  <span className="shrink-0 font-mono text-[10px] text-emerald-300/70">
                                    {candidate.catalogCode}
                                  </span>
                                </button>
                              );
                            })
                          )}
                        </div>

                        {chosenSpecies ? (
                          <p className="text-[11px] text-emerald-200/85">
                            Selección actual:{' '}
                            <strong className="text-white">
                              {chosenSpecies.commonName}
                            </strong>{' '}
                            <span className="italic text-emerald-300">
                              ({chosenSpecies.scientificName})
                            </span>
                            {speciesWasChanged && (
                              <span className="ml-1.5 rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
                                {isPorIdentificar
                                  ? 'Identificación curatorial'
                                  : 'Corrección taxonómica'}
                              </span>
                            )}
                          </p>
                        ) : (
                          <p className="text-[11px] text-amber-200/90">
                            Selecciona una especie concreta del catálogo para identificar este hallazgo.
                          </p>
                        )}
                      </div>

                      {/* Diagnostic Curator Note + Estatus Migratorio */}
                      <div className="flex flex-col justify-between space-y-3">
                        <div className="space-y-3">
                          <div className="space-y-1.5">
                            <span className="block text-xs font-semibold uppercase tracking-wider text-emerald-300">
                              Estatus migratorio (sin requisito de audio)
                            </span>
                            <div className="grid grid-cols-2 gap-1.5">
                              {ESTATUS_MIGRATORIO_OPTIONS.map((opt) => {
                                const currentEst =
                                  migratoryBySighting[sighting.id] ??
                                  normalizarEstatusMigratorioCBLS(
                                    sighting.estatusMigratorio ??
                                      chosenSpecies?.estatusMigratorio,
                                  );
                                const active = currentEst === opt.value;
                                return (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() =>
                                      setMigratoryBySighting((prev) => ({
                                        ...prev,
                                        [sighting.id]: opt.value,
                                      }))
                                    }
                                    className={`rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-semibold transition ${
                                      active
                                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                                        : 'border-emerald-900/70 bg-[#05100c] text-emerald-200/80 hover:border-emerald-600/60'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="space-y-2">
                          <label
                            htmlFor={`nota-curador-${sighting.id}`}
                            className="block text-xs font-semibold uppercase tracking-wider text-emerald-300"
                          >
                            Nota diagnóstica del curador
                          </label>
                          <textarea
                            id={`nota-curador-${sighting.id}`}
                            rows={5}
                            maxLength={1000}
                            value={noteBySighting[sighting.id] ?? ''}
                            onChange={(e) =>
                              setNoteBySighting((prev) => ({
                                ...prev,
                                [sighting.id]: e.target.value,
                              }))
                            }
                            placeholder="Ej. Confirmado por patrón dorsal, escamas supraoculares, coloración del pico o hábitat ripario."
                            className={`${inputClassName} min-h-[120px] resize-y text-xs`}
                          />
                          <p className="text-[11px] text-emerald-300/70">
                            Se registrará automáticamente a nombre de{' '}
                            <strong className="text-emerald-100">
                              {currentUser?.observerName}
                            </strong>
                            {currentUser?.especialidadCurador
                              ? ` (${currentUser.especialidadCurador})`
                              : ''}{' '}
                            con fecha y hora de validación.
                            {hasFieldPhoto
                              ? ' Recuerda descargar la fotografía antes si deseas conservarla: al validar se eliminará automáticamente para ahorrar espacio.'
                              : ''}
                          </p>

                          {canHideLocation && (
                            <label className="mt-2 flex cursor-pointer items-start gap-2.5 rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs">
                              <input
                                type="checkbox"
                                checked={
                                  hideLocationBySighting[sighting.id] ??
                                  sighting.ubicacionOculta === true
                                }
                                onChange={(e) =>
                                  setHideLocationBySighting((prev) => ({
                                    ...prev,
                                    [sighting.id]: e.target.checked,
                                  }))
                                }
                                className="mt-0.5 h-4 w-4 shrink-0 rounded border-amber-400/60 bg-[#05120d] accent-amber-400"
                              />
                              <span className="space-y-0.5">
                                <span className="flex items-center gap-1.5 font-semibold text-amber-100">
                                  <Shield className="h-3.5 w-3.5 text-amber-300" />
                                  Ocultar ubicación exacta al ratificar (radio ~1 km)
                                </span>
                                <span className="block text-[11px] leading-relaxed text-amber-100/80">
                                  Muestra a terceros y Comunidad únicamente un área aproximada de 1 km a la redonda para prevenir extracción o daño a especies sensibles.
                                </span>
                              </span>
                            </label>
                          )}

                          {canHighlightOnMap && (
                            <label className="mt-2 flex cursor-pointer items-start gap-2.5 rounded-xl border border-amber-300/55 bg-amber-400/15 p-3 text-xs">
                              <input
                                type="checkbox"
                                checked={
                                  highlightMapBySighting[sighting.id] ??
                                  esHallazgoImportanteEnMapaCBLS(sighting)
                                }
                                onChange={(e) =>
                                  setHighlightMapBySighting((prev) => ({
                                    ...prev,
                                    [sighting.id]: e.target.checked,
                                  }))
                                }
                                className="mt-0.5 h-4 w-4 shrink-0 rounded border-amber-300/70 bg-[#05120d] accent-amber-400"
                              />
                              <span className="space-y-0.5">
                                <span className="flex items-center gap-1.5 font-semibold text-amber-100">
                                  <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                                  Mostrar en el mapa como hallazgo de importancia (visible para todos)
                                </span>
                                <span className="block text-[11px] leading-relaxed text-amber-100/80">
                                  Resalta este avistamiento con un marcador dorado en el Mapa SIG y la Portada para todos los usuarios. Solo Admin, Coordinadores y Curadores pueden editar esta opción.
                                </span>
                              </span>
                            </label>
                          )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                          <Button
                            tone="quiet"
                            onClick={() => setExpandedId(null)}
                            className="min-h-9 text-xs"
                          >
                            Cancelar
                          </Button>
                          <Button
                            tone="primary"
                            disabled={
                              busy ||
                              !chosenSpeciesId ||
                              chosenSpeciesId === UNIDENTIFIED_SPECIES_ID
                            }
                            onClick={() =>
                              void handleValidateAction(sighting, chosenSpeciesId)
                            }
                            className="min-h-9 text-xs"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            {busy
                              ? 'Guardando...'
                              : isPorIdentificar
                                ? 'Identificar y sellar Verificado'
                                : speciesWasChanged
                                  ? 'Corregir especie y sellar Verificado'
                                  : 'Confirmar y sellar Verificado'}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Expanded ADMIN-Only Return / Pendiente sp. Panel */}
                {isAdminCbls && onReturnSighting && isReturnExpanded && (() => {
                  const chosenStatus =
                    returnStatusBySighting[sighting.id] ?? 'devuelto';
                  const chosenCodes = returnReasonsBySighting[sighting.id] ?? [];
                  const detailVal = returnDetailBySighting[sighting.id] ?? '';
                  const suggestionVal =
                    returnSuggestionBySighting[sighting.id] ?? '';
                  const autoSuggestion =
                    generarSugerenciaRecapturaCBLS(chosenCodes);

                  return (
                    <div className="space-y-4 border-t border-orange-400/40 bg-[#081510] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-orange-300">
                            <RotateCcw className="h-3.5 w-3.5 text-orange-400" />
                            Motivos de curaduría / devolución (Exclusivo ADMIN)
                          </h4>
                          <p className="mt-0.5 text-[11px] text-emerald-200/80">
                            Selecciona el estado y uno o varios motivos con 1 clic. El autor recibirá el mensaje y podrá usar «Completar borrador» sin perder sus datos.
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleSelectReturnStatus(sighting.id, 'devuelto')
                            }
                            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                              chosenStatus === 'devuelto'
                                ? 'border-orange-400 bg-orange-500/25 text-orange-100'
                                : 'border-emerald-900 bg-[#05100c] text-emerald-200/80 hover:border-orange-400/50'
                            }`}
                          >
                            Devuelto
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleSelectReturnStatus(
                                sighting.id,
                                'pendiente_sp',
                              )
                            }
                            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                              chosenStatus === 'pendiente_sp'
                                ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                                : 'border-emerald-900 bg-[#05100c] text-emerald-200/80 hover:border-amber-400/50'
                            }`}
                          >
                            Pendiente sp.
                          </button>
                        </div>
                      </div>

                      {/* 1-click multi-select reasons */}
                      <div className="space-y-1.5">
                        <span className="block text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                          Motivos ({chosenCodes.length} seleccionado{chosenCodes.length === 1 ? '' : 's'})
                        </span>
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {MOTIVOS_CURADURIA_CBLS.map((motivo) => {
                            const selected = chosenCodes.includes(motivo.codigo);
                            return (
                              <button
                                key={motivo.codigo}
                                type="button"
                                aria-pressed={selected}
                                onClick={() =>
                                  handleToggleReturnReason(
                                    sighting.id,
                                    motivo.codigo,
                                  )
                                }
                                className={`flex flex-col items-start gap-0.5 rounded-xl border px-3 py-2 text-left transition ${
                                  selected
                                    ? 'border-orange-400 bg-orange-500/20 text-white'
                                    : 'border-emerald-900/80 bg-[#05100c] text-emerald-100/85 hover:border-orange-400/45'
                                }`}
                              >
                                <span className="flex w-full items-center justify-between gap-2 text-xs font-semibold">
                                  <span
                                    className={
                                      selected ? 'text-orange-200' : 'text-emerald-100'
                                    }
                                  >
                                    {motivo.etiquetaCorta}
                                  </span>
                                  <span className="font-mono text-[10px] opacity-70">
                                    {motivo.codigo}
                                  </span>
                                </span>
                                <span className="text-[11px] leading-snug text-emerald-200/80">
                                  {motivo.descripcion}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                        <div className="space-y-1.5">
                          <label
                            htmlFor={`motivo-detalle-${sighting.id}`}
                            className="block text-[11px] font-semibold uppercase tracking-wider text-emerald-300"
                          >
                            Nota opcional del curador
                          </label>
                          <textarea
                            id={`motivo-detalle-${sighting.id}`}
                            rows={3}
                            maxLength={600}
                            value={detailVal}
                            onChange={(e) =>
                              setReturnDetailBySighting((prev) => ({
                                ...prev,
                                [sighting.id]: e.target.value,
                              }))
                            }
                            placeholder="Ej. Se observa reflejo sobre el dorso; favor agregar sector exacto o toma lateral si existe."
                            className={`${inputClassName} min-h-[78px] resize-y text-xs`}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor={`sugerencia-recaptura-${sighting.id}`}
                              className="block text-[11px] font-semibold uppercase tracking-wider text-amber-300"
                            >
                              Sugerencia de re-captura (editable)
                            </label>
                            {returnSuggestionManualBySighting[sighting.id] &&
                              autoSuggestion && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReturnSuggestionManualBySighting(
                                      (prev) => ({
                                        ...prev,
                                        [sighting.id]: false,
                                      }),
                                    );
                                    setReturnSuggestionBySighting((prev) => ({
                                      ...prev,
                                      [sighting.id]: autoSuggestion,
                                    }));
                                  }}
                                  className="text-[10px] font-medium text-amber-300 hover:underline"
                                >
                                  Restablecer automática
                                </button>
                              )}
                          </div>
                          <textarea
                            id={`sugerencia-recaptura-${sighting.id}`}
                            rows={3}
                            maxLength={600}
                            value={suggestionVal}
                            onChange={(e) => {
                              setReturnSuggestionManualBySighting((prev) => ({
                                ...prev,
                                [sighting.id]: true,
                              }));
                              setReturnSuggestionBySighting((prev) => ({
                                ...prev,
                                [sighting.id]: e.target.value,
                              }));
                            }}
                            placeholder="Se autocompleta al elegir uno o varios motivos..."
                            className={`${inputClassName} min-h-[78px] resize-y text-xs`}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-900/70 pt-3">
                        <p className="text-[11px] text-emerald-300/75">
                          Este registro permanecerá no verificado y no sumará a conteos oficiales, medallas ni rangos hasta ser confirmado.
                        </p>
                        <div className="flex items-center gap-2">
                          <Button
                            tone="quiet"
                            disabled={busy}
                            onClick={() => setReturnPanelId(null)}
                            className="min-h-9 text-xs"
                          >
                            Cancelar
                          </Button>
                          <Button
                            tone="quiet"
                            disabled={busy || chosenCodes.length === 0}
                            onClick={() => void handleSubmitReturnAction(sighting)}
                            className="min-h-9 border border-orange-400/75 bg-orange-500/25 text-xs font-semibold text-orange-100 hover:bg-orange-500/35 disabled:opacity-50"
                          >
                            <RotateCcw className="h-3.5 w-3.5 text-orange-300" />
                            {busy
                              ? 'Guardando...'
                              : chosenStatus === 'pendiente_sp'
                                ? 'Guardar como Pendiente sp.'
                                : 'Guardar como Devuelto'}
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </Surface>
            );
          })}
        </div>
      )}
    </div>
  );
};
