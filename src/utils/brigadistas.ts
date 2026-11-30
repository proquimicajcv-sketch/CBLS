import type {
  BrigadaAsignacion,
  BrigadaCanton,
  BrigadistaProfile,
  EstadoAprobacionBrigadista,
  RolBrigadista,
  UserSession,
} from '../types/cbls';
import { ASSIGNED_USER_CODES, isPersonalAdminCode } from './ecology';

// =========================================================================
// ROLES, JERARQUÍA Y PERMISOS — BITÁCORA CBLS (ADMIN / COORDINADOR / BRIGADISTA)
// =========================================================================

export const ROLES_CBLS = {
  ADMIN: 'admin',
  COORDINADOR: 'coordinador',
  BRIGADISTA: 'brigadista',
} as const satisfies Record<string, RolBrigadista>;

export interface PermisosRolCBLS {
  nivelJerarquia: number;
  etiquetaRol: string;
  puedeAprobarUsuarios: boolean;
  puedeGestionarRoles: boolean;
  puedeAgregarEspecies: boolean;
  puedeEditarEspecies: boolean;
  puedeBorrarEspecies: boolean;
  puedeVerPanelAdmin: boolean;
}

export interface PermisosUsuarioCBLS extends PermisosRolCBLS {
  rol: RolBrigadista;
}

export type AccionPermisoCBLS =
  | 'aprobar_usuario'
  | 'agregar_especie'
  | 'editar_especie'
  | 'borrar_especie'
  | 'gestionar_roles';

export const PERMISOS_POR_ROL: Record<RolBrigadista, PermisosRolCBLS> = {
  [ROLES_CBLS.ADMIN]: {
    nivelJerarquia: 100,
    etiquetaRol: 'Administrador',
    puedeAprobarUsuarios: true,
    puedeGestionarRoles: true,
    puedeAgregarEspecies: true,
    puedeEditarEspecies: true,
    puedeBorrarEspecies: true,
    puedeVerPanelAdmin: true,
  },
  [ROLES_CBLS.COORDINADOR]: {
    nivelJerarquia: 50,
    etiquetaRol: 'Coordinador General',
    puedeAprobarUsuarios: true,
    puedeGestionarRoles: false, // Solo el Admin está por encima del Coordinador
    puedeAgregarEspecies: true,
    puedeEditarEspecies: true,
    puedeBorrarEspecies: true,
    puedeVerPanelAdmin: true,
  },
  [ROLES_CBLS.BRIGADISTA]: {
    nivelJerarquia: 10,
    etiquetaRol: 'Brigadista',
    puedeAprobarUsuarios: false,
    puedeGestionarRoles: false,
    puedeAgregarEspecies: false, // Solo Admin y Coordinador pueden agregar especies
    puedeEditarEspecies: false,
    puedeBorrarEspecies: false,
    puedeVerPanelAdmin: false,
  },
};

// =========================================================================
// GESTIÓN DE USUARIOS, BRIGADAS (TARRAZÚ / DOTA / LEÓN CORTÉS) Y PIN 4 DÍGITOS
// =========================================================================

export const BRIGADAS_CBLS: readonly BrigadaCanton[] = [
  'Tarrazú',
  'Dota',
  'León Cortés',
] as const;

export const COORDINADOR_GENERAL_LABEL = 'Coordinador General' as const;

export const ESTADOS_APROBACION_CBLS = {
  APROBADO: 'aprobado',
  PENDIENTE: 'pendiente',
  RECHAZADO: 'rechazado',
} as const satisfies Record<string, EstadoAprobacionBrigadista>;

export const PIN_REGEX = /^\d{4}$/;

const ERIKS_DEFAULT_PIN = '7725';
const ERIKS_DEFAULT_ID = 'usr_eriks_coord';

const GENERIC_PLACEHOLDER_NAMES = new Set([
  'brigadista 1',
  'brigadista 2',
  'brigadista 3',
  'brigadista 4',
  'brigadista 5',
]);

