import React, { useEffect, useMemo, useState } from 'react';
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
  Search,
  Shield,
  ShieldCheck,
  Sprout,
  UserCheck,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type {
  BrigadaCanton,
  BrigadistaProfile,
  EstadoAprobacionBrigadista,
  UserSession,
} from '../types/cbls';
import {
  ALIADO_COMUNITARIO_LABEL,
  aplicarPermisosEnInterfazCBLS,
  BRIGADAS_CBLS,
  COORDINADOR_GENERAL_LABEL,
  ESPECIALIDADES_CURADOR_CBLS,
  ESTADOS_APROBACION_CBLS,
  formatBrigadaLabel,
  isGenericPlaceholderBrigadista,
  isValidPin4,
  normalizeBrigadistaKey,
  obtenerPermisosUsuarioCBLS,
  ROLES_CBLS,
} from '../utils/brigadistas';
import { Button, Field, inputClassName } from './ui';

type ModalTab = 'login' | 'register' | 'admin';

interface UserSessionModalProps {
  open: boolean;
  currentSession: UserSession | null;
  brigadistas: BrigadistaProfile[];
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
  onLogin,
  onRegister,
  onApproveOrReject,
  onResetPin,
  onUpdateRole,
  onAssignCurator,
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

  const [activeTab, setActiveTab] = useState<ModalTab>('login');

