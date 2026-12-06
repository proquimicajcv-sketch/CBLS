import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  MapPin,
  Microscope,
  Pencil,
  Save,
  Search,
  Shield,
  ShieldCheck,
  Sprout,
  Trash2,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type {
  BrigadaAsignacion,
  BrigadaCanton,
  BrigadistaProfile,
  EstadoAprobacionBrigadista,
  RolBrigadista,
  SightingEntry,
  SpeciesRecord,
  UserSession,
} from '../types/cbls';
import {
  ALIADO_COMUNITARIO_LABEL,
  aplicarPermisosEnInterfazCBLS,
  BRIGADAS_CBLS,
  COORDINADOR_GENERAL_LABEL,
  type EditarPerfilUsuarioInput,
  esAvistamientoVerificado,
  ESPECIALIDADES_CURADOR_CBLS,
  ESTADOS_APROBACION_CBLS,
  evaluarEstadoConexionBrigadista,
  formatBrigadaLabel,
  isGenericPlaceholderBrigadista,
  isValidPin4,
  normalizeBrigadistaKey,
  obtenerPermisosUsuarioCBLS,
  puedeEliminarUsuarioCBLS,
  ROLES_CBLS,
} from '../utils/brigadistas';
import { calcularPerfilPersonalSeparadoCBLS } from '../utils/biogeographicRegion';
import { obtenerNombreAvistamientoCBLS } from '../utils/expressPhoto';
import { BrigadistaRankCard } from './BrigadistaBadges';
import { Button, Field, inputClassName } from './ui';

type ModalTab = 'profile' | 'login' | 'register' | 'admin';