export function normalizeBrigadistaKey(name: string): string {
  return String(name || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function isGenericPlaceholderBrigadista(name: string): boolean {
  return GENERIC_PLACEHOLDER_NAMES.has(normalizeBrigadistaKey(name));
}

export function isValidBrigada(value: unknown): value is BrigadaCanton {
  return (
    typeof value === 'string' &&
    (BRIGADAS_CBLS as readonly string[]).includes(value)
  );
}

export function isValidBrigadaAsignacion(
  value: unknown,
): value is BrigadaAsignacion {
  return value === COORDINADOR_GENERAL_LABEL || isValidBrigada(value);
}

export function formatBrigadaLabel(
  brigada?: BrigadaAsignacion | string | null,
): string {
  if (brigada === COORDINADOR_GENERAL_LABEL) {
    return COORDINADOR_GENERAL_LABEL;
  }
  if (isValidBrigada(brigada)) {
    return `Brigada ${brigada}`;
  }
  return 'Brigada Tarrazú';
}

export function isValidPin4(pin: string): boolean {
  return PIN_REGEX.test(String(pin || '').trim());
}

export function normalizeRolCBLS(
  rawRol?: unknown,
  nombre?: string | null,
  isAdminFlag?: boolean,
): RolBrigadista {
  const cleanName = normalizeBrigadistaKey(nombre || '');
  const cleanRol = String(rawRol || '').trim().toLowerCase();

  if (cleanName === 'jorge c' || cleanRol === ROLES_CBLS.ADMIN || Boolean(isAdminFlag)) {
    return ROLES_CBLS.ADMIN;
  }
  if (cleanName === 'eriks' || cleanRol === ROLES_CBLS.COORDINADOR) {
    return ROLES_CBLS.COORDINADOR;
  }
  return ROLES_CBLS.BRIGADISTA;
}

/**
 * Construye el ID determinístico para usuarios de la base inicial
 * preservando compatibilidad exacta entre dispositivos.
 */
function buildBaseUserId(nombre: string): string {
  const slug = String(nombre || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `base_${slug || 'brigadista'}`;
}

/**
 * Normaliza un usuario para garantizar que los usuarios previos queden aprobados
 * con brigada "Tarrazú" si no tenían brigada, y los nuevos queden pendientes.
 */
export function normalizarUsuarioBrigadaCBLS(
  usuario: Partial<BrigadistaProfile> & { codigo?: string | null; rol?: string },
  esUsuarioNuevo = false,
): BrigadistaProfile {
  const estadoPorDefecto: EstadoAprobacionBrigadista = esUsuarioNuevo
    ? ESTADOS_APROBACION_CBLS.PENDIENTE
    : ESTADOS_APROBACION_CBLS.APROBADO;

  const nombre = String(usuario.nombre || 'Brigadista CBLS').trim();
  const resolvedPin = String(usuario.pin ?? usuario.codigo ?? '').trim();
  const rol = esUsuarioNuevo
    ? ROLES_CBLS.BRIGADISTA
    : normalizeRolCBLS(usuario.rol, nombre, usuario.isAdmin);
  const isAdmin = rol === ROLES_CBLS.ADMIN;

  const estadoAprobacion: EstadoAprobacionBrigadista =
    usuario.estadoAprobacion === ESTADOS_APROBACION_CBLS.APROBADO ||
    usuario.estadoAprobacion === ESTADOS_APROBACION_CBLS.PENDIENTE ||
    usuario.estadoAprobacion === ESTADOS_APROBACION_CBLS.RECHAZADO
      ? usuario.estadoAprobacion
      : estadoPorDefecto;

  const nowIso = new Date().toISOString();

  const isErikS = normalizeBrigadistaKey(nombre) === 'eriks';
  const resolvedBrigada: BrigadaAsignacion = isErikS
    ? COORDINADOR_GENERAL_LABEL
    : isValidBrigadaAsignacion(usuario.brigada)
      ? usuario.brigada
      : 'Tarrazú';

  return {
    id:
      typeof usuario.id === 'string' && usuario.id.trim()
        ? usuario.id.trim()
        : isErikS
          ? ERIKS_DEFAULT_ID
          : buildBaseUserId(nombre),
    nombre,
    brigada: resolvedBrigada,
    pin: resolvedPin,
    rol,
    isAdmin,
    estadoAprobacion:
      isAdmin || rol === ROLES_CBLS.COORDINADOR
        ? ESTADOS_APROBACION_CBLS.APROBADO
        : estadoAprobacion,
    aprobadoPor:
      usuario.aprobadoPor !== undefined
        ? usuario.aprobadoPor
        : estadoAprobacion === ESTADOS_APROBACION_CBLS.APROBADO || isAdmin
          ? 'Sistema / Base inicial'
          : null,
    creadoEn: usuario.creadoEn || nowIso,
    actualizadoEn: usuario.actualizadoEn || nowIso,
    esBaseInicial: Boolean(usuario.esBaseInicial),
  };
}

/**
 * Migración segura: asigna "Tarrazú" a cualquier usuario existente sin brigada,
 * sin tocar su nombre, PIN/código previo, rol ni avistamientos.
 */
export function migrarUsuariosExistentesATarrazu(
  listaUsuarios: Array<
    string | (Partial<BrigadistaProfile> & { codigo?: string | null; rol?: string })
  > = [],
): BrigadistaProfile[] {
  return listaUsuarios.map((usuario) => {
    if (typeof usuario === 'string') {
      return normalizarUsuarioBrigadaCBLS(
        {
          id: buildBaseUserId(usuario),
          nombre: usuario,
          brigada: 'Tarrazú',
          pin: '',
          rol: ROLES_CBLS.BRIGADISTA,
          isAdmin: false,
          estadoAprobacion: ESTADOS_APROBACION_CBLS.APROBADO,
        },
        false,
      );
    }
    return normalizarUsuarioBrigadaCBLS(usuario, false);
  });
}

/**
 * Asegura que el usuario ErikS exista como Coordinador con PIN 7725
 * y que los usuarios previos conserven su integridad sin sobrescribir cambios manuales.
 */
export function inicializarUsuariosConCoordinadorCBLS(
  listaUsuarios: Array<
    string | (Partial<BrigadistaProfile> & { codigo?: string | null; rol?: string })
  > = [],
): BrigadistaProfile[] {
  const normalizados = migrarUsuariosExistentesATarrazu(listaUsuarios);
  const baselineIso = '2026-01-01T00:00:00.000Z';

  const idxErik = normalizados.findIndex(
    (u) => normalizeBrigadistaKey(u.nombre) === 'eriks',
  );

  const existingErik = idxErik !== -1 ? normalizados[idxErik] : null;
  const resolvedErikPin =
    existingErik && isValidPin4(existingErik.pin)
      ? existingErik.pin
      : ERIKS_DEFAULT_PIN;

  const perfilErikS: BrigadistaProfile = {
    id: existingErik?.id || ERIKS_DEFAULT_ID,
    nombre: 'ErikS',
    brigada: COORDINADOR_GENERAL_LABEL,
    rol: ROLES_CBLS.COORDINADOR,
    isAdmin: false,
    pin: resolvedErikPin,
    estadoAprobacion: ESTADOS_APROBACION_CBLS.APROBADO,
    aprobadoPor: existingErik?.aprobadoPor || 'Jorge C (Admin)',
    creadoEn: existingErik?.creadoEn || baselineIso,
    actualizadoEn: existingErik?.actualizadoEn || baselineIso,
    esBaseInicial: true,
  };

  if (idxErik !== -1) {
    normalizados[idxErik] = {
      ...normalizados[idxErik],
      ...perfilErikS,
    };
  } else {
    normalizados.push(perfilErikS);
  }

  return normalizados;
}

/**
 * Base inicial de brigadistas preexistentes (Jorge C Admin, ErikS Coordinador,
 * Keylor A, CaroQM, Diego CM, Paula P, Mario M, Nelson A, etc.).
 * Todos reciben silenciosamente brigada: "Tarrazú" y estadoAprobacion: "aprobado".
 */
export function getInitialBaseBrigadistas(): BrigadistaProfile[] {
  const baselineIso = '2026-01-01T00:00:00.000Z';
  const baseEntries: BrigadistaProfile[] = Object.values(ASSIGNED_USER_CODES).map(
    (entry) => ({
      id: buildBaseUserId(entry.assignedName),
      nombre: entry.assignedName,
      brigada: 'Tarrazú',
      pin: entry.code,
      rol: entry.isAdmin ? ROLES_CBLS.ADMIN : ROLES_CBLS.BRIGADISTA,
      isAdmin: entry.isAdmin,
      estadoAprobacion: ESTADOS_APROBACION_CBLS.APROBADO,
      aprobadoPor: 'Sistema / Base inicial',
      creadoEn: baselineIso,
      actualizadoEn: baselineIso,
      esBaseInicial: true,
    }),
  );

  return inicializarUsuariosConCoordinadorCBLS(baseEntries);
}

/**
 * Combina la lista de usuarios persistidos (Firestore / IndexedDB) con la base inicial,
 * asegurando que ningún usuario preexistente (Jorge C, ErikS, Keylor A, CaroQM, etc.)
 * se pierda y que los cambios realizados por el Admin prevalezcan.
 */
export function mergeBrigadistasWithBase(
  storedUsers: BrigadistaProfile[],
): BrigadistaProfile[] {
  const baseUsers = getInitialBaseBrigadistas();
  const byKey = new Map<string, BrigadistaProfile>();

  for (const base of baseUsers) {
    byKey.set(normalizeBrigadistaKey(base.nombre), base);
  }

  for (const raw of migrarUsuariosExistentesATarrazu(storedUsers)) {
    const key = normalizeBrigadistaKey(raw.nombre);
    const existingBase = byKey.get(key);
    if (existingBase) {
      const resolvedRol: RolBrigadista = existingBase.isAdmin
        ? ROLES_CBLS.ADMIN
        : key === 'eriks'
          ? ROLES_CBLS.COORDINADOR
          : normalizeRolCBLS(raw.rol, raw.nombre, raw.isAdmin);
      byKey.set(key, {
        ...existingBase,
        ...raw,
        id: existingBase.id,
        brigada: key === 'eriks' ? COORDINADOR_GENERAL_LABEL : raw.brigada || existingBase.brigada,
        rol: resolvedRol,
        isAdmin: resolvedRol === ROLES_CBLS.ADMIN,
        estadoAprobacion:
          resolvedRol === ROLES_CBLS.ADMIN || key === 'eriks'
            ? ESTADOS_APROBACION_CBLS.APROBADO
            : raw.estadoAprobacion || ESTADOS_APROBACION_CBLS.APROBADO,
        pin: isValidPin4(raw.pin) ? raw.pin : existingBase.pin,
        esBaseInicial: true,
      });
    } else {
      byKey.set(key, raw);
    }
  }

  const withCoord = inicializarUsuariosConCoordinadorCBLS(Array.from(byKey.values()));

  return withCoord.sort((a, b) => {
    const rankA = PERMISOS_POR_ROL[a.rol]?.nivelJerarquia ?? 10;
    const rankB = PERMISOS_POR_ROL[b.rol]?.nivelJerarquia ?? 10;
    if (rankA !== rankB) return rankB - rankA;
    return a.nombre.localeCompare(b.nombre, 'es');
  });
}

type UsuarioPermisoInput =
  | (Partial<BrigadistaProfile> & { observerName?: string })
  | UserSession
  | null
  | undefined;

/**
 * Obtiene los permisos efectivos del usuario activo (acepta BrigadistaProfile o UserSession).
 */
export function obtenerPermisosUsuarioCBLS(
  usuario: UsuarioPermisoInput,
): PermisosUsuarioCBLS {
  if (!usuario) {
    return {
      rol: ROLES_CBLS.BRIGADISTA,
      ...PERMISOS_POR_ROL[ROLES_CBLS.BRIGADISTA],
    };
  }

  const nombre =
    'nombre' in usuario && typeof usuario.nombre === 'string'
      ? usuario.nombre
      : 'observerName' in usuario && typeof usuario.observerName === 'string'
        ? usuario.observerName
        : '';

  const rolEfectivo = normalizeRolCBLS(usuario.rol, nombre, usuario.isAdmin);

  // Si un usuario no aprobado intenta actuar, se degradan permisos a Brigadista sin privilegios
  if (
    usuario.estadoAprobacion &&
    usuario.estadoAprobacion !== ESTADOS_APROBACION_CBLS.APROBADO &&
    rolEfectivo !== ROLES_CBLS.ADMIN
  ) {
    return {
      rol: ROLES_CBLS.BRIGADISTA,
      ...PERMISOS_POR_ROL[ROLES_CBLS.BRIGADISTA],
    };
  }

  return {
    rol: rolEfectivo,
    ...(PERMISOS_POR_ROL[rolEfectivo] || PERMISOS_POR_ROL[ROLES_CBLS.BRIGADISTA]),
  };
}

/**
 * Guardias de acción (llámalos antes de ejecutar agregar/editar/borrar especies,
 * aprobar usuarios o gestionar roles).
 */
export function verificarPermisoAccionCBLS(
  usuarioActivo: UsuarioPermisoInput,
  accion: AccionPermisoCBLS,
): boolean {
  const permisos = obtenerPermisosUsuarioCBLS(usuarioActivo);

  const mapaAcciones: Record<AccionPermisoCBLS, boolean> = {
    aprobar_usuario: permisos.puedeAprobarUsuarios,
    agregar_especie: permisos.puedeAgregarEspecies,
    editar_especie: permisos.puedeEditarEspecies,
    borrar_especie: permisos.puedeBorrarEspecies,
    gestionar_roles: permisos.puedeGestionarRoles,
  };

  const permitido = Boolean(mapaAcciones[accion]);
  if (!permitido) {
    throw new Error(
      `Acceso restringido: el rol "${permisos.etiquetaRol}" no tiene permiso para "${accion}".`,
    );
  }
  return true;
}

/**
 * Aplica cambios visibles en la interfaz según el rol del usuario activo
 * (oculta o bloquea "+ Nueva especie", editar y borrar especies para brigadistas normales,
 * pero los habilita para Jorge C como Admin y ErikS como Coordinador).
 */
export function aplicarPermisosEnInterfazCBLS(
  usuarioActivo: UsuarioPermisoInput,
): void {
  if (typeof document === 'undefined') return;
  const permisos = obtenerPermisosUsuarioCBLS(usuarioActivo);

  document
    .querySelectorAll(
      '[data-accion="agregar-especie"], #btn-nueva-especie, #btn-agregar-especie',
    )
    .forEach((el) => {
      el.classList.toggle('hidden', !permisos.puedeAgregarEspecies);
    });

  document.querySelectorAll('[data-accion="editar-especie"]').forEach((el) => {
    el.classList.toggle('hidden', !permisos.puedeEditarEspecies);
  });

  document.querySelectorAll('[data-accion="borrar-especie"]').forEach((el) => {
    el.classList.toggle('hidden', !permisos.puedeBorrarEspecies);
  });

  document
    .querySelectorAll('[data-seccion="aprobacion-usuarios"]')
    .forEach((el) => {
      el.classList.toggle('hidden', !permisos.puedeAprobarUsuarios);
    });
}

/**
 * Verifica si un PIN corresponde a una cuenta con permiso para agregar/editar/borrar especies
 * (Jorge C Administrador o un Coordinador aprobado como ErikS).
 */
export function verificarPinAutorizadoEspeciesCBLS(
  rawPin: string | null | undefined,
  brigadistas: BrigadistaProfile[] = [],
  accion: 'agregar_especie' | 'editar_especie' | 'borrar_especie' = 'borrar_especie',
): { ok: boolean; actorName?: string; rol?: RolBrigadista } {
  const cleanPin = String(rawPin || '').trim();
  if (!cleanPin) return { ok: false };

  if (isPersonalAdminCode(cleanPin)) {
    return { ok: true, actorName: 'Jorge C', rol: ROLES_CBLS.ADMIN };
  }

  const matched = brigadistas.find(
    (u) =>
      u.pin === cleanPin &&
      u.estadoAprobacion === ESTADOS_APROBACION_CBLS.APROBADO,
  );
  if (!matched) return { ok: false };

  const permisos = obtenerPermisosUsuarioCBLS(matched);
  const allowed =
    accion === 'agregar_especie'
      ? permisos.puedeAgregarEspecies
      : accion === 'editar_especie'
        ? permisos.puedeEditarEspecies
        : permisos.puedeBorrarEspecies;

  if (!allowed) return { ok: false };
  return { ok: true, actorName: matched.nombre, rol: permisos.rol };
}

/**
 * Crea un nuevo usuario validando nombre único, brigada válida y PIN de 4 dígitos.
 * Por regla de aprobación, queda inicialmente en estado "pendiente" y rol "brigadista".
 */
export function crearNuevoBrigadistaCBLS(
  {
    nombre,
    brigada,
    pin,
    confirmarPin,
  }: {
    nombre: string;
    brigada: BrigadaCanton;
    pin: string;
    confirmarPin?: string;
  },
  usuariosActuales: BrigadistaProfile[] = [],
): BrigadistaProfile {
  const nombreLimpio = String(nombre || '').trim().replace(/\s+/g, ' ');
  const pinLimpio = String(pin || '').trim();

  if (nombreLimpio.length < 3) {
    throw new Error('Escribe un nombre o alias de al menos 3 caracteres.');
  }
  if (nombreLimpio.length > 80) {
    throw new Error('El nombre o alias no puede superar los 80 caracteres.');
  }
  if (!isValidBrigada(brigada)) {
    throw new Error(
      'Selecciona una brigada válida: Tarrazú, Dota o León Cortés.',
    );
  }
  if (!PIN_REGEX.test(pinLimpio)) {
    throw new Error(
      'La contraseña debe ser un PIN numérico de exactamente 4 dígitos.',
    );
  }
  if (confirmarPin !== undefined && pinLimpio !== String(confirmarPin).trim()) {
    throw new Error('Los PIN de 4 dígitos no coinciden.');
  }

  const yaExiste = usuariosActuales.some(
    (u) => normalizeBrigadistaKey(u.nombre) === normalizeBrigadistaKey(nombreLimpio),
  );
  if (yaExiste) {
    throw new Error(
      'Ya existe un brigadista registrado con ese nombre. Usa otro alias o inicia sesión.',
    );
  }

  const nowIso = new Date().toISOString();
  return normalizarUsuarioBrigadaCBLS(
    {
      id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      nombre: nombreLimpio,
      brigada,
      pin: pinLimpio,
      rol: ROLES_CBLS.BRIGADISTA,
      isAdmin: false,
      estadoAprobacion: ESTADOS_APROBACION_CBLS.PENDIENTE,
      aprobadoPor: null,
      creadoEn: nowIso,
      actualizadoEn: nowIso,
      esBaseInicial: false,
    },
    true,
  );
}

/**
 * Valida el ingreso de un usuario con su PIN de 4 dígitos.
 */
export function autenticarBrigadistaCBLS(
  usuario: BrigadistaProfile | null | undefined,
  pinIngresado: string,
): {
  ok: boolean;
  reason?: 'missing' | 'pending' | 'rejected' | 'invalid_pin';
  error?: string;
} {
  if (!usuario) {
    return {
      ok: false,
      reason: 'missing',
      error: 'Selecciona tu perfil de brigadista para iniciar sesión.',
    };
  }

  if (usuario.estadoAprobacion === ESTADOS_APROBACION_CBLS.PENDIENTE) {
    return {
      ok: false,
      reason: 'pending',
      error:
        'Tu solicitud fue enviada. El Administrador o Coordinador debe verificar tu identidad y autorizar tu ingreso al grupo antes de registrar avistamientos o entrar al ranking.',
    };
  }

  if (usuario.estadoAprobacion === ESTADOS_APROBACION_CBLS.RECHAZADO) {
    return {
      ok: false,
      reason: 'rejected',
      error:
        'Tu solicitud no fue autorizada. Contacta a Jorge C (Admin) o ErikS (Coordinador) si necesitas revisión.',
    };
  }

  const claveGuardada = String(usuario.pin || '').trim();
  const pinLimpio = String(pinIngresado || '').trim();

  if (!claveGuardada) {
    return { ok: true };
  }

  if (claveGuardada !== pinLimpio) {
    return {
      ok: false,
      reason: 'invalid_pin',
      error:
        'PIN de 4 dígitos incorrecto. Verifica tus números o consulta con el Administrador (Jorge C).',
    };
  }

  return { ok: true };
}

/**
 * Cambia el estado de aprobación de un usuario (permitido para Admin y Coordinador).
 */
export function actualizarAprobacionUsuarioCBLS(
  listaUsuarios: BrigadistaProfile[] = [],
  usuarioId: string,
  nuevoEstado: EstadoAprobacionBrigadista,
  actorNombre = 'Jorge C',
  actorUsuario?: UsuarioPermisoInput,
): BrigadistaProfile[] {
  if (actorUsuario) {
    verificarPermisoAccionCBLS(actorUsuario, 'aprobar_usuario');
  }

  if (
    nuevoEstado !== ESTADOS_APROBACION_CBLS.APROBADO &&
    nuevoEstado !== ESTADOS_APROBACION_CBLS.RECHAZADO
  ) {
    throw new Error('Estado de aprobación no válido.');
  }

  const target = listaUsuarios.find((u) => u.id === usuarioId);
  if (target && (target.rol === ROLES_CBLS.ADMIN || target.rol === ROLES_CBLS.COORDINADOR)) {
    throw new Error(
      'No se puede cambiar el estado de aprobación de una cuenta de Administrador o Coordinador.',
    );
  }

  const nowIso = new Date().toISOString();
  return listaUsuarios.map((u) => {
    if (u.id !== usuarioId) return u;
    return {
      ...u,
      estadoAprobacion: nuevoEstado,
      aprobadoPor:
        nuevoEstado === ESTADOS_APROBACION_CBLS.APROBADO ? actorNombre : null,
      actualizadoEn: nowIso,
    };
  });
}

/**
 * Permite al Administrador (Jorge C) ascender o degradar entre Brigadista y Coordinador.
 * Nadie más puede gestionar roles ni modificar el rol de ErikS o del Administrador.
 */
export function actualizarRolUsuarioCBLS(
  listaUsuarios: BrigadistaProfile[] = [],
  usuarioId: string,
  nuevoRol: 'coordinador' | 'brigadista',
  actorUsuario: UsuarioPermisoInput,
): BrigadistaProfile[] {
  verificarPermisoAccionCBLS(actorUsuario, 'gestionar_roles');

  if (nuevoRol !== ROLES_CBLS.COORDINADOR && nuevoRol !== ROLES_CBLS.BRIGADISTA) {
    throw new Error('Solo se puede asignar el rol de Coordinador o Brigadista.');
  }

  const target = listaUsuarios.find((u) => u.id === usuarioId);
  if (!target) {
    throw new Error('No se encontró el integrante seleccionado.');
  }
  if (target.isAdmin || target.rol === ROLES_CBLS.ADMIN) {
    throw new Error('El rol del Administrador principal no puede modificarse.');
  }

  const nowIso = new Date().toISOString();
  return listaUsuarios.map((u) => {
    if (u.id !== usuarioId) return u;
    return {
      ...u,
      rol: nuevoRol,
      isAdmin: false,
      actualizadoEn: nowIso,
    };
  });
}

/**
 * Permite asignar un nuevo PIN de 4 dígitos si un brigadista lo olvidó.
 * Regla de jerarquía: solo el Administrador (Jorge C) puede modificar el PIN de un Coordinador (como ErikS).
 */
export function restablecerPinUsuarioCBLS(
  listaUsuarios: BrigadistaProfile[] = [],
  usuarioId: string,
  nuevoPin: string,
  actorUsuario?: UsuarioPermisoInput,
): BrigadistaProfile[] {
  const pinLimpio = String(nuevoPin || '').trim();
  if (!PIN_REGEX.test(pinLimpio)) {
    throw new Error('El nuevo PIN debe tener exactamente 4 dígitos numéricos.');
  }

  const target = listaUsuarios.find((u) => u.id === usuarioId);
  if (!target) {
    throw new Error('No se encontró el integrante seleccionado.');
  }

  if (target.isAdmin || target.rol === ROLES_CBLS.ADMIN) {
    throw new Error('El PIN del Administrador principal está protegido.');
  }

  if (actorUsuario) {
    const permisosActor = obtenerPermisosUsuarioCBLS(actorUsuario);
    if (!permisosActor.puedeAprobarUsuarios) {
      throw new Error('Acceso restringido: no tienes permiso para restablecer PINs.');
    }
    if (
      (target.rol === ROLES_CBLS.COORDINADOR ||
        normalizeBrigadistaKey(target.nombre) === 'eriks') &&
      !permisosActor.puedeGestionarRoles
    ) {
      throw new Error(
        'Solo el Administrador (Jorge C) está autorizado para modificar el PIN del Coordinador.',
      );
    }
  }

  const nowIso = new Date().toISOString();
  return listaUsuarios.map((u) => {
    if (u.id !== usuarioId) return u;
    return {
      ...u,
      pin: pinLimpio,
      actualizadoEn: nowIso,
    };
  });
}

/**
 * Resuelve la brigada cantonal de un observador a partir del padrón de brigadistas
 * (respaldo seguro a "Tarrazú" para registros históricos).
 */
export function resolveBrigadaForObserver(
  observerName: string | null | undefined,
  brigadistas: BrigadistaProfile[] = [],
): BrigadaAsignacion {
  if (!observerName) return 'Tarrazú';
  const target = normalizeBrigadistaKey(observerName);
  if (target === 'eriks') return COORDINADOR_GENERAL_LABEL;
  const match = brigadistas.find(
    (u) => normalizeBrigadistaKey(u.nombre) === target,
  );
  if (match && isValidBrigadaAsignacion(match.brigada)) {
    return match.brigada;
  }
  return 'Tarrazú';
}