  // Tab A — Login state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [loginPin, setLoginPin] = useState('');
  const [showLoginPin, setShowLoginPin] = useState(false);
  const [showForgotPinHint, setShowForgotPinHint] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginPendingNotice, setLoginPendingNotice] = useState<string | null>(null);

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

  // Tab C — Admin panel state
  const [revealedPinIds, setRevealedPinIds] = useState<Record<string, boolean>>({});
  const [editingPinUserId, setEditingPinUserId] = useState<string | null>(null);
  const [newAdminPin, setNewAdminPin] = useState('');
  const [curatorPickerUserId, setCuratorPickerUserId] = useState<string | null>(null);
  const [curatorSpecialty, setCuratorSpecialty] = useState<string>('General');
  const [curatorCustomSpecialty, setCuratorCustomSpecialty] = useState<string>('');
  const [adminActionBusyId, setAdminActionBusyId] = useState<string | null>(null);
  const [adminFeedback, setAdminFeedback] = useState<{
    tone: 'ok' | 'error';
    text: string;
  } | null>(null);

  // Visible named brigadistas (hide generic legacy placeholders from selector & admin list)
  const namedBrigadistas = useMemo(
    () =>
      brigadistas.filter((u) => !isGenericPlaceholderBrigadista(u.nombre)),
    [brigadistas],
  );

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

  useEffect(() => {
    if (!open) return;
    setActiveTab('login');
    setSearchQuery('');
    setLoginPin('');
    setShowLoginPin(false);
    setShowForgotPinHint(false);
    setLoginError(null);
    setLoginPendingNotice(null);

    // Pre-select current user if active
    const currentMatch = currentSession
      ? namedBrigadistas.find(
          (u) =>
            (currentSession.userId && u.id === currentSession.userId) ||
            normalizeBrigadistaKey(u.nombre) ===
              normalizeBrigadistaKey(currentSession.observerName),
        )
      : null;
    setSelectedUserId(currentMatch?.id || approvedBrigadistas[0]?.id || '');

    setRegTipoCuenta('brigadista');
    setRegNombre('');
    setRegBrigada('Tarrazú');
    setRegPin('');
    setRegConfirmPin('');
    setShowRegPin(false);
    setRegError(null);
    setRegSuccessProfile(null);
    setRegSuccessPin('');

    setRevealedPinIds({});
    setEditingPinUserId(null);
    setNewAdminPin('');
    setCuratorPickerUserId(null);
    setCuratorSpecialty('General');
    setCuratorCustomSpecialty('');
    setAdminFeedback(null);
  }, [open, currentSession, namedBrigadistas, approvedBrigadistas]);

  useEffect(() => {
    if (!open) return;
    aplicarPermisosEnInterfazCBLS(currentSession);
  }, [open, activeTab, currentSession, brigadistas]);

  if (!open) return null;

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
        <div className="flex shrink-0 gap-1.5 border-b border-emerald-900/70 bg-[#081913] px-4 py-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('login')}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              activeTab === 'login'
                ? 'border border-emerald-400/50 bg-emerald-500/20 text-white'
                : 'border border-transparent text-emerald-200/75 hover:bg-[#0b1f18] hover:text-white'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5 shrink-0" />
            <span>Iniciar sesión</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('register')}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              activeTab === 'register'
                ? 'border border-emerald-400/50 bg-emerald-500/20 text-white'
                : 'border border-transparent text-emerald-200/75 hover:bg-[#0b1f18] hover:text-white'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5 shrink-0" />
            <span>Crear nuevo usuario</span>
          </button>

          {canViewManagementPanel && (
            <button
              type="button"
              data-seccion="aprobacion-usuarios"
              onClick={() => setActiveTab('admin')}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                activeTab === 'admin'
                  ? 'border border-amber-400/50 bg-amber-500/20 text-amber-100'
                  : 'border border-transparent text-amber-200/80 hover:bg-[#0b1f18] hover:text-amber-100'
              }`}
            >
              <Shield className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Solicitudes y Brigadistas</span>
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
                  className="flex items-start gap-2.5 rounded-xl border border-amber-400/45 bg-amber-950/35 p-3 text-xs leading-relaxed text-amber-100"
                >
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <span>{loginPendingNotice}</span>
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
                    <strong className="text-amber-200">Modo Administrador:</strong> Puedes aprobar solicitudes, designar o revocar <strong className="text-emerald-200">Curadores Taxonómicos</strong>, gestionar roles (Coordinador / Brigadista) y consultar o restablecer PINs.
                  </span>
                ) : (
                  <span>
                    <strong className="text-cyan-200">Modo Coordinador General:</strong> Puedes aprobar o rechazar solicitudes de nuevos brigadistas, designar o revocar <strong className="text-emerald-200">Curadores Taxonómicos</strong> y apoyar con PINs. El rol de Coordinador y la cuenta Admin son exclusivos de Jorge C.
                  </span>
                )}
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
                    Solicitudes pendientes ({pendingBrigadistas.length})
                  </h3>
                </div>

                {pendingBrigadistas.length === 0 ? (
                  <div className="rounded-2xl border border-emerald-900/70 bg-[#091a14] p-4 text-center text-xs text-emerald-200/75">
                    No hay solicitudes pendientes de aprobación en este momento.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {pendingBrigadistas.map((user) => {
                      const isRevealed = Boolean(revealedPinIds[user.id]);
                      const busy = adminActionBusyId === user.id;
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
                            </div>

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

              {/* 2. Brigadistas aprobados + Ver / Cambiar PIN */}
              <div className="space-y-2.5">
                <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
                  <Users className="h-4 w-4 text-emerald-400" />
                  Brigadistas aprobados ({approvedBrigadistas.length})
                </h3>

                <div className="space-y-2">
                  {approvedBrigadistas.map((user) => {
                    const isEditing = editingPinUserId === user.id;
                    const isEditingCurator = curatorPickerUserId === user.id;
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
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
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
                          </div>
                        </div>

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
              {rejectedBrigadistas.length > 0 && (
                <div className="space-y-2 border-t border-emerald-900/70 pt-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300/70">
                    Solicitudes rechazadas ({rejectedBrigadistas.length})
                  </h3>
                  <div className="space-y-2">
                    {rejectedBrigadistas.map((user) => (
                      <div
                        key={user.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-900/60 bg-[#06130e] px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-emerald-100/80">
                            {user.nombre}
                          </span>
                          <span className="ml-2 text-emerald-300/65">
                            {formatBrigadaLabel(user.brigada)}
                          </span>
                        </div>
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
                      </div>
                    ))}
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
