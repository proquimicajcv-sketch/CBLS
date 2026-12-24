import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FilePlus2,
  GraduationCap,
  Leaf,
  Lock,
  MapPin,
  Microscope,
  PawPrint,
  Plus,
  Search,
  Share2,
  Shield,
  Sprout,
  Square,
  Trash2,
  Upload,
  User,
  Volume2,
  X,
} from 'lucide-react';
import type { AcademiaNavigationTarget } from '../types/academia';
import type {
  AppModuleId,
  CurationStatus,
  EstatusMigratorioCBLS,
  IucnCategory,
  PhotoTag,
  RegionBiogeograficaCBLS,
  SightingEntry,
  SpeciesRecord,
  TaxonGroup,
  UserSession,
} from '../types/cbls';
import { etiquetaRegistroExterno } from '../utils/corredoresCr';
import {
  AMBITO_REGISTRO_CBLS,
  esEspeciePropiaCBLS,
  normalizarRegionBiogeograficaCBLS,
  REGION_BIOGEOGRAFICA_OPTIONS,
  REGION_CBLS_DEFAULT,
  resolverAmbitoRegistroCBLS,
  type ScopeInventarioCBLS,
} from '../utils/biogeographicRegion';
import {
  ESTATUS_MIGRATORIO_CBLS,
  ESTATUS_MIGRATORIO_OPTIONS,
  normalizarEstatusMigratorioCBLS,
  obtenerEtiquetaEstatusMigratorioCBLS,
} from '../utils/migratoryStatus';
import {
  getTipoEvidenciaBadgeClass,
  normalizarTipoEvidenciaCBLS,
} from '../utils/evidencia';
import { esAvistamientoDevueltoOPendienteSp } from '../utils/curationReasons';
import { CurationReturnBanner } from './CurationReturnBanner';
import {
  FAUNA_ACTIVITY_CYCLES,
  FAUNA_PHOTO_TAGS,
  FLORA_PHENOLOGY_CYCLES,
  FLORA_PHOTO_TAGS,
  FUNGI_PHENOLOGY_CYCLES,
  FUNGI_PHOTO_TAGS,
  formatSpeciesMarkdown,
  getHoldridgeZoneInfo,
  getKingdomSchema,
  isBlankOrDefaultBioNote,
  playBioacousticPreview,
  TAXON_GROUPS,
} from '../utils/ecology';
import {
  ALIADO_COMUNITARIO_LABEL,
  aplicarPermisosEnInterfazCBLS,
  esAdministradorCatalogoCBLS,
  esAvistamientoVerificado,
  MENSAJE_SOLO_ADMIN_CATALOGO_CBLS,
  obtenerPermisosUsuarioCBLS,
  puedeEliminarAvistamientosCBLS,
  resolveRolForObserver,
  ROLES_CBLS,
} from '../utils/brigadistas';
import {
  comprimirFotoTemporalCBLS,
  descargarFotoTemporalCBLS,
  esAvistamientoPorCompletarCBLS,
  MAX_FOTO_DIMORFISMO_CHARS,
  obtenerEtiquetaBorradorCBLS,
  puedeDescargarFotoTemporalCBLS,
} from '../utils/expressPhoto';
import type { BrigadistaProfile } from '../types/cbls';
import {
  ENCOUNTER_QUICK_FILTERS,
  getSpeciesQuickRole,
  HABITAT_QUICK_FILTERS,
  speciesMatchesEncounter,
  speciesMatchesHabitat,
  type EncounterQuickFilterId,
  type HabitatQuickFilterId,
} from '../utils/fieldGuide';
import { idbGetMediaCapture } from '../utils/indexedDb';
import { resolverFotoUrlEspecieCBLS } from '../utils/platformCore';
import { buildSpeciesPhotoGallery } from '../utils/sexualDimorphismCatalog';
import {
  obtenerCoordenadasVisiblesCBLS,
  puedeEditarAvistamientoCBLS,
  puedeEditarCoordenadasAvistamientoCBLS,
} from '../utils/locationPrivacy';
import {
  describeIucnPlain,
  generarLecturaSencillaSeccionesCBLS,
} from '../utils/speciesEducation';
import {
  esEspecieSalamandraCBLS,
  resolverDestinoAcademiaPorEspecie,
} from '../utils/academiaSalamandrasData';
import { AdminPinModal } from './AdminPinModal';
import { MammalTrackCard, MammalTrackImage } from './MammalTrackUi';
import { esUrlSonidoSeguraCBLS, SpeciesSoundCard } from './SpeciesSoundUi';
import {
  EasySummaryModal,
  GlossaryAnnotatedText,
  ReadingModeToggle,
  SpeciesActionsMenu,
} from './SpeciesEducationUi';
import { PhotoCreditStrip } from './PhotoCreditStrip';
import {
  esEspecieRegistroRaroCBLS,
  RARE_SPECIES_BADGE,
  RARE_SPECIES_LABEL,
} from '../utils/rareSpeciesCatalog';
import {
  Button,
  Field,
  inputClassName,
  SpecimenImage,
  type SpecimenSlide,
  StepperInput,
  Surface,
  textareaClassName,
} from './ui';

interface CatalogModuleProps {
  species: SpeciesRecord[];
  sightings: SightingEntry[];
  brigadistas?: BrigadistaProfile[];
  selectedSpeciesId: string | null;
  startInCreateMode: boolean;
  startInEditMode?: boolean;
  autoOpenDetail?: boolean;
  overlayOnly?: boolean;
  vistaOrigenEdicion?: AppModuleId | null;
  currentUser: UserSession | null;
  communityMode?: boolean;
  onRequestUserSession: () => void;
  onSelectSpecies: (id: string) => void;
  onClearCreateMode: () => void;
  onClearEditMode?: () => void;
  onClearAutoOpenDetail?: () => void;
  onCloseOverlay?: () => void;
  onSaveComplete?: (saved: SpeciesRecord, origin: AppModuleId | null) => void;
  onSaveSpecies: (record: SpeciesRecord, overrideAdminCode?: string) => Promise<boolean> | void;
  onDeleteSpecies: (id: string) => Promise<boolean> | void;
  onQuickSighting: (speciesId: string) => void;
  onEditSighting: (sighting: SightingEntry) => void;
  onEditCoordinates?: (sighting: SightingEntry) => void;
  onDeleteSighting: (sightingId: string) => Promise<boolean> | void;
  onShareSighting?: (sighting: SightingEntry, species: SpeciesRecord | null) => void;
  onOpenAcademiaDiagnostic?: (target: AcademiaNavigationTarget) => void;
}

const IUCN_OPTIONS: { code: IucnCategory; label: string }[] = [
  { code: 'LC', label: 'LC — Preocupación menor' },
  { code: 'NT', label: 'NT — Casi amenazado' },
  { code: 'VU', label: 'VU — Vulnerable' },
  { code: 'EN', label: 'EN — En peligro' },
  { code: 'CR', label: 'CR — En peligro crítico' },
];