interface UserSessionModalProps {
  open: boolean;
  currentSession: UserSession | null;
  brigadistas: BrigadistaProfile[];
  sightings?: SightingEntry[];
  species?: SpeciesRecord[];
  onLogin: (
    userIdOrName: string,
    pin: string,
  ) => { ok: boolean; error?: string; pending?: boolean };
  onRegister: (input: {
    nombre: string;
    brigada?: BrigadaCanton;
    pin: string;
    confirmarPin: string;
    tipoCuenta?: 'brigadista' | 'aliado';
  }) => Promise<{ ok: boolean; error?: string; profile?: BrigadistaProfile }>;
  onApproveOrReject: (
    usuarioId: string,
    nuevoEstado: EstadoAprobacionBrigadista,
  ) => Promise<{ ok: boolean; error?: string }>;
  onResetPin: (
    usuarioId: string,
    nuevoPin: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onUpdateRole?: (
    usuarioId: string,
    nuevoRol: 'coordinador' | 'brigadista',
  ) => Promise<{ ok: boolean; error?: string }>;
  onAssignCurator?: (
    usuarioId: string,
    esCurador: boolean,
    especialidad?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onUpdateProfile?: (
    usuarioId: string,
    cambios: EditarPerfilUsuarioInput,
    opciones?: { pinActualVerificacion?: string },
  ) => Promise<{ ok: boolean; error?: string; profile?: BrigadistaProfile }>;
  onDeleteBrigadista?: (
    usuarioIdOrName: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onClose?: () => void;
  canCancel?: boolean;
}

const BRIGADA_DESCRIPTIONS: Record<BrigadaCanton, string> = {
  Tarrazú: 'San Marcos, San Lorenzo y cuenca del Pirrís',
  Dota: 'Santa María, Copey, Jardín y San Gerardo',
  'León Cortés': 'San Pablo, San Andrés, Llano Bonito y Santa Cruz',
};

export const UserSessionModal: React.FC<UserSessionModalProps> = ({
  open,
  currentSession,
  brigadistas,
  sightings = [],
  species = [],
  onLogin,
  onRegister,
  onApproveOrReject,
  onResetPin,
  onUpdateRole,
  onAssignCurator,
  onUpdateProfile,
  onDeleteBrigadista,
  onClose,
  canCancel = false,
}) => {
  const permisosActivos = useMemo(
    () => obtenerPermisosUsuarioCBLS(currentSession),
    [currentSession],
  );
  const canViewManagementPanel = permisosActivos.puedeVerPanelAdmin;
  const canManageRoles = permisosActivos.puedeGestionarRoles;
  const canAssignCurators = permisosActivos.puedeAsignarCurador;
  const isAdminOnly =
    permisosActivos.rol === ROLES_CBLS.ADMIN && Boolean(currentSession?.isAdmin);

  const [activeTab, setActiveTab] = useState<ModalTab>('login');
  const [profileScopeTab, setProfileScopeTab] = useState<'cbls' | 'otros'>('cbls');
  const [presenceNowMs, setPresenceNowMs] = useState<number>(() => Date.now());
  const wasOpenRef = useRef(false);

  const speciesById = useMemo(
    () => new Map(species.map((sp) => [sp.id, sp])),
    [species],
  );
  const personalScopeSummary = useMemo(() => {
    const observerName = currentSession?.observerName?.trim();
    if (!observerName) return null;
    return calcularPerfilPersonalSeparadoCBLS(sightings, observerName, speciesById);
  }, [sightings, currentSession?.observerName, speciesById]);

  // Tab 0 — Self-service "Mi perfil" state
  const [selfNombre, setSelfNombre] = useState('');
  const [selfBrigada, setSelfBrigada] = useState<BrigadaCanton>('Tarrazú');
  const [selfSpecialty, setSelfSpecialty] = useState('');
  const [selfNewPin, setSelfNewPin] = useState('');
  const [selfConfirmPin, setSelfConfirmPin] = useState('');
  const [showSelfPin, setShowSelfPin] = useState(false);
  const [selfSaving, setSelfSaving] = useState(false);
  const [selfFeedback, setSelfFeedback] = useState<{
    tone: 'ok' | 'error';
    text: string;
  } | null>(null);

  // Tab A — Login state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [loginPin, setLoginPin] = useState('');
  const [showLoginPin, setShowLoginPin] = useState(false);
  const [showForgotPinHint, setShowForgotPinHint] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginPendingNotice, setLoginPendingNotice] = useState<string | null>(null);

  // Pending user inline brigade/name quick-fix (PIN verified)
  const [showPendingFix, setShowPendingFix] = useState(false);
  const [pendingFixPin, setPendingFixPin] = useState('');
  const [pendingFixNombre, setPendingFixNombre] = useState('');
  const [pendingFixBrigada, setPendingFixBrigada] = useState<BrigadaCanton>('Tarrazú');
  const [pendingFixSaving, setPendingFixSaving] = useState(false);
  const [pendingFixFeedback, setPendingFixFeedback] = useState<{
    tone: 'ok' | 'error';
    text: string;
  } | null>(null);

  // Tab B — Registration state
  const [regTipoCuenta, setRegTipoCuenta] = useState<'brigadista' | 'aliado'>('brigadista');
  const [regNombre, setRegNombre] = useState('');
  const [regBrigada, setRegBrigada] = useState<BrigadaCanton>('Tarrazú');
  const [regPin, setRegPin] = useState('');
  const [regConfirmPin, setRegConfirmPin] = useState('');
  const [showRegPin, setShowRegPin] = useState(false);
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regSuccessProfile, setRegSuccessProfile] =
    useState<BrigadistaProfile | null>(null);
  const [regSuccessPin, setRegSuccessPin] = useState<string>('');
  const [regQuickFixingBrigada, setRegQuickFixingBrigada] = useState(false);

  // Tab C — Admin panel state
  const [adminSearchQuery, setAdminSearchQuery] = useState('');
  const [revealedPinIds, setRevealedPinIds] = useState<Record<string, boolean>>({});
  const [editingPinUserId, setEditingPinUserId] = useState<string | null>(null);
  const [newAdminPin, setNewAdminPin] = useState('');
  const [curatorPickerUserId, setCuratorPickerUserId] = useState<string | null>(null);
  const [curatorSpecialty, setCuratorSpecialty] = useState<string>('General');
  const [curatorCustomSpecialty, setCuratorCustomSpecialty] = useState<string>('');
  const [editingProfileUserId, setEditingProfileUserId] = useState<string | null>(null);
  const [adminEditNombre, setAdminEditNombre] = useState('');
  const [adminEditBrigada, setAdminEditBrigada] = useState<BrigadaCanton>('Tarrazú');
  const [adminEditRol, setAdminEditRol] = useState<RolBrigadista>(ROLES_CBLS.BRIGADISTA);
  const [adminEditSpecialty, setAdminEditSpecialty] = useState('General');
  const [adminEditEstado, setAdminEditEstado] = useState<EstadoAprobacionBrigadista>(
    ESTADOS_APROBACION_CBLS.APROBADO,
  );
  const [adminEditPin, setAdminEditPin] = useState('');
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [adminActionBusyId, setAdminActionBusyId] = useState<string | null>(null);
  const [adminFeedback, setAdminFeedback] = useState<{
    tone: 'ok' | 'error';
    text: string;
  } | null>(null);

  // Visible named brigadistas (hide generic legacy placeholders and deleted users)
  const namedBrigadistas = useMemo(
    () =>
      brigadistas.filter(
        (u) =>
          !isGenericPlaceholderBrigadista(u.nombre) &&
          u.estadoAprobacion !== ESTADOS_APROBACION_CBLS.ELIMINADO,
      ),
    [brigadistas],
  );

  const currentProfile = useMemo(() => {
    if (!currentSession) return null;
    return (
      namedBrigadistas.find(
        (u) =>
          (currentSession.userId && u.id === currentSession.userId) ||
          normalizeBrigadistaKey(u.nombre) ===
            normalizeBrigadistaKey(currentSession.observerName),
      ) ?? null
    );
  }, [namedBrigadistas, currentSession]);

  const pendingBrigadistas = useMemo(
    () =>
      namedBrigadistas.filter(
        (u) => u.estadoAprobacion === ESTADOS_APROBACION_CBLS.PENDIENTE,
      ),
    [namedBrigadistas],
  );

  const approvedBrigadistas = useMemo(
    () =>
      namedBrigadistas.filter(
        (u) => u.estadoAprobacion === ESTADOS_APROBACION_CBLS.APROBADO,
      ),
    [namedBrigadistas],
  );

  const rejectedBrigadistas = useMemo(
    () =>
      namedBrigadistas.filter(
        (u) => u.estadoAprobacion === ESTADOS_APROBACION_CBLS.RECHAZADO,
      ),
    [namedBrigadistas],
  );

  const filteredAdminPending = useMemo(() => {
    const q = normalizeBrigadistaKey(adminSearchQuery);
    if (!q) return pendingBrigadistas;
    return pendingBrigadistas.filter(
      (u) =>
        normalizeBrigadistaKey(u.nombre).includes(q) ||
        normalizeBrigadistaKey(u.brigada).includes(q),
    );
  }, [pendingBrigadistas, adminSearchQuery]);

  const filteredAdminApproved = useMemo(() => {
    const q = normalizeBrigadistaKey(adminSearchQuery);
    if (!q) return approvedBrigadistas;
    return approvedBrigadistas.filter(
      (u) =>
        normalizeBrigadistaKey(u.nombre).includes(q) ||
        normalizeBrigadistaKey(u.brigada).includes(q) ||
        normalizeBrigadistaKey(u.especialidadCurador || '').includes(q),
    );
  }, [approvedBrigadistas, adminSearchQuery]);

  const filteredAdminRejected = useMemo(() => {
    const q = normalizeBrigadistaKey(adminSearchQuery);
    if (!q) return rejectedBrigadistas;
    return rejectedBrigadistas.filter(
      (u) =>
        normalizeBrigadistaKey(u.nombre).includes(q) ||
        normalizeBrigadistaKey(u.brigada).includes(q),
    );
  }, [rejectedBrigadistas, adminSearchQuery]);

  const filteredLoginUsers = useMemo(() => {
    const q = normalizeBrigadistaKey(searchQuery);
    const list = namedBrigadistas.filter(
      (u) => u.estadoAprobacion !== ESTADOS_APROBACION_CBLS.RECHAZADO,
    );
    if (!q) return list;
    return list.filter(
      (u) =>
        normalizeBrigadistaKey(u.nombre).includes(q) ||
        normalizeBrigadistaKey(u.brigada).includes(q),
    );
  }, [namedBrigadistas, searchQuery]);

  const selectedLoginUser = useMemo(
    () => namedBrigadistas.find((u) => u.id === selectedUserId) ?? null,
    [namedBrigadistas, selectedUserId],
  );

  const toCantonalBrigada = (b?: BrigadaAsignacion): BrigadaCanton =>
    b === 'Dota' || b === 'León Cortés' ? b : 'Tarrazú';

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;

    setActiveTab(currentSession && currentProfile ? 'profile' : 'login');
    setSearchQuery('');
    setLoginPin('');
    setShowLoginPin(false);
    setShowForgotPinHint(false);
    setLoginError(null);
    setLoginPendingNotice(null);
    setShowPendingFix(false);
    setPendingFixPin('');
    setPendingFixFeedback(null);

    if (currentProfile) {
      setSelfNombre(currentProfile.nombre);
      setSelfBrigada(toCantonalBrigada(currentProfile.brigada));
      setSelfSpecialty(currentProfile.especialidadCurador || 'General');
      setSelfNewPin('');
      setSelfConfirmPin('');
      setShowSelfPin(false);
      setSelfFeedback(null);
    }

    setSelectedUserId(currentProfile?.id || approvedBrigadistas[0]?.id || '');

    setRegTipoCuenta('brigadista');
    setRegNombre('');
    setRegBrigada('Tarrazú');
    setRegPin('');
    setRegConfirmPin('');
    setShowRegPin(false);
    setRegError(null);
    setRegSuccessProfile(null);
    setRegSuccessPin('');
    setRegQuickFixingBrigada(false);

    setAdminSearchQuery('');
    setRevealedPinIds({});
    setEditingPinUserId(null);
    setNewAdminPin('');
    setCuratorPickerUserId(null);
    setCuratorSpecialty('General');
    setCuratorCustomSpecialty('');
    setEditingProfileUserId(null);
    setConfirmDeleteUserId(null);
    setAdminFeedback(null);
  }, [open, currentSession, currentProfile, approvedBrigadistas]);

  useEffect(() => {
    if (!open) return;
    aplicarPermisosEnInterfazCBLS(currentSession);
  }, [open, activeTab, currentSession, brigadistas]);

  // Refresh relative "En línea" / "Última conexión" labels every 30s while Admin views Brigadistas
  useEffect(() => {
    if (!open || activeTab !== 'admin' || !isAdminOnly) return;
    setPresenceNowMs(Date.now());
    const timer = window.setInterval(() => {
      setPresenceNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [open, activeTab, isAdminOnly]);

  const adminPresenceSummary = useMemo(() => {
    if (!isAdminOnly) {
      return { online: 0, offline: 0, never: 0 };
    }
    let online = 0;
    let offline = 0;
    let never = 0;
    for (const user of approvedBrigadistas) {
      const info = evaluarEstadoConexionBrigadista(user, presenceNowMs);
      if (info.estado === 'en_linea') online += 1;
      else if (info.estado === 'desconectado') offline += 1;
      else never += 1;
    }
    return { online, offline, never };
  }, [isAdminOnly, approvedBrigadistas, presenceNowMs]);

  if (!open) return null;

  const renderAdminOnlyConnectionStatus = (user: BrigadistaProfile) => {
    if (!isAdminOnly) return null;
    const info = evaluarEstadoConexionBrigadista(user, presenceNowMs);
    return (
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] leading-snug">
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={
              info.estado === 'en_linea'
                ? 'h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]'
                : info.estado === 'desconectado'
                  ? 'h-2 w-2 rounded-full bg-amber-400/80'
                  : 'h-2 w-2 rounded-full bg-emerald-400/25 ring-1 ring-emerald-400/40'
            }
          />
          <span
            className={
              info.estado === 'en_linea'
                ? 'font-semibold text-emerald-300'
                : info.estado === 'desconectado'
                  ? 'font-medium text-amber-200/90'
                  : 'font-medium text-emerald-200/55'
            }
          >
            {info.etiquetaEstado}
          </span>
        </span>
        <span aria-hidden="true" className="text-emerald-700">
          ·
        </span>
        <span
          className={
            info.estado === 'en_linea'
              ? 'text-emerald-200/80'
              : info.estado === 'desconectado'
                ? 'text-emerald-200/70'
                : 'italic text-emerald-200/50'
          }
        >
          {info.textoUltimaConexion}
        </span>
      </div>
    );
  };

  const sanitizeDigits4 = (raw: string) => raw.replace(/\D/g, '').slice(0, 4);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginPendingNotice(null);

    if (
      selectedLoginUser &&
      selectedLoginUser.estadoAprobacion === ESTADOS_APROBACION_CBLS.PENDIENTE
    ) {
      setLoginPendingNotice(
        'Tu solicitud fue enviada. El Administrador debe verificar tu identidad y autorizar tu ingreso al grupo antes de registrar avistamientos o entrar al ranking.',
      );
      return;
    }

    if (!selectedUserId && !searchQuery.trim()) {
      setLoginError('Selecciona tu perfil de brigadista de la lista.');
      return;
    }

    if (!isValidPin4(loginPin)) {
      setLoginError('Ingresa tu PIN numérico de exactamente 4 dígitos.');
      return;
    }

    const res = onLogin(selectedUserId || searchQuery.trim(), loginPin);
    if (!res.ok) {
      if (res.pending) {
        setLoginPendingNotice(
          res.error ||
            'Tu solicitud fue enviada. El Administrador debe verificar tu identidad y autorizar tu ingreso al grupo antes de registrar avistamientos o entrar al ranking.',
        );
      } else {
        setLoginError(res.error || 'PIN incorrecto para el brigadista seleccionado.');
      }
      return;
    }

    if (onClose) onClose();
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegSuccessProfile(null);

    if (regNombre.trim().length < 3) {
      setRegError('Escribe un nombre o alias de al menos 3 caracteres.');
      return;
    }
    if (!isValidPin4(regPin)) {
      setRegError('La contraseña debe ser un PIN numérico de exactamente 4 dígitos.');
      return;
    }
    if (regPin !== regConfirmPin) {
      setRegError('Los PIN de 4 dígitos no coinciden.');
      return;
    }

    setRegSubmitting(true);
    try {
      const submittedPin = regPin;
      const res = await onRegister({
        nombre: regNombre.trim(),
        brigada: regTipoCuenta === 'brigadista' ? regBrigada : undefined,
        pin: submittedPin,
        confirmarPin: regConfirmPin,
        tipoCuenta: regTipoCuenta,
      });
      if (!res.ok) {
        setRegError(res.error || 'No se pudo completar el registro.');
        return;
      }
      setRegSuccessProfile(res.profile ?? null);
      setRegSuccessPin(submittedPin);
      setRegNombre('');
      setRegPin('');
      setRegConfirmPin('');
    } finally {
      setRegSubmitting(false);
    }
  };

  const handleAdminApproveReject = async (
    usuarioId: string,
    nuevoEstado: EstadoAprobacionBrigadista,
  ) => {
    setAdminActionBusyId(usuarioId);
    setAdminFeedback(null);
    try {
      const res = await onApproveOrReject(usuarioId, nuevoEstado);
      if (res.ok) {
        setAdminFeedback({
          tone: 'ok',
          text:
            nuevoEstado === ESTADOS_APROBACION_CBLS.APROBADO
              ? 'Brigadista aprobado y sincronizado en tiempo real.'
              : 'Solicitud rechazada.',
        });
      } else {
        setAdminFeedback({
          tone: 'error',
          text: res.error || 'No se pudo actualizar el estado.',
        });
      }
    } finally {
      setAdminActionBusyId(null);
    }
  };

  const handleAdminSavePin = async (usuarioId: string) => {
    if (!isValidPin4(newAdminPin)) {
      setAdminFeedback({
        tone: 'error',
        text: 'El nuevo PIN debe tener exactamente 4 dígitos numéricos.',
      });
      return;
    }
    setAdminActionBusyId(usuarioId);
    setAdminFeedback(null);
    try {
      const res = await onResetPin(usuarioId, newAdminPin);
      if (res.ok) {
        setAdminFeedback({
          tone: 'ok',
          text: 'PIN actualizado y sincronizado correctamente.',
        });
        setEditingPinUserId(null);
        setNewAdminPin('');
      } else {
        setAdminFeedback({
          tone: 'error',
          text: res.error || 'No se pudo restablecer el PIN.',
        });
      }
    } finally {
      setAdminActionBusyId(null);
    }
  };

  const handleAdminChangeRole = async (
    usuarioId: string,
    nuevoRol: 'coordinador' | 'brigadista',
  ) => {
    if (!onUpdateRole || !canManageRoles) return;
    setAdminActionBusyId(usuarioId);
    setAdminFeedback(null);
    try {
      const res = await onUpdateRole(usuarioId, nuevoRol);
      if (res.ok) {
        setAdminFeedback({
          tone: 'ok',
          text:
            nuevoRol === ROLES_CBLS.COORDINADOR
              ? 'Rol actualizado a Coordinador y sincronizado en tiempo real.'
              : 'Rol actualizado a Brigadista y sincronizado en tiempo real.',
        });
      } else {
        setAdminFeedback({
          tone: 'error',
          text: res.error || 'No se pudo cambiar el rol del integrante.',
        });
      }
    } finally {
      setAdminActionBusyId(null);
    }
  };

  const handleAdminAssignCurator = async (
    usuarioId: string,
    esCurador: boolean,
    especialidadRaw?: string,
  ) => {
    if (!onAssignCurator || !canAssignCurators) return;
    setAdminActionBusyId(usuarioId);
    setAdminFeedback(null);
    try {
      const resolvedSpecialty =
        especialidadRaw && especialidadRaw.trim().length > 0
          ? especialidadRaw.trim()
          : 'General';
      const res = await onAssignCurator(usuarioId, esCurador, resolvedSpecialty);
      if (res.ok) {
        setAdminFeedback({
          tone: 'ok',
          text: esCurador
            ? `Curador Taxonómico asignado (${resolvedSpecialty}) y sincronizado en tiempo real.`
            : 'Designación de Curador Taxonómico revocada correctamente.',
        });
        setCuratorPickerUserId(null);
        setCuratorCustomSpecialty('');
      } else {
        setAdminFeedback({
          tone: 'error',
          text: res.error || 'No se pudo actualizar el rol de Curador Taxonómico.',
        });
      }
    } finally {
      setAdminActionBusyId(null);
    }
  };

  const toggleRevealPin = (userId: string) => {
    setRevealedPinIds((prev) => ({ ...prev, [userId]: !prev[userId] }));
  };

  const handleSaveSelfProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateProfile || !currentProfile) return;
    setSelfFeedback(null);

    const isProtectedAdmin =
      currentProfile.isAdmin || currentProfile.rol === ROLES_CBLS.ADMIN;
    const isProtectedErik =
      normalizeBrigadistaKey(currentProfile.nombre) === 'eriks';

    if (!isProtectedAdmin && !isProtectedErik && selfNombre.trim().length < 3) {
      setSelfFeedback({
        tone: 'error',
        text: 'El nombre o alias debe tener al menos 3 caracteres.',
      });
      return;
    }

    if (selfNewPin.trim()) {
      if (!isValidPin4(selfNewPin)) {
        setSelfFeedback({
          tone: 'error',
          text: 'El nuevo PIN debe tener exactamente 4 dígitos numéricos.',
        });
        return;
      }
      if (selfNewPin !== selfConfirmPin) {
        setSelfFeedback({
          tone: 'error',
          text: 'Los nuevos PIN de 4 dígitos no coinciden.',
        });
        return;
      }
    }

    setSelfSaving(true);
    try {
      const cambios: EditarPerfilUsuarioInput = {};
      if (!isProtectedAdmin && !isProtectedErik) {
        cambios.nombre = selfNombre.trim();
      }
      if (
        !isProtectedErik &&
        currentProfile.rol !== ROLES_CBLS.ALIADO &&
        currentProfile.brigada !== ALIADO_COMUNITARIO_LABEL
      ) {
        cambios.brigada = selfBrigada;
      }
      if (currentProfile.rol === ROLES_CBLS.CURADOR) {
        cambios.especialidadCurador = selfSpecialty.trim() || 'General';
      }
      if (!isProtectedAdmin && selfNewPin.trim()) {
        cambios.pin = selfNewPin.trim();
      }

      const res = await onUpdateProfile(currentProfile.id, cambios);
      if (res.ok) {
        setSelfNewPin('');
        setSelfConfirmPin('');
        setSelfFeedback({
          tone: 'ok',
          text: '¡Listo! Tu perfil se actualizó y se sincronizó en tiempo real.',
        });
      } else {
        setSelfFeedback({
          tone: 'error',
          text: res.error || 'No se pudieron guardar los cambios.',
        });
      }
    } finally {
      setSelfSaving(false);
    }
  };

  const handlePendingQuickFix = async () => {
    if (!onUpdateProfile || !selectedLoginUser) return;
    setPendingFixFeedback(null);

    if (!isValidPin4(pendingFixPin)) {
      setPendingFixFeedback({
        tone: 'error',
        text: 'Ingresa tu PIN actual de 4 dígitos para confirmar que es tu solicitud.',
      });
      return;
    }
    if (pendingFixNombre.trim().length < 3) {
      setPendingFixFeedback({
        tone: 'error',
        text: 'El nombre o alias debe tener al menos 3 caracteres.',
      });
      return;
    }

    setPendingFixSaving(true);
    try {
      const res = await onUpdateProfile(
        selectedLoginUser.id,
        {
          nombre: pendingFixNombre.trim(),
          brigada: pendingFixBrigada,
        },
        { pinActualVerificacion: pendingFixPin },
      );
      if (res.ok) {
        setPendingFixFeedback({
          tone: 'ok',
          text: `Solicitud actualizada: ${pendingFixNombre.trim()} · ${formatBrigadaLabel(pendingFixBrigada)}.`,
        });
        setPendingFixPin('');
      } else {
        setPendingFixFeedback({
          tone: 'error',
          text: res.error || 'No se pudo corregir la solicitud.',
        });
      }
    } finally {
      setPendingFixSaving(false);
    }
  };

  const handleRegSuccessChangeBrigada = async (nuevaBrigada: BrigadaCanton) => {
    if (!onUpdateProfile || !regSuccessProfile || !regSuccessPin) return;
    if (regSuccessProfile.brigada === nuevaBrigada) return;
    setRegQuickFixingBrigada(true);
    try {
      const res = await onUpdateProfile(
        regSuccessProfile.id,
        { brigada: nuevaBrigada },
        { pinActualVerificacion: regSuccessPin },
      );
      if (res.ok && res.profile) {
        setRegSuccessProfile(res.profile);
      }
    } finally {
      setRegQuickFixingBrigada(false);
    }
  };

  const openAdminProfileEditor = (user: BrigadistaProfile) => {
    if (editingProfileUserId === user.id) {
      setEditingProfileUserId(null);
      return;
    }
    setEditingProfileUserId(user.id);
    setAdminEditNombre(user.nombre);
    setAdminEditBrigada(toCantonalBrigada(user.brigada));
    setAdminEditRol(user.rol);
    setAdminEditSpecialty(user.especialidadCurador || 'General');
    setAdminEditEstado(user.estadoAprobacion);
    setAdminEditPin('');
    setEditingPinUserId(null);
    setCuratorPickerUserId(null);
    setAdminFeedback(null);
  };

  const handleAdminSaveProfile = async (user: BrigadistaProfile) => {
    if (!onUpdateProfile) return;
    setAdminFeedback(null);

    const isUserAdmin = user.rol === ROLES_CBLS.ADMIN || user.isAdmin;
    const isUserErik = normalizeBrigadistaKey(user.nombre) === 'eriks';

    if (!isUserAdmin && !isUserErik && adminEditNombre.trim().length < 3) {
      setAdminFeedback({
        tone: 'error',
        text: 'El nombre o alias debe tener al menos 3 caracteres.',
      });
      return;
    }
    if (adminEditPin.trim() && !isValidPin4(adminEditPin)) {
      setAdminFeedback({
        tone: 'error',
        text: 'El PIN nuevo debe tener exactamente 4 dígitos numéricos.',
      });
      return;
    }

    setAdminActionBusyId(user.id);
    try {
      const cambios: EditarPerfilUsuarioInput = {};
      if (!isUserAdmin && !isUserErik) {
        cambios.nombre = adminEditNombre.trim();
        cambios.rol = adminEditRol;
        cambios.estadoAprobacion = adminEditEstado;
      }
      if (!isUserErik && adminEditRol !== ROLES_CBLS.ALIADO) {
        cambios.brigada = adminEditBrigada;
      }
      if (adminEditRol === ROLES_CBLS.CURADOR) {
        cambios.especialidadCurador = adminEditSpecialty.trim() || 'General';
      }
      if (!isUserAdmin && adminEditPin.trim()) {
        cambios.pin = adminEditPin.trim();
      }

      const res = await onUpdateProfile(user.id, cambios);
      if (res.ok) {
        setAdminFeedback({
          tone: 'ok',
          text: `Perfil de ${res.profile?.nombre || user.nombre} actualizado y sincronizado en tiempo real.`,
        });
        setEditingProfileUserId(null);
        setAdminEditPin('');
      } else {
        setAdminFeedback({
          tone: 'error',
          text: res.error || 'No se pudo actualizar el perfil.',
        });
      }
    } finally {
      setAdminActionBusyId(null);
    }
  };

  const handleAdminDeleteUser = async (user: BrigadistaProfile) => {
    if (!onDeleteBrigadista) return;
    setAdminActionBusyId(user.id);
    setAdminFeedback(null);
    try {
      const res = await onDeleteBrigadista(user.id);
      if (res.ok) {
        setConfirmDeleteUserId(null);
        setEditingProfileUserId(null);
        setEditingPinUserId(null);
        setCuratorPickerUserId(null);
        setAdminFeedback({
          tone: 'ok',
          text: `${user.nombre} fue eliminado del equipo y del ranking en tiempo real.`,
        });
      } else {
        setAdminFeedback({
          tone: 'error',
          text: res.error || 'No se pudo eliminar a la persona seleccionada.',
        });
      }
    } finally {
      setAdminActionBusyId(null);
    }
  };

  const canActorEditUserProfile = (user: BrigadistaProfile): boolean => {
    if (!onUpdateProfile) return false;
    const isUserAdmin = user.rol === ROLES_CBLS.ADMIN || user.isAdmin;
    const isUserCoord =
      user.rol === ROLES_CBLS.COORDINADOR ||
      normalizeBrigadistaKey(user.nombre) === 'eriks';
    if (canManageRoles) return true; // Jorge C (Admin) tiene potestad total
    if (canViewManagementPanel) return !isUserAdmin && !isUserCoord; // ErikS edita brigadistas/curadores/aliados
    return false;
  };

  const renderAdminProfileEditor = (user: BrigadistaProfile) => {
    const busy = adminActionBusyId === user.id;
    const isUserAdmin = user.rol === ROLES_CBLS.ADMIN || user.isAdmin;
    const isUserErik = normalizeBrigadistaKey(user.nombre) === 'eriks';
    const isRevealed = Boolean(revealedPinIds[user.id]);

    return (
      <div className="mt-3 space-y-3 rounded-2xl border border-emerald-500/40 bg-[#05100c] p-3.5">
        <div className="flex items-center justify-between gap-2 border-b border-emerald-900/70 pb-2">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
            <Pencil className="h-3.5 w-3.5" />
            Editar perfil completo
          </p>
          <span className="font-mono text-[10px] text-emerald-300/70">
            Sincronización inmediata
          </span>
        </div>

        {/* Nombre */}
        <Field
          label="Nombre o alias"
          hint={
            isUserAdmin || isUserErik
              ? 'Nombre institucional protegido'
              : 'Mín. 3 caracteres'
          }
          htmlFor={`admin-edit-name-${user.id}`}
        >
          <input
            id={`admin-edit-name-${user.id}`}
            type="text"
            maxLength={80}
            disabled={isUserAdmin || isUserErik || busy}
            value={adminEditNombre}
            onChange={(e) => setAdminEditNombre(e.target.value)}
            className={`${inputClassName} text-xs disabled:opacity-60`}
          />
        </Field>

        {/* Rol / Tipo de cuenta */}
        {!isUserAdmin && !isUserErik && (
          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-emerald-300/90">
              Rol / Tipo de cuenta
            </span>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {(
                [
                  { id: ROLES_CBLS.BRIGADISTA, label: 'Brigadista' },
                  { id: ROLES_CBLS.CURADOR, label: 'Curador' },
                  { id: ROLES_CBLS.DELEGADO_SECTOR, label: 'Delegado de Sector' },
                  { id: ROLES_CBLS.ALIADO, label: 'Aliado' },
                  ...(canManageRoles
                    ? [{ id: ROLES_CBLS.COORDINADOR, label: 'Coordinador' }]
                    : []),
                ] as { id: RolBrigadista; label: string }[]
              ).map((opt) => {
                const active = adminEditRol === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={busy}
                    onClick={() => setAdminEditRol(opt.id)}
                    className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                      active
                        ? 'border-emerald-400 bg-emerald-500/20 text-white'
                        : 'border-emerald-900/80 bg-[#091a14] text-emerald-200/80 hover:border-emerald-600/60'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Especialidad si es Curador */}
        {adminEditRol === ROLES_CBLS.CURADOR && !isUserAdmin && !isUserErik && (
          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-emerald-300/90">
              Especialidad de Curador Taxonómico
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ESPECIALIDADES_CURADOR_CBLS.map((spec) => {
                const active = adminEditSpecialty === spec;
                return (
                  <button
                    key={spec}
                    type="button"
                    onClick={() => setAdminEditSpecialty(spec)}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                      active
                        ? 'border-emerald-400 bg-emerald-500/25 text-white'
                        : 'border-emerald-900/80 bg-[#091a14] text-emerald-200/80 hover:border-emerald-600/60'
                    }`}
                  >
                    {spec}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              maxLength={80}
              placeholder="Especialidad personalizada (ej. Orquídeas, Felinos...)"
              value={adminEditSpecialty}
              onChange={(e) => setAdminEditSpecialty(e.target.value)}
              className={`${inputClassName} text-xs`}
            />
          </div>
        )}

        {/* Brigada Cantonal */}
        {!isUserErik && adminEditRol !== ROLES_CBLS.ALIADO ? (
          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-emerald-300/90">
              Brigada Cantonal
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {BRIGADAS_CBLS.map((b) => {
                const active = adminEditBrigada === b;
                return (
                  <button
                    key={b}
                    type="button"
                    disabled={busy}
                    onClick={() => setAdminEditBrigada(b)}
                    className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                      active
                        ? 'border-emerald-400 bg-emerald-500/20 text-white'
                        : 'border-emerald-900/80 bg-[#091a14] text-emerald-200/80 hover:border-emerald-600/60'
                    }`}
                  >
                    {b}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-emerald-900/70 bg-[#091a14] px-3 py-2 text-[11px] text-emerald-200/80">
            Asignación territorial:{' '}
            <strong className="text-white">
              {isUserErik ? COORDINADOR_GENERAL_LABEL : ALIADO_COMUNITARIO_LABEL}
            </strong>
          </div>
        )}

        {/* Estado de aprobación */}
        {!isUserAdmin && !isUserErik && (
          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-emerald-300/90">
              Estado de acceso
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: ESTADOS_APROBACION_CBLS.APROBADO, label: 'Aprobado' },
                  { id: ESTADOS_APROBACION_CBLS.PENDIENTE, label: 'Pendiente' },
                  { id: ESTADOS_APROBACION_CBLS.RECHAZADO, label: 'Rechazado' },
                ] as { id: EstadoAprobacionBrigadista; label: string }[]
              ).map((opt) => {
                const active = adminEditEstado === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={busy}
                    onClick={() => setAdminEditEstado(opt.id)}
                    className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-emerald-400 bg-emerald-500/20 text-white'
                        : 'border-emerald-900/80 bg-[#091a14] text-emerald-200/80 hover:border-emerald-600/60'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* PIN opcional */}
        {!isUserAdmin && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold uppercase tracking-wider text-emerald-300/90">
                Cambiar PIN (opcional)
              </span>
              <button
                type="button"
                onClick={() => toggleRevealPin(user.id)}
                className="font-mono text-emerald-300 hover:text-white"
              >
                PIN actual: {isRevealed ? user.pin : '••••'} ({isRevealed ? 'ocultar' : 'ver'})
              </button>
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              placeholder="Dejar vacío para mantener el PIN actual"
              value={adminEditPin}
              onChange={(e) => setAdminEditPin(sanitizeDigits4(e.target.value))}
              className={`${inputClassName} font-mono text-xs tracking-[0.25em]`}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-emerald-900/70 pt-2.5">
          <Button
            tone="quiet"
            disabled={busy}
            onClick={() => {
              setEditingProfileUserId(null);
              setAdminEditPin('');
            }}
            className="min-h-9 text-xs"
          >
            Cancelar
          </Button>
          <Button
            tone="primary"
            disabled={busy}
            onClick={() => void handleAdminSaveProfile(user)}
            className="min-h-9 text-xs"
          >
            <Save className="h-3.5 w-3.5" />
            {busy ? 'Guardando...' : 'Guardar cambios'}
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="perfil-brigadista-title"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#020805]/88 p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget && canCancel && onClose) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-emerald-700/60 bg-[#071711] text-emerald-50 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-emerald-900/70 bg-[#091a14] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/35 bg-emerald-500/15 text-emerald-300">
              <UserCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="perfil-brigadista-title"
                className="truncate text-base font-bold text-white sm:text-lg"
              >
                Mi Perfil de Brigadista
              </h2>
              <p className="truncate text-xs text-emerald-200/75">
                {currentSession
                  ? `Activo: ${currentSession.observerName} · ${formatBrigadaLabel(currentSession.brigada)}${
                      permisosActivos.rol === ROLES_CBLS.ADMIN
                        ? ' · Admin'
                        : permisosActivos.rol === ROLES_CBLS.COORDINADOR &&
                            currentSession.brigada !== COORDINADOR_GENERAL_LABEL
                          ? ' · Coordinador'
                          : permisosActivos.rol === ROLES_CBLS.CURADOR
                            ? ` · Curador${currentSession.especialidadCurador ? ` (${currentSession.especialidadCurador})` : ''}`
                            : ''
                    }`
                  : 'Acceso por brigada cantonal o Aliado Comunitario con PIN'}
              </p>
            </div>
          </div>

          {canCancel && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar modal de perfil"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-800/70 bg-[#0b1f18] text-emerald-200 transition hover:border-emerald-400/50 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="flex shrink-0 flex-wrap gap-1.5 border-b border-emerald-900/70 bg-[#081913] px-4 py-2.5">
          {currentSession && currentProfile && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('profile');
                setSelfNombre(currentProfile.nombre);
                setSelfBrigada(toCantonalBrigada(currentProfile.brigada));
                setSelfSpecialty(currentProfile.especialidadCurador || 'General');
                setSelfFeedback(null);
              }}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                activeTab === 'profile'
                  ? 'border border-emerald-400/50 bg-emerald-500/20 text-white'
                  : 'border border-transparent text-emerald-200/75 hover:bg-[#0b1f18] hover:text-white'
              }`}
            >
              <UserCog className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Mi perfil</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('login')}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
              activeTab === 'login'
                ? 'border border-emerald-400/50 bg-emerald-500/20 text-white'
                : 'border border-transparent text-emerald-200/75 hover:bg-[#0b1f18] hover:text-white'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {currentSession ? 'Cambiar cuenta' : 'Iniciar sesión'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('register')}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
              activeTab === 'register'
                ? 'border border-emerald-400/50 bg-emerald-500/20 text-white'
                : 'border border-transparent text-emerald-200/75 hover:bg-[#0b1f18] hover:text-white'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {currentSession ? 'Nuevo' : 'Crear nuevo usuario'}
            </span>
          </button>

          {canViewManagementPanel && (
            <button
              type="button"
              data-seccion="aprobacion-usuarios"
              onClick={() => setActiveTab('admin')}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                activeTab === 'admin'
                  ? 'border border-amber-400/50 bg-amber-500/20 text-amber-100'
                  : 'border border-transparent text-amber-200/80 hover:bg-[#0b1f18] hover:text-amber-100'
              }`}
            >
              <Shield className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Brigadistas</span>
              {pendingBrigadistas.length > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1.5 font-mono text-[10px] font-bold text-[#071711]">
                  {pendingBrigadistas.length}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-5">
          {/* PESTAÑA 0 — MI PERFIL (BITÁCORA SEPARADA CBLS VS OTROS SITIOS + AUTO-EDICIÓN) */}
          {activeTab === 'profile' && currentSession && currentProfile && (
            <div className="space-y-5">
              {/* Bloque superior: Bitácora Personal estrictamente separada en dos ámbitos */}
              {personalScopeSummary && (
                <div className="space-y-3 rounded-2xl border border-emerald-800/75 bg-[#081913] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-300/80">
                        Mi bitácora personal separada por ámbito
                      </p>
                      <h3 className="text-sm font-bold text-white">
                        {currentProfile.nombre} · {formatBrigadaLabel(currentProfile.brigada)}
                      </h3>
                    </div>
                    <span className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-emerald-200">
                      Sin mezcla entre ámbitos
                    </span>
                  </div>

                  {/* Selector de dos pestañas diferenciadas */}
                  <div
                    role="tablist"
                    aria-label="Ámbito de registros personales"
                    className="grid grid-cols-1 gap-2 sm:grid-cols-2"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={profileScopeTab === 'cbls'}
                      onClick={() => setProfileScopeTab('cbls')}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                        profileScopeTab === 'cbls'
                          ? 'border-emerald-400 bg-emerald-500/20 text-white shadow-sm'
                          : 'border-emerald-900/70 bg-[#0b1f18] text-emerald-200/80 hover:border-emerald-600/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="block truncate text-xs font-bold">
                          Corredor Biológico Los Santos (CBLS)
                        </span>
                        <span className="block text-[10px] text-emerald-200/75">
                          Oficial · Rangos, medallas y méritos
                        </span>
                      </div>
                      <span className="shrink-0 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-xs font-bold text-emerald-200">
                        {personalScopeSummary.cbls.totalVerificados}
                      </span>
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={profileScopeTab === 'otros'}
                      onClick={() => setProfileScopeTab('otros')}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                        profileScopeTab === 'otros'
                          ? 'border-amber-400/80 bg-amber-500/15 text-amber-50 shadow-sm'
                          : 'border-emerald-900/70 bg-[#0b1f18] text-emerald-200/80 hover:border-amber-500/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="block truncate text-xs font-bold">
                          Otros sitios / Giras
                        </span>
                        <span className="block text-[10px] text-amber-200/75">
                          Independiente · No suma a rangos CBLS
                        </span>
                      </div>
                      <span className="shrink-0 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-bold text-amber-200">
                        {personalScopeSummary.otrosSitios.totalVerificados}
                      </span>
                    </button>
                  </div>

                  {profileScopeTab === 'cbls' ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-3 gap-2">
                        <div className="rounded-xl border border-emerald-500/35 bg-[#0b1f18] px-3 py-2">
                          <p className="font-mono text-[10px] uppercase text-emerald-300/80">
                            Verificados CBLS
                          </p>
                          <p className="mt-0.5 font-mono text-lg font-bold text-white">
                            {personalScopeSummary.cbls.totalVerificados}
                          </p>
                        </div>
                        <div className="rounded-xl border border-emerald-800/70 bg-[#0b1f18] px-3 py-2">
                          <p className="font-mono text-[10px] uppercase text-emerald-300/80">
                            Especies CBLS
                          </p>
                          <p className="mt-0.5 font-mono text-lg font-bold text-emerald-200">
                            {personalScopeSummary.cbls.especiesUnicasVerificadas}
                          </p>
                        </div>
                        <div className="rounded-xl border border-emerald-800/70 bg-[#0b1f18] px-3 py-2">
                          <p className="font-mono text-[10px] uppercase text-amber-200/80">
                            Pendientes CBLS
                          </p>
                          <p className="mt-0.5 font-mono text-lg font-bold text-amber-200">
                            {personalScopeSummary.cbls.totalPendientes}
                          </p>
                        </div>
                      </div>

                      {permisosActivos.participaEnRanking ? (
                        <BrigadistaRankCard
                          memberName={currentProfile.nombre}
                          memberBrigada={currentProfile.brigada}
                          totalSightings={personalScopeSummary.cbls.totalVerificados}
                          pendingSightings={personalScopeSummary.cbls.totalPendientes}
                          isCurrentUser
                        />
                      ) : (
                        <div className="rounded-xl border border-teal-500/40 bg-teal-950/25 px-3 py-2.5 text-xs text-teal-100">
                          <p className="font-semibold">
                            Aporte de {ALIADO_COMUNITARIO_LABEL} en el CBLS
                          </p>
                          <p className="mt-0.5 text-[11px] text-teal-200/80">
                            Tus {personalScopeSummary.cbls.totalVerificados} registros verificados
                            en el CBLS enriquecen el inventario científico oficial del corredor.
                          </p>
                        </div>
                      )}

                      <p className="text-[11px] leading-relaxed text-emerald-200/75">
                        Solo los registros en estado <strong>verificado</strong> dentro del CBLS
                        suman a los 13 rangos, medallas y méritos oficiales.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="rounded-xl border border-amber-400/40 bg-amber-950/25 px-3 py-2.5 text-[11px] leading-relaxed text-amber-100">
                        <strong>Bitácora independiente:</strong> los registros en{' '}
                        <em>Otros sitios / Giras</em> (fuera del CBLS) se conservan aparte y{' '}
                        <strong>nunca suman puntos, no desbloquean rangos ni otorgan medallas o méritos del CBLS</strong>.
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div className="rounded-xl border border-amber-500/35 bg-[#0b1f18] px-3 py-2">
                          <p className="font-mono text-[10px] uppercase text-amber-200/85">
                            Verificados
                          </p>
                          <p className="mt-0.5 font-mono text-lg font-bold text-amber-100">
                            {personalScopeSummary.otrosSitios.totalVerificados}
                          </p>
                        </div>
                        <div className="rounded-xl border border-emerald-800/70 bg-[#0b1f18] px-3 py-2">
                          <p className="font-mono text-[10px] uppercase text-amber-200/85">
                            Especies únicas
                          </p>
                          <p className="mt-0.5 font-mono text-lg font-bold text-amber-200">
                            {personalScopeSummary.otrosSitios.especiesUnicasVerificadas}
                          </p>
                        </div>
                        <div className="rounded-xl border border-emerald-800/70 bg-[#0b1f18] px-3 py-2">
                          <p className="font-mono text-[10px] uppercase text-emerald-300/80">
                            Pendientes
                          </p>
                          <p className="mt-0.5 font-mono text-lg font-bold text-emerald-200">
                            {personalScopeSummary.otrosSitios.totalPendientes}
                          </p>
                        </div>
                      </div>

                      {personalScopeSummary.otrosSitios.registros.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-emerald-800/80 bg-[#071711] px-3.5 py-4 text-center text-xs text-emerald-200/75">
                          Aún no tenés avistamientos registrados en{' '}
                          <strong>Otros sitios / Giras</strong>. Al registrar fuera de Tarrazú,
                          Dota o León Cortés, aparecerán aquí por separado.
                        </div>
                      ) : (
                        <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                          {personalScopeSummary.otrosSitios.registros
                            .slice(0, 12)
                            .map((s) => {
                              const sp = speciesById.get(s.speciesId);
                              const isVer = esAvistamientoVerificado(s);
                              return (
                                <div
                                  key={s.id}
                                  className="flex items-center justify-between gap-2 rounded-xl border border-emerald-900/75 bg-[#071711] px-3 py-2 text-xs"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate font-semibold text-white">
                                      {obtenerNombreAvistamientoCBLS(s, sp).commonName}
                                    </p>
                                    <p className="truncate text-[11px] text-amber-200/80">
                                      {s.sitioExterno || s.corredorNombre || s.locality} ·{' '}
                                      {s.observedDate}
                                    </p>
                                  </div>
                                  <span
                                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                      isVer
                                        ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                                        : 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                                    }`}
                                  >
                                    {isVer ? 'Verificado' : 'Pendiente'}
                                  </span>
                                </div>
                              );
                            })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <form
                onSubmit={(e) => void handleSaveSelfProfile(e)}
                className="space-y-4"
              >
                <div className="rounded-2xl border border-emerald-800/70 bg-[#091a14] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white">
                        Editar cuenta y PIN
                      </p>
                      <p className="mt-0.5 text-xs text-emerald-300/85">
                        {formatBrigadaLabel(currentProfile.brigada)} ·{' '}
                        <span className="text-emerald-200">
                          {permisosActivos.etiquetaRol}
                        </span>
                      </p>
                    </div>
                    <span className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-200">
                      Sesión activa
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-emerald-200/75">
                    Si te equivocaste de brigada o querés actualizar tu nombre o PIN, podés editarlo aquí. Tus avistamientos y rango se mantendrán vinculados automáticamente.
                  </p>
                </div>

              {/* Nombre */}
              <Field
                label="Tu nombre o alias"
                hint={
                  currentProfile.isAdmin ||
                  normalizeBrigadistaKey(currentProfile.nombre) === 'eriks'
                    ? 'Identidad institucional protegida'
                    : 'Visible en tus registros y ranking'
                }
                htmlFor="self-profile-name"
              >
                <input
                  id="self-profile-name"
                  type="text"
                  maxLength={80}
                  disabled={
                    currentProfile.isAdmin ||
                    normalizeBrigadistaKey(currentProfile.nombre) === 'eriks' ||
                    selfSaving
                  }
                  value={selfNombre}
                  onChange={(e) => {
                    setSelfNombre(e.target.value);
                    setSelfFeedback(null);
                  }}
                  className={`${inputClassName} disabled:opacity-65`}
                />
              </Field>

              {/* Brigada Cantonal */}
              {normalizeBrigadistaKey(currentProfile.nombre) === 'eriks' ? (
                <div className="rounded-2xl border border-cyan-500/35 bg-[#091a14] p-3 text-xs text-cyan-100">
                  Asignación institucional:{' '}
                  <strong className="text-white">{COORDINADOR_GENERAL_LABEL}</strong>{' '}
                  (cobertura general de todo el CBLS).
                </div>
              ) : currentProfile.rol === ROLES_CBLS.ALIADO ||
                currentProfile.brigada === ALIADO_COMUNITARIO_LABEL ? (
                <div className="rounded-2xl border border-teal-500/35 bg-[#091a14] p-3 text-xs leading-relaxed text-teal-100/90">
                  Tu cuenta está registrada como{' '}
                  <strong className="text-white">{ALIADO_COMUNITARIO_LABEL}</strong>. Si deseás pasar a una brigada cantonal oficial (Tarrazú, Dota o León Cortés), solicitáselo a{' '}
                  <strong className="text-white">Jorge C</strong> para activar tu brigada desde Gestión.
                </div>
              ) : (
                <div className="space-y-2">
                  <span className="block text-xs font-semibold uppercase tracking-wider text-emerald-300/90">
                    Tu brigada cantonal
                  </span>
                  <div className="grid grid-cols-1 gap-2">
                    {BRIGADAS_CBLS.map((b) => {
                      const active = selfBrigada === b;
                      return (
                        <button
                          key={b}
                          type="button"
                          disabled={selfSaving}
                          onClick={() => {
                            setSelfBrigada(b);
                            setSelfFeedback(null);
                          }}
                          className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition ${
                            active
                              ? 'border-emerald-400 bg-emerald-500/20 text-white'
                              : 'border-emerald-900/80 bg-[#091a14] text-emerald-100/85 hover:border-emerald-600/60 hover:bg-[#0b1f18]'
                          }`}
                        >
                          <div>
                            <p className="text-sm font-bold">{formatBrigadaLabel(b)}</p>
                            <p className="text-[11px] text-emerald-200/75">
                              {BRIGADA_DESCRIPTIONS[b]}
                            </p>
                          </div>
                          <div
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              active
                                ? 'border-emerald-300 bg-emerald-400 text-[#071711]'
                                : 'border-emerald-800 bg-[#071711]'
                            }`}
                          >
                            {active && <Check className="h-3 w-3 stroke-[3]" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Especialidad si es Curador Taxonómico */}
              {currentProfile.rol === ROLES_CBLS.CURADOR && (
                <Field
                  label="Tu especialidad taxonómica"
                  hint="Opcional"
                  htmlFor="self-curator-specialty"
                >
                  <input
                    id="self-curator-specialty"
                    type="text"
                    maxLength={80}
                    value={selfSpecialty}
                    onChange={(e) => {
                      setSelfSpecialty(e.target.value);
                      setSelfFeedback(null);
                    }}
                    placeholder="Ej. Herpetofauna, Ornitología, Botánica..."
                    className={inputClassName}
                  />
                </Field>
              )}

              {/* Cambio opcional de PIN (no para Admin principal) */}
              {!currentProfile.isAdmin && (
                <div className="space-y-3 rounded-2xl border border-emerald-900/75 bg-[#091a14] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300/90">
                      Cambiar PIN personal (opcional)
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSelfPin((v) => !v)}
                      className="inline-flex items-center gap-1 text-[11px] text-emerald-300 hover:text-white"
                    >
                      {showSelfPin ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          Ocultar
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          Mostrar
                        </>
                      )}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field label="Nuevo PIN (4 dígitos)" htmlFor="self-new-pin">
                      <input
                        id="self-new-pin"
                        type={showSelfPin ? 'text' : 'password'}
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="Opcional"
                        value={selfNewPin}
                        onChange={(e) => {
                          setSelfNewPin(sanitizeDigits4(e.target.value));
                          setSelfFeedback(null);
                        }}
                        className={`${inputClassName} font-mono tracking-[0.35em]`}
                      />
                    </Field>
                    <Field label="Confirmar nuevo PIN" htmlFor="self-confirm-pin">
                      <input
                        id="self-confirm-pin"
                        type={showSelfPin ? 'text' : 'password'}
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="Repetir"
                        value={selfConfirmPin}
                        onChange={(e) => {
                          setSelfConfirmPin(sanitizeDigits4(e.target.value));
                          setSelfFeedback(null);
                        }}
                        className={`${inputClassName} font-mono tracking-[0.35em]`}
                      />
                    </Field>
                  </div>
                </div>
              )}

              {selfFeedback && (
                <div
                  role="status"
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                    selfFeedback.tone === 'ok'
                      ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-100'
                      : 'border-coral/45 bg-coral/10 text-coral'
                  }`}
                >
                  {selfFeedback.text}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-emerald-900/70 pt-4">
                {canCancel && onClose && (
                  <Button tone="quiet" onClick={onClose}>
                    Cerrar
                  </Button>
                )}
                <Button
                  tone="primary"
                  type="submit"
                  disabled={selfSaving}
                  className="min-h-10 w-full sm:w-auto"
                >
                  <Save className="h-4 w-4" />
                  {selfSaving ? 'Guardando...' : 'Guardar cambios de mi perfil'}
                </Button>
              </div>
            </form>
            </div>
          )}

          {/* PESTAÑA A — INICIAR SESIÓN */}
          {activeTab === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="brigadista-search-input"
                    className="text-xs font-semibold uppercase tracking-wider text-emerald-300/90"
                  >
                    Selecciona tu usuario registrado
                  </label>
                  <span className="font-mono text-[11px] text-emerald-300/70">
                    {approvedBrigadistas.length} aprobados
                  </span>
                </div>

                {/* Search Box */}
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400/70" />
                  <input
                    id="brigadista-search-input"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setLoginError(null);
                      setLoginPendingNotice(null);
                    }}
                    placeholder="Buscar por nombre o brigada (Tarrazú, Dota, León Cortés)..."
                    className={`${inputClassName} pl-9`}
                  />
                </div>

                {/* Registered Brigadistas Selector List (never shows PINs) */}
                <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-2xl border border-emerald-900/70 bg-[#05100c] p-2">
                  {filteredLoginUsers.length === 0 ? (
                    <p className="py-4 text-center text-xs text-emerald-200/70">
                      No encontramos ese nombre. Si eres nuevo, usa la pestaña “Crear nuevo usuario”.
                    </p>
                  ) : (
                    filteredLoginUsers.map((user) => {
                      const isSelected = selectedUserId === user.id;
                      const isPending =
                        user.estadoAprobacion === ESTADOS_APROBACION_CBLS.PENDIENTE;
                      return (
                        <button
                          key={user.id}
                          type="button"
                          onClick={() => {
                            setSelectedUserId(user.id);
                            setLoginError(null);
                            if (isPending) {
                              setLoginPendingNotice(
                                'Tu solicitud fue enviada. El Administrador debe verificar tu identidad y autorizar tu ingreso al grupo antes de registrar avistamientos o entrar al ranking.',
                              );
                            } else {
                              setLoginPendingNotice(null);
                            }
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                            isSelected
                              ? 'border-emerald-400/70 bg-emerald-500/18 text-white'
                              : 'border-transparent bg-[#091a14]/70 text-emerald-100/90 hover:border-emerald-800/80 hover:bg-[#0b1f18]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate text-sm font-semibold">
                                {user.nombre}
                              </span>
                              {user.rol === ROLES_CBLS.ADMIN && (
                                <span className="rounded-md border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                                  Admin
                                </span>
                              )}
                              {user.rol === ROLES_CBLS.COORDINADOR && (
                                <span className="rounded-md border border-cyan-400/40 bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-200">
                                  {user.brigada === COORDINADOR_GENERAL_LABEL
                                    ? COORDINADOR_GENERAL_LABEL
                                    : 'Coordinador'}
                                </span>
                              )}
                              {user.rol === ROLES_CBLS.DELEGADO_SECTOR && (
                                <span className="rounded-md border border-sky-400/40 bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sky-200">
                                  Delegado de Sector
                                </span>
                              )}
                              {user.rol === ROLES_CBLS.CURADOR && (
                                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/45 bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-200">
                                  <Microscope className="h-2.5 w-2.5" />
                                  Curador{user.especialidadCurador ? ` · ${user.especialidadCurador}` : ''}
                                </span>
                              )}
                              {user.rol === ROLES_CBLS.ALIADO && (
                                <span className="inline-flex items-center gap-1 rounded-md border border-teal-400/40 bg-teal-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-teal-200">
                                  <Sprout className="h-2.5 w-2.5" />
                                  {ALIADO_COMUNITARIO_LABEL}
                                </span>
                              )}
                              {isPending && (
                                <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                                  <Clock className="h-2.5 w-2.5" />
                                  Pendiente
                                </span>
                              )}
                            </div>
                            {user.brigada !== COORDINADOR_GENERAL_LABEL &&
                              user.brigada !== ALIADO_COMUNITARIO_LABEL && (
                                <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-emerald-300/80">
                                  <MapPin className="h-3 w-3 shrink-0 text-emerald-400/80" />
                                  {formatBrigadaLabel(user.brigada)}
                                </span>
                              )}
                          </div>

                          <div
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              isSelected
                                ? 'border-emerald-300 bg-emerald-400 text-[#071711]'
                                : 'border-emerald-800 bg-[#071711]'
                            }`}
                          >
                            {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* 4-digit PIN Input */}
              <Field
                label="PIN personal de 4 dígitos"
                hint="Solo números"
                htmlFor="login-pin-input"
              >
                <div className="relative">
                  <input
                    id="login-pin-input"
                    type={showLoginPin ? 'text' : 'password'}
                    inputMode="numeric"
                    pattern="\d{4}"
                    maxLength={4}
                    autoComplete="current-password"
                    placeholder="••••"
                    value={loginPin}
                    onChange={(e) => {
                      setLoginPin(sanitizeDigits4(e.target.value));
                      setLoginError(null);
                    }}
                    className={`${inputClassName} pr-20 font-mono text-base tracking-[0.4em]`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPin((v) => !v)}
                    aria-label={showLoginPin ? 'Ocultar PIN' : 'Mostrar PIN'}
                    className="absolute right-9 top-1/2 -translate-y-1/2 p-1 text-emerald-300/75 hover:text-white"
                  >
                    {showLoginPin ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                  <ShieldCheck className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400" />
                </div>
              </Field>

              {/* Forgot PIN Help Toggle */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowForgotPinHint((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300/85 underline decoration-emerald-500/40 underline-offset-4 hover:text-emerald-200"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  ¿Olvidaste tu PIN de 4 dígitos?
                </button>

                {showForgotPinHint && (
                  <div className="mt-2 rounded-xl border border-emerald-700/60 bg-[#0b1f18] p-3 text-xs leading-relaxed text-emerald-100/90">
                    Para recuperar tu PIN o pedir un restablecimiento de 4 dígitos, comunicate directamente con el{' '}
                    <strong className="text-white">Administrador (Jorge C)</strong>. Él puede consultar tu PIN registrado o asignarte uno nuevo desde el panel de gestión.
                  </div>
                )}
              </div>

              {loginPendingNotice && (
                <div
                  role="status"
                  className="space-y-3 rounded-2xl border border-amber-400/45 bg-amber-950/35 p-3.5 text-xs leading-relaxed text-amber-100"
                >
                  <div className="flex items-start gap-2.5">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                    <div className="space-y-2 flex-1">
                      <p>{loginPendingNotice}</p>
                      {selectedLoginUser &&
                        selectedLoginUser.estadoAprobacion ===
                          ESTADOS_APROBACION_CBLS.PENDIENTE &&
                        onUpdateProfile && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowPendingFix((v) => {
                                const next = !v;
                                if (next) {
                                  setPendingFixNombre(selectedLoginUser.nombre);
                                  setPendingFixBrigada(
                                    toCantonalBrigada(selectedLoginUser.brigada),
                                  );
                                  setPendingFixPin(loginPin);
                                  setPendingFixFeedback(null);
                                }
                                return next;
                              });
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-100 transition hover:bg-emerald-500/25"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            {showPendingFix
                              ? 'Ocultar corrección'
                              : '¿Te equivocaste de brigada o nombre? Corregir mi solicitud'}
                          </button>
                        )}
                    </div>
                  </div>

                  {showPendingFix &&
                    selectedLoginUser &&
                    selectedLoginUser.estadoAprobacion ===
                      ESTADOS_APROBACION_CBLS.PENDIENTE && (
                      <div className="space-y-2.5 rounded-xl border border-emerald-700/60 bg-[#071711] p-3 text-emerald-100">
                        <p className="text-[11px] text-emerald-200/85">
                          Confirmá el PIN de 4 dígitos con el que te registraste para corregir tu brigada o nombre antes de la aprobación:
                        </p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={4}
                            placeholder="Tu PIN actual (4 dígitos)"
                            value={pendingFixPin}
                            onChange={(e) => {
                              setPendingFixPin(sanitizeDigits4(e.target.value));
                              setPendingFixFeedback(null);
                            }}
                            className={`${inputClassName} font-mono text-xs tracking-[0.3em]`}
                          />
                          <input
                            type="text"
                            maxLength={80}
                            placeholder="Tu nombre o alias"
                            value={pendingFixNombre}
                            onChange={(e) => {
                              setPendingFixNombre(e.target.value);
                              setPendingFixFeedback(null);
                            }}
                            className={`${inputClassName} text-xs`}
                          />
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {BRIGADAS_CBLS.map((b) => {
                            const active = pendingFixBrigada === b;
                            return (
                              <button
                                key={b}
                                type="button"
                                onClick={() => setPendingFixBrigada(b)}
                                className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                                  active
                                    ? 'border-emerald-400 bg-emerald-500/25 text-white'
                                    : 'border-emerald-900/80 bg-[#091a14] text-emerald-200/80 hover:border-emerald-600/60'
                                }`}
                              >
                                {b}
                              </button>
                            );
                          })}
                        </div>
                        {pendingFixFeedback && (
                          <p
                            className={`text-[11px] font-medium ${
                              pendingFixFeedback.tone === 'ok'
                                ? 'text-emerald-300'
                                : 'text-coral'
                            }`}
                          >
                            {pendingFixFeedback.text}
                          </p>
                        )}
                        <div className="flex justify-end">
                          <Button
                            tone="primary"
                            disabled={pendingFixSaving}
                            onClick={() => void handlePendingQuickFix()}
                            className="min-h-8 text-xs"
                          >
                            <Save className="h-3.5 w-3.5" />
                            {pendingFixSaving ? 'Guardando...' : 'Guardar corrección'}
                          </Button>
                        </div>
                      </div>
                    )}
                </div>
              )}

              {loginError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-coral/40 bg-coral/10 p-3 text-xs font-medium text-coral"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-emerald-900/70 pt-4">
                {canCancel && onClose && (
                  <Button tone="quiet" onClick={onClose}>
                    Cerrar
                  </Button>
                )}
                <Button
                  tone="primary"
                  type="submit"
                  disabled={
                    selectedLoginUser?.estadoAprobacion ===
                    ESTADOS_APROBACION_CBLS.PENDIENTE
                  }
                  className="min-h-10 w-full sm:w-auto"
                >
                  Entrar
                </Button>
              </div>
            </form>
          )}

          {/* PESTAÑA B — CREAR NUEVO USUARIO */}
          {activeTab === 'register' && (
            <form onSubmit={(e) => void handleRegisterSubmit(e)} className="space-y-4">
              {regSuccessProfile ? (
                regSuccessProfile.rol === ROLES_CBLS.ALIADO ? (
                  <div className="space-y-4 rounded-2xl border border-emerald-400/45 bg-[#0b1f18] p-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-emerald-400/45 bg-emerald-500/20 text-emerald-300">
                        <Sprout className="h-5 w-5" />
                      </div>
                      <div className="space-y-1.5">
                        <h3 className="text-sm font-bold text-white">
                          ¡Perfil de Aliado Comunitario activado!
                        </h3>
                        <p className="text-xs leading-relaxed text-emerald-100/90">
                          Ya podés registrar observaciones de ciencia ciudadana en el Corredor Biológico Los Santos. Tus aportes pasan a la bandeja de curaduría científica sin competir en el ranking oficial de brigadistas.
                        </p>
                        <p className="pt-1 font-mono text-[11px] text-emerald-300/85">
                          Perfil: {regSuccessProfile.nombre} · {ALIADO_COMUNITARIO_LABEL}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2 border-t border-emerald-900/70 pt-2">
                      <Button
                        tone="quiet"
                        onClick={() => {
                          setRegSuccessProfile(null);
                          setRegSuccessPin('');
                          setActiveTab('login');
                        }}
                      >
                        Ir a iniciar sesión
                      </Button>
                      {regSuccessPin && (
                        <Button
                          tone="primary"
                          onClick={() => {
                            const res = onLogin(regSuccessProfile.id, regSuccessPin);
                            setRegSuccessProfile(null);
                            setRegSuccessPin('');
                            if (res.ok && onClose) onClose();
                          }}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Entrar ahora
                        </Button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 rounded-2xl border border-amber-400/40 bg-[#0b1f18] p-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-amber-400/40 bg-amber-500/15 text-amber-300">
                        <Clock className="h-5 w-5" />
                      </div>
                      <div className="space-y-1.5">
                        <h3 className="text-sm font-bold text-white">
                          Solicitud enviada — Pendiente de aprobación
                        </h3>
                        <p className="text-xs leading-relaxed text-emerald-100/90">
                          Tu solicitud fue enviada. El Administrador o Coordinador debe verificar tu identidad y autorizar tu ingreso al grupo antes de registrar avistamientos o entrar al ranking.
                        </p>
                        <p className="pt-1 font-mono text-[11px] text-emerald-300/85">
                          Perfil: {regSuccessProfile.nombre} · {formatBrigadaLabel(regSuccessProfile.brigada)}
                        </p>
                      </div>
                    </div>
                    {onUpdateProfile && regSuccessPin && (
                      <div className="space-y-2 rounded-xl border border-emerald-800/70 bg-[#071711] p-3">
                        <p className="text-[11px] font-medium text-emerald-200/85">
                          ¿Elegiste otra brigada por error? Podés cambiarla ahora mismo:
                        </p>
                        <div className="grid grid-cols-3 gap-1.5">
                          {BRIGADAS_CBLS.map((b) => {
                            const active = regSuccessProfile.brigada === b;
                            return (
                              <button
                                key={b}
                                type="button"
                                disabled={regQuickFixingBrigada}
                                onClick={() => void handleRegSuccessChangeBrigada(b)}
                                className={`rounded-xl border px-2 py-1.5 text-xs font-semibold transition ${
                                  active
                                    ? 'border-emerald-400 bg-emerald-500/25 text-white'
                                    : 'border-emerald-900/80 bg-[#091a14] text-emerald-200/80 hover:border-emerald-600/60'
                                }`}
                              >
                                {b}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    <div className="flex justify-end gap-2 border-t border-emerald-900/70 pt-2">
                      <Button
                        tone="secondary"
                        onClick={() => {
                          setRegSuccessProfile(null);
                          setRegSuccessPin('');
                          setActiveTab('login');
                        }}
                      >
                        Volver a iniciar sesión
                      </Button>
                    </div>
                  </div>
                )
              ) : (
                <>
                  {/* Tipo de perfil: Brigadista CBLS vs Aliado Comunitario */}
                  <div className="space-y-2">
                    <span className="block text-xs font-semibold uppercase tracking-wider text-emerald-300/90">
                      Tipo de participación
                    </span>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRegTipoCuenta('brigadista');
                          setRegError(null);
                        }}
                        className={`flex flex-col items-start rounded-2xl border p-3 text-left transition ${
                          regTipoCuenta === 'brigadista'
                            ? 'border-emerald-400 bg-emerald-500/20 text-white shadow-sm'
                            : 'border-emerald-900/75 bg-[#091a14] text-emerald-100/85 hover:border-emerald-600/60 hover:bg-[#0b1f18]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-1">
                          <span className="inline-flex items-center gap-1.5 text-sm font-bold">
                            <Users className="h-4 w-4 text-emerald-300" />
                            Brigadista CBLS
                          </span>
                          {regTipoCuenta === 'brigadista' && (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
                          )}
                        </div>
                        <span className="mt-1 text-[11px] leading-snug text-emerald-200/75">
                          Integrante cantonal (Tarrazú, Dota o León Cortés). Requiere aprobación y suma en los 13 rangos.
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setRegTipoCuenta('aliado');
                          setRegError(null);
                        }}
                        className={`flex flex-col items-start rounded-2xl border p-3 text-left transition ${
                          regTipoCuenta === 'aliado'
                            ? 'border-teal-400 bg-teal-500/20 text-white shadow-sm'
                            : 'border-emerald-900/75 bg-[#091a14] text-emerald-100/85 hover:border-teal-500/50 hover:bg-[#0b1f18]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-1">
                          <span className="inline-flex items-center gap-1.5 text-sm font-bold">
                            <Sprout className="h-4 w-4 text-teal-300" />
                            Aliado Comunitario
                          </span>
                          {regTipoCuenta === 'aliado' && (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-300" />
                          )}
                        </div>
                        <span className="mt-1 text-[11px] leading-snug text-emerald-200/75">
                          Productor, estudiante o vecino. Acceso inmediato para aportar avistamientos sin entrar al ranking oficial.
                        </span>
                      </button>
                    </div>
                  </div>

                  <Field
                    label={
                      regTipoCuenta === 'aliado'
                        ? 'Nombre o finca / institución'
                        : 'Nombre o alias del brigadista'
                    }
                    hint="Mínimo 3 caracteres"
                    htmlFor="reg-nombre-input"
                  >
                    <input
                      id="reg-nombre-input"
                      type="text"
                      required
                      minLength={3}
                      maxLength={80}
                      placeholder={
                        regTipoCuenta === 'aliado'
                          ? 'Ej. Finca La Montaña / Ana Solís'
                          : 'Ej. María Mora / Carlos V'
                      }
                      value={regNombre}
                      onChange={(e) => {
                        setRegNombre(e.target.value);
                        setRegError(null);
                      }}
                      className={inputClassName}
                    />
                  </Field>

                  {/* Selector de Brigada (3 tarjetas — solo para Brigadista CBLS) */}
                  {regTipoCuenta === 'brigadista' && (
                    <div className="space-y-2">
                      <span className="block text-xs font-semibold uppercase tracking-wider text-emerald-300/90">
                        Selecciona tu Brigada Cantonal
                      </span>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {BRIGADAS_CBLS.map((brigada) => {
                          const active = regBrigada === brigada;
                          return (
                            <button
                              key={brigada}
                              type="button"
                              onClick={() => setRegBrigada(brigada)}
                              className={`flex flex-col items-start rounded-2xl border p-3 text-left transition ${
                                active
                                  ? 'border-emerald-400 bg-emerald-500/20 text-white shadow-sm'
                                  : 'border-emerald-900/75 bg-[#091a14] text-emerald-100/85 hover:border-emerald-600/60 hover:bg-[#0b1f18]'
                              }`}
                            >
                              <div className="flex w-full items-center justify-between gap-1">
                                <span className="text-sm font-bold">{brigada}</span>
                                {active && (
                                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
                                )}
                              </div>
                              <span className="mt-1 text-[11px] leading-snug text-emerald-200/75">
                                {BRIGADA_DESCRIPTIONS[brigada]}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* PIN + Confirm PIN */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field
                      label="PIN de 4 dígitos"
                      hint="0000 – 9999"
                      htmlFor="reg-pin-input"
                    >
                      <div className="relative">
                        <input
                          id="reg-pin-input"
                          type={showRegPin ? 'text' : 'password'}
                          inputMode="numeric"
                          pattern="\d{4}"
                          maxLength={4}
                          required
                          autoComplete="new-password"
                          placeholder="••••"
                          value={regPin}
                          onChange={(e) => {
                            setRegPin(sanitizeDigits4(e.target.value));
                            setRegError(null);
                          }}
                          className={`${inputClassName} pr-10 font-mono text-base tracking-[0.35em]`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegPin((v) => !v)}
                          aria-label={showRegPin ? 'Ocultar PIN' : 'Mostrar PIN'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-emerald-300/75 hover:text-white"
                        >
                          {showRegPin ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </Field>

                    <Field
                      label="Confirmar PIN"
                      hint="Repite los 4 dígitos"
                      htmlFor="reg-confirm-pin-input"
                    >
                      <input
                        id="reg-confirm-pin-input"
                        type={showRegPin ? 'text' : 'password'}
                        inputMode="numeric"
                        pattern="\d{4}"
                        maxLength={4}
                        required
                        autoComplete="new-password"
                        placeholder="••••"
                        value={regConfirmPin}
                        onChange={(e) => {
                          setRegConfirmPin(sanitizeDigits4(e.target.value));
                          setRegError(null);
                        }}
                        className={`${inputClassName} font-mono text-base tracking-[0.35em]`}
                      />
                    </Field>
                  </div>

                  {regError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-coral/40 bg-coral/10 p-3 text-xs font-medium text-coral"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{regError}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-emerald-900/70 pt-4">
                    {canCancel && onClose && (
                      <Button tone="quiet" onClick={onClose}>
                        Cerrar
                      </Button>
                    )}
                    <Button
                      tone="primary"
                      type="submit"
                      disabled={regSubmitting}
                      className="min-h-10 w-full sm:w-auto"
                    >
                      <UserPlus className="h-4 w-4" />
                      {regSubmitting
                        ? 'Registrando...'
                        : regTipoCuenta === 'aliado'
                          ? 'Crear perfil comunitario'
                          : 'Solicitar ingreso'}
                    </Button>
                  </div>
                </>
              )}
            </form>
          )}

          {/* PESTAÑA C — PANEL DE ADMINISTRACIÓN / COORDINACIÓN: SOLICITUDES Y BRIGADISTAS */}
          {activeTab === 'admin' && canViewManagementPanel && (
            <div data-seccion="aprobacion-usuarios" className="space-y-5">
              <div className="rounded-2xl border border-emerald-800/70 bg-[#091a14] px-3.5 py-2.5 text-xs text-emerald-200/85">
                {canManageRoles ? (
                  <span>
                    <strong className="text-amber-200">Modo Administrador:</strong> Tenés potestad total para editar cualquier perfil (nombre, brigada, rol, estado o PIN), aprobar solicitudes y designar <strong className="text-emerald-200">Curadores Taxonómicos</strong>.
                  </span>
                ) : (
                  <span>
                    <strong className="text-cyan-200">Modo Coordinador General:</strong> Podés aprobar solicitudes, editar perfiles de brigadistas/aliados, designar <strong className="text-emerald-200">Curadores Taxonómicos</strong> y apoyar con PINs. El rol de Coordinador y la cuenta Admin son exclusivos de Jorge C.
                  </span>
                )}
              </div>

              {/* Buscador rápido en el padrón */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400/70" />
                <input
                  type="text"
                  value={adminSearchQuery}
                  onChange={(e) => setAdminSearchQuery(e.target.value)}
                  placeholder="Filtrar brigadistas por nombre, brigada o especialidad..."
                  className={`${inputClassName} pl-9 text-xs`}
                />
              </div>

              {adminFeedback && (
                <div
                  role="status"
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                    adminFeedback.tone === 'ok'
                      ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-100'
                      : 'border-coral/45 bg-coral/10 text-coral'
                  }`}
                >
                  {adminFeedback.text}
                </div>
              )}

              {/* 1. Solicitudes pendientes */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-200">
                    <Clock className="h-4 w-4 text-amber-300" />
                    Solicitudes pendientes ({filteredAdminPending.length})
                  </h3>
                </div>

                {filteredAdminPending.length === 0 ? (
                  <div className="rounded-2xl border border-emerald-900/70 bg-[#091a14] p-4 text-center text-xs text-emerald-200/75">
                    No hay solicitudes pendientes de aprobación en este momento.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredAdminPending.map((user) => {
                      const isRevealed = Boolean(revealedPinIds[user.id]);
                      const busy = adminActionBusyId === user.id;
                      const isEditingProfile = editingProfileUserId === user.id;
                      return (
                        <div
                          key={user.id}
                          className="rounded-2xl border border-amber-400/35 bg-[#0b1f18] p-3.5 space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold text-white">
                                {user.nombre}
                              </p>
                              <p className="mt-0.5 text-xs text-emerald-300/85">
                                Brigada solicitada:{' '}
                                <strong className="text-emerald-100">{user.brigada}</strong>
                              </p>
                              {renderAdminOnlyConnectionStatus(user)}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {canActorEditUserProfile(user) && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => openAdminProfileEditor(user)}
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                                    isEditingProfile
                                      ? 'border-emerald-400 bg-emerald-500/20 text-white'
                                      : 'border-emerald-700/70 bg-[#071711] text-emerald-200 hover:border-emerald-400/60'
                                  }`}
                                >
                                  <Pencil className="h-3.5 w-3.5 text-emerald-400" />
                                  {isEditingProfile ? 'Cerrar' : 'Editar perfil'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => toggleRevealPin(user.id)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/70 bg-[#071711] px-2.5 py-1 font-mono text-xs text-emerald-200 hover:border-emerald-400/60"
                              >
                                {isRevealed ? (
                                  <>
                                    <EyeOff className="h-3.5 w-3.5 text-emerald-400" />
                                    PIN: {user.pin}
                                  </>
                                ) : (
                                  <>
                                    <Eye className="h-3.5 w-3.5 text-emerald-400" />
                                    Ver PIN (••••)
                                  </>
                                )}
                              </button>
                            </div>
                          </div>

                          {isEditingProfile && renderAdminProfileEditor(user)}

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <Button
                              tone="primary"
                              disabled={busy}
                              onClick={() =>
                                void handleAdminApproveReject(
                                  user.id,
                                  ESTADOS_APROBACION_CBLS.APROBADO,
                                )
                              }
                              className="min-h-9 flex-1 text-xs"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Aprobar ingreso
                            </Button>
                            <Button
                              tone="quiet"
                              disabled={busy}
                              onClick={() =>
                                void handleAdminApproveReject(
                                  user.id,
                                  ESTADOS_APROBACION_CBLS.RECHAZADO,
                                )
                              }
                              className="min-h-9 text-xs text-coral hover:text-coral"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Rechazar
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 2. Brigadistas aprobados + Editar perfil / Ver PIN */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
                    <Users className="h-4 w-4 text-emerald-400" />
                    Brigadistas aprobados ({filteredAdminApproved.length})
                  </h3>

                  {isAdminOnly && (
                    <div
                      title="Visible solo para Administrador"
                      className="flex flex-wrap items-center gap-2.5 rounded-xl border border-emerald-800/70 bg-[#05100c] px-2.5 py-1 text-[11px]"
                    >
                      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.85)]" />
                        {adminPresenceSummary.online} en línea
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-amber-200/85">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-400/80" />
                        {adminPresenceSummary.offline} desconectados
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-emerald-200/55">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/30" />
                        {adminPresenceSummary.never} sin ingreso
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  {filteredAdminApproved.map((user) => {
                    const isEditing = editingPinUserId === user.id;
                    const isEditingCurator = curatorPickerUserId === user.id;
                    const isEditingProfile = editingProfileUserId === user.id;
                    const isRevealed = Boolean(revealedPinIds[user.id]);
                    const busy = adminActionBusyId === user.id;
                    const isUserAdmin = user.rol === ROLES_CBLS.ADMIN || user.isAdmin;
                    const isUserCoordinator = user.rol === ROLES_CBLS.COORDINADOR;
                    const isUserCurator = user.rol === ROLES_CBLS.CURADOR;
                    const isUserAlly =
                      user.rol === ROLES_CBLS.ALIADO ||
                      user.brigada === ALIADO_COMUNITARIO_LABEL;
                    const canInspectOrEditPin =
                      canManageRoles || (!isUserAdmin && !isUserCoordinator);
                    const canDesignateAsCurator =
                      canAssignCurators &&
                      Boolean(onAssignCurator) &&
                      !isUserAdmin &&
                      !isUserCoordinator &&
                      !isUserAlly;

                    return (
                      <div
                        key={user.id}
                        className="rounded-2xl border border-emerald-900/75 bg-[#091a14] p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-bold text-white">
                                {user.nombre}
                              </span>
                              {isUserAdmin && (
                                <span className="rounded-md border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                                  Admin
                                </span>
                              )}
                              {isUserCoordinator && (
                                <span className="rounded-md border border-cyan-400/40 bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-200">
                                  {user.brigada === COORDINADOR_GENERAL_LABEL
                                    ? COORDINADOR_GENERAL_LABEL
                                    : 'Coordinador'}
                                </span>
                              )}
                              {isUserCurator && (
                                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/45 bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-200">
                                  <Microscope className="h-2.5 w-2.5" />
                                  Curador Taxonómico
                                  {user.especialidadCurador
                                    ? ` · ${user.especialidadCurador}`
                                    : ''}
                                </span>
                              )}
                              {isUserAlly && (
                                <span className="inline-flex items-center gap-1 rounded-md border border-teal-400/40 bg-teal-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-teal-200">
                                  <Sprout className="h-2.5 w-2.5" />
                                  {ALIADO_COMUNITARIO_LABEL}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-emerald-300/80">
                              {user.brigada === COORDINADOR_GENERAL_LABEL
                                ? user.aprobadoPor
                                  ? `Aprobado por ${user.aprobadoPor}`
                                  : COORDINADOR_GENERAL_LABEL
                                : isUserAlly
                                  ? 'Colaborador de ciencia ciudadana (fuera de ranking)'
                                  : `${formatBrigadaLabel(user.brigada)}${
                                      isUserCurator && user.designadoPor
                                        ? ` · Curador por ${user.designadoPor}`
                                        : user.aprobadoPor
                                          ? ` · Aprobado por ${user.aprobadoPor}`
                                          : ''
                                    }`}
                            </p>
                            {renderAdminOnlyConnectionStatus(user)}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {canActorEditUserProfile(user) && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => openAdminProfileEditor(user)}
                                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-medium transition disabled:opacity-50 ${
                                  isEditingProfile
                                    ? 'border-emerald-400 bg-emerald-500/25 text-white'
                                    : 'border-emerald-600/60 bg-[#0b1f18] text-emerald-100 hover:border-emerald-400/80 hover:text-white'
                                }`}
                              >
                                <Pencil className="h-3.5 w-3.5 text-emerald-400" />
                                {isEditingProfile ? 'Cerrar edición' : 'Editar perfil'}
                              </button>
                            )}

                            {canDesignateAsCurator && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  if (isEditingCurator) {
                                    setCuratorPickerUserId(null);
                                  } else {
                                    setCuratorPickerUserId(user.id);
                                    const currentSpec = user.especialidadCurador || 'General';
                                    const isPreset = (
                                      ESPECIALIDADES_CURADOR_CBLS as readonly string[]
                                    ).includes(currentSpec);
                                    setCuratorSpecialty(isPreset ? currentSpec : 'General');
                                    setCuratorCustomSpecialty(isPreset ? '' : currentSpec);
                                    setEditingPinUserId(null);
                                    setEditingProfileUserId(null);
                                    setAdminFeedback(null);
                                  }
                                }}
                                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-medium transition disabled:opacity-50 ${
                                  isUserCurator
                                    ? 'border-emerald-400/55 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
                                    : 'border-emerald-600/50 bg-[#0b1f18] text-emerald-200 hover:border-emerald-400/70 hover:text-white'
                                }`}
                              >
                                <Microscope className="h-3.5 w-3.5 text-emerald-300" />
                                {isUserCurator ? 'Gestionar Curador' : 'Designar Curador'}
                              </button>
                            )}

                            {canManageRoles && !isUserAdmin && !isUserAlly && onUpdateRole && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void handleAdminChangeRole(
                                    user.id,
                                    isUserCoordinator
                                      ? ROLES_CBLS.BRIGADISTA
                                      : ROLES_CBLS.COORDINADOR,
                                  )
                                }
                                title={
                                  isUserCoordinator
                                    ? 'Cambiar rol a Brigadista (solo Admin)'
                                    : 'Ascender a Coordinador (solo Admin)'
                                }
                                className="inline-flex items-center gap-1 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-medium text-cyan-200 transition hover:border-cyan-400/70 hover:bg-cyan-500/20 disabled:opacity-50"
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                                {isUserCoordinator ? 'Pasar a Brigadista' : 'Hacer Coordinador'}
                              </button>
                            )}

                            {canInspectOrEditPin ? (
                              <button
                                type="button"
                                onClick={() => {
                                  if (isEditing) {
                                    setEditingPinUserId(null);
                                    setNewAdminPin('');
                                  } else {
                                    setEditingPinUserId(user.id);
                                    setCuratorPickerUserId(null);
                                    setEditingProfileUserId(null);
                                    setConfirmDeleteUserId(null);
                                    setNewAdminPin('');
                                    setAdminFeedback(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-700/70 bg-[#0b1f18] px-2.5 py-1.5 text-xs font-medium text-emerald-200 transition hover:border-emerald-400/60 hover:text-white"
                              >
                                <KeyRound className="h-3.5 w-3.5 text-emerald-400" />
                                {isEditing ? 'Cerrar' : 'Ver / Cambiar PIN'}
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-900/70 bg-[#06130e] px-2.5 py-1 text-[11px] text-emerald-300/65">
                                <Shield className="h-3 w-3" />
                                Protegido · Solo Admin
                              </span>
                            )}

                            {onDeleteBrigadista &&
                              puedeEliminarUsuarioCBLS(currentSession, user) && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    setConfirmDeleteUserId((prev) =>
                                      prev === user.id ? null : user.id,
                                    );
                                    setEditingPinUserId(null);
                                    setCuratorPickerUserId(null);
                                    setEditingProfileUserId(null);
                                    setAdminFeedback(null);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-xl border border-coral/40 bg-coral/10 px-2.5 py-1.5 text-[11px] font-medium text-coral transition hover:border-coral/70 hover:bg-coral/20 disabled:opacity-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Eliminar
                                </button>
                              )}
                          </div>
                        </div>

                        {/* Inline Delete Confirmation */}
                        {confirmDeleteUserId === user.id &&
                          onDeleteBrigadista &&
                          puedeEliminarUsuarioCBLS(currentSession, user) && (
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-coral/45 bg-coral/10 px-3 py-2.5 text-xs text-emerald-50">
                              <span>
                                ¿Eliminar a <strong className="text-white">{user.nombre}</strong> del equipo y del ranking? Sus avistamientos previos se conservarán.
                              </span>
                              <div className="flex items-center gap-1.5">
                                <Button
                                  tone="quiet"
                                  disabled={busy}
                                  onClick={() => setConfirmDeleteUserId(null)}
                                  className="min-h-8 text-xs"
                                >
                                  Cancelar
                                </Button>
                                <Button
                                  tone="coral"
                                  disabled={busy}
                                  onClick={() => void handleAdminDeleteUser(user)}
                                  className="min-h-8 text-xs"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  {busy ? 'Eliminando...' : 'Confirmar'}
                                </Button>
                              </div>
                            </div>
                          )}

                        {/* Inline Full Profile Editor (Admin / Coordinator) */}
                        {isEditingProfile &&
                          canActorEditUserProfile(user) &&
                          renderAdminProfileEditor(user)}

                        {/* Inline Curator Designation & Specialty Panel */}
                        {isEditingCurator && canDesignateAsCurator && (
                          <div className="mt-3 space-y-2.5 border-t border-emerald-800/70 pt-3">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                              Designación de Curador Taxonómico (especialidad opcional)
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {ESPECIALIDADES_CURADOR_CBLS.map((spec) => {
                                const active =
                                  !curatorCustomSpecialty.trim() &&
                                  curatorSpecialty === spec;
                                return (
                                  <button
                                    key={spec}
                                    type="button"
                                    onClick={() => {
                                      setCuratorSpecialty(spec);
                                      setCuratorCustomSpecialty('');
                                    }}
                                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                                      active
                                        ? 'border-emerald-400 bg-emerald-500/25 text-white'
                                        : 'border-emerald-900/80 bg-[#05100c] text-emerald-200/80 hover:border-emerald-600/60'
                                    }`}
                                  >
                                    {spec}
                                  </button>
                                );
                              })}
                            </div>
                            <input
                              type="text"
                              maxLength={60}
                              placeholder="O escribe otra especialidad (ej. Orquídeas, Felinos, Quirópteros)..."
                              value={curatorCustomSpecialty}
                              onChange={(e) => setCuratorCustomSpecialty(e.target.value)}
                              className={`${inputClassName} text-xs`}
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              {isUserCurator ? (
                                <Button
                                  tone="quiet"
                                  disabled={busy}
                                  onClick={() =>
                                    void handleAdminAssignCurator(user.id, false)
                                  }
                                  className="min-h-9 text-xs text-coral hover:text-coral"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  Revocar rol Curador
                                </Button>
                              ) : (
                                <span className="text-[11px] text-emerald-200/70">
                                  Podrá validar avistamientos, pero no editar el catálogo ni roles.
                                </span>
                              )}

                              <div className="flex items-center gap-2">
                                <Button
                                  tone="quiet"
                                  onClick={() => setCuratorPickerUserId(null)}
                                  className="min-h-9 text-xs"
                                >
                                  Cancelar
                                </Button>
                                <Button
                                  tone="primary"
                                  disabled={busy}
                                  onClick={() =>
                                    void handleAdminAssignCurator(
                                      user.id,
                                      true,
                                      curatorCustomSpecialty.trim() || curatorSpecialty,
                                    )
                                  }
                                  className="min-h-9 text-xs"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  {isUserCurator ? 'Actualizar especialidad' : 'Confirmar Curador'}
                                </Button>
                              </div>
                            </div>
                          </div>
                        )}

                        {isEditing && canInspectOrEditPin && (
                          <div className="mt-3 space-y-2.5 border-t border-emerald-900/70 pt-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-900/70 bg-[#05100c] px-3 py-2 text-xs">
                              <span className="text-emerald-200/80">
                                PIN actual registrado:
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold tracking-widest text-white">
                                  {isRevealed ? user.pin || 'Sin PIN' : '••••'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleRevealPin(user.id)}
                                  className="rounded-md border border-emerald-800/80 px-2 py-0.5 text-[11px] text-emerald-300 hover:border-emerald-400/60 hover:text-white"
                                >
                                  {isRevealed ? 'Ocultar' : 'Ver PIN'}
                                </button>
                              </div>
                            </div>

                            {!isUserAdmin && (
                              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  maxLength={4}
                                  placeholder="Nuevo PIN (4 dígitos)"
                                  value={newAdminPin}
                                  onChange={(e) =>
                                    setNewAdminPin(sanitizeDigits4(e.target.value))
                                  }
                                  className={`${inputClassName} flex-1 font-mono tracking-[0.3em]`}
                                />
                                <Button
                                  tone="secondary"
                                  disabled={busy || !isValidPin4(newAdminPin)}
                                  onClick={() => void handleAdminSavePin(user.id)}
                                  className="min-h-10 text-xs"
                                >
                                  Guardar nuevo PIN
                                </Button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3. Solicitudes rechazadas (opcional si existen) */}
              {filteredAdminRejected.length > 0 && (
                <div className="space-y-2 border-t border-emerald-900/70 pt-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300/70">
                    Solicitudes rechazadas ({filteredAdminRejected.length})
                  </h3>
                  <div className="space-y-2">
                    {filteredAdminRejected.map((user) => {
                      const isEditingProfile = editingProfileUserId === user.id;
                      return (
                        <div
                          key={user.id}
                          className="rounded-xl border border-emerald-900/60 bg-[#06130e] px-3 py-2 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div>
                                <span className="font-semibold text-emerald-100/80">
                                  {user.nombre}
                                </span>
                                <span className="ml-2 text-emerald-300/65">
                                  {formatBrigadaLabel(user.brigada)}
                                </span>
                              </div>
                              {renderAdminOnlyConnectionStatus(user)}
                            </div>
                            <div className="flex items-center gap-1.5">
                              {canActorEditUserProfile(user) && (
                                <button
                                  type="button"
                                  disabled={adminActionBusyId === user.id}
                                  onClick={() => openAdminProfileEditor(user)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-700/60 bg-[#0b1f18] px-2.5 py-1 text-[11px] font-medium text-emerald-200 hover:border-emerald-400/70"
                                >
                                  <Pencil className="h-3 w-3" />
                                  {isEditingProfile ? 'Cerrar' : 'Editar'}
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={adminActionBusyId === user.id}
                                onClick={() =>
                                  void handleAdminApproveReject(
                                    user.id,
                                    ESTADOS_APROBACION_CBLS.APROBADO,
                                  )
                                }
                                className="rounded-lg border border-emerald-600/50 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/25"
                              >
                                Reautorizar ingreso
                              </button>
                              {onDeleteBrigadista &&
                                puedeEliminarUsuarioCBLS(currentSession, user) && (
                                  <button
                                    type="button"
                                    disabled={adminActionBusyId === user.id}
                                    onClick={() => void handleAdminDeleteUser(user)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-coral/40 bg-coral/10 px-2 py-1 text-[11px] font-medium text-coral hover:bg-coral/20"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                    Eliminar
                                  </button>
                                )}
                            </div>
                          </div>
                          {isEditingProfile &&
                            canActorEditUserProfile(user) &&
                            renderAdminProfileEditor(user)}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