function getNextCatalogIndex(speciesList: SpeciesRecord[], prefix = 'CBLS-SP-'): number {
  let maxNum = 0;
  for (const sp of speciesList) {
    if (!sp.catalogCode.startsWith(prefix)) continue;
    const match = sp.catalogCode.match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return maxNum + 1;
}

function createEmptySpeciesDraft(
  nextIndex: number,
  user: UserSession | null,
  kingdom: 'Animalia' | 'Plantae' = 'Animalia',
): SpeciesRecord {
  const isPlant = kingdom === 'Plantae';
  return {
    id: `sp-${Date.now()}`,
    catalogCode: `${isPlant ? 'CBLS-FL' : 'CBLS-SP'}-${String(nextIndex).padStart(3, '0')}`,
    scientificName: '',
    commonName: '',
    taxon: isPlant ? 'Plantas' : 'Aves',
    botanicalGroup: '',
    iucn: 'LC',
    medicalAlert: false,
    curationStatus: 'Borrador local',
    isSample: true,
    photoUrl: '',
    videoUrl: '',
    macroPhotoUrl: '',
    photoTag: 'Vista general',
    initialAbundanceNote: '',
    bioacoustics: {
      hasCall: false,
      audioUrl: '',
      dominantFreqKhz: 2.4,
      pulsePattern: 'pulse',
      notes: '',
    },
    activityCycle: isPlant ? 'Permanente (Flora)' : 'Diurna',
    estatusMigratorio: isPlant ? undefined : ESTATUS_MIGRATORIO_CBLS.POR_CONFIRMAR,
    regionBiogeografica: REGION_CBLS_DEFAULT,
    ecology: {
      chromaticsAnatomy: '',
      ethologyBehavior: '',
      courtshipReproduction: '',
      interIntraRelations: '',
      confirmedReferences: '',
    },
    dimorfismoSexual: false,
    fotoMachoUrl: '',
    fotoMachoCredito: '',
    fotoHembraUrl: '',
    fotoHembraCredito: '',
    diferenciasSexuales: '',
    tieneMelanismo: false,
    fotoMelanismoUrl: '',
    fotoMelanismoCredito: '',
    notaMelanismo: '',
    registroRaro: false,
    updatedAt: new Date().toISOString(),
    synced: false,
    creatorName: user?.observerName,
  };
}

export const CatalogModule: React.FC<CatalogModuleProps> = ({
  species,
  sightings,
  brigadistas = [],
  selectedSpeciesId,
  startInCreateMode,
  startInEditMode = false,
  autoOpenDetail = false,
  overlayOnly = false,
  vistaOrigenEdicion = null,
  currentUser,
  communityMode = false,
  onRequestUserSession,
  onSelectSpecies,
  onClearCreateMode,
  onClearEditMode,
  onClearAutoOpenDetail,
  onCloseOverlay,
  onSaveComplete,
  onSaveSpecies,
  onDeleteSpecies,
  onQuickSighting,
  onEditSighting,
  onEditCoordinates,
  onDeleteSighting,
  onShareSighting,
  onOpenAcademiaDiagnostic,
}) => {
  const activeSpecies =
    species.find((s) => s.id === selectedSpeciesId) ?? species[0] ?? null;

  const permisos = useMemo(
    () => obtenerPermisosUsuarioCBLS(currentUser),
    [currentUser],
  );
  const isAdmin = esAdministradorCatalogoCBLS(currentUser) && !communityMode;
  const canDeleteSightings =
    !communityMode && puedeEliminarAvistamientosCBLS(currentUser);
  const canAddSpecies =
    isAdmin && permisos.puedeAgregarEspecies && !communityMode;
  const canEditSpecies =
    isAdmin && permisos.puedeEditarEspecies && !communityMode;
  const canDeleteSpecies =
    isAdmin && permisos.puedeBorrarEspecies && !communityMode;
  const canManageSpecies = canAddSpecies || canEditSpecies;
  const [catalogAccessNotice, setCatalogAccessNotice] = useState<string | null>(
    null,
  );
  const showCatalogAccessBlockedNotice = useCallback(() => {
    setCatalogAccessNotice(MENSAJE_SOLO_ADMIN_CATALOGO_CBLS);
  }, []);

  const prepareDraftForEdit = useCallback((sp: SpeciesRecord): SpeciesRecord => ({
    ...sp,
    dimorfismoSexual: Boolean(sp.dimorfismoSexual),
    fotoMachoUrl: sp.fotoMachoUrl || '',
    fotoMachoCredito: sp.fotoMachoCredito || '',
    fotoHembraUrl: sp.fotoHembraUrl || '',
    fotoHembraCredito: sp.fotoHembraCredito || '',
    diferenciasSexuales: sp.diferenciasSexuales || '',
    tieneMelanismo: Boolean(sp.tieneMelanismo),
    fotoMelanismoUrl: sp.fotoMelanismoUrl || '',
    fotoMelanismoCredito: sp.fotoMelanismoCredito || '',
    notaMelanismo: sp.notaMelanismo || '',
    registroRaro: esEspecieRegistroRaroCBLS(sp),
    bioacoustics: {
      ...sp.bioacoustics,
      notes: isBlankOrDefaultBioNote(sp.bioacoustics.notes)
        ? ''
        : sp.bioacoustics.notes,
    },
  }), []);

  const [mode, setMode] = useState<'view' | 'edit' | 'create'>(
    canAddSpecies && startInCreateMode
      ? 'create'
      : canEditSpecies && startInEditMode && activeSpecies
        ? 'edit'
        : 'view',
  );
  const [modalOpen, setModalOpen] = useState<boolean>(
    Boolean(
      (canAddSpecies && startInCreateMode) ||
        (canEditSpecies && startInEditMode && activeSpecies) ||
        (autoOpenDetail && activeSpecies),
    ),
  );
  const modalBodyRef = useRef<HTMLDivElement>(null);
  const backdropMouseDownRef = useRef<boolean>(false);

  const [draft, setDraft] = useState<SpeciesRecord>(() =>
    canAddSpecies && (startInCreateMode || !activeSpecies)
      ? createEmptySpeciesDraft(getNextCatalogIndex(species), currentUser)
      : canEditSpecies && startInEditMode && activeSpecies
        ? prepareDraftForEdit(activeSpecies)
        : (activeSpecies ?? createEmptySpeciesDraft(1, currentUser)),
  );
  const [listQuery, setListQuery] = useState<string>('');
  const [taxonFilter, setTaxonFilter] = useState<TaxonGroup | 'Todos'>('Todos');
  const [inventoryScope, setInventoryScope] =
    useState<ScopeInventarioCBLS>('cbls');
  const [includeExternalSightings, setIncludeExternalSightings] =
    useState<boolean>(false);
  const [regionFilter, setRegionFilter] = useState<
    RegionBiogeograficaCBLS | 'Todas'
  >('Todas');
  const [habitatFilter, setHabitatFilter] =
    useState<HabitatQuickFilterId>('todos');
  const [encounterFilter, setEncounterFilter] =
    useState<EncounterQuickFilterId>('todos');

  // Admin PIN Protection states (for editing/creating when not logged in as admin)
  const [adminPinModalOpen, setAdminPinModalOpen] = useState(false);
  const [pendingAdminAction, setPendingAdminAction] = useState<'save' | 'edit' | null>(null);
  const [verifiedAdminPin, setVerifiedAdminPin] = useState<string | null>(null);

  const [isPlayingCall, setIsPlayingCall] = useState<boolean>(false);
  const [stopAudio, setStopAudio] = useState<(() => void) | null>(null);
  const [copiedMode, setCopiedMode] = useState<'markdown' | 'json' | null>(null);
  const [readingMode, setReadingMode] = useState<'sencillo' | 'cientifico'>(() => {
    try {
      const saved = window.localStorage.getItem('cbls_reading_mode_v1');
      if (saved === 'sencillo' || saved === 'cientifico') return saved;
    } catch {
      // ignore storage errors
    }
    return communityMode ? 'sencillo' : 'cientifico';
  });
  const [easySummaryOpen, setEasySummaryOpen] = useState<boolean>(false);
  const [activeDimorphismSlide, setActiveDimorphismSlide] = useState<number>(0);
  const [uploadingDimorphismSex, setUploadingDimorphismSex] = useState<
    'macho' | 'hembra' | 'melanismo' | null
  >(null);
  const [dimorphismUploadError, setDimorphismUploadError] = useState<
    string | null
  >(null);
  const [isSavingSpecies, setIsSavingSpecies] = useState<boolean>(false);

  useEffect(() => {
    setActiveDimorphismSlide(0);
  }, [activeSpecies?.id]);

  const activePhotoGallery = useMemo(
    () => buildSpeciesPhotoGallery(activeSpecies, { includePhotoTagInAlt: true }),
    [activeSpecies],
  );
  const activeDimorphismSlides = activePhotoGallery.slides;

  const activeDimorphismSlideItem = activeDimorphismSlides
    ? activeDimorphismSlides[
        ((activeDimorphismSlide % activeDimorphismSlides.length) +
          activeDimorphismSlides.length) %
          activeDimorphismSlides.length
      ]
    : null;

  const handleDimorphismFileUpload = useCallback(
    async (sex: 'macho' | 'hembra' | 'melanismo', file?: File | null) => {
      if (!file) return;
      setDimorphismUploadError(null);
      setUploadingDimorphismSex(sex);
      try {
        const compressed = await comprimirFotoTemporalCBLS(
          file,
          1024,
          0.78,
          MAX_FOTO_DIMORFISMO_CHARS,
        );
        if (!compressed) {
          const slotLabel =
            sex === 'macho'
              ? 'Macho'
              : sex === 'hembra'
                ? 'Hembra'
                : 'Melánico';
          setDimorphismUploadError(
            `No se pudo optimizar la foto (${slotLabel}). Usa una imagen JPG/PNG/WebP válida.`,
          );
          return;
        }
        setDraft((prev) =>
          sex === 'macho'
            ? { ...prev, fotoMachoUrl: compressed }
            : sex === 'hembra'
              ? { ...prev, fotoHembraUrl: compressed }
              : { ...prev, fotoMelanismoUrl: compressed },
        );
      } catch {
        setDimorphismUploadError(
          'Ocurrió un problema al procesar la imagen local.',
        );
      } finally {
        setUploadingDimorphismSex(null);
      }
    },
    [],
  );

  const handleChangeReadingMode = useCallback(
    (next: 'sencillo' | 'cientifico') => {
      setReadingMode(next);
      try {
        window.localStorage.setItem('cbls_reading_mode_v1', next);
      } catch {
        // ignore storage errors
      }
    },
    [],
  );

  const cblsOnlySpeciesCount = useMemo(
    () => species.filter((sp) => esEspeciePropiaCBLS(sp)).length,
    [species],
  );

  const scopedListSpecies = useMemo(() => {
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

  const filteredListSpecies = useMemo(() => {
    const q = listQuery.trim().toLowerCase();
    return scopedListSpecies.filter((sp) => {
      if (taxonFilter !== 'Todos' && sp.taxon !== taxonFilter) return false;
      if (!speciesMatchesHabitat(sp, habitatFilter)) return false;
      if (!speciesMatchesEncounter(sp, encounterFilter)) return false;
      if (!q) return true;
      return (
        sp.commonName.toLowerCase().includes(q) ||
        sp.scientificName.toLowerCase().includes(q) ||
        sp.catalogCode.toLowerCase().includes(q) ||
        sp.taxon.toLowerCase().includes(q) ||
        normalizarRegionBiogeograficaCBLS(sp.regionBiogeografica)
          .toLowerCase()
          .includes(q) ||
        (sp.botanicalGroup || '').toLowerCase().includes(q) ||
        getSpeciesQuickRole(sp).toLowerCase().includes(q)
      );
    });
  }, [
    scopedListSpecies,
    listQuery,
    taxonFilter,
    habitatFilter,
    encounterFilter,
  ]);

  const hasQuickGuideFilters =
    inventoryScope !== 'cbls' ||
    regionFilter !== 'Todas' ||
    habitatFilter !== 'todos' ||
    encounterFilter !== 'todos' ||
    taxonFilter !== 'Todos' ||
    listQuery.trim().length > 0;

  const handleCloseModal = useCallback(() => {
    if (stopAudio) {
      stopAudio();
      setIsPlayingCall(false);
      setStopAudio(null);
    }
    setEasySummaryOpen(false);
    setModalOpen(false);
    setMode('view');
    onCloseOverlay?.();
  }, [stopAudio, onCloseOverlay]);

  useEffect(() => {
    if (!canManageSpecies && mode !== 'view') {
      setMode('view');
    }
  }, [canManageSpecies, mode]);

  useEffect(() => {
    aplicarPermisosEnInterfazCBLS(communityMode ? null : currentUser);
  }, [currentUser, communityMode, mode, modalOpen, species.length]);

  const consumedCreateTriggerRef = useRef(false);
  const consumedEditTriggerRef = useRef(false);
  const consumedAutoOpenTriggerRef = useRef(false);

  useEffect(() => {
    if (!startInCreateMode) {
      consumedCreateTriggerRef.current = false;
      return;
    }
    if (consumedCreateTriggerRef.current) return;
    consumedCreateTriggerRef.current = true;
    if (canAddSpecies) {
      setCatalogAccessNotice(null);
      setMode('create');
      setDraft(createEmptySpeciesDraft(getNextCatalogIndex(species), currentUser));
      setModalOpen(true);
    } else {
      showCatalogAccessBlockedNotice();
      if (overlayOnly) onCloseOverlay?.();
    }
    onClearCreateMode();
  }, [
    startInCreateMode,
    canAddSpecies,
    species,
    currentUser,
    onClearCreateMode,
    showCatalogAccessBlockedNotice,
    overlayOnly,
    onCloseOverlay,
  ]);

  useEffect(() => {
    if (!startInEditMode) {
      consumedEditTriggerRef.current = false;
      return;
    }
    if (consumedEditTriggerRef.current) return;
    if (!activeSpecies) {
      onClearEditMode?.();
      return;
    }
    consumedEditTriggerRef.current = true;
    if (canEditSpecies) {
      setCatalogAccessNotice(null);
      setDraft(prepareDraftForEdit(activeSpecies));
      setMode('edit');
      setModalOpen(true);
    } else {
      showCatalogAccessBlockedNotice();
      if (overlayOnly) onCloseOverlay?.();
    }
    onClearEditMode?.();
  }, [
    startInEditMode,
    activeSpecies,
    canEditSpecies,
    prepareDraftForEdit,
    onClearEditMode,
    showCatalogAccessBlockedNotice,
    overlayOnly,
    onCloseOverlay,
  ]);

  useEffect(() => {
    if (!autoOpenDetail) {
      consumedAutoOpenTriggerRef.current = false;
      return;
    }
    if (consumedAutoOpenTriggerRef.current) return;
    if (!activeSpecies) {
      onClearAutoOpenDetail?.();
      return;
    }
    consumedAutoOpenTriggerRef.current = true;
    setMode('view');
    setModalOpen(true);
    onClearAutoOpenDetail?.();
  }, [autoOpenDetail, activeSpecies, onClearAutoOpenDetail]);

  useEffect(() => {
    if (mode === 'view' && activeSpecies) {
      setDraft(activeSpecies);
    }
  }, [activeSpecies, mode]);

  useEffect(() => {
    setEasySummaryOpen(false);
    if (modalOpen && modalBodyRef.current) {
      modalBodyRef.current.scrollTo({ top: 0 });
    }
  }, [modalOpen, activeSpecies?.id, mode]);

  useEffect(() => {
    if (!modalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        !adminPinModalOpen &&
        !easySummaryOpen &&
        mode === 'view'
      ) {
        handleCloseModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [modalOpen, adminPinModalOpen, easySummaryOpen, mode, handleCloseModal]);

  useEffect(() => {
    return () => {
      if (stopAudio) stopAudio();
    };
  }, [stopAudio]);

  const activeListIndex = useMemo(() => {
    if (!activeSpecies) return -1;
    return filteredListSpecies.findIndex((sp) => sp.id === activeSpecies.id);
  }, [filteredListSpecies, activeSpecies]);

  const handleStepSpecies = (direction: -1 | 1) => {
    if (filteredListSpecies.length < 2 || activeListIndex < 0) return;
    const nextIdx =
      (activeListIndex + direction + filteredListSpecies.length) %
      filteredListSpecies.length;
    const nextSp = filteredListSpecies[nextIdx];
    if (nextSp) {
      if (stopAudio) {
        stopAudio();
        setIsPlayingCall(false);
        setStopAudio(null);
      }
      onSelectSpecies(nextSp.id);
      setMode('view');
    }
  };

  useEffect(() => {
    setIncludeExternalSightings(false);
  }, [activeSpecies?.id, modalOpen]);

  const allSpeciesSightings = activeSpecies
    ? sightings
        .filter((o) => o.speciesId === activeSpecies.id)
        .sort((a, b) => {
          const da = `${a.observedDate || ''} ${a.observedTime || ''} ${a.createdAt || ''}`;
          const db = `${b.observedDate || ''} ${b.observedTime || ''} ${b.createdAt || ''}`;
          return db.localeCompare(da);
        })
    : [];
  const externalSpeciesSightingsCount = allSpeciesSightings.filter(
    (o) => resolverAmbitoRegistroCBLS(o) !== AMBITO_REGISTRO_CBLS.CBLS,
  ).length;
  const speciesSightings = includeExternalSightings
    ? allSpeciesSightings
    : allSpeciesSightings.filter(
        (o) => resolverAmbitoRegistroCBLS(o) === AMBITO_REGISTRO_CBLS.CBLS,
      );
  const speciesTotalIndividuals = speciesSightings.reduce(
    (sum, s) => sum + s.individualCount,
    0,
  );

  const handlePlayCall = (target: SpeciesRecord) => {
    if (isPlayingCall && stopAudio) {
      stopAudio();
      setIsPlayingCall(false);
      setStopAudio(null);
      return;
    }
    if (stopAudio) stopAudio();
    setIsPlayingCall(true);

    if (target.bioacoustics.audioUrl) {
      const audio = new Audio(target.bioacoustics.audioUrl);
      audio.play().catch(() => {
        const stop = playBioacousticPreview(
          target.bioacoustics.pulsePattern ?? 'flute',
          target.bioacoustics.dominantFreqKhz ?? 2.4,
          () => {
            setIsPlayingCall(false);
            setStopAudio(null);
          },
        );
        setStopAudio(() => stop);
      });
      const stop = () => {
        audio.pause();
        audio.currentTime = 0;
      };
      setStopAudio(() => stop);
      audio.onended = () => {
        setIsPlayingCall(false);
        setStopAudio(null);
      };
      return;
    }

    const stop = playBioacousticPreview(
      target.bioacoustics.pulsePattern ?? 'flute',
      target.bioacoustics.dominantFreqKhz ?? 2.4,
      () => {
        setIsPlayingCall(false);
        setStopAudio(null);
      },
    );
    setStopAudio(() => stop);
  };

  // Protected edit request (STRICTLY Administrator-only: Prof. Jorge Carvajal Vanegas)
  const requestEditSpecies = () => {
    if (!canEditSpecies || !activeSpecies) {
      showCatalogAccessBlockedNotice();
      return;
    }
    setCatalogAccessNotice(null);
    setDraft(prepareDraftForEdit(activeSpecies));
    setMode('edit');
  };

  // Protected delete request (STRICTLY Administrator-only with explicit confirmation + personal PIN)
  const requestDeleteSpecies = () => {
    if (!activeSpecies) return;
    if (!canDeleteSpecies) {
      showCatalogAccessBlockedNotice();
      return;
    }
    void Promise.resolve(onDeleteSpecies(activeSpecies.id)).then((deleted) => {
      if (deleted) {
        setModalOpen(false);
        setMode('view');
        onCloseOverlay?.();
      }
    });
  };

  const handleCopySpeciesExport = async (
    record: SpeciesRecord,
    format: 'markdown' | 'json',
  ) => {
    const content =
      format === 'markdown'
        ? formatSpeciesMarkdown(record)
        : JSON.stringify(record, null, 2);
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMode(format);
      window.setTimeout(() => setCopiedMode(null), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const handleDraftTaxonSwitch = (nextTaxon: TaxonGroup) => {
    setDraft((prev) => {
      const nextSchema = getKingdomSchema(nextTaxon);
      const prevSchema = getKingdomSchema(prev.taxon);

      let nextCode = prev.catalogCode;
      if (mode === 'create' && nextSchema.codePrefix !== prevSchema.codePrefix) {
        const autoPrefixed =
          prev.catalogCode.startsWith('CBLS-SP-') ||
          prev.catalogCode.startsWith('CBLS-FL-') ||
          prev.catalogCode.startsWith('CBLS-FN-') ||
          prev.catalogCode.startsWith('CBLS-AR-');
        if (autoPrefixed || !prev.catalogCode.trim()) {
          const nextIdx = getNextCatalogIndex(species, nextSchema.codePrefix);
          nextCode = `${nextSchema.codePrefix}${String(nextIdx).padStart(3, '0')}`;
        }
      }

      const nextActivity = nextSchema.isFungi
        ? (FUNGI_PHENOLOGY_CYCLES as readonly string[]).includes(prev.activityCycle)
          ? prev.activityCycle
          : 'Fructificación'
        : nextSchema.isPlant
          ? (FLORA_PHENOLOGY_CYCLES as readonly string[]).includes(prev.activityCycle)
            ? prev.activityCycle
            : 'Permanente (Flora)'
          : (FAUNA_ACTIVITY_CYCLES as readonly string[]).includes(prev.activityCycle)
            ? prev.activityCycle
            : 'Diurna';

      const nextNotes = isBlankOrDefaultBioNote(prev.bioacoustics.notes)
        ? ''
        : prev.bioacoustics.notes;

      return {
        ...prev,
        taxon: nextTaxon,
        catalogCode: nextCode,
        activityCycle: nextActivity,
        bioacoustics: {
          ...prev.bioacoustics,
          hasCall: nextSchema.isPlant ? false : prev.bioacoustics.hasCall,
          notes: nextNotes,
        },
      };
    });
  };

  const applyFloraExampleTemplate = () => {
    setDraft((prev) => ({
      ...prev,
      taxon: 'Plantas',
      catalogCode:
        prev.catalogCode.startsWith('CBLS-SP-') || !prev.catalogCode.trim()
          ? `CBLS-FL-${String(getNextCatalogIndex(species, 'CBLS-FL-')).padStart(3, '0')}`
          : prev.catalogCode,
      scientificName: 'Quercus costaricensis',
      commonName: 'Roble de altura, encino negro, roble blanco',
      botanicalGroup: 'Fagaceae (Árbol emergente del dosel)',
      iucn: 'LC',
      curationStatus: 'Borrador local',
      activityCycle: 'Fructificación',
      medicalAlert: true,
      initialAbundanceNote: 'Rodales dominantes (especie estructural del bosque montano)',
      photoTag: 'Corteza / Tallo',
      photoUrl: prev.photoUrl || '',
      macroPhotoUrl: prev.macroPhotoUrl || '',
      bioacoustics: {
        ...prev.bioacoustics,
        hasCall: false,
        notes:
          'Sustrato terrestre en suelos volcánicos humíferos y ácidos de montaña. Exposición plena en el dosel superior (25–35 m) con alta condensación de neblina.',
      },
      ecology: {
        chromaticsAnatomy:
          'Árbol robusto de hasta 35 m de altura con tronco grueso y corteza grisácea profundamente fisurada. Hojas simples, alternas, coriáceas, elípticas a obovadas con margen entero o ligeramente ondulado y envés con pubescencia ferrugínea.',
        ethologyBehavior:
          'Adaptado a bajas temperaturas nocturnas y alta radiación UV diurna mediante hojas gruesas esclerófilas con cutícula cerosa que reduce la pérdida hídrica y soporta vientos de altura.',
        courtshipReproduction:
          'Polinización anemófila (por el viento) mediante amentos colgantes. Produce bellotas ovoides parcialmente cubiertas por una cúpula escamosa; dispersión mediada por gravedad y fauna silvestre.',
        interIntraRelations:
          'Especie clave estructural: alberga cientos de especies de epífitas (orquídeas, bromelias, musgos), mantiene simbiosis ectomicorrícica obligada en sus raíces y alimenta fauna como Melanerpes formicivorus.',
        confirmedReferences:
          'Endémico de las tierras altas de Costa Rica y el oeste de Panamá (Cordillera Central y de Talamanca). Constituye la matriz forestal principal del Corredor Biológico Los Santos.',
      },
    }));
  };

  const activeSchema = getKingdomSchema(activeSpecies?.taxon);
  const draftSchema = getKingdomSchema(draft.taxon);
  const draftPhotoTagOptions = draftSchema.isFungi
    ? FUNGI_PHOTO_TAGS
    : draftSchema.isPlant
      ? FLORA_PHOTO_TAGS
      : FAUNA_PHOTO_TAGS;
  const draftCycleOptions = draftSchema.isFungi
    ? FUNGI_PHENOLOGY_CYCLES
    : draftSchema.isPlant
      ? FLORA_PHENOLOGY_CYCLES
      : FAUNA_ACTIVITY_CYCLES;

  const buildCleanSpeciesRecord = (): SpeciesRecord => {
    const existingSpecies =
      mode === 'edit' ? species.find((s) => s.id === draft.id) : undefined;
    const isDimorphic = Boolean(draft.dimorfismoSexual);
    const preservedFotoMachoUrl =
      draft.fotoMachoUrl?.trim() ||
      (mode === 'edit' ? existingSpecies?.fotoMachoUrl?.trim() : '') ||
      undefined;
    const preservedFotoMachoCredito =
      draft.fotoMachoCredito?.trim() ||
      (mode === 'edit' ? existingSpecies?.fotoMachoCredito?.trim() : '') ||
      undefined;
    const preservedFotoHembraUrl =
      draft.fotoHembraUrl?.trim() ||
      (mode === 'edit' ? existingSpecies?.fotoHembraUrl?.trim() : '') ||
      undefined;
    const preservedFotoHembraCredito =
      draft.fotoHembraCredito?.trim() ||
      (mode === 'edit' ? existingSpecies?.fotoHembraCredito?.trim() : '') ||
      undefined;
    const preservedDiferenciasSexuales =
      draft.diferenciasSexuales?.trim() ||
      (mode === 'edit' ? existingSpecies?.diferenciasSexuales?.trim() : '') ||
      undefined;
    const hasMelanism = Boolean(draft.tieneMelanismo);
    const preservedFotoMelanismoUrl =
      draft.fotoMelanismoUrl?.trim() ||
      (mode === 'edit' ? existingSpecies?.fotoMelanismoUrl?.trim() : '') ||
      undefined;
    const preservedFotoMelanismoCredito =
      draft.fotoMelanismoCredito?.trim() ||
      (mode === 'edit' ? existingSpecies?.fotoMelanismoCredito?.trim() : '') ||
      undefined;
    const preservedNotaMelanismo =
      draft.notaMelanismo?.trim() ||
      (mode === 'edit' ? existingSpecies?.notaMelanismo?.trim() : '') ||
      undefined;

    const trimmedPhotoUrl =
      typeof draft.photoUrl === 'string' ? draft.photoUrl.trim() : '';
    const existingPrimaryPhotoUrl =
      mode === 'edit' ? (existingSpecies?.photoUrl || '').trim() : '';
    const dimorphicUrlFallback =
      isDimorphic && preservedFotoMachoUrl && !preservedFotoMachoUrl.startsWith('data:')
        ? preservedFotoMachoUrl
        : isDimorphic &&
            preservedFotoHembraUrl &&
            !preservedFotoHembraUrl.startsWith('data:')
          ? preservedFotoHembraUrl
          : '';
    const preservedPhotoUrl =
      trimmedPhotoUrl || existingPrimaryPhotoUrl || dimorphicUrlFallback;

    const preservedHuellaUrl =
      draft.taxon === 'Mamíferos'
        ? draft.huellaUrl?.trim() ||
          (mode === 'edit' ? existingSpecies?.huellaUrl?.trim() : '') ||
          undefined
        : undefined;
    const preservedSonidoUrl =
      draft.sonidoUrl?.trim() ||
      (mode === 'edit' ? existingSpecies?.sonidoUrl?.trim() : '') ||
      undefined;

    return {
      ...draft,
      photoUrl: preservedPhotoUrl,
      dimorfismoSexual: isDimorphic,
      fotoMachoUrl: preservedFotoMachoUrl,
      fotoMachoCredito: preservedFotoMachoCredito,
      fotoHembraUrl: preservedFotoHembraUrl,
      fotoHembraCredito: preservedFotoHembraCredito,
      diferenciasSexuales: preservedDiferenciasSexuales,
      tieneMelanismo: hasMelanism,
      fotoMelanismoUrl: preservedFotoMelanismoUrl,
      fotoMelanismoCredito: preservedFotoMelanismoCredito,
      notaMelanismo: preservedNotaMelanismo,
      registroRaro: Boolean(draft.registroRaro),
      isSample: true,
      latitude: undefined,
      longitude: undefined,
      elevationM: undefined,
      locality: undefined,
      holdridgeZone: undefined,
      scientificName: draft.scientificName.trim(),
      commonName: draft.commonName.trim(),
      botanicalGroup: draft.botanicalGroup?.trim() || undefined,
      macroPhotoUrl: draft.macroPhotoUrl?.trim() || undefined,
      initialAbundanceNote: draft.initialAbundanceNote?.trim() || undefined,
      estatusMigratorio:
        draft.taxon === 'Plantas' || draft.taxon === 'Hongos'
          ? undefined
          : normalizarEstatusMigratorioCBLS(draft.estatusMigratorio),
      regionBiogeografica: normalizarRegionBiogeograficaCBLS(
        draft.regionBiogeografica,
      ),
      bioacoustics: {
        ...draft.bioacoustics,
        hasCall:
          draft.taxon === 'Plantas' || draft.taxon === 'Hongos'
            ? false
            : draft.bioacoustics.hasCall,
        notes: isBlankOrDefaultBioNote(draft.bioacoustics.notes)
          ? ''
          : draft.bioacoustics.notes.trim(),
      },
      huellaUrl: preservedHuellaUrl,
      huellaDescripcion:
        draft.taxon === 'Mamíferos'
          ? draft.huellaDescripcion?.trim() || undefined
          : undefined,
      huellaTamano:
        draft.taxon === 'Mamíferos'
          ? draft.huellaTamano?.trim() || undefined
          : undefined,
      huellaNotas:
        draft.taxon === 'Mamíferos'
          ? draft.huellaNotas?.trim() || undefined
          : undefined,
      sonidoUrl: preservedSonidoUrl,
      sonidoDescripcion: draft.sonidoDescripcion?.trim() || undefined,
      sonidoCredito: draft.sonidoCredito?.trim() || undefined,
      fotoCredito:
        draft.fotoCredito?.trim() ||
        (mode === 'edit' ? existingSpecies?.fotoCredito?.trim() : '') ||
        undefined,
      fotoLicencia: draft.fotoLicencia?.trim() || undefined,
      fotoFuenteUrl: draft.fotoFuenteUrl?.trim() || undefined,
      creatorName: draft.creatorName || currentUser?.observerName || 'Administrador',
    };
  };

  const shouldReturnToCollection =
    vistaOrigenEdicion === 'coleccion' || overlayOnly;

  const handleAdminSuccess = (pin: string) => {
    setVerifiedAdminPin(pin);
    setAdminPinModalOpen(false);
    if (pendingAdminAction === 'edit' && activeSpecies) {
      setDraft(prepareDraftForEdit(activeSpecies));
      setMode('edit');
      setModalOpen(true);
    } else if (pendingAdminAction === 'save') {
      const clean = buildCleanSpeciesRecord();
      setIsSavingSpecies(true);
      Promise.resolve(onSaveSpecies(clean, pin))
        .then((ok) => {
          if (ok !== false) {
            onSelectSpecies(clean.id);
            if (shouldReturnToCollection) {
              handleCloseModal();
              onSaveComplete?.(clean, vistaOrigenEdicion ?? 'coleccion');
            } else {
              setMode('view');
              setModalOpen(true);
              onSaveComplete?.(clean, vistaOrigenEdicion ?? 'fichas');
            }
          }
        })
        .finally(() => {
          setIsSavingSpecies(false);
        });
    }
    setPendingAdminAction(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingSpecies) return;
    if (!draft.scientificName.trim() || !draft.commonName.trim()) return;
    if (!currentUser) {
      showCatalogAccessBlockedNotice();
      onRequestUserSession();
      return;
    }

    if (!canManageSpecies) {
      showCatalogAccessBlockedNotice();
      setMode('view');
      return;
    }

    const clean = buildCleanSpeciesRecord();
    setIsSavingSpecies(true);
    Promise.resolve(onSaveSpecies(clean, verifiedAdminPin ?? undefined))
      .then((ok) => {
        if (ok !== false) {
          setCatalogAccessNotice(null);
          onSelectSpecies(clean.id);
          if (shouldReturnToCollection) {
            handleCloseModal();
            onSaveComplete?.(clean, vistaOrigenEdicion ?? 'coleccion');
          } else {
            setMode('view');
            onSaveComplete?.(clean, vistaOrigenEdicion ?? 'fichas');
          }
        } else {
          showCatalogAccessBlockedNotice();
        }
      })
      .finally(() => {
        setIsSavingSpecies(false);
      });
  };

  return (
    <div className={overlayOnly ? '' : 'space-y-5'}>
      {catalogAccessNotice && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-amber-400/50 bg-amber-950/80 px-4 py-3 text-xs text-amber-100 shadow-lg"
        >
          <div className="flex items-start gap-2">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span>{catalogAccessNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setCatalogAccessNotice(null)}
            className="text-amber-200/80 hover:text-white"
            aria-label="Cerrar aviso"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Exclusive Administrator PIN Authentication Modal */}
      <AdminPinModal
        open={adminPinModalOpen}
        allowCoordinator={false}
        authMode="admin_only"
        brigadistas={brigadistas}
        title={
          pendingAdminAction === 'save'
            ? 'Autorizar Alta de Especie (Solo Administrador)'
            : 'Autorizar Edición de Especie (Solo Administrador)'
        }
        actionDescription={
          pendingAdminAction === 'save'
            ? 'Solo el Administrador del catálogo (Prof. Jorge Carvajal Vanegas) puede agregar y sincronizar especies en todos los dispositivos'
            : `Solo el Administrador (Prof. Jorge Carvajal Vanegas) puede modificar los datos científicos o fotos de ${activeSpecies?.commonName || 'la especie'}`
        }
        onSuccess={handleAdminSuccess}
        onClose={() => {
          setAdminPinModalOpen(false);
          setPendingAdminAction(null);
          if (overlayOnly && !modalOpen) {
            onCloseOverlay?.();
          }
        }}
      />

      {/* Full-Width Responsive Catalog List (Mobile 1-col, iPad/Laptop 2-col) */}
      {!overlayOnly && (
      <Surface className="divide-y divide-border overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Catálogo de especímenes
            </h2>
            <p className="text-xs text-muted">
              {species.length} fichas fijadas y sincronizadas · Toca cualquier especie para abrir su ficha completa
            </p>
          </div>
          {canAddSpecies && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                id="btn-nueva-especie"
                data-accion="agregar-especie"
                tone="primary"
                onClick={() => {
                  setDraft(createEmptySpeciesDraft(getNextCatalogIndex(species), currentUser));
                  setMode('create');
                  setModalOpen(true);
                }}
              >
                <FilePlus2 className="h-4 w-4" />
                Nueva especie
              </Button>
            </div>
          )}
        </div>

        {species.length > 0 && (
          <div className="space-y-3.5 p-3.5 sm:px-5 sm:py-4">
            {/* Filtro de Inventario: Exclusivo CBLS vs Nacional CR + Región biogeográfica */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-emerald-900/70 bg-[#071711] p-2.5">
              <div
                role="group"
                aria-label="Ámbito del inventario de especies"
                className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-emerald-900/80 bg-[#04100b] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => {
                    setInventoryScope('cbls');
                    setRegionFilter('Todas');
                  }}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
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
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                    inventoryScope === 'nacional'
                      ? 'border border-amber-400/55 bg-amber-500/15 text-amber-50'
                      : 'border border-transparent text-emerald-200/75 hover:text-white'
                  }`}
                >
                  Nacional CR ({species.length})
                </button>
              </div>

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
                  <option value="Todas">Región biogeográfica: Todas</option>
                  {REGION_BIOGEOGRAFICA_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Search + Taxon */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="relative sm:col-span-8">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  placeholder="Filtrar lista (nombre común, científico, rol ecológico o código)..."
                  value={listQuery}
                  onChange={(e) => setListQuery(e.target.value)}
                  className={`${inputClassName} min-h-10 pl-9 pr-9 text-xs sm:text-sm`}
                />
                {listQuery && (
                  <button
                    type="button"
                    aria-label="Limpiar filtro"
                    onClick={() => setListQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="sm:col-span-4">
                <select
                  aria-label="Filtrar por grupo taxonómico"
                  value={taxonFilter}
                  onChange={(e) => setTaxonFilter(e.target.value as TaxonGroup | 'Todos')}
                  className={`${inputClassName} min-h-10 text-xs sm:text-sm`}
                >
                  <option value="Todos">Todos los grupos ({scopedListSpecies.length})</option>
                  {TAXON_GROUPS.map((group) => {
                    const count = scopedListSpecies.filter((s) => s.taxon === group).length;
                    return (
                      <option key={group} value={group}>
                        {group === 'Plantas'
                          ? 'Plantas / Flora'
                          : group === 'Hongos'
                            ? 'Hongos / Fungi'
                            : group}{' '}
                        ({count})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* Guía Visual Rápida: "¿Qué acabo de ver?" */}
            <div className="space-y-2.5 rounded-xl border border-emerald-900/70 bg-[#071711] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-emerald-200">
                  Guía rápida · ¿Qué acabo de ver?{' '}
                  <span className="font-normal text-emerald-300/75">
                    ({filteredListSpecies.length} de {scopedListSpecies.length} especies)
                  </span>
                </p>
                {hasQuickGuideFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setInventoryScope('cbls');
                      setRegionFilter('Todas');
                      setListQuery('');
                      setTaxonFilter('Todos');
                      setHabitatFilter('todos');
                      setEncounterFilter('todos');
                    }}
                    className="text-xs font-medium text-emerald-300 underline hover:text-white"
                  >
                    Limpiar filtros
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] text-emerald-300/70">Hábitat:</span>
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
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] text-emerald-300/70">Encuentro:</span>
                {ENCOUNTER_QUICK_FILTERS.map((enc) => {
                  const active = encounterFilter === enc.id;
                  return (
                    <button
                      key={enc.id}
                      type="button"
                      onClick={() => setEncounterFilter(enc.id)}
                      className={`min-h-8 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-emerald-400 bg-emerald-500/20 text-white'
                          : 'border-emerald-900/80 bg-[#0b1f18] text-emerald-200/80 hover:border-emerald-600/60 hover:text-white'
                      }`}
                    >
                      {enc.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {species.length === 0 ? (
          <div className="space-y-3 p-8 text-center">
            {!canAddSpecies && (
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary">
                <Lock className="h-5 w-5" />
              </div>
            )}
            <h3 className="text-base font-semibold text-foreground">
              {canAddSpecies
                ? 'No hay especies en el inventario'
                : 'Catálogo sincronizado en espera de fichas'}
            </h3>
            <p className="mx-auto max-w-md text-xs leading-relaxed text-muted">
              {canAddSpecies
                ? 'Haz clic en "Nueva especie" para ingresar y sincronizar la primera ficha de muestra.'
                : 'En cuanto el Administrador del catálogo (Prof. Jorge Carvajal Vanegas) agregue una especie, aparecerá aquí automáticamente en tiempo real.'}
            </p>
          </div>
        ) : filteredListSpecies.length === 0 ? (
          <div className="space-y-2 p-8 text-center text-xs text-muted">
            <p>Sin coincidencias para los filtros actuales.</p>
            <Button
              tone="quiet"
              onClick={() => {
                setListQuery('');
                setTaxonFilter('Todos');
                setHabitatFilter('todos');
                setEncounterFilter('todos');
              }}
              className="min-h-8 text-xs"
            >
              Mostrar todas ({species.length})
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-2 md:gap-px md:divide-y-0 md:bg-border">
            {filteredListSpecies.map((sp) => {
              const isSelected = modalOpen && mode !== 'create' && activeSpecies?.id === sp.id;
              const spSightingsForRow = sightings.filter(
                (o) => o.speciesId === sp.id,
              );
              const spSightingCount = spSightingsForRow.length;
              const latestSpSighting = spSightingsForRow.reduce<SightingEntry | null>(
                (latest, cur) => {
                  if (!latest) return cur;
                  const a = `${latest.observedDate || ''} ${latest.observedTime || ''} ${latest.createdAt || ''}`;
                  const b = `${cur.observedDate || ''} ${cur.observedTime || ''} ${cur.createdAt || ''}`;
                  return b.localeCompare(a) > 0 ? cur : latest;
                },
                null,
              );
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => {
                    onSelectSpecies(sp.id);
                    setMode('view');
                    setModalOpen(true);
                  }}
                  className={`group flex w-full items-center justify-between gap-3 bg-surface px-4 py-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary ${
                    isSelected
                      ? 'bg-surface-elevated text-foreground'
                      : 'hover:bg-surface-elevated/70 active:bg-surface-elevated'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="font-mono text-muted">
                        {sp.catalogCode}
                      </span>
                      <span className="text-muted">·</span>
                      <span className="font-mono text-primary">
                        {sp.taxon === 'Plantas'
                          ? 'Flora'
                          : sp.taxon === 'Hongos'
                            ? 'Fungi'
                            : 'Muestra'}
                      </span>
                      <span className="text-muted">·</span>
                      <span className="text-muted">{sp.taxon}</span>
                      {['CR', 'EN', 'VU'].includes(sp.iucn) || sp.medicalAlert ? (
                        <>
                          <span className="text-muted">·</span>
                          <span className="font-mono text-coral">
                            {sp.medicalAlert
                              ? getKingdomSchema(sp.taxon).alertBadgeShort
                              : sp.iucn}
                          </span>
                        </>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                      {sp.commonName}
                    </p>
                    <p className="text-xs italic text-muted">
                      {sp.scientificName}
                      {sp.botanicalGroup ? ` · ${sp.botanicalGroup}` : ''}
                    </p>
                    <p className="mt-1 line-clamp-1 text-[11px] text-emerald-200/80">
                      <span className="font-medium text-emerald-300">Rol ecológico:</span>{' '}
                      {getSpeciesQuickRole(sp)}
                    </p>
                    {latestSpSighting?.observer && (
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-primary">
                        <User className="h-3 w-3 shrink-0 text-orange-400" />
                        <span className="truncate">
                          Avistado por:{' '}
                          <strong className="font-semibold text-orange-400">
                            {latestSpSighting.observer}
                          </strong>
                          {spSightingCount > 1 ? ` (+${spSightingCount - 1} reg.)` : ''}
                        </span>
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-xs text-muted">
                      {spSightingCount > 0 ? `${spSightingCount} avist.` : 'Solo muestra'}
                    </span>
                    <ChevronRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Surface>
      )}

      {/* Responsive Popup Modal (Ventana emergente) for Species Detail & Admin Form across Mobile, iPad, and Laptop */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="species-popup-title"
          className="fixed inset-0 z-[45] flex items-end justify-center bg-background/85 p-0 backdrop-blur-sm sm:items-center sm:p-4 lg:p-6"
          onMouseDown={(e) => {
            backdropMouseDownRef.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (
              mode === 'view' &&
              backdropMouseDownRef.current &&
              e.target === e.currentTarget
            ) {
              handleCloseModal();
            }
            backdropMouseDownRef.current = false;
          }}
        >
          <Surface
            elevated
            className="flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl shadow-2xl sm:max-h-[90dvh] sm:rounded-card"
          >
            {/* Sticky Popup Top Bar */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-surface-elevated px-4 py-3 sm:px-5">
              <div className="min-w-0 flex-1">
                {mode === 'view' && activeSpecies ? (
                  <>
                    <p className="truncate font-mono text-[11px] text-secondary">
                      {activeSpecies.catalogCode} · {activeSpecies.taxon} · UICN {activeSpecies.iucn}
                    </p>
                    <h2
                      id="species-popup-title"
                      className="truncate text-base font-semibold text-foreground sm:text-lg"
                    >
                      {activeSpecies.commonName}
                    </h2>
                  </>
                ) : (
                  <>
                    <p className="truncate font-mono text-[11px] text-primary">
                      {mode === 'create' ? 'NUEVA FICHA DE MUESTRA' : `EDITANDO ${draft.catalogCode}`}
                    </p>
                    <h2
                      id="species-popup-title"
                      className="truncate text-base font-semibold text-foreground sm:text-lg"
                    >
                      {mode === 'create'
                        ? 'Agregar especie de muestra'
                        : draft.commonName || 'Editar ficha científica'}
                    </h2>
                  </>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {!overlayOnly && mode === 'view' && filteredListSpecies.length > 1 && activeListIndex >= 0 && (
                  <div className="flex items-center gap-1 pr-1">
                    <button
                      type="button"
                      onClick={() => handleStepSpecies(-1)}
                      aria-label="Ficha anterior"
                      title="Ficha anterior"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-control border border-border bg-input text-foreground hover:border-primary/50 hover:text-primary"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="hidden font-mono text-[11px] text-muted sm:inline px-1">
                      {activeListIndex + 1}/{filteredListSpecies.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleStepSpecies(1)}
                      aria-label="Ficha siguiente"
                      title="Ficha siguiente"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-control border border-border bg-input text-foreground hover:border-primary/50 hover:text-primary"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleCloseModal}
                  aria-label="Cerrar ventana"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-border bg-input px-2.5 text-xs font-medium text-foreground transition-colors hover:border-coral/60 hover:text-coral"
                >
                  <X className="h-4 w-4" />
                  <span className="hidden sm:inline">Cerrar</span>
                </button>
              </div>
            </div>

            {/* Scrollable Popup Body */}
            <div ref={modalBodyRef} className="flex-1 overflow-y-auto overscroll-contain">
              {mode === 'view' && activeSpecies ? (
                <div className="divide-y divide-border">
            {/* Reading Mode Header Strip ("En palabras sencillas" / "Detalle científico") */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#091a14] px-4 py-3 sm:px-5">
              <ReadingModeToggle
                mode={readingMode}
                onChange={handleChangeReadingMode}
              />
              <p className="text-xs text-emerald-200/75">
                {readingMode === 'sencillo'
                  ? 'Explicación cotidiana para aprender fácil · Datos científicos conservados'
                  : 'Toca o pasa el cursor sobre términos subrayados para ver su significado'}
              </p>
            </div>

            {/* Field Photograph & Header */}
            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="flex flex-col bg-[#040D09] md:col-span-6">
                <div className="relative aspect-[4/3] flex-1 bg-[#040D09] md:min-h-[300px] md:max-h-[430px] md:aspect-auto">
                  <SpecimenImage
                    src={resolverFotoUrlEspecieCBLS(activeSpecies)}
                    resetKey={`${activeSpecies.id}:${activeSpecies.updatedAt}`}
                    alt={`${activeSpecies.commonName} — ${activeSpecies.photoTag}`}
                    scientificName={activeSpecies.scientificName}
                    title={activeSpecies.commonName}
                    subtitle={`${activeSpecies.catalogCode} · ${activeSchema.isPlant ? 'Diagnóstico' : 'Toma'}: ${activeSpecies.photoTag}`}
                    photoCredit={
                      activeDimorphismSlideItem?.credit ?? activeSpecies.fotoCredito
                    }
                    photoLicense={activeSpecies.fotoLicencia}
                    photoSourceUrl={activeSpecies.fotoFuenteUrl}
                    slides={activeDimorphismSlides}
                    activeSlideIndex={activeDimorphismSlide}
                    onActiveSlideIndexChange={setActiveDimorphismSlide}
                    sexualDifferences={activePhotoGallery.noteBody}
                    sexualDifferencesTitle={activePhotoGallery.noteTitle}
                    className="h-full w-full"
                  />
                  <div className="pointer-events-none absolute bottom-3 left-3 z-[3] rounded bg-background/90 px-2.5 py-1 font-mono text-xs text-foreground">
                    {activeSchema.isPlant ? 'Diagnóstico' : 'Toma'}: {activeSpecies.photoTag}
                  </div>
                </div>
                <PhotoCreditStrip
                  credit={
                    activeDimorphismSlideItem?.credit ?? activeSpecies.fotoCredito
                  }
                  license={activeSpecies.fotoLicencia}
                  sourceUrl={activeSpecies.fotoFuenteUrl}
                />
                {activePhotoGallery.noteBody && activePhotoGallery.noteTitle && (
                  <div className="border-t border-orange-500/30 bg-[#071610] px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-orange-300">
                      {activePhotoGallery.noteTitle}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-emerald-50/90">
                      {activePhotoGallery.noteBody}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-col justify-between space-y-4 p-5 md:col-span-6">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-muted">
                      <span className="font-mono text-secondary">
                        {activeSpecies.catalogCode}
                      </span>
                      {' · '}
                      <span className="font-semibold text-primary">
                        {activeSchema.isFungi
                          ? 'Fungi · Muestra'
                          : activeSchema.isPlant
                            ? 'Flora · Muestra'
                            : 'Especie de muestra'}
                      </span>
                      {' · '}
                      <span>{activeSpecies.taxon}</span>
                      {' · '}
                      <span>{activeSpecies.curationStatus}</span>
                    </p>
                    <span className="inline-flex items-center gap-1 rounded border border-border px-2 py-0.5 text-[11px] text-muted">
                      <Lock className="h-3 w-3 text-secondary" />
                      {canEditSpecies
                        ? 'Acceso Administrador · Editable'
                        : 'Ficha fijada · Solo lectura'}
                    </span>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <h2 className="text-2xl font-semibold text-foreground">
                      {activeSpecies.commonName}
                    </h2>
                    {esEspecieRegistroRaroCBLS(activeSpecies) && (
                      <span
                        title={RARE_SPECIES_LABEL}
                        className="inline-flex items-center rounded border border-violet-400/60 bg-violet-500/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-violet-200"
                      >
                        {RARE_SPECIES_BADGE}
                      </span>
                    )}
                  </div>
                  <p className="text-lg italic text-muted">
                    {activeSpecies.scientificName}
                  </p>
                  {esEspecieRegistroRaroCBLS(activeSpecies) && (
                    <p className="mt-0.5 text-[11px] font-medium text-violet-300/90">
                      {RARE_SPECIES_LABEL} · Especie priorizada de monitoreo
                    </p>
                  )}
                  {activeSpecies.botanicalGroup && (
                    <p className="mt-1 text-xs font-medium text-secondary">
                      {activeSchema.botanicalGroupLabel}: {activeSpecies.botanicalGroup}
                    </p>
                  )}

                  <p className="mt-3 text-xs text-foreground/90">
                    <span
                      className={
                        ['CR', 'EN', 'VU'].includes(activeSpecies.iucn)
                          ? 'font-mono font-semibold text-coral'
                          : 'font-mono text-secondary'
                      }
                    >
                      <GlossaryAnnotatedText
                        text={`UICN ${activeSpecies.iucn}`}
                      />
                    </span>
                    {readingMode === 'sencillo' && (
                      <span className="text-emerald-200/80">
                        {' '}
                        ({describeIucnPlain(activeSpecies.iucn).shortName.split(' (')[0]})
                      </span>
                    )}
                    {' · '}
                    <span>
                      {activeSchema.isPlant ? 'Fenología' : 'Actividad'}: {activeSpecies.activityCycle}
                    </span>
                    {!activeSchema.isPlant && activeSpecies.taxon !== 'Hongos' && (
                      <>
                        {' · '}
                        <span className="font-medium text-emerald-200/90">
                          Estatus migratorio:{' '}
                          {obtenerEtiquetaEstatusMigratorioCBLS(
                            activeSpecies.estatusMigratorio,
                          )}
                        </span>
                      </>
                    )}
                    {' · '}
                    <span
                      className={
                        esEspeciePropiaCBLS(activeSpecies)
                          ? 'font-medium text-emerald-300/90'
                          : 'font-semibold text-amber-200'
                      }
                    >
                      Región:{' '}
                      {normalizarRegionBiogeograficaCBLS(
                        activeSpecies.regionBiogeografica,
                      )}
                    </span>
                    {activeSpecies.medicalAlert && (
                      <>
                        {' · '}
                        <span className="font-medium text-coral">
                          {activeSchema.alertDetailLabel}
                        </span>
                      </>
                    )}
                  </p>
                  {activeSpecies.initialAbundanceNote && (
                    <p className="mt-1.5 text-xs text-foreground/85">
                      <span className="text-muted">
                        {activeSchema.isPlant ? 'Cobertura / individuos:' : 'Abundancia de referencia:'}
                      </span>{' '}
                      <GlossaryAnnotatedText
                        text={activeSpecies.initialAbundanceNote}
                      />
                    </p>
                  )}
                  {onOpenAcademiaDiagnostic &&
                    esEspecieSalamandraCBLS(activeSpecies) && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const target =
                              resolverDestinoAcademiaPorEspecie(activeSpecies);
                            handleCloseModal();
                            onOpenAcademiaDiagnostic(target);
                          }}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-emerald-500/40 bg-emerald-950/50 px-3 py-1.5 text-xs font-medium text-emerald-200 transition-colors hover:border-primary/70 hover:bg-emerald-900/50 hover:text-white"
                        >
                          <GraduationCap className="h-3.5 w-3.5 text-primary" />
                          <span>Ver regla de diagnóstico</span>
                          <span className="font-mono text-[10px] text-emerald-300/75">
                            · Academia Plethodontidae
                          </span>
                        </button>
                      </div>
                    )}
                </div>

                <div className="space-y-2 border-t border-border pt-3 text-xs text-muted">
                  <p className="font-semibold text-primary">
                    {activeSchema.isPlant
                      ? 'Ficha botánica de referencia (Flora CBLS)'
                      : 'Ficha de referencia (Especie de muestra)'}
                  </p>
                  {speciesSightings.length > 0 ? (() => {
                    const latest = speciesSightings[0];
                    const latestVis = obtenerCoordenadasVisiblesCBLS(
                      latest,
                      currentUser,
                      communityMode,
                    );
                    const latestVerified = esAvistamientoVerificado(latest);
                    const latestObsRol =
                      latest.rolObservador ??
                      resolveRolForObserver(latest.observer, brigadistas);
                    const latestIsAlly =
                      latestObsRol === ROLES_CBLS.ALIADO ||
                      latest.brigadaUsuario === ALIADO_COMUNITARIO_LABEL;
                    const distinctObservers = Array.from(
                      new Set(
                        speciesSightings
                          .map((s) => (s.observer || '').trim())
                          .filter(Boolean),
                      ),
                    );
                    return (
                    <>
                      <div className="flex flex-wrap items-center gap-1.5 rounded-control border border-primary/30 bg-primary/10 px-2.5 py-2 text-xs">
                        <User className="h-3.5 w-3.5 shrink-0 text-orange-400" />
                        <span className="text-foreground/80">Avistamiento registrado por:</span>
                        <strong className="font-semibold text-orange-400">
                          {latest.observer || 'Observador CBLS'}
                        </strong>
                        {latestIsAlly ? (
                          <span className="inline-flex items-center gap-1 rounded border border-teal-400/40 bg-teal-500/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-teal-200">
                            <Sprout className="h-2.5 w-2.5" />
                            {ALIADO_COMUNITARIO_LABEL}
                          </span>
                        ) : latest.brigadaUsuario ? (
                          <span className="rounded border border-emerald-500/30 bg-[#071711] px-1.5 py-0.5 font-mono text-[10px] text-emerald-200">
                            Brigada {latest.brigadaUsuario}
                          </span>
                        ) : null}
                        {latestVerified && (
                          <span className="inline-flex items-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-200">
                            <CheckCircle2 className="h-3 w-3 text-emerald-300" />
                            Verificado · {latest.validadoPor || 'CBLS'}
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-foreground/90">
                        Último avistamiento ({latest.observationMethod || 'En persona'} · {latest.observedDate}{' '}
                        {latest.observedTime}): {latestVis.coordsLabel} · {latest.elevationM} m s.n.m.
                      </p>
                      <p className="text-foreground">
                        Localidad registrada: {latestVis.localityLabel} ·{' '}
                        <span className="text-secondary">
                          {getHoldridgeZoneInfo(latest.holdridgeZone).shortName}
                        </span>
                      </p>
                      {latest.sourceDetail && (
                        <p className="text-muted">
                          Fuente / cámara: {latest.sourceDetail}
                        </p>
                      )}
                      {latest.notes && (
                        <p className="text-foreground/90">
                          Notas de campo: {latest.notes}
                        </p>
                      )}
                      <LocalSightingMediaPreview
                        sighting={latest}
                        currentUser={currentUser}
                      />
                      <p>
                        Total en campo: {speciesSightings.length} avist. ({speciesTotalIndividuals} ind.)
                        {distinctObservers.length > 1
                          ? ` · Observadores: ${distinctObservers.join(', ')}`
                          : ''}
                      </p>
                    </>
                    );
                  })() : (
                    <p className="leading-relaxed">
                      Sin ubicación inicial asignada (0 avistamientos · 0 individuos). Las coordenadas y reportes aparecerán únicamente cuando registres avistamientos reales (en persona, cámara trampa o reporte externo).
                    </p>
                  )}
                  {activeSpecies.creatorName && (
                    <p className="text-muted">
                      Ficha catalogada por: <span className="text-secondary">{activeSpecies.creatorName}</span>
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <Button
                    tone="primary"
                    onClick={() => onQuickSighting(activeSpecies.id)}
                  >
                    <Plus className="h-4 w-4" />
                    Registrar avistamiento
                  </Button>
                  <Button
                    tone="secondary"
                    onClick={() => setEasySummaryOpen(true)}
                  >
                    <BookOpen className="h-4 w-4 text-emerald-300" />
                    Resumen fácil
                  </Button>
                  <SpeciesActionsMenu
                    canEditSpecies={canEditSpecies}
                    canDeleteSpecies={canDeleteSpecies}
                    copiedMode={copiedMode}
                    onEdit={requestEditSpecies}
                    onCopyMarkdown={() =>
                      void handleCopySpeciesExport(activeSpecies, 'markdown')
                    }
                    onCopyJson={() =>
                      void handleCopySpeciesExport(activeSpecies, 'json')
                    }
                    onDelete={requestDeleteSpecies}
                  />
                </div>
              </div>
            </div>

            {/* Sightings registered for this species (default: Solo CBLS, manual toggle for external) */}
            {allSpeciesSightings.length > 0 && (
              <div className="divide-y divide-border border-t border-border">
                <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      Avistamientos registrados en campo ({speciesSightings.length}{' '}
                      {includeExternalSightings ? 'en CR' : 'en CBLS'})
                    </h3>
                    <p className="text-xs text-muted">
                      Total contabilizado: {speciesTotalIndividuals} individuo(s)
                      {externalSpeciesSightingsCount > 0 && !includeExternalSightings && (
                        <span className="ml-1.5 text-amber-200/85">
                          · +{externalSpeciesSightingsCount} fuera del CBLS
                        </span>
                      )}
                    </p>
                  </div>
                  {externalSpeciesSightingsCount > 0 && (
                    <label className="inline-flex cursor-pointer select-none items-center gap-2 text-xs text-emerald-100">
                      <span className="text-[11px] text-emerald-200/80">
                        Incluir registros fuera del CBLS
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={includeExternalSightings}
                        onClick={() => setIncludeExternalSightings((prev) => !prev)}
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                          includeExternalSightings
                            ? 'border-amber-400/70 bg-amber-500/35'
                            : 'border-emerald-700/70 bg-[#071711]'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                            includeExternalSightings
                              ? 'translate-x-4 bg-amber-300'
                              : 'translate-x-0.5 bg-emerald-400/70'
                          }`}
                        />
                      </button>
                    </label>
                  )}
                </div>

                {speciesSightings.length === 0 ? (
                  <div className="px-5 py-4 text-xs text-muted">
                    No hay registros dentro del CBLS para esta especie todavía. Activa{' '}
                    <strong className="text-amber-200">Incluir registros fuera del CBLS</strong> si
                    deseas consultar los registros externos ({externalSpeciesSightingsCount}).
                  </div>
                ) : (
                <div className="divide-y divide-border">
                  {speciesSightings.map((si) => {
                    const isVerified = esAvistamientoVerificado(si);
                    const obsRol =
                      si.rolObservador ??
                      resolveRolForObserver(si.observer, brigadistas);
                    const isAllyObs =
                      obsRol === ROLES_CBLS.ALIADO ||
                      si.brigadaUsuario === ALIADO_COMUNITARIO_LABEL;
                    const vis = obtenerCoordenadasVisiblesCBLS(
                      si,
                      currentUser,
                      communityMode,
                    );
                    const canEditCoords =
                      !communityMode &&
                      Boolean(onEditCoordinates) &&
                      puedeEditarCoordenadasAvistamientoCBLS(currentUser, si);
                    const canEditSighting =
                      !communityMode &&
                      puedeEditarAvistamientoCBLS(currentUser, si);
                    const draftBadge = obtenerEtiquetaBorradorCBLS(si, activeSpecies);
                    const isDraftEntry = esAvistamientoPorCompletarCBLS(si, activeSpecies);
                    return (
                      <div
                        key={si.id}
                        className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-start"
                      >
                        <div className="min-w-0 flex-1 space-y-1 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 font-semibold text-primary">
                              <User className="h-3 w-3 shrink-0 text-orange-400" />
                              <span>Registrado por:</span>
                              <span className="text-orange-400">
                                {si.observer || 'Observador CBLS'}
                              </span>
                            </span>
                            {isAllyObs ? (
                              <span className="inline-flex items-center gap-1 rounded border border-teal-400/40 bg-teal-500/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-teal-200">
                                <Sprout className="h-2.5 w-2.5" />
                                {ALIADO_COMUNITARIO_LABEL}
                              </span>
                            ) : si.brigadaUsuario ? (
                              <span className="rounded border border-emerald-500/30 bg-[#071711] px-1.5 py-0.5 font-mono text-[10px] text-emerald-200">
                                Brigada {si.brigadaUsuario}
                              </span>
                            ) : null}
                            {draftBadge && (
                              <span className="rounded border border-amber-400/55 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                                {draftBadge}
                              </span>
                            )}
                            {isVerified ? (
                              <span className="inline-flex items-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-200">
                                <CheckCircle2 className="h-3 w-3 text-emerald-300" />
                                Verificado · Curador: {si.validadoPor || 'CBLS'}
                              </span>
                            ) : (
                              <span className="rounded border border-emerald-900/70 bg-[#071711] px-1.5 py-0.5 font-mono text-[10px] text-emerald-200/70">
                                Observación de campo
                              </span>
                            )}
                            {vis.isHidden && (
                              <span className="inline-flex items-center gap-1 rounded border border-amber-400/55 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                                <Shield className="h-3 w-3 text-amber-300" />
                                Ubicación protegida (~{vis.radiusKm} km)
                              </span>
                            )}
                            <span
                              className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium ${getTipoEvidenciaBadgeClass(
                                si.tipoEvidencia,
                              )}`}
                            >
                              {normalizarTipoEvidenciaCBLS(si.tipoEvidencia)}
                            </span>
                            <span className="rounded border border-primary/25 bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-primary">
                              {si.observationMethod || 'En persona'}
                            </span>
                            {si.enCbls === false && (
                              <span className="rounded border border-amber-400/45 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-amber-200">
                                {etiquetaRegistroExterno(si)}
                              </span>
                            )}
                            <span className="font-mono font-semibold text-foreground">
                              {si.individualCount} ind.
                            </span>
                            <span className="font-mono text-muted">
                              {si.observedDate} · {si.observedTime}
                            </span>
                          </div>
                          <p className="text-foreground/90">
                            <MapPin className="mr-1 inline h-3.5 w-3.5 text-secondary" />
                            {vis.localityLabel} ·{' '}
                            <span className="text-secondary">
                              {getHoldridgeZoneInfo(si.holdridgeZone).shortName}
                            </span>
                          </p>
                          <p className="font-mono text-[11px] text-muted">
                            GPS: {vis.coordsLabel} · {si.elevationM} m s.n.m.
                          </p>
                          {si.sourceDetail && (
                            <p className="text-muted">Fuente: {si.sourceDetail}</p>
                          )}
                          {si.notes && (
                            <p className="text-foreground/85">Notas: {si.notes}</p>
                          )}
                          {si.notaCurador && (
                            <p className="italic text-emerald-300/90">
                              Dictamen del curador: {si.notaCurador}
                            </p>
                          )}
                          {esAvistamientoDevueltoOPendienteSp(si) && (
                            <CurationReturnBanner
                              sighting={si}
                              canComplete={canEditSighting}
                              onCompleteDraft={onEditSighting}
                              className="mt-2"
                            />
                          )}
                          {si.id !== speciesSightings[0]?.id && (
                            <LocalSightingMediaPreview
                              sighting={si}
                              currentUser={currentUser}
                            />
                          )}
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          {onShareSighting && (
                            <button
                              type="button"
                              onClick={() => onShareSighting(si, activeSpecies)}
                              className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25"
                            >
                              <Share2 className="h-3.5 w-3.5" />
                              Compartir hallazgo
                            </button>
                          )}
                          {canEditCoords && onEditCoordinates && (
                            <button
                              type="button"
                              onClick={() => onEditCoordinates(si)}
                              className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-[#071711] px-2.5 py-1 text-xs font-medium text-emerald-200 hover:border-emerald-400/60 hover:bg-emerald-500/15"
                            >
                              <MapPin className="h-3.5 w-3.5" />
                              Editar coords
                            </button>
                          )}
                          {canEditSighting && (
                            <button
                              type="button"
                              onClick={() => onEditSighting(si)}
                              className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium ${
                                isDraftEntry
                                  ? 'border-amber-400/55 bg-amber-500/15 font-semibold text-amber-100 hover:bg-amber-500/25'
                                  : 'border-secondary/35 bg-secondary/10 text-secondary hover:bg-secondary/20'
                              }`}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              {esAvistamientoDevueltoOPendienteSp(si)
                                ? 'Completar borrador'
                                : isDraftEntry
                                  ? 'Completar'
                                  : 'Editar'}
                            </button>
                          )}
                          {canDeleteSightings && (
                            <button
                              type="button"
                              onClick={() => void onDeleteSighting(si.id)}
                              title="Eliminar avistamiento con tu código personal"
                              className="inline-flex items-center gap-1 rounded border border-coral/35 bg-coral/10 px-2.5 py-1 text-xs font-medium text-coral hover:bg-coral/20"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Eliminar
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                )}
              </div>
            )}

            {/* Media URLs Section (Photo, Video, Macro/Herbarium or Audio) */}
            <div className="p-5 border-t border-border space-y-3">
              <h3 className="text-sm font-semibold text-foreground">
                Enlaces Multimedia asociados (URL)
              </h3>
              <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
                <div className="rounded border border-border p-2">
                  <span className="text-muted block font-medium">Foto principal URL:</span>
                  {activeSpecies.photoUrl ? (
                    <a
                      href={activeSpecies.photoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary hover:underline truncate block"
                    >
                      {activeSpecies.photoUrl}
                    </a>
                  ) : (
                    <span className="text-muted/60 italic">Sin URL</span>
                  )}
                </div>
                <div className="rounded border border-border p-2">
                  <span className="text-muted block font-medium">Video URL:</span>
                  {activeSpecies.videoUrl ? (
                    <a
                      href={activeSpecies.videoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary hover:underline truncate block"
                    >
                      {activeSpecies.videoUrl}
                    </a>
                  ) : (
                    <span className="text-muted/60 italic">Sin URL</span>
                  )}
                </div>
                <div className="rounded border border-border p-2">
                  <span className="text-muted block font-medium">
                    {activeSchema.isPlant ? 'Foto Macro / Herbario URL:' : 'Audio / Canto URL:'}
                  </span>
                  {activeSchema.isPlant ? (
                    activeSpecies.macroPhotoUrl ? (
                      <a
                        href={activeSpecies.macroPhotoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary hover:underline truncate block"
                      >
                        {activeSpecies.macroPhotoUrl}
                      </a>
                    ) : (
                      <span className="text-muted/60 italic">Sin URL</span>
                    )
                  ) : activeSpecies.bioacoustics.audioUrl ? (
                    <a
                      href={activeSpecies.bioacoustics.audioUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary hover:underline truncate block"
                    >
                      {activeSpecies.bioacoustics.audioUrl}
                    </a>
                  ) : (
                    <span className="text-muted/60 italic">Sin URL</span>
                  )}
                </div>
              </div>
              {activeSchema.isPlant && activeSpecies.macroPhotoUrl && (
                <div className="pt-1">
                  <SpecimenImage
                    src={activeSpecies.macroPhotoUrl}
                    alt={`Detalle macro / herbario de ${activeSpecies.commonName}`}
                    scientificName={activeSpecies.scientificName}
                    title={activeSpecies.commonName}
                    subtitle={`${activeSpecies.catalogCode} · Detalle macro / herbario`}
                    className="h-52 w-full max-w-md rounded-lg border border-border"
                  />
                </div>
              )}
            </div>

            {/* Mammal Individual Track / Footprint Card (only for Mamíferos with track data) */}
            <MammalTrackCard species={activeSpecies} />

            {/* Real MP3 Vocalization / Call Card (only when sonidoUrl is present) */}
            <SpeciesSoundCard species={activeSpecies} />

            {/* Bioacoustic Status OR Botanical Substrate/Microhabitat */}
            <div className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="min-w-0 flex-1 space-y-1">
                <h3 className="text-base font-semibold text-foreground">
                  {readingMode === 'sencillo'
                    ? activeSchema.isPlant
                      ? '¿Dónde crece y en qué ambiente se encuentra?'
                      : '¿Cómo suena en el bosque?'
                    : activeSchema.substrateOrBioHeader}
                </h3>
                <p className="pt-1 text-sm leading-relaxed text-foreground/90">
                  {!isBlankOrDefaultBioNote(activeSpecies.bioacoustics.notes) ? (
                    <GlossaryAnnotatedText
                      text={activeSpecies.bioacoustics.notes.trim()}
                    />
                  ) : !activeSchema.isPlant &&
                      (activeSpecies.bioacoustics.hasCall ||
                        activeSpecies.bioacoustics.audioUrl) ? (
                    'Audio de referencia disponible.'
                  ) : (
                    'No aplica'
                  )}
                </p>
              </div>
              {(!activeSchema.isPlant &&
                (activeSpecies.bioacoustics.hasCall || activeSpecies.bioacoustics.audioUrl)) ||
              (activeSchema.isPlant && activeSpecies.bioacoustics.audioUrl) ? (
                <Button
                  tone={isPlayingCall ? 'coral' : 'secondary'}
                  onClick={() => handlePlayCall(activeSpecies)}
                >
                  {isPlayingCall ? (
                    <>
                      <Square className="h-4 w-4" />
                      Detener reproducción
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-4 w-4 text-primary" />
                      Reproducir canto
                    </>
                  )}
                </Button>
              ) : null}
            </div>

            {/* Reading Content: Plain Language vs Full Scientific Detail */}
            {readingMode === 'sencillo' ? (
              <div className="divide-y divide-border">
                {generarLecturaSencillaSeccionesCBLS(activeSpecies).map(
                  (section) => (
                    <div
                      key={section.id}
                      className={`p-5 ${
                        section.highlightTone === 'amber'
                          ? 'bg-amber-500/5'
                          : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3
                          className={`text-base font-semibold ${
                            section.highlightTone === 'amber'
                              ? 'text-amber-200'
                              : 'text-foreground'
                          }`}
                        >
                          {section.title}
                        </h3>
                        <span className="text-xs text-emerald-300/75">
                          {section.subtitle}
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-foreground/90">
                        <GlossaryAnnotatedText text={section.body} />
                      </p>
                    </div>
                  ),
                )}

                <div className="bg-[#071711] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-emerald-200">
                      {activeSchema.eco5Label}
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleChangeReadingMode('cientifico')}
                      className="text-xs font-medium text-emerald-300 underline decoration-emerald-400/60 underline-offset-4 hover:text-emerald-200"
                    >
                      Ver detalle científico completo
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">
                    {activeSpecies.ecology.confirmedReferences ||
                      'Pendiente de verificación bibliográfica.'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-border">
                <div className="p-5">
                  <h3 className="text-base font-semibold text-foreground">
                    {activeSchema.eco1Label}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground/90">
                    <GlossaryAnnotatedText
                      text={
                        activeSpecies.ecology.chromaticsAnatomy ||
                        'Sin datos registrados.'
                      }
                    />
                  </p>
                </div>

                <div className="p-5">
                  <h3 className="text-base font-semibold text-foreground">
                    {activeSchema.eco2Label}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground/90">
                    <GlossaryAnnotatedText
                      text={
                        activeSpecies.ecology.ethologyBehavior ||
                        'Sin datos registrados.'
                      }
                    />
                  </p>
                </div>

                <div className="p-5">
                  <h3 className="text-base font-semibold text-foreground">
                    {activeSchema.eco3Label}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground/90">
                    <GlossaryAnnotatedText
                      text={
                        activeSpecies.ecology.courtshipReproduction ||
                        'Sin datos registrados.'
                      }
                    />
                  </p>
                </div>

                <div className="p-5">
                  <h3 className="text-base font-semibold text-foreground">
                    {activeSchema.eco4Label}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground/90">
                    <GlossaryAnnotatedText
                      text={
                        activeSpecies.ecology.interIntraRelations ||
                        'Sin datos registrados.'
                      }
                    />
                  </p>
                </div>

                <div className="p-5">
                  <h3 className="text-base font-semibold text-foreground">
                    {activeSchema.eco5Label}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">
                    <GlossaryAnnotatedText
                      text={
                        activeSpecies.ecology.confirmedReferences ||
                        'Pendiente de verificación bibliográfica.'
                      }
                    />
                  </p>
                </div>
              </div>
            )}

            {/* Curation Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-5">
              <span className="font-mono text-xs text-muted">
                Actualizado: {activeSpecies.updatedAt.slice(0, 10)}
              </span>

              {canDeleteSpecies ? (
                <span className="text-xs text-emerald-200/70">
                  Gestión y exportación agrupadas en «Opciones de ficha»
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted">
                  <Lock className="h-3.5 w-3.5 text-secondary" />
                  Ficha fijada · Solo el Administrador (Prof. Jorge Carvajal Vanegas) puede editar o eliminar
                </span>
              )}
            </div>
            </div>
          ) : !canManageSpecies ? (
            <div className="space-y-3 p-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary">
                <Lock className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-semibold text-foreground">
                Catálogo protegido · Solo lectura
              </h3>
              <p className="mx-auto max-w-md text-xs leading-relaxed text-muted">
                Solo el Administrador del catálogo (Prof. Jorge Carvajal Vanegas) puede agregar, editar o eliminar especies. Cuando se publique una nueva ficha aparecerá aquí automáticamente en tiempo real.
              </p>
            </div>
          ) : (
            /* Create / Edit Form View (Admin Only) */
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5">
                <div>
                  <h3 className="text-lg font-semibold text-foreground">
                    {mode === 'create'
                      ? 'Agregar especie de muestra (sin ubicación inicial)'
                      : `Editar especie de muestra: ${draft.commonName}`}
                  </h3>
                  <p className="text-xs text-muted">
                    La ficha se guarda solo como muestra en la colección para ir registrando sus avistamientos posteriormente.
                  </p>
                </div>
                {mode === 'edit' && activeSpecies && !shouldReturnToCollection && (
                  <Button tone="quiet" onClick={() => setMode('view')}>
                    Volver a lectura
                  </Button>
                )}
              </div>

            <form onSubmit={handleSubmit} className="divide-y divide-border">
              {/* Block 0: Kingdom Selector (Fauna Animalia vs Flora Plantae) */}
              <div className="space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-primary">
                      1. Reino biológico (adapta los campos automáticamente)
                    </h3>
                    <p className="text-xs text-muted">
                      Cambia entre Fauna (Animalia) y Flora (Plantae) para ajustar fenología, sustrato y campos botánicos.
                    </p>
                  </div>
                  {mode === 'create' && draftSchema.isPlant && (
                    <Button tone="quiet" onClick={applyFloraExampleTemplate} className="min-h-8 text-xs">
                      <Leaf className="h-3.5 w-3.5 text-primary" />
                      Cargar ejemplo Flora (Quercus)
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() =>
                      handleDraftTaxonSwitch(
                        draft.taxon === 'Plantas' || draft.taxon === 'Hongos'
                          ? 'Aves'
                          : draft.taxon,
                      )
                    }
                    className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
                      !draftSchema.isPlant
                        ? 'border-primary bg-primary/15 text-foreground'
                        : 'border-border bg-input text-muted hover:border-foreground/30 hover:text-foreground'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${
                        !draftSchema.isPlant
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-background text-muted'
                      }`}
                    >
                      <PawPrint className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <span className="block text-sm font-semibold text-foreground">
                        Fauna (Animalia)
                      </span>
                      <span className="block truncate font-mono text-[11px] text-muted">
                        CBLS-SP / CBLS-AR
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDraftTaxonSwitch('Plantas')}
                    className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
                      draftSchema.isPlant && !draftSchema.isFungi
                        ? 'border-primary bg-primary/15 text-foreground'
                        : 'border-border bg-input text-muted hover:border-foreground/30 hover:text-foreground'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${
                        draftSchema.isPlant && !draftSchema.isFungi
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-background text-muted'
                      }`}
                    >
                      <Leaf className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <span className="block text-sm font-semibold text-foreground">
                        Flora (Plantae)
                      </span>
                      <span className="block truncate font-mono text-[11px] text-muted">
                        Prefijo CBLS-FL-XXX
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDraftTaxonSwitch('Hongos')}
                    className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
                      draftSchema.isFungi
                        ? 'border-primary bg-primary/15 text-foreground'
                        : 'border-border bg-input text-muted hover:border-foreground/30 hover:text-foreground'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${
                        draftSchema.isFungi
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-background text-muted'
                      }`}
                    >
                      <Microscope className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <span className="block text-sm font-semibold text-foreground">
                        Hongos (Fungi)
                      </span>
                      <span className="block truncate font-mono text-[11px] text-muted">
                        Prefijo CBLS-FN-XXX
                      </span>
                    </div>
                  </button>
                </div>
              </div>

              {/* Block 1: Taxonomy & Basic Metadata */}
              <div className="space-y-4 p-5">
                <h3 className="text-base font-semibold text-foreground">
                  Taxonomía y datos básicos de curaduría
                </h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field
                    label="Nombre científico (binomio)"
                    hint="Cursiva"
                    htmlFor="sp-sci"
                  >
                    <input
                      id="sp-sci"
                      type="text"
                      required
                      placeholder={
                        draftSchema.isPlant
                          ? 'Ej. Quercus costaricensis'
                          : 'Ej. Pharomachrus mocinno'
                      }
                      value={draft.scientificName}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, scientificName: e.target.value }))
                      }
                      className={`${inputClassName} italic`}
                    />
                  </Field>

                  <Field
                    label="Nombre común / vernáculo"
                    htmlFor="sp-common"
                  >
                    <input
                      id="sp-common"
                      type="text"
                      required
                      placeholder={
                        draftSchema.isPlant
                          ? 'Ej. Roble de altura, encino negro'
                          : 'Ej. Quetzal centroamericano'
                      }
                      value={draft.commonName}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, commonName: e.target.value }))
                      }
                      className={inputClassName}
                    />
                  </Field>

                  <Field label={draftSchema.taxonGroupLabel} htmlFor="sp-taxon">
                    <select
                      id="sp-taxon"
                      value={draft.taxon}
                      onChange={(e) =>
                        handleDraftTaxonSwitch(e.target.value as TaxonGroup)
                      }
                      className={inputClassName}
                    >
                      {TAXON_GROUPS.map((t) => (
                        <option key={t} value={t}>
                          {t === 'Plantas'
                            ? 'Plantas (Flora / Plantae)'
                            : t === 'Hongos'
                              ? 'Hongos (Fungi / Líquenes)'
                              : t === 'Arácnidos'
                                ? 'Arácnidos (Arachnida)'
                                : t === 'Crustáceos'
                                  ? 'Crustáceos (Crustacea)'
                                  : t === 'Moluscos'
                                    ? 'Moluscos (Mollusca)'
                                    : t}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field
                    label={draftSchema.botanicalGroupLabel}
                    hint={draftSchema.isPlant ? 'Familia y hábito' : 'Opcional'}
                    htmlFor="sp-bot-group"
                  >
                    <input
                      id="sp-bot-group"
                      type="text"
                      placeholder={draftSchema.botanicalGroupPlaceholder}
                      value={draft.botanicalGroup || ''}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, botanicalGroup: e.target.value }))
                      }
                      className={inputClassName}
                    />
                  </Field>

                  <Field label="Código de catálogo CBLS" htmlFor="sp-code">
                    <input
                      id="sp-code"
                      type="text"
                      required
                      value={draft.catalogCode}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, catalogCode: e.target.value }))
                      }
                      className={`${inputClassName} font-mono`}
                    />
                  </Field>

                  <Field label="Categoría Lista Roja UICN" htmlFor="sp-iucn">
                    <select
                      id="sp-iucn"
                      value={draft.iucn}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          iucn: e.target.value as IucnCategory,
                        }))
                      }
                      className={inputClassName}
                    >
                      {IUCN_OPTIONS.map((opt) => (
                        <option key={opt.code} value={opt.code}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Estado de curaduría" htmlFor="sp-curation">
                    <select
                      id="sp-curation"
                      value={draft.curationStatus}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          curationStatus: e.target.value as CurationStatus,
                        }))
                      }
                      className={inputClassName}
                    >
                      <option value="Borrador local">Borrador local</option>
                      <option value="En revisión">En revisión</option>
                      <option value="Validado">Validado</option>
                    </select>
                  </Field>

                  <Field label={draftSchema.activityLabel} htmlFor="sp-cycle">
                    <select
                      id="sp-cycle"
                      value={draft.activityCycle}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          activityCycle:
                            e.target.value as SpeciesRecord['activityCycle'],
                        }))
                      }
                      className={inputClassName}
                    >
                      {draftCycleOptions.map((cycle) => (
                        <option key={cycle} value={cycle}>
                          {cycle}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field
                    label="Región biogeográfica habitual"
                    hint="CBLS / Montano o región nacional de CR"
                    htmlFor="sp-region-bio"
                  >
                    <select
                      id="sp-region-bio"
                      value={normalizarRegionBiogeograficaCBLS(
                        draft.regionBiogeografica,
                      )}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          regionBiogeografica: e.target
                            .value as RegionBiogeograficaCBLS,
                        }))
                      }
                      className={inputClassName}
                    >
                      {REGION_BIOGEOGRAFICA_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </Field>

                  {!draftSchema.isPlant && draft.taxon !== 'Hongos' && (
                    <Field
                      label="Estatus migratorio"
                      htmlFor="sp-migratory-status"
                    >
                      <select
                        id="sp-migratory-status"
                        value={normalizarEstatusMigratorioCBLS(
                          draft.estatusMigratorio,
                        )}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            estatusMigratorio: normalizarEstatusMigratorioCBLS(
                              e.target.value,
                            ) as EstatusMigratorioCBLS,
                          }))
                        }
                        className={inputClassName}
                      >
                        {ESTATUS_MIGRATORIO_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </Field>
                  )}

                  <div className="flex items-end sm:col-span-2">
                    <label className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-control border border-border bg-input px-3.5 py-2.5 text-sm text-foreground">
                      <input
                        type="checkbox"
                        checked={draft.medicalAlert}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            medicalAlert: e.target.checked,
                          }))
                        }
                        className="h-5 w-5 accent-primary"
                      />
                      <span>{draftSchema.alertCheckboxLabel}</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Block 2: Multimedia por URL & Diagnóstico */}
              <div className="space-y-4 p-5">
                <h3 className="text-base font-semibold text-foreground">
                  {draftSchema.isPlant
                    ? 'Multimedia y Registros Diagnósticos Botánicos'
                    : 'Multimedia por Enlace URL (Imágenes, Videos, Audios)'}
                </h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field
                    label={draftSchema.abundanceLabel}
                    hint={draftSchema.isPlant ? 'Opcional' : 'Opcional'}
                    htmlFor="sp-abundance"
                  >
                    <input
                      id="sp-abundance"
                      type="text"
                      placeholder={draftSchema.abundancePlaceholder}
                      value={draft.initialAbundanceNote || ''}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          initialAbundanceNote: e.target.value,
                        }))
                      }
                      className={inputClassName}
                    />
                  </Field>

                  <Field
                    label={draftSchema.photoTagLabel}
                    htmlFor="sp-photo-tag"
                  >
                    <select
                      id="sp-photo-tag"
                      value={
                        (draftPhotoTagOptions as readonly string[]).includes(draft.photoTag)
                          ? draft.photoTag
                          : 'Vista general'
                      }
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          photoTag: e.target.value as PhotoTag,
                        }))
                      }
                      className={inputClassName}
                    >
                      {draftPhotoTagOptions.map((tag) => (
                        <option key={tag} value={tag}>
                          {tag}
                        </option>
                      ))}
                    </select>
                  </Field>

                  {isAdmin && (
                    <div className="rounded-lg border border-border bg-surface-elevated/50 px-3.5 py-3 sm:col-span-2">
                      <label
                        htmlFor="sp-dimorfismo-sexual"
                        className="flex cursor-pointer items-start gap-2.5 select-none"
                      >
                        <input
                          id="sp-dimorfismo-sexual"
                          type="checkbox"
                          checked={Boolean(draft.dimorfismoSexual)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setDimorphismUploadError(null);
                            setDraft((p) => ({
                              ...p,
                              dimorfismoSexual: checked,
                            }));
                          }}
                          className="mt-0.5 h-4 w-4 shrink-0 rounded border-border bg-background accent-orange-500"
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-foreground">
                            Dimorfismo sexual marcado
                          </span>
                          <span className="mt-0.5 block text-xs text-muted">
                            {draft.dimorfismoSexual
                              ? 'Activo: carga fotografías separadas para Macho y Hembra con navegación Anterior / Siguiente en la ficha y visor ampliado.'
                              : 'Desactivado: usa únicamente la fotografía principal de la especie.'}
                          </span>
                        </span>
                      </label>
                    </div>
                  )}

                  {!(isAdmin && draft.dimorfismoSexual) ? (
                    <>
                      <Field
                        label="URL de Fotografía Principal"
                        hint="Enlace https://... o ruta local"
                        htmlFor="sp-photo-url"
                      >
                        <input
                          id="sp-photo-url"
                          type="text"
                          inputMode="url"
                          placeholder={
                            draftSchema.isPlant
                              ? 'https://ejemplo.com/quercus_costaricensis.jpg'
                              : 'https://ejemplo.com/quetzal.jpg'
                          }
                          value={draft.photoUrl}
                          onChange={(e) =>
                            setDraft((p) => ({ ...p, photoUrl: e.target.value }))
                          }
                          className={inputClassName}
                        />
                      </Field>

                      {isAdmin && (
                        <>
                          <Field
                            label="Crédito fotográfico (fotoCredito)"
                            hint="Autor, fotógrafo o repositorio de origen"
                            htmlFor="sp-foto-credito"
                          >
                            <input
                              id="sp-foto-credito"
                              type="text"
                              placeholder="Ej. Cornell Lab / Macaulay Library · ML321114171 o Brigada CBLS"
                              value={draft.fotoCredito || ''}
                              onChange={(e) =>
                                setDraft((p) => ({
                                  ...p,
                                  fotoCredito: e.target.value,
                                }))
                              }
                              className={inputClassName}
                            />
                          </Field>

                          <Field
                            label="Licencia / nota de uso (fotoLicencia)"
                            hint="Opcional · ej. CC BY-NC-SA, Archivo propio"
                            htmlFor="sp-foto-licencia"
                          >
                            <input
                              id="sp-foto-licencia"
                              type="text"
                              placeholder="Ej. CC BY-NC-SA o Archivo propio"
                              value={draft.fotoLicencia || ''}
                              onChange={(e) =>
                                setDraft((p) => ({
                                  ...p,
                                  fotoLicencia: e.target.value,
                                }))
                              }
                              className={inputClassName}
                            />
                          </Field>

                          <Field
                            label="URL de fuente / autor (fotoFuenteUrl)"
                            hint="Opcional · enlace de referencia para consulta con conexión"
                            htmlFor="sp-foto-fuente-url"
                            className="sm:col-span-2"
                          >
                            <input
                              id="sp-foto-fuente-url"
                              type="text"
                              inputMode="url"
                              placeholder="https://..."
                              value={draft.fotoFuenteUrl || ''}
                              onChange={(e) =>
                                setDraft((p) => ({
                                  ...p,
                                  fotoFuenteUrl: e.target.value,
                                }))
                              }
                              className={inputClassName}
                            />
                          </Field>
                        </>
                      )}
                    </>
                  ) : (
                    <div className="space-y-3 sm:col-span-2">
                      {dimorphismUploadError && (
                        <p className="rounded-md border border-coral/50 bg-coral/10 px-3 py-2 text-xs text-coral">
                          {dimorphismUploadError}
                        </p>
                      )}

                      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                        {/* Slot 1: Macho */}
                        <div className="space-y-3 rounded-lg border border-orange-500/35 bg-background/70 p-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-orange-300">
                              <Camera className="h-3.5 w-3.5" />
                              Fotografía — Macho
                            </span>
                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-control border border-orange-400/45 bg-orange-500/15 px-2.5 py-1 text-[11px] font-semibold text-orange-200 transition-colors hover:border-orange-300 hover:bg-orange-500/25">
                              <Upload className="h-3.5 w-3.5" />
                              <span>
                                {uploadingDimorphismSex === 'macho'
                                  ? 'Optimizando...'
                                  : 'Subir archivo'}
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                disabled={uploadingDimorphismSex !== null}
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  void handleDimorphismFileUpload('macho', file);
                                  e.target.value = '';
                                }}
                                className="sr-only"
                              />
                            </label>
                          </div>

                          <Field
                            label="URL o ruta local (Macho)"
                            hint="Acepta https://..., ruta local o archivo optimizado offline"
                            htmlFor="sp-foto-macho-url"
                          >
                            {draft.fotoMachoUrl?.startsWith('data:') ? (
                              <div className="flex items-center justify-between gap-2 rounded-control border border-emerald-500/40 bg-emerald-950/35 px-3 py-2 text-xs text-emerald-200">
                                <span className="truncate">
                                  Imagen offline optimizada lista
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraft((p) => ({
                                      ...p,
                                      fotoMachoUrl: '',
                                    }))
                                  }
                                  className="shrink-0 text-[11px] font-semibold text-orange-300 underline hover:text-orange-200"
                                >
                                  Cambiar a URL
                                </button>
                              </div>
                            ) : (
                              <input
                                id="sp-foto-macho-url"
                                type="text"
                                inputMode="url"
                                placeholder="https://ejemplo.com/especie_macho.jpg"
                                value={draft.fotoMachoUrl || ''}
                                onChange={(e) =>
                                  setDraft((p) => ({
                                    ...p,
                                    fotoMachoUrl: e.target.value,
                                  }))
                                }
                                className={inputClassName}
                              />
                            )}
                          </Field>

                          {draft.fotoMachoUrl?.trim() && (
                            <div className="overflow-hidden rounded-md border border-border bg-[#040D09]">
                              <img
                                src={draft.fotoMachoUrl.trim()}
                                alt="Vista previa Macho"
                                referrerPolicy="no-referrer"
                                className="h-32 w-full object-contain"
                              />
                            </div>
                          )}

                          <Field
                            label="Crédito fotográfico — Macho"
                            hint="Autor, fotógrafo o repositorio (opcional)"
                            htmlFor="sp-foto-macho-credito"
                          >
                            <input
                              id="sp-foto-macho-credito"
                              type="text"
                              placeholder="Ej. Foto: Brigada CBLS / Macaulay Library"
                              value={draft.fotoMachoCredito || ''}
                              onChange={(e) =>
                                setDraft((p) => ({
                                  ...p,
                                  fotoMachoCredito: e.target.value,
                                }))
                              }
                              className={inputClassName}
                            />
                          </Field>
                        </div>

                        {/* Slot 2: Hembra */}
                        <div className="space-y-3 rounded-lg border border-orange-500/35 bg-background/70 p-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-orange-300">
                              <Camera className="h-3.5 w-3.5" />
                              Fotografía — Hembra
                            </span>
                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-control border border-orange-400/45 bg-orange-500/15 px-2.5 py-1 text-[11px] font-semibold text-orange-200 transition-colors hover:border-orange-300 hover:bg-orange-500/25">
                              <Upload className="h-3.5 w-3.5" />
                              <span>
                                {uploadingDimorphismSex === 'hembra'
                                  ? 'Optimizando...'
                                  : 'Subir archivo'}
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                disabled={uploadingDimorphismSex !== null}
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  void handleDimorphismFileUpload('hembra', file);
                                  e.target.value = '';
                                }}
                                className="sr-only"
                              />
                            </label>
                          </div>

                          <Field
                            label="URL o ruta local (Hembra)"
                            hint="Acepta https://..., ruta local o archivo optimizado offline"
                            htmlFor="sp-foto-hembra-url"
                          >
                            {draft.fotoHembraUrl?.startsWith('data:') ? (
                              <div className="flex items-center justify-between gap-2 rounded-control border border-emerald-500/40 bg-emerald-950/35 px-3 py-2 text-xs text-emerald-200">
                                <span className="truncate">
                                  Imagen offline optimizada lista
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraft((p) => ({
                                      ...p,
                                      fotoHembraUrl: '',
                                    }))
                                  }
                                  className="shrink-0 text-[11px] font-semibold text-orange-300 underline hover:text-orange-200"
                                >
                                  Cambiar a URL
                                </button>
                              </div>
                            ) : (
                              <input
                                id="sp-foto-hembra-url"
                                type="text"
                                inputMode="url"
                                placeholder="https://ejemplo.com/especie_hembra.jpg"
                                value={draft.fotoHembraUrl || ''}
                                onChange={(e) =>
                                  setDraft((p) => ({
                                    ...p,
                                    fotoHembraUrl: e.target.value,
                                  }))
                                }
                                className={inputClassName}
                              />
                            )}
                          </Field>

                          {draft.fotoHembraUrl?.trim() && (
                            <div className="overflow-hidden rounded-md border border-border bg-[#040D09]">
                              <img
                                src={draft.fotoHembraUrl.trim()}
                                alt="Vista previa Hembra"
                                referrerPolicy="no-referrer"
                                className="h-32 w-full object-contain"
                              />
                            </div>
                          )}

                          <Field
                            label="Crédito fotográfico — Hembra"
                            hint="Autor, fotógrafo o repositorio (opcional)"
                            htmlFor="sp-foto-hembra-credito"
                          >
                            <input
                              id="sp-foto-hembra-credito"
                              type="text"
                              placeholder="Ej. Foto: Brigada CBLS / Macaulay Library"
                              value={draft.fotoHembraCredito || ''}
                              onChange={(e) =>
                                setDraft((p) => ({
                                  ...p,
                                  fotoHembraCredito: e.target.value,
                                }))
                              }
                              className={inputClassName}
                            />
                          </Field>
                        </div>
                      </div>

                      <Field
                        label="Diferencias físicas (♂ / ♀)"
                        hint="Describe los rasgos clave entre macho y hembra (plumaje, tamaño, astas, crestas, coloración...)"
                        htmlFor="sp-diferencias-sexuales"
                      >
                        <textarea
                          id="sp-diferencias-sexuales"
                          rows={3}
                          placeholder="Ej. ♂ Macho: plumaje verde esmeralda brillante y cola larga. ♀ Hembra: cabeza grisácea y cola corta sin plumas colgantes."
                          value={draft.diferenciasSexuales || ''}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              diferenciasSexuales: e.target.value,
                            }))
                          }
                          className={textareaClassName}
                        />
                      </Field>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field
                          label="Licencia / nota de uso (fotoLicencia)"
                          hint="Opcional · ej. CC BY-NC-SA, Archivo propio"
                          htmlFor="sp-foto-licencia-dim"
                        >
                          <input
                            id="sp-foto-licencia-dim"
                            type="text"
                            placeholder="Ej. CC BY-NC-SA o Archivo propio"
                            value={draft.fotoLicencia || ''}
                            onChange={(e) =>
                              setDraft((p) => ({
                                ...p,
                                fotoLicencia: e.target.value,
                              }))
                            }
                            className={inputClassName}
                          />
                        </Field>

                        <Field
                          label="URL de fuente / autor (fotoFuenteUrl)"
                          hint="Opcional · enlace de referencia"
                          htmlFor="sp-foto-fuente-url-dim"
                        >
                          <input
                            id="sp-foto-fuente-url-dim"
                            type="text"
                            inputMode="url"
                            placeholder="https://..."
                            value={draft.fotoFuenteUrl || ''}
                            onChange={(e) =>
                              setDraft((p) => ({
                                ...p,
                                fotoFuenteUrl: e.target.value,
                              }))
                            }
                            className={inputClassName}
                          />
                        </Field>
                      </div>

                      <p className="text-[11px] text-muted">
                        La fotografía principal previa ({draft.photoUrl ? 'conservada como respaldo' : 'respaldo automático'}) no se sobrescribe al guardar sin llenar algún campo.
                      </p>
                    </div>
                  )}

                  {isAdmin && (
                    <div className="space-y-3 rounded-lg border border-border bg-background/60 p-3.5">
                      <label className="flex cursor-pointer items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={Boolean(draft.tieneMelanismo)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setDraft((p) => ({
                              ...p,
                              tieneMelanismo: checked,
                            }));
                          }}
                          className="mt-0.5 h-4 w-4 rounded border-border bg-input accent-orange-400"
                        />
                        <div>
                          <span className="text-xs font-semibold text-foreground">
                            Condición de melanismo (variación cromática)
                          </span>
                          <p className="text-[11px] text-muted">
                            {draft.tieneMelanismo
                              ? 'Activo: muestra la fotografía del morfo melánico junto al pelaje típico (sin marcarlo como dimorfismo sexual) y su explicación científica.'
                              : 'Activa esta opción para especies que presentan morfo melánico (ej. jaguar / pantera negra).'}
                          </p>
                        </div>
                      </label>

                      {draft.tieneMelanismo && (
                        <div className="space-y-3 border-t border-border/70 pt-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-orange-300">
                              Fotografía fase melánica
                            </span>
                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-control border border-border bg-input px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-orange-400/60 hover:text-orange-200">
                              <Upload className="h-3.5 w-3.5 text-orange-400" />
                              <span>
                                {uploadingDimorphismSex === 'melanismo'
                                  ? 'Optimizando…'
                                  : 'Subir archivo'}
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                disabled={uploadingDimorphismSex !== null}
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  void handleDimorphismFileUpload('melanismo', file);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <Field
                              label="URL o archivo local (fotoMelanismoUrl)"
                              hint="Enlace directo o imagen optimizada offline"
                              htmlFor="sp-foto-melanismo-url"
                            >
                              <input
                                id="sp-foto-melanismo-url"
                                type="text"
                                inputMode="url"
                                placeholder="https://... o sube un archivo"
                                value={draft.fotoMelanismoUrl || ''}
                                onChange={(e) =>
                                  setDraft((p) => ({
                                    ...p,
                                    fotoMelanismoUrl: e.target.value,
                                  }))
                                }
                                className={inputClassName}
                              />
                            </Field>

                            <Field
                              label="Crédito fase melánica (fotoMelanismoCredito)"
                              hint="Opcional · ej. Foto: Nombre del autor"
                              htmlFor="sp-foto-melanismo-credito"
                            >
                              <input
                                id="sp-foto-melanismo-credito"
                                type="text"
                                placeholder="Ej. Foto: Brigada CBLS"
                                value={draft.fotoMelanismoCredito || ''}
                                onChange={(e) =>
                                  setDraft((p) => ({
                                    ...p,
                                    fotoMelanismoCredito: e.target.value,
                                  }))
                                }
                                className={inputClassName}
                              />
                            </Field>
                          </div>

                          <Field
                            label="Explicación de la condición de melanismo"
                            hint="Se muestra debajo de las fotografías en la ficha y en el visor ampliado"
                            htmlFor="sp-nota-melanismo"
                          >
                            <textarea
                              id="sp-nota-melanismo"
                              rows={3}
                              placeholder="Explica qué es el melanismo y cómo se manifiesta en esta especie..."
                              value={draft.notaMelanismo || ''}
                              onChange={(e) =>
                                setDraft((p) => ({
                                  ...p,
                                  notaMelanismo: e.target.value,
                                }))
                              }
                              className={textareaClassName}
                            />
                          </Field>
                        </div>
                      )}
                    </div>
                  )}

                  {isAdmin && (
                    <div className="rounded-lg border border-border bg-background/60 p-3.5">
                      <label className="flex cursor-pointer items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={Boolean(draft.registroRaro)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setDraft((p) => ({
                              ...p,
                              registroRaro: checked,
                            }));
                          }}
                          className="mt-0.5 h-4 w-4 rounded border-border bg-input accent-violet-400"
                        />
                        <div>
                          <span className="text-xs font-semibold text-foreground">
                            {RARE_SPECIES_LABEL} ({RARE_SPECIES_BADGE})
                          </span>
                          <p className="text-[11px] text-muted">
                            {draft.registroRaro
                              ? 'Activo: muestra el badge «◆ Registro raro» en Colección y Ficha, y resalta sus pines con un anillo sutil en el Mapa.'
                              : 'Activa esta marca solo en especies elusivas, fosoriales, de dosel o de altísimo valor de monitoreo (no en especies comunes).'}
                          </p>
                        </div>
                      </label>
                    </div>
                  )}

                  {draftSchema.isPlant ? (
                    <Field
                      label={draftSchema.macroOrExtraUrlLabel}
                      hint={draftSchema.macroOrExtraUrlHint}
                      htmlFor="sp-macro-url"
                    >
                      <input
                        id="sp-macro-url"
                        type="text"
                        inputMode="url"
                        placeholder={draftSchema.macroOrExtraUrlPlaceholder}
                        value={draft.macroPhotoUrl || ''}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            macroPhotoUrl: e.target.value,
                          }))
                        }
                        className={inputClassName}
                      />
                    </Field>
                  ) : (
                    <Field
                      label={draftSchema.macroOrExtraUrlLabel}
                      hint={draftSchema.macroOrExtraUrlHint}
                      htmlFor="sp-audio-url"
                    >
                      <input
                        id="sp-audio-url"
                        type="text"
                        inputMode="url"
                        placeholder={draftSchema.macroOrExtraUrlPlaceholder}
                        value={draft.bioacoustics.audioUrl || ''}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            bioacoustics: { ...p.bioacoustics, audioUrl: e.target.value },
                          }))
                        }
                        className={inputClassName}
                      />
                    </Field>
                  )}

                  <Field
                    label="URL de Video (opcional)"
                    hint="YouTube, Vimeo o video directo"
                    htmlFor="sp-video-url"
                    className="sm:col-span-2"
                  >
                    <input
                      id="sp-video-url"
                      type="text"
                      inputMode="url"
                      placeholder="https://ejemplo.com/registro_campo.mp4"
                      value={draft.videoUrl || ''}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, videoUrl: e.target.value }))
                      }
                      className={inputClassName}
                    />
                  </Field>
                </div>
              </div>

              {/* Block 2B: Huella / Pisada Individual (SOLO Mamíferos · Solo Administrador) */}
              {draft.taxon === 'Mamíferos' && isAdmin && (
                <div className="space-y-4 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
                        <PawPrint className="h-4 w-4 text-primary" />
                        Huella / Pisada individual (Mamíferos)
                      </h3>
                      <p className="text-xs text-muted">
                        Campos opcionales para comparar rastros en campo (compatible con caché offline cbls-especies-v1).
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field
                      label="Ruta o URL de la huella (huellaUrl)"
                      hint="SVG/PNG en /huellas/... o enlace https://..."
                      htmlFor="sp-huella-url"
                    >
                      <input
                        id="sp-huella-url"
                        type="text"
                        inputMode="url"
                        placeholder="/huellas/puma-concolor.svg"
                        value={draft.huellaUrl || ''}
                        onChange={(e) =>
                          setDraft((p) => ({ ...p, huellaUrl: e.target.value }))
                        }
                        className={inputClassName}
                      />
                    </Field>

                    <Field
                      label="Tamaño aproximado (huellaTamano)"
                      hint="Opcional · en cm"
                      htmlFor="sp-huella-tamano"
                    >
                      <input
                        id="sp-huella-tamano"
                        type="text"
                        placeholder="Ej. 8–10 cm de largo"
                        value={draft.huellaTamano || ''}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            huellaTamano: e.target.value,
                          }))
                        }
                        className={inputClassName}
                      />
                    </Field>

                    <Field
                      label="Rasgos diagnósticos (huellaDescripcion)"
                      hint="Dedos, garras y forma de la almohadilla"
                      htmlFor="sp-huella-desc"
                      className="sm:col-span-2"
                    >
                      <textarea
                        id="sp-huella-desc"
                        rows={2}
                        placeholder="Ej. 4 dedos ovalados sin marcas de garras; almohadilla plantar trilobulada en la base."
                        value={draft.huellaDescripcion || ''}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            huellaDescripcion: e.target.value,
                          }))
                        }
                        className={textareaClassName}
                      />
                    </Field>

                    <Field
                      label="Tip de diferenciación en campo (huellaNotas)"
                      hint="Opcional · comparación con especies similares"
                      htmlFor="sp-huella-notas"
                      className="sm:col-span-2"
                    >
                      <textarea
                        id="sp-huella-notas"
                        rows={2}
                        placeholder="Ej. A diferencia de cánidos (coyote/zorro), no marca garras y los dedos son asimétricos."
                        value={draft.huellaNotas || ''}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            huellaNotas: e.target.value,
                          }))
                        }
                        className={textareaClassName}
                      />
                    </Field>
                  </div>

                  {draft.huellaUrl?.trim() && (
                    <div className="flex items-center gap-3 rounded-xl border border-emerald-900/70 bg-[#071711] p-3">
                      <MammalTrackImage
                        src={draft.huellaUrl}
                        alt={`Vista previa de huella de ${draft.commonName || 'mamífero'}`}
                        compact
                        className="shrink-0"
                      />
                      <div className="min-w-0 text-xs text-muted">
                        <p className="font-semibold text-foreground">
                          Vista previa de silueta
                        </p>
                        <p className="truncate font-mono text-[11px] text-emerald-300/80">
                          {draft.huellaUrl.trim()}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Block 2C: Audio MP3 de Canto / Vocalización (solo ADMIN) */}
              {isAdmin && (
                <div className="space-y-4 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
                        <Volume2 className="h-4 w-4 text-primary" />
                        Canto / Vocalización (Audio MP3)
                      </h3>
                      <p className="text-xs text-muted">
                        Campos opcionales para reproducir vocalizaciones reales en la Ficha (compatible con caché offline cbls-especies-v1).
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field
                      label="Ruta o URL del audio (sonidoUrl)"
                      hint="MP3 en /sonidos/... o enlace https://..."
                      htmlFor="sp-sonido-url"
                    >
                      <input
                        id="sp-sonido-url"
                        type="text"
                        inputMode="url"
                        placeholder="/sonidos/alouatta-palliata.mp3"
                        value={draft.sonidoUrl || ''}
                        onChange={(e) =>
                          setDraft((p) => ({ ...p, sonidoUrl: e.target.value }))
                        }
                        className={inputClassName}
                      />
                    </Field>

                    <Field
                      label="Crédito / fuente (sonidoCredito)"
                      hint="Autor, colección y licencia"
                      htmlFor="sp-sonido-credito"
                    >
                      <input
                        id="sp-sonido-credito"
                        type="text"
                        placeholder="Ej. Marc Nassivera · Xeno-canto (XC1083791, CC)"
                        value={draft.sonidoCredito || ''}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            sonidoCredito: e.target.value,
                          }))
                        }
                        className={inputClassName}
                      />
                    </Field>

                    <Field
                      label="Descripción del sonido (sonidoDescripcion)"
                      hint="Tipo de canto/llamado y duración aproximada"
                      htmlFor="sp-sonido-desc"
                      className="sm:col-span-2"
                    >
                      <input
                        id="sp-sonido-desc"
                        type="text"
                        placeholder="Ej. Aullido / vocalización territorial de mono congo (0:31)."
                        value={draft.sonidoDescripcion || ''}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            sonidoDescripcion: e.target.value,
                          }))
                        }
                        className={inputClassName}
                      />
                    </Field>
                  </div>

                  {esUrlSonidoSeguraCBLS(draft.sonidoUrl) && (
                    <div className="rounded-xl border border-emerald-900/70 bg-[#071711] p-3 space-y-1.5">
                      <p className="text-xs font-semibold text-foreground">
                        Vista previa de audio
                      </p>
                      <audio
                        key={draft.sonidoUrl?.trim()}
                        controls
                        preload="none"
                        src={draft.sonidoUrl?.trim()}
                        className="h-9 w-full"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Block 3: Bioacoustics (Fauna) OR Substrate & Microhabitat (Flora) */}
              <div className="space-y-4 p-5">
                {draftSchema.isPlant ? (
                  <>
                    <div>
                      <h3 className="text-base font-semibold text-foreground">
                        {draftSchema.substrateOrBioHeader}
                      </h3>
                      <p className="text-xs text-muted">
                        Documenta sustrato (terrestre, epífito, litófito), forófito hospedero, humedad y exposición solar.
                      </p>
                    </div>

                    <Field
                      label={draftSchema.substrateOrBioNotesLabel}
                      htmlFor="sp-bio-notes"
                    >
                      <textarea
                        id="sp-bio-notes"
                        rows={3}
                        placeholder={draftSchema.substrateOrBioPlaceholder}
                        value={draft.bioacoustics.notes}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            bioacoustics: { ...p.bioacoustics, notes: e.target.value },
                          }))
                        }
                        className={textareaClassName}
                      />
                    </Field>
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold text-foreground">
                          Registro bioacústico
                        </h3>
                        <p className="text-xs text-muted">
                          Si dejas las notas en blanco, la ficha mostrará «No aplica»; de lo contrario se mostrará exactamente lo que escribas.
                        </p>
                      </div>

                      <div role="group" aria-label="Audio sintético de referencia" className="flex flex-wrap gap-2">
                        <Button
                          tone={!draft.bioacoustics.hasCall ? 'primary' : 'quiet'}
                          onClick={() =>
                            setDraft((p) => ({
                              ...p,
                              bioacoustics: {
                                ...p.bioacoustics,
                                hasCall: false,
                              },
                            }))
                          }
                        >
                          Sin audio sintético
                        </Button>
                        <Button
                          tone={draft.bioacoustics.hasCall ? 'primary' : 'quiet'}
                          onClick={() =>
                            setDraft((p) => ({
                              ...p,
                              bioacoustics: {
                                ...p.bioacoustics,
                                hasCall: true,
                                dominantFreqKhz: p.bioacoustics.dominantFreqKhz ?? 2.4,
                                pulsePattern: p.bioacoustics.pulsePattern ?? 'pulse',
                              },
                            }))
                          }
                        >
                          Configurar audio / frecuencia
                        </Button>
                      </div>
                    </div>

                    <Field
                      label={draftSchema.substrateOrBioNotesLabel}
                      hint="Opcional: déjalo en blanco si no aplica"
                      htmlFor="sp-bio-notes"
                    >
                      <textarea
                        id="sp-bio-notes"
                        rows={3}
                        placeholder={draftSchema.substrateOrBioPlaceholder}
                        value={draft.bioacoustics.notes}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            bioacoustics: { ...p.bioacoustics, notes: e.target.value },
                          }))
                        }
                        className={textareaClassName}
                      />
                    </Field>

                    {draft.bioacoustics.hasCall && (
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field
                          label="Frecuencia dominante (kHz)"
                          htmlFor="sp-freq"
                        >
                          <StepperInput
                            id="sp-freq"
                            value={draft.bioacoustics.dominantFreqKhz ?? 2.4}
                            min={0.4}
                            max={9.5}
                            step={0.1}
                            unit="kHz"
                            onChange={(val) =>
                              setDraft((p) => ({
                                ...p,
                                bioacoustics: {
                                  ...p.bioacoustics,
                                  dominantFreqKhz: val,
                                },
                              }))
                            }
                          />
                        </Field>

                        <Field label="Patrón espectral sintético" htmlFor="sp-pattern">
                          <select
                            id="sp-pattern"
                            value={draft.bioacoustics.pulsePattern ?? 'pulse'}
                            onChange={(e) =>
                              setDraft((p) => ({
                                ...p,
                                bioacoustics: {
                                  ...p.bioacoustics,
                                  pulsePattern: e.target.value as
                                    | 'flute'
                                    | 'pulse'
                                    | 'whistle'
                                    | 'chirp',
                                },
                              }))
                            }
                            className={inputClassName}
                          >
                            <option value="flute">Silbido aflautado (Aves)</option>
                            <option value="pulse">Pulsos repetitivos (Anfibios)</option>
                            <option value="chirp">Chirridos metálicos (Insectos/Aves)</option>
                            <option value="whistle">Silbido descendente (Mamíferos)</option>
                          </select>
                        </Field>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Block 4: Sample-Only Notice (No initial location stored on species) */}
              <div className="p-5">
                <div className="flex items-start gap-3 rounded-lg border border-primary/25 bg-[#05140E] p-4">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-foreground">
                      Especie de muestra (sin ubicación de avistamiento predeterminada)
                    </h3>
                    <p className="text-xs leading-relaxed text-muted">
                      Al guardar esta ficha quedará disponible en{' '}
                      <strong className="text-foreground">Colección</strong> y en el selector de{' '}
                      <strong className="text-foreground">Avistamientos</strong>. No se asigna dónde se ve ni coordenadas hasta que registres avistamientos reales en campo o desde el Mapa SIG.
                    </p>
                  </div>
                </div>
              </div>

              {/* Block 5: Ecological & Diagnostic Research Fields */}
              <div className="space-y-4 p-5">
                <h3 className="text-base font-semibold text-foreground">
                  {draftSchema.ecologySectionTitle}
                </h3>

                <Field
                  label={draftSchema.eco1Label}
                  hint={draftSchema.eco1Hint}
                  htmlFor="eco-chrom"
                >
                  <textarea
                    id="eco-chrom"
                    rows={3}
                    value={draft.ecology.chromaticsAnatomy}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        ecology: {
                          ...p.ecology,
                          chromaticsAnatomy: e.target.value,
                        },
                      }))
                    }
                    className={textareaClassName}
                  />
                </Field>

                <Field
                  label={draftSchema.eco2Label}
                  hint={draftSchema.eco2Hint}
                  htmlFor="eco-etho"
                >
                  <textarea
                    id="eco-etho"
                    rows={3}
                    value={draft.ecology.ethologyBehavior}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        ecology: {
                          ...p.ecology,
                          ethologyBehavior: e.target.value,
                        },
                      }))
                    }
                    className={textareaClassName}
                  />
                </Field>

                <Field
                  label={draftSchema.eco3Label}
                  hint={draftSchema.eco3Hint}
                  htmlFor="eco-repro"
                >
                  <textarea
                    id="eco-repro"
                    rows={2}
                    value={draft.ecology.courtshipReproduction}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        ecology: {
                          ...p.ecology,
                          courtshipReproduction: e.target.value,
                        },
                      }))
                    }
                    className={textareaClassName}
                  />
                </Field>

                <Field
                  label={draftSchema.eco4Label}
                  hint={draftSchema.eco4Hint}
                  htmlFor="eco-rel"
                >
                  <textarea
                    id="eco-rel"
                    rows={2}
                    value={draft.ecology.interIntraRelations}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        ecology: {
                          ...p.ecology,
                          interIntraRelations: e.target.value,
                        },
                      }))
                    }
                    className={textareaClassName}
                  />
                </Field>

                <Field
                  label={draftSchema.eco5Label}
                  htmlFor="eco-ref"
                >
                  <textarea
                    id="eco-ref"
                    rows={2}
                    value={draft.ecology.confirmedReferences}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        ecology: {
                          ...p.ecology,
                          confirmedReferences: e.target.value,
                        },
                      }))
                    }
                    className={textareaClassName}
                  />
                </Field>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 p-5">
                <Button
                  tone="quiet"
                  onClick={() => {
                    if (shouldReturnToCollection) {
                      handleCloseModal();
                    } else if (mode === 'edit' && activeSpecies) {
                      setMode('view');
                    } else {
                      handleCloseModal();
                    }
                  }}
                >
                  Cancelar
                </Button>
                <Button
                  tone="primary"
                  type="submit"
                  disabled={isSavingSpecies || uploadingDimorphismSex !== null}
                >
                  {isSavingSpecies
                    ? 'Guardando ficha...'
                    : 'Guardar ficha en catálogo CBLS'}
                </Button>
              </div>
            </form>
          </div>
        )}
            </div>
          </Surface>
        </div>
      )}

      {/* On-Demand "Resumen fácil" Educational Modal (only opens when clicked) */}
      <EasySummaryModal
        open={easySummaryOpen}
        species={activeSpecies}
        readingMode={readingMode}
        onSwitchToPlainMode={() => handleChangeReadingMode('sencillo')}
        onClose={() => setEasySummaryOpen(false)}
      />
    </div>
  );
};

const LocalSightingMediaPreview: React.FC<{
  sighting: SightingEntry;
  currentUser?: UserSession | null;
}> = ({ sighting, currentUser }) => {
  const [photoSrc, setPhotoSrc] = useState<string | null>(
    sighting.fotoTemporal || sighting.photoUrl || null,
  );
  const [videoSrc, setVideoSrc] = useState<string | null>(sighting.videoUrl || null);
  const [audioSrc, setAudioSrc] = useState<string | null>(sighting.audioUrl || null);
  const canDownloadPhoto = puedeDescargarFotoTemporalCBLS(currentUser);

  useEffect(() => {
    let active = true;
    const urlsToRevoke: string[] = [];

    setPhotoSrc(sighting.fotoTemporal || sighting.photoUrl || null);
    setVideoSrc(sighting.videoUrl || null);
    setAudioSrc(sighting.audioUrl || null);

    if (sighting.localPhotoId && !sighting.fotoTemporal && !sighting.photoUrl) {
      void idbGetMediaCapture(sighting.localPhotoId).then((cap) => {
        if (!active || !cap) return;
        const objUrl = URL.createObjectURL(cap.blob);
        urlsToRevoke.push(objUrl);
        setPhotoSrc(objUrl);
      });
    }
    if (sighting.localVideoId && !sighting.videoUrl) {
      void idbGetMediaCapture(sighting.localVideoId).then((cap) => {
        if (!active || !cap) return;
        const objUrl = URL.createObjectURL(cap.blob);
        urlsToRevoke.push(objUrl);
        setVideoSrc(objUrl);
      });
    }
    if (sighting.localAudioId && !sighting.audioUrl) {
      void idbGetMediaCapture(sighting.localAudioId).then((cap) => {
        if (!active || !cap) return;
        const objUrl = URL.createObjectURL(cap.blob);
        urlsToRevoke.push(objUrl);
        setAudioSrc(objUrl);
      });
    }

    return () => {
      active = false;
      urlsToRevoke.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [
    sighting.id,
    sighting.fotoTemporal,
    sighting.photoUrl,
    sighting.videoUrl,
    sighting.audioUrl,
    sighting.localPhotoId,
    sighting.localVideoId,
    sighting.localAudioId,
  ]);

  const hasExtendedMeta = Boolean(
    sighting.vitalStatus ||
      sighting.canton ||
      sighting.gpsAccuracyM ||
      sighting.idCertainty ||
      sighting.demography ||
      sighting.behavior,
  );

  if (!photoSrc && !videoSrc && !audioSrc && !sighting.localMediaSummary && !hasExtendedMeta) {
    return null;
  }

  const isMortality =
    sighting.vitalStatus === 'Muerto / Atropellado' ||
    sighting.vitalStatus === 'Herido / Rescate';

  return (
    <div className="space-y-2 pt-1">
      {hasExtendedMeta && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {sighting.vitalStatus && (
            <span
              className={`rounded border px-1.5 py-0.5 font-medium ${
                isMortality
                  ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                  : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
              }`}
            >
              {sighting.vitalStatus}
            </span>
          )}
          {sighting.canton && (
            <span className="rounded border border-border bg-background/70 px-1.5 py-0.5 text-foreground/85">
              {sighting.canton}
            </span>
          )}
          {typeof sighting.gpsAccuracyM === 'number' && (
            <span className="rounded border border-border bg-background/70 px-1.5 py-0.5 font-mono text-muted">
              ±{sighting.gpsAccuracyM} m
            </span>
          )}
          {sighting.idCertainty && (
            <span className="rounded border border-border bg-background/70 px-1.5 py-0.5 text-muted">
              {sighting.idCertainty}
            </span>
          )}
          {sighting.demography && (
            <span className="rounded border border-border bg-background/70 px-1.5 py-0.5 text-foreground/80">
              {sighting.demography}
            </span>
          )}
          {sighting.behavior && (
            <span className="rounded border border-border bg-background/70 px-1.5 py-0.5 text-foreground/80">
              {sighting.behavior}
            </span>
          )}
        </div>
      )}
      {isMortality && sighting.mortality && (
        <p className="rounded border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-100/90">
          <strong>Monitoreo vial / amenaza:</strong> {sighting.mortality.cause} ·{' '}
          {sighting.mortality.roadType} · {sighting.mortality.siteAction}
        </p>
      )}
      {sighting.localMediaSummary && (
        <p className="font-mono text-[11px] text-secondary">
          Evidencia capturada: {sighting.localMediaSummary}
        </p>
      )}
      {(photoSrc || videoSrc) && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {photoSrc && (
            <div className="space-y-1.5">
              <SpecimenImage
                src={photoSrc}
                alt="Evidencia fotográfica del avistamiento"
                scientificName={sighting.locality || 'Registro de campo'}
                title="Evidencia fotográfica del avistamiento"
                subtitle={`${sighting.observedDate} · ${sighting.observer}`}
                onDownload={
                  canDownloadPhoto
                    ? () =>
                        void descargarFotoTemporalCBLS(
                          sighting,
                          currentUser,
                          photoSrc,
                        )
                    : undefined
                }
                downloadLabel="Descargar foto"
                className="h-44 w-full rounded-md border border-border"
              />
              {canDownloadPhoto && (
                <button
                  type="button"
                  onClick={() =>
                    void descargarFotoTemporalCBLS(sighting, currentUser, photoSrc)
                  }
                  className="inline-flex items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-950/40 px-2 py-1 text-[11px] font-medium text-emerald-200 hover:border-emerald-400/70 hover:bg-emerald-900/50"
                >
                  <Download className="h-3 w-3 text-emerald-300" />
                  Descargar foto de campo
                </button>
              )}
            </div>
          )}
          {videoSrc && (
            <video
              src={videoSrc}
              controls
              preload="none"
              className="h-28 w-full rounded-md border border-border bg-black object-cover"
            />
          )}
        </div>
      )}
      {audioSrc && (
        <div className="rounded-md border border-emerald-500/25 bg-[#091a14] px-2.5 py-2">
          <p className="mb-1 text-[11px] font-medium text-emerald-200">
            Registro bioacústico / canto capturado
          </p>
          <audio src={audioSrc} controls preload="none" className="h-8 w-full" />
        </div>
      )}
    </div>
  );
};
