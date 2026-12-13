import type {
  BrigadaAsignacion,
  BrigadaCanton,
  BrigadistaProfile,
  EstadoAprobacionBrigadista,
  EstadoValidacionAvistamiento,
  EstatusMigratorioCBLS,
  RolBrigadista,
  SightingEntry,
  UserSession,
} from '../types/cbls';
import { ASSIGNED_USER_CODES, isPersonalAdminCode } from './ecology';

// =========================================================================
// JERARQUÍA DE ROLES, CURADOR TAXONÓMICO Y VALIDACIÓN CIENTÍFICA — CBLS
// =========================================================================

export const ROLES_CBLS = {
  ADMIN: 'admin',
  COORDINADOR: 'coordinador',
  COORDINADOR_GRAL: 'coordinador',
  DELEGADO_SECTOR: 'delegado_sector',
  CURADOR: 'curador',
  BRIGADISTA: 'brigadista',
  ALIADO: 'aliado',
} as const satisfies Record<string, RolBrigadista>;

export const ESTADOS_VALIDACION_CBLS = {
  BORRADOR_PENDIENTE: 'borrador_pendiente',
  PENDIENTE_REVISION: 'pendiente_revision',
  VERIFICADO: 'verificado',
} as const satisfies Record<string, EstadoValidacionAvistamiento>;

export const ESPECIALIDADES_CURADOR_CBLS = [
  'General',
  'Aves',
  'Herpetofauna',
  'Mamíferos',
  'Botánica / Hongos',
  'Insectos / Arácnidos',
] as const;

export interface PermisosRolCBLS {
  nivel: number;
  nivelJerarquia: number;
  etiqueta: string;
  etiquetaRol: string;
  puedeAprobarUsuarios: boolean;
  puedeAsignarCurador: boolean;
  puedeGestionarRoles: boolean;
  puedeAgregarEspecies: boolean;
  puedeEditarEspecies: boolean;
  puedeBorrarEspecies: boolean;
  puedeValidarAvistamientos: boolean;
  puedeVerPanelAdmin: boolean;
  participaEnRanking: boolean;
}

export interface PermisosUsuarioCBLS extends PermisosRolCBLS {
  rol: RolBrigadista;
}

export type AccionPermisoCBLS =
  | 'aprobar_usuario'
  | 'asignar_curador'
  | 'validar_avistamiento'
  | 'agregar_especie'
  | 'editar_especie'
  | 'borrar_especie'
  | 'gestionar_roles';

export const PERMISOS_CBLS: Record<RolBrigadista, PermisosRolCBLS> = {
  [ROLES_CBLS.ADMIN]: {
    nivel: 100,
    nivelJerarquia: 100,
    etiqueta: 'Administrador',
    etiquetaRol: 'Administrador',
    puedeAprobarUsuarios: true,
    puedeAsignarCurador: true,
    puedeGestionarRoles: true,
    puedeAgregarEspecies: true,
    puedeEditarEspecies: true,
    puedeBorrarEspecies: true,
    puedeValidarAvistamientos: true,
    puedeVerPanelAdmin: true,
    participaEnRanking: true,
  },
  [ROLES_CBLS.COORDINADOR]: {
    nivel: 80,
    nivelJerarquia: 80,
    etiqueta: 'Coordinador General',
    etiquetaRol: 'Coordinador General',
    puedeAprobarUsuarios: true,
    puedeAsignarCurador: true, // ErikS y Admin son los únicos que pueden designar Curadores
    puedeGestionarRoles: false, // Solo el Admin está por encima del Coordinador
    puedeAgregarEspecies: true,
    puedeEditarEspecies: true,
    puedeBorrarEspecies: true,
    puedeValidarAvistamientos: true,
    puedeVerPanelAdmin: true,
    participaEnRanking: true,
  },
  [ROLES_CBLS.DELEGADO_SECTOR]: {
    nivel: 65,
    nivelJerarquia: 65,
    etiqueta: 'Delegado de Sector',
    etiquetaRol: 'Delegado de Sector',
    puedeAprobarUsuarios: false,
    puedeAsignarCurador: false,
    puedeGestionarRoles: false,
    puedeAgregarEspecies: false,
    puedeEditarEspecies: false,
    puedeBorrarEspecies: false,
    puedeValidarAvistamientos: true, // Puede validar avistamientos y recibir alertas de emergencia de su sector
    puedeVerPanelAdmin: false,
    participaEnRanking: true,
  },
  [ROLES_CBLS.CURADOR]: {
    nivel: 50,
    nivelJerarquia: 50,
    etiqueta: 'Curador Taxonómico',
    etiquetaRol: 'Curador Taxonómico',
    puedeAprobarUsuarios: false,
    puedeAsignarCurador: false,
    puedeGestionarRoles: false,
    puedeAgregarEspecies: false,
    puedeEditarEspecies: false,
    puedeBorrarEspecies: false,
    puedeValidarAvistamientos: true, // Puede confirmar/corregir especies y dar sello Verificado
    puedeVerPanelAdmin: false,
    participaEnRanking: true,
  },
  [ROLES_CBLS.BRIGADISTA]: {
    nivel: 20,
    nivelJerarquia: 20,
    etiqueta: 'Brigadista',
    etiquetaRol: 'Brigadista',
    puedeAprobarUsuarios: false,
    puedeAsignarCurador: false,
    puedeGestionarRoles: false,
    puedeAgregarEspecies: false,
    puedeEditarEspecies: false,
    puedeBorrarEspecies: false,
    puedeValidarAvistamientos: false,
    puedeVerPanelAdmin: false,
    participaEnRanking: true,
  },
  [ROLES_CBLS.ALIADO]: {
    nivel: 10,
    nivelJerarquia: 10,
    etiqueta: 'Aliado Comunitario',
    etiquetaRol: 'Aliado Comunitario',
    puedeAprobarUsuarios: false,
    puedeAsignarCurador: false,
    puedeGestionarRoles: false,
    puedeAgregarEspecies: false,
    puedeEditarEspecies: false,
    puedeBorrarEspecies: false,
    puedeValidarAvistamientos: false,
    puedeVerPanelAdmin: false,
    participaEnRanking: false, // Aporta registros ciudadanos sin alterar el ranking oficial
  },
};

export const PERMISOS_POR_ROL = PERMISOS_CBLS;

// =========================================================================
// GESTIÓN DE USUARIOS, BRIGADAS (TARRAZÚ / DOTA / LEÓN CORTÉS) Y PIN 4 DÍGITOS
// =========================================================================

export const BRIGADAS_CBLS: readonly BrigadaCanton[] = [
  'Tarrazú',
  'Dota',
  'León Cortés',
] as const;

export const COORDINADOR_GENERAL_LABEL = 'Coordinador General' as const;
export const ALIADO_COMUNITARIO_LABEL = 'Aliado Comunitario' as const;

export const ESTADOS_APROBACION_CBLS = {
  APROBADO: 'aprobado',
  PENDIENTE: 'pendiente',
  RECHAZADO: 'rechazado',
  ELIMINADO: 'eliminado',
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
  return (
    value === COORDINADOR_GENERAL_LABEL ||
    value === ALIADO_COMUNITARIO_LABEL ||
    isValidBrigada(value)
  );
}

export function formatBrigadaLabel(
  brigada?: BrigadaAsignacion | string | null,
): string {
  if (brigada === COORDINADOR_GENERAL_LABEL) {
    return COORDINADOR_GENERAL_LABEL;
  }
  if (brigada === ALIADO_COMUNITARIO_LABEL) {
    return ALIADO_COMUNITARIO_LABEL;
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
  if (
    cleanName === 'eriks' ||
    cleanRol === ROLES_CBLS.COORDINADOR ||
    cleanRol === 'coordinador_general' ||
    cleanRol === 'coordinador general'
  ) {
    return ROLES_CBLS.COORDINADOR;
  }
  if (
    cleanRol === ROLES_CBLS.DELEGADO_SECTOR ||
    cleanRol === 'delegado de sector' ||
    cleanRol === 'delegado'
  ) {
    return ROLES_CBLS.DELEGADO_SECTOR;
  }
  if (cleanRol === ROLES_CBLS.CURADOR || cleanRol === 'curador taxonómico' || cleanRol === 'curador taxonomico') {
    return ROLES_CBLS.CURADOR;
  }
  if (cleanRol === ROLES_CBLS.ALIADO || cleanRol === 'aliado comunitario') {
    return ROLES_CBLS.ALIADO;
  }
  return ROLES_CBLS.BRIGADISTA;
}

/**
 * Compatibilidad hacia atrás para avistamientos previos sin campo de validación.
 */
export function obtenerEstadoValidacionAvistamiento(
  avistamiento: Partial<SightingEntry> | null | undefined,
): EstadoValidacionAvistamiento {
  if (avistamiento?.estadoValidacion === ESTADOS_VALIDACION_CBLS.VERIFICADO) {
    return ESTADOS_VALIDACION_CBLS.VERIFICADO;
  }
  if (
    avistamiento?.estadoValidacion === ESTADOS_VALIDACION_CBLS.BORRADOR_PENDIENTE
  ) {
    return ESTADOS_VALIDACION_CBLS.BORRADOR_PENDIENTE;
  }
  return ESTADOS_VALIDACION_CBLS.PENDIENTE_REVISION;
}

export function esAvistamientoVerificado(
  avistamiento: Partial<SightingEntry> | null | undefined,
): boolean {
  return (
    obtenerEstadoValidacionAvistamiento(avistamiento) ===
    ESTADOS_VALIDACION_CBLS.VERIFICADO
  );
}

export function esAvistamientoBorradorPendiente(
  avistamiento: Partial<SightingEntry> | null | undefined,
): boolean {
  return (
    obtenerEstadoValidacionAvistamiento(avistamiento) ===
    ESTADOS_VALIDACION_CBLS.BORRADOR_PENDIENTE
  );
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
 * con brigada "Tarrazú" si no tenían brigada, ErikS quede como "Coordinador General",
 * y los Aliados Comunitarios queden etiquetados correctamente.
 */
export function normalizarUsuarioBrigadaCBLS(
  usuario: Partial<BrigadistaProfile> & { codigo?: string | null; rol?: string },
  esUsuarioNuevo = false,
): BrigadistaProfile {
  const nombre = String(usuario.nombre || 'Brigadista CBLS').trim();
  const resolvedPin = String(usuario.pin ?? usuario.codigo ?? '').trim();
  const requestedRol = normalizeRolCBLS(usuario.rol, nombre, usuario.isAdmin);
  const rol: RolBrigadista = esUsuarioNuevo
    ? requestedRol === ROLES_CBLS.ALIADO
      ? ROLES_CBLS.ALIADO
      : ROLES_CBLS.BRIGADISTA
    : requestedRol;
  const isAdmin = rol === ROLES_CBLS.ADMIN;

  const estadoPorDefecto: EstadoAprobacionBrigadista = esUsuarioNuevo
    ? rol === ROLES_CBLS.ALIADO
      ? ESTADOS_APROBACION_CBLS.APROBADO
      : ESTADOS_APROBACION_CBLS.PENDIENTE
    : ESTADOS_APROBACION_CBLS.APROBADO;

  const estadoAprobacion: EstadoAprobacionBrigadista =
    usuario.estadoAprobacion === ESTADOS_APROBACION_CBLS.APROBADO ||
    usuario.estadoAprobacion === ESTADOS_APROBACION_CBLS.PENDIENTE ||
    usuario.estadoAprobacion === ESTADOS_APROBACION_CBLS.RECHAZADO ||
    usuario.estadoAprobacion === ESTADOS_APROBACION_CBLS.ELIMINADO
      ? usuario.estadoAprobacion
      : estadoPorDefecto;

  const nowIso = new Date().toISOString();

  const isErikS = normalizeBrigadistaKey(nombre) === 'eriks';
  const resolvedBrigada: BrigadaAsignacion = isErikS
    ? COORDINADOR_GENERAL_LABEL
    : rol === ROLES_CBLS.ALIADO
      ? ALIADO_COMUNITARIO_LABEL
      : isValidBrigadaAsignacion(usuario.brigada) &&
          usuario.brigada !== ALIADO_COMUNITARIO_LABEL
        ? usuario.brigada
        : 'Tarrazú';

  const especialidadCurador =
    rol === ROLES_CBLS.CURADOR
      ? String(usuario.especialidadCurador || 'General').trim().slice(0, 120) || 'General'
      : null;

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
          ? rol === ROLES_CBLS.ALIADO
            ? 'Registro comunitario'
            : 'Sistema / Base inicial'
          : null,
    especialidadCurador,
    designadoPor:
      rol === ROLES_CBLS.CURADOR && typeof usuario.designadoPor === 'string' && usuario.designadoPor.trim()
        ? usuario.designadoPor.trim().slice(0, 120)
        : null,
    notificaciones: Array.isArray(usuario.notificaciones)
      ? usuario.notificaciones
          .filter(
            (n): n is NonNullable<BrigadistaProfile['notificaciones']>[number] =>
              Boolean(n && typeof n.id === 'string' && typeof n.mensaje === 'string'),
          )
          .slice(0, 20)
      : [],
    creadoEn: usuario.creadoEn || nowIso,
    actualizadoEn: usuario.actualizadoEn || nowIso,
    esBaseInicial: Boolean(usuario.esBaseInicial),
    ...(typeof usuario.enLinea === 'boolean' ? { enLinea: usuario.enLinea } : {}),
    ...(typeof usuario.ultimaConexion === 'string' && usuario.ultimaConexion.trim()
      ? { ultimaConexion: usuario.ultimaConexion.trim().slice(0, 64) }
      : {}),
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
 * Asegura que el usuario ErikS exista como Coordinador General con PIN 7725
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
    especialidadCurador: null,
    designadoPor: null,
    notificaciones: existingErik?.notificaciones ?? [],
    creadoEn: existingErik?.creadoEn || baselineIso,
    actualizadoEn: existingErik?.actualizadoEn || baselineIso,
    esBaseInicial: true,
    ...(typeof existingErik?.enLinea === 'boolean'
      ? { enLinea: existingErik.enLinea }
      : {}),
    ...(typeof existingErik?.ultimaConexion === 'string' &&
    existingErik.ultimaConexion.trim()
      ? { ultimaConexion: existingErik.ultimaConexion.trim().slice(0, 64) }
      : {}),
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
 * Base inicial de brigadistas preexistentes (Jorge C Admin, ErikS Coordinador General,
 * Keylor A, CaroQM, Diego CM, Paula P, Mario M, Nelson A, etc.).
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
      especialidadCurador: null,
      designadoPor: null,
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
 * se pierda y que los cambios realizados por el Admin/Coordinador prevalezcan.
 */
export function mergeBrigadistasWithBase(
  storedUsers: BrigadistaProfile[],
): BrigadistaProfile[] {
  const baseUsers = getInitialBaseBrigadistas();
  const byId = new Map<string, BrigadistaProfile>();
  const baseIdByName = new Map<string, string>();
  const idByName = new Map<string, string>();

  for (const base of baseUsers) {
    byId.set(base.id, base);
    const norm = normalizeBrigadistaKey(base.nombre);
    baseIdByName.set(norm, base.id);
    idByName.set(norm, base.id);
  }

  for (const raw of migrarUsuariosExistentesATarrazu(storedUsers)) {
    const key = normalizeBrigadistaKey(raw.nombre);
    const matchedBaseId = byId.has(raw.id)
      ? raw.id
      : baseIdByName.get(key);
    const existingBase =
      matchedBaseId && baseUsers.some((b) => b.id === matchedBaseId)
        ? byId.get(matchedBaseId)
        : undefined;

    if (existingBase) {
      const isProtectedAdmin = existingBase.isAdmin;
      const isProtectedErik =
        normalizeBrigadistaKey(existingBase.nombre) === 'eriks';
      const resolvedRol: RolBrigadista = isProtectedAdmin
        ? ROLES_CBLS.ADMIN
        : isProtectedErik
          ? ROLES_CBLS.COORDINADOR
          : normalizeRolCBLS(raw.rol, raw.nombre, raw.isAdmin);
      const resolvedNombre =
        isProtectedAdmin || isProtectedErik
          ? existingBase.nombre
          : raw.nombre.trim() || existingBase.nombre;
      const mergedProfile: BrigadistaProfile = {
        ...existingBase,
        ...raw,
        id: existingBase.id,
        nombre: resolvedNombre,
        brigada: isProtectedErik
          ? COORDINADOR_GENERAL_LABEL
          : resolvedRol === ROLES_CBLS.ALIADO
            ? ALIADO_COMUNITARIO_LABEL
            : raw.brigada && raw.brigada !== COORDINADOR_GENERAL_LABEL
              ? raw.brigada
              : existingBase.brigada,
        rol: resolvedRol,
        isAdmin: resolvedRol === ROLES_CBLS.ADMIN,
        estadoAprobacion:
          resolvedRol === ROLES_CBLS.ADMIN || isProtectedErik
            ? ESTADOS_APROBACION_CBLS.APROBADO
            : raw.estadoAprobacion || ESTADOS_APROBACION_CBLS.APROBADO,
        pin: isValidPin4(raw.pin) ? raw.pin : existingBase.pin,
        especialidadCurador:
          resolvedRol === ROLES_CBLS.CURADOR
            ? raw.especialidadCurador || 'General'
            : null,
        designadoPor:
          resolvedRol === ROLES_CBLS.CURADOR ? raw.designadoPor || null : null,
        esBaseInicial: true,
      };
      byId.set(existingBase.id, mergedProfile);
      idByName.set(normalizeBrigadistaKey(mergedProfile.nombre), existingBase.id);
    } else {
      const duplicateByNameId = idByName.get(key);
      if (duplicateByNameId && duplicateByNameId !== raw.id && byId.has(duplicateByNameId)) {
        const prev = byId.get(duplicateByNameId)!;
        const statusPriority = (status?: string) =>
          status === ESTADOS_APROBACION_CBLS.APROBADO
            ? 3
            : status === ESTADOS_APROBACION_CBLS.RECHAZADO
              ? 2
              : status === ESTADOS_APROBACION_CBLS.ELIMINADO
                ? 2
                : 1;
        const rawPriority = statusPriority(raw.estadoAprobacion);
        const prevPriority = statusPriority(prev.estadoAprobacion);
        const rawWins =
          rawPriority > prevPriority ||
          (rawPriority === prevPriority &&
            (raw.actualizadoEn || '') > (prev.actualizadoEn || ''));
        if (rawWins) {
          const keepPrevPresence =
            (prev.ultimaConexion || '') > (raw.ultimaConexion || '');
          const mergedWinner: BrigadistaProfile = keepPrevPresence
            ? {
                ...raw,
                ...(typeof prev.enLinea === 'boolean' ? { enLinea: prev.enLinea } : {}),
                ...(prev.ultimaConexion ? { ultimaConexion: prev.ultimaConexion } : {}),
              }
            : raw;
          byId.delete(duplicateByNameId);
          byId.set(mergedWinner.id, mergedWinner);
          idByName.set(key, mergedWinner.id);
        } else if ((raw.ultimaConexion || '') > (prev.ultimaConexion || '')) {
          byId.set(duplicateByNameId, {
            ...prev,
            ...(typeof raw.enLinea === 'boolean' ? { enLinea: raw.enLinea } : {}),
            ...(raw.ultimaConexion ? { ultimaConexion: raw.ultimaConexion } : {}),
          });
        }
      } else {
        byId.set(raw.id, raw);
        idByName.set(key, raw.id);
      }
    }
  }

  const withCoord = inicializarUsuariosConCoordinadorCBLS(Array.from(byId.values()));

  return withCoord.sort((a, b) => {
    const rankA = PERMISOS_CBLS[a.rol]?.nivel ?? 10;
    const rankB = PERMISOS_CBLS[b.rol]?.nivel ?? 10;
    if (rankA !== rankB) return rankB - rankA;
    return a.nombre.localeCompare(b.nombre, 'es');
  });
}

export const PRESENCE_ONLINE_WINDOW_MS = 3 * 60 * 1000;

export type EstadoConexionBrigadista = 'en_linea' | 'desconectado' | 'sin_ingreso';

export interface InfoConexionBrigadista {
  estado: EstadoConexionBrigadista;
  etiquetaEstado: string;
  textoUltimaConexion: string;
  ultimaConexionMs: number | null;
}

export function evaluarEstadoConexionBrigadista(
  usuario: Pick<BrigadistaProfile, 'enLinea' | 'ultimaConexion'>,
  nowMs: number = Date.now(),
): InfoConexionBrigadista {
  const rawTs = typeof usuario.ultimaConexion === 'string' ? usuario.ultimaConexion.trim() : '';
  if (!rawTs) {
    return {
      estado: 'sin_ingreso',
      etiquetaEstado: 'Sin ingreso',
      textoUltimaConexion: 'Aún no ha iniciado sesión',
      ultimaConexionMs: null,
    };
  }

  const parsedMs = Date.parse(rawTs);
  if (!Number.isFinite(parsedMs)) {
    return {
      estado: 'sin_ingreso',
      etiquetaEstado: 'Sin ingreso',
      textoUltimaConexion: 'Aún no ha iniciado sesión',
      ultimaConexionMs: null,
    };
  }

  const diffMs = Math.max(0, nowMs - parsedMs);
  const dateObj = new Date(parsedMs);
  const nowObj = new Date(nowMs);

  const timeFormatter = new Intl.DateTimeFormat('es-CR', {
    hour: 'numeric',
    minute: '2-digit',
  });
  const timeText = timeFormatter.format(dateObj);

  if (usuario.enLinea === true && diffMs <= PRESENCE_ONLINE_WINDOW_MS) {
    return {
      estado: 'en_linea',
      etiquetaEstado: 'En línea',
      textoUltimaConexion: `Activo ahora · ${timeText}`,
      ultimaConexionMs: parsedMs,
    };
  }

  const sameDay =
    dateObj.getFullYear() === nowObj.getFullYear() &&
    dateObj.getMonth() === nowObj.getMonth() &&
    dateObj.getDate() === nowObj.getDate();

  const yesterdayObj = new Date(nowObj);
  yesterdayObj.setDate(nowObj.getDate() - 1);
  const isYesterday =
    dateObj.getFullYear() === yesterdayObj.getFullYear() &&
    dateObj.getMonth() === yesterdayObj.getMonth() &&
    dateObj.getDate() === yesterdayObj.getDate();

  const diffMin = Math.floor(diffMs / 60_000);
  const diffHrs = Math.floor(diffMin / 60);

  let datePart: string;
  if (sameDay) {
    const rel =
      diffMin < 1
        ? 'hace instantes'
        : diffMin < 60
          ? `hace ${diffMin} min`
          : `hace ${diffHrs} h`;
    datePart = `Hoy, ${timeText} (${rel})`;
  } else if (isYesterday) {
    datePart = `Ayer, ${timeText}`;
  } else {
    const dateFormatter = new Intl.DateTimeFormat('es-CR', {
      day: '2-digit',
      month: 'short',
      ...(dateObj.getFullYear() !== nowObj.getFullYear() ? { year: 'numeric' } : {}),
    });
    datePart = `${dateFormatter.format(dateObj)}, ${timeText}`;
  }

  return {
    estado: 'desconectado',
    etiquetaEstado: 'Desconectado',
    textoUltimaConexion: `Última conexión: ${datePart}`,
    ultimaConexionMs: parsedMs,
  };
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
      rol: ROLES_CBLS.ALIADO,
      ...PERMISOS_CBLS[ROLES_CBLS.ALIADO],
    };
  }

  const nombre =
    'nombre' in usuario && typeof usuario.nombre === 'string'
      ? usuario.nombre
      : 'observerName' in usuario && typeof usuario.observerName === 'string'
        ? usuario.observerName
        : '';

  const rolEfectivo = normalizeRolCBLS(usuario.rol, nombre, usuario.isAdmin);

  // Si un usuario no aprobado intenta actuar, se degradan permisos a Aliado Comunitario sin privilegios
  if (
    usuario.estadoAprobacion &&
    usuario.estadoAprobacion !== ESTADOS_APROBACION_CBLS.APROBADO &&
    rolEfectivo !== ROLES_CBLS.ADMIN
  ) {
    return {
      rol: ROLES_CBLS.ALIADO,
      ...PERMISOS_CBLS[ROLES_CBLS.ALIADO],
    };
  }

  return {
    rol: rolEfectivo,
    ...(PERMISOS_CBLS[rolEfectivo] || PERMISOS_CBLS[ROLES_CBLS.BRIGADISTA]),
  };
}

/**
 * Guardias de acción (llámalos antes de ejecutar agregar/editar/borrar especies,
 * aprobar usuarios, asignar curadores, validar avistamientos o gestionar roles).
 */
export function verificarPermisoAccionCBLS(
  usuarioActivo: UsuarioPermisoInput,
  accion: AccionPermisoCBLS,
): boolean {
  const permisos = obtenerPermisosUsuarioCBLS(usuarioActivo);

  const mapaAcciones: Record<AccionPermisoCBLS, boolean> = {
    aprobar_usuario: permisos.puedeAprobarUsuarios,
    asignar_curador: permisos.puedeAsignarCurador,
    validar_avistamiento: permisos.puedeValidarAvistamientos,
    agregar_especie: permisos.puedeAgregarEspecies,
    editar_especie: permisos.puedeEditarEspecies,
    borrar_especie: permisos.puedeBorrarEspecies,
    gestionar_roles: permisos.puedeGestionarRoles,
  };

  const permitido = Boolean(mapaAcciones[accion]);
  if (!permitido) {
    throw new Error(
      `Acceso restringido: el rol "${permisos.etiqueta}" no tiene permiso para "${accion}".`,
    );
  }
  return true;
}

/**
 * Aplica cambios visibles en la interfaz según el rol del usuario activo
 * (oculta o bloquea "+ Nueva especie", editar y borrar especies para roles sin permiso,
 * habilita la bandeja de curaduría para Curador, Coordinador y Admin).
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

  document
    .querySelectorAll('[data-seccion="curaduria-avistamientos"]')
    .forEach((el) => {
      el.classList.toggle('hidden', !permisos.puedeValidarAvistamientos);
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
 * Determina si el usuario activo puede eliminar avistamientos (antes o después de ser aprobados).
 * Restringido exclusivamente a Jorge C (Administrador) y ErikS (Coordinador General).
 */
export function puedeEliminarAvistamientosCBLS(
  usuarioActivo: UsuarioPermisoInput,
): boolean {
  if (!usuarioActivo) return false;
  if (
    usuarioActivo.estadoAprobacion &&
    usuarioActivo.estadoAprobacion !== ESTADOS_APROBACION_CBLS.APROBADO &&
    !usuarioActivo.isAdmin
  ) {
    return false;
  }

  const nombre =
    'nombre' in usuarioActivo && typeof usuarioActivo.nombre === 'string'
      ? usuarioActivo.nombre
      : 'observerName' in usuarioActivo &&
          typeof usuarioActivo.observerName === 'string'
        ? usuarioActivo.observerName
        : '';

  const key = normalizeBrigadistaKey(nombre);
  const permisos = obtenerPermisosUsuarioCBLS(usuarioActivo);

  if (permisos.rol === ROLES_CBLS.ADMIN || key === 'jorge c') {
    return true;
  }
  if (permisos.rol === ROLES_CBLS.COORDINADOR && key === 'eriks') {
    return true;
  }
  return false;
}

/**
 * Valida que el PIN ingresado corresponda al código PROPIO del usuario activo autorizado
 * (únicamente Jorge C o ErikS) para eliminar un avistamiento antes o después de validado.
 */
export function verificarCodigoPropioEliminacionAvistamientoCBLS(
  rawPin: string | null | undefined,
  usuarioActivo: UsuarioPermisoInput,
  brigadistas: BrigadistaProfile[] = [],
): {
  ok: boolean;
  actorName?: string;
  rol?: RolBrigadista;
  error?: string;
} {
  if (!puedeEliminarAvistamientosCBLS(usuarioActivo)) {
    return {
      ok: false,
      error:
        'Solo Jorge C (Administrador) y ErikS (Coordinador General) pueden eliminar avistamientos.',
    };
  }

  const cleanPin = String(rawPin || '').trim();
  if (!cleanPin) {
    return {
      ok: false,
      error: 'Ingresa tu código personal para confirmar la eliminación.',
    };
  }

  const nombre =
    usuarioActivo && 'nombre' in usuarioActivo && typeof usuarioActivo.nombre === 'string'
      ? usuarioActivo.nombre
      : usuarioActivo &&
          'observerName' in usuarioActivo &&
          typeof usuarioActivo.observerName === 'string'
        ? usuarioActivo.observerName
        : '';

  const key = normalizeBrigadistaKey(nombre);
  const permisos = obtenerPermisosUsuarioCBLS(usuarioActivo);

  // Jorge C (Administrador): debe usar su propio código personal de administrador
  if (permisos.rol === ROLES_CBLS.ADMIN || key === 'jorge c') {
    if (isPersonalAdminCode(cleanPin)) {
      return { ok: true, actorName: 'Jorge C', rol: ROLES_CBLS.ADMIN };
    }
    const adminProfile = brigadistas.find(
      (u) =>
        normalizeBrigadistaKey(u.nombre) === 'jorge c' &&
        u.estadoAprobacion === ESTADOS_APROBACION_CBLS.APROBADO,
    );
    if (adminProfile?.pin && adminProfile.pin === cleanPin) {
      return { ok: true, actorName: adminProfile.nombre, rol: ROLES_CBLS.ADMIN };
    }
    return {
      ok: false,
      error:
        'Código incorrecto. Debes ingresar tu propio código personal de Jorge C.',
    };
  }

  // ErikS (Coordinador General): debe usar su propio código personal de ErikS
  if (key === 'eriks' && permisos.rol === ROLES_CBLS.COORDINADOR) {
    const erikProfile =
      brigadistas.find(
        (u) =>
          normalizeBrigadistaKey(u.nombre) === 'eriks' &&
          u.estadoAprobacion === ESTADOS_APROBACION_CBLS.APROBADO,
      ) ||
      getInitialBaseBrigadistas().find(
        (u) => normalizeBrigadistaKey(u.nombre) === 'eriks',
      );
    const expectedErikPin = erikProfile?.pin || ERIKS_DEFAULT_PIN;
    if (cleanPin === expectedErikPin) {
      return {
        ok: true,
        actorName: erikProfile?.nombre || 'ErikS',
        rol: ROLES_CBLS.COORDINADOR,
      };
    }
    return {
      ok: false,
      error:
        'Código incorrecto. Debes ingresar tu propio código personal de ErikS.',
    };
  }

  return {
    ok: false,
    error:
      'Solo Jorge C (Administrador) y ErikS (Coordinador General) pueden eliminar avistamientos.',
  };
}

/**
 * Permite ÚNICAMENTE a Jorge C (Admin) o ErikS (Coordinador) designar o revocar
 * el rol de Curador Taxonómico a un integrante aprobado.
 */
export function asignarRolCuradorCBLS(
  listaUsuarios: BrigadistaProfile[] = [],
  usuarioActor: UsuarioPermisoInput,
  usuarioObjetivoId: string,
  esCurador: boolean,
  especialidad = 'General',
): BrigadistaProfile[] {
  const permisosActor = obtenerPermisosUsuarioCBLS(usuarioActor);
  if (!permisosActor.puedeAsignarCurador) {
    throw new Error(
      'Solo el Administrador (Jorge C) o el Coordinador (ErikS) pueden asignar Curadores Taxonómicos.',
    );
  }

  const target = listaUsuarios.find((u) => u.id === usuarioObjetivoId);
  if (!target) {
    throw new Error('No se encontró el integrante seleccionado.');
  }

  const nombreObj = normalizeBrigadistaKey(target.nombre);
  if (
    nombreObj === 'jorge c' ||
    nombreObj === 'eriks' ||
    target.isAdmin ||
    target.rol === ROLES_CBLS.ADMIN ||
    target.rol === ROLES_CBLS.COORDINADOR
  ) {
    throw new Error(
      'No se puede modificar el rol de Administrador ni de Coordinador desde esta acción.',
    );
  }

  if (target.estadoAprobacion !== ESTADOS_APROBACION_CBLS.APROBADO) {
    throw new Error(
      'Solo un integrante aprobado puede ser designado como Curador Taxonómico.',
    );
  }

  const actorNombre =
    usuarioActor && 'nombre' in usuarioActor && usuarioActor.nombre
      ? usuarioActor.nombre
      : usuarioActor && 'observerName' in usuarioActor && usuarioActor.observerName
        ? usuarioActor.observerName
        : 'Jorge C';

  const especialidadLimpia =
    String(especialidad || 'General').trim().slice(0, 120) || 'General';
  const nowIso = new Date().toISOString();

  return listaUsuarios.map((u) => {
    if (u.id !== usuarioObjetivoId) return u;
    return {
      ...u,
      rol: esCurador ? ROLES_CBLS.CURADOR : ROLES_CBLS.BRIGADISTA,
      especialidadCurador: esCurador ? especialidadLimpia : null,
      designadoPor: esCurador ? actorNombre : null,
      actualizadoEn: nowIso,
    };
  });
}

/**
 * Valida o corrige taxonómicamente un avistamiento (solo Curador, Coordinador o Admin).
 * Elimina la fotografía temporal de campo (`fotoTemporal`, `fotoNombreArchivo`, `localPhotoId`)
 * al sellar Verificado para liberar espacio en Firestore e IndexedDB.
 */
export function validarAvistamientoCBLS(
  avistamiento: SightingEntry,
  usuarioValidador: UsuarioPermisoInput,
  {
    especieIdConfirmada = null,
    notaCurador = '',
    nombreComunConfirmado,
    nombreCientificoConfirmado,
    estatusMigratorio,
    ocultarUbicacion,
    radioProteccionKm,
    latitudAproximada,
    longitudAproximada,
  }: {
    especieIdConfirmada?: string | null;
    notaCurador?: string;
    nombreComunConfirmado?: string;
    nombreCientificoConfirmado?: string;
    estatusMigratorio?: EstatusMigratorioCBLS;
    ocultarUbicacion?: boolean;
    radioProteccionKm?: number;
    latitudAproximada?: number;
    longitudAproximada?: number;
  } = {},
): SightingEntry {
  const permisos = obtenerPermisosUsuarioCBLS(usuarioValidador);
  if (!permisos.puedeValidarAvistamientos) {
    throw new Error(
      'Solo un Curador Taxonómico, Coordinador o Administrador puede validar avistamientos.',
    );
  }

  const nextSpeciesId = especieIdConfirmada?.trim() || avistamiento.speciesId;
  if (!nextSpeciesId || nextSpeciesId === 'por-identificar') {
    throw new Error(
      'Selecciona una especie concreta del catálogo antes de confirmar este avistamiento "Por identificar".',
    );
  }

  const nombreValidador =
    usuarioValidador && 'nombre' in usuarioValidador && usuarioValidador.nombre
      ? usuarioValidador.nombre
      : usuarioValidador && 'observerName' in usuarioValidador && usuarioValidador.observerName
        ? usuarioValidador.observerName
        : 'Curador CBLS';

  const especialidadRaw =
    usuarioValidador && 'especialidadCurador' in usuarioValidador
      ? usuarioValidador.especialidadCurador
      : null;

  const notaLimpia = String(notaCurador || '').trim().slice(0, 1000);
  const nowIso = new Date().toISOString();

  const privacyFields: Partial<SightingEntry> =
    ocultarUbicacion === true
      ? {
          ubicacionOculta: true,
          radioProteccionKm:
            typeof radioProteccionKm === 'number' && Number.isFinite(radioProteccionKm)
              ? radioProteccionKm
              : 1,
          latitudAproximada:
            typeof latitudAproximada === 'number'
              ? latitudAproximada
              : avistamiento.latitudAproximada,
          longitudAproximada:
            typeof longitudAproximada === 'number'
              ? longitudAproximada
              : avistamiento.longitudAproximada,
          ubicacionOcultaPor: nombreValidador.trim().slice(0, 120),
          fechaOcultacionUbicacion: nowIso,
        }
      : ocultarUbicacion === false
        ? {
            ubicacionOculta: false,
            radioProteccionKm: undefined,
            latitudAproximada: undefined,
            longitudAproximada: undefined,
            ubicacionOcultaPor: undefined,
            fechaOcultacionUbicacion: undefined,
          }
        : {};

  return {
    ...avistamiento,
    ...privacyFields,
    speciesId: nextSpeciesId,
    especieId: nextSpeciesId,
    esPorIdentificar: false,
    requiereCuraduria: false,
    nombreComun: nombreComunConfirmado || avistamiento.nombreComun,
    nombreCientifico: nombreCientificoConfirmado || avistamiento.nombreCientifico,
    fotoTemporal: undefined,
    fotoNombreArchivo: undefined,
    localPhotoId: undefined,
    idCertainty: 'Confirmada en campo',
    estatusMigratorio:
      estatusMigratorio &&
      ['residente', 'migratoria_boreal', 'de_paso', 'por_confirmar'].includes(
        estatusMigratorio,
      )
        ? estatusMigratorio
        : avistamiento.estatusMigratorio || 'por_confirmar',
    estadoValidacion: ESTADOS_VALIDACION_CBLS.VERIFICADO,
    validadoPor: nombreValidador.trim().slice(0, 120),
    rolValidador: permisos.etiqueta,
    especialidadCurador:
      typeof especialidadRaw === 'string' && especialidadRaw.trim()
        ? especialidadRaw.trim().slice(0, 120)
        : undefined,
    notaCurador: notaLimpia || undefined,
    fechaValidacion: nowIso,
  };
}

/**
 * Crea un nuevo usuario validando nombre único, tipo de cuenta (Brigadista CBLS o Aliado Comunitario),
 * brigada válida (para Brigadista CBLS) y PIN de 4 dígitos.
 */
export function crearNuevoBrigadistaCBLS(
  {
    nombre,
    brigada,
    pin,
    confirmarPin,
    tipoCuenta = 'brigadista',
  }: {
    nombre: string;
    brigada?: BrigadaCanton;
    pin: string;
    confirmarPin?: string;
    tipoCuenta?: 'brigadista' | 'aliado';
  },
  usuariosActuales: BrigadistaProfile[] = [],
): BrigadistaProfile {
  const nombreLimpio = String(nombre || '').trim().replace(/\s+/g, ' ');
  const pinLimpio = String(pin || '').trim();
  const esAliado = tipoCuenta === 'aliado';

  if (nombreLimpio.length < 3) {
    throw new Error('Escribe un nombre o alias de al menos 3 caracteres.');
  }
  if (nombreLimpio.length > 80) {
    throw new Error('El nombre o alias no puede superar los 80 caracteres.');
  }
  if (!esAliado && !isValidBrigada(brigada)) {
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
    (u) =>
      u.estadoAprobacion !== ESTADOS_APROBACION_CBLS.ELIMINADO &&
      normalizeBrigadistaKey(u.nombre) === normalizeBrigadistaKey(nombreLimpio),
  );
  if (yaExiste) {
    throw new Error(
      'Ya existe una persona registrada con ese nombre. Usa otro alias o inicia sesión.',
    );
  }

  const nowIso = new Date().toISOString();
  return normalizarUsuarioBrigadaCBLS(
    {
      id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      nombre: nombreLimpio,
      brigada: esAliado ? ALIADO_COMUNITARIO_LABEL : (brigada as BrigadaCanton),
      pin: pinLimpio,
      rol: esAliado ? ROLES_CBLS.ALIADO : ROLES_CBLS.BRIGADISTA,
      isAdmin: false,
      estadoAprobacion: esAliado
        ? ESTADOS_APROBACION_CBLS.APROBADO
        : ESTADOS_APROBACION_CBLS.PENDIENTE,
      aprobadoPor: esAliado ? 'Registro comunitario' : null,
      especialidadCurador: null,
      designadoPor: null,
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
      error: 'Selecciona tu perfil registrado para iniciar sesión.',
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

  if (usuario.estadoAprobacion === ESTADOS_APROBACION_CBLS.ELIMINADO) {
    return {
      ok: false,
      reason: 'rejected',
      error:
        'Esta cuenta fue eliminada del equipo CBLS. Contacta a Jorge C (Admin) o a un Coordinador si necesitas volver a registrarte.',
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
 * Nadie más puede gestionar el rol de Coordinador ni modificar el rol del Administrador.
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
  if (normalizeBrigadistaKey(target.nombre) === 'eriks') {
    throw new Error('El rol de ErikS (Coordinador General) está protegido.');
  }

  const nowIso = new Date().toISOString();
  return listaUsuarios.map((u) => {
    if (u.id !== usuarioId) return u;
    return {
      ...u,
      rol: nuevoRol,
      isAdmin: false,
      especialidadCurador: null,
      designadoPor: null,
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

export interface EditarPerfilUsuarioInput {
  nombre?: string;
  brigada?: BrigadaAsignacion;
  pin?: string;
  rol?: RolBrigadista;
  especialidadCurador?: string | null;
  estadoAprobacion?: EstadoAprobacionBrigadista;
}

export interface EditarPerfilUsuarioResultado {
  listaActualizada: BrigadistaProfile[];
  anterior: BrigadistaProfile;
  actualizado: BrigadistaProfile;
  camposModificados: string[];
}

/**
 * Permite editar el perfil de un usuario CBLS:
 * - El propio usuario (aprobado en sesión, o pendiente verificando su PIN actual de 4 dígitos)
 *   puede corregir su nombre, su brigada cantonal (Tarrazú, Dota, León Cortés) y su PIN personal.
 * - El Administrador (Jorge C) tiene potestad total para editar cualquier campo del perfil
 *   (nombre, brigada, PIN, rol, especialidad de curador y estado de aprobación), protegiendo
 *   únicamente la integridad de la cuenta Admin y de ErikS como Coordinador General.
 * - El Coordinador (ErikS) puede editar perfiles de brigadistas, curadores y aliados
 *   (sin modificar al Admin ni asignar el rol de Coordinador).
 */
export function editarPerfilUsuarioCBLS(
  listaUsuarios: BrigadistaProfile[] = [],
  usuarioObjetivoId: string,
  cambios: EditarPerfilUsuarioInput,
  actorUsuario?: UsuarioPermisoInput,
  opciones?: { pinActualVerificacion?: string },
): EditarPerfilUsuarioResultado {
  const target = listaUsuarios.find((u) => u.id === usuarioObjetivoId);
  if (!target) {
    throw new Error('No se encontró el perfil de usuario seleccionado.');
  }

  const permisosActor = obtenerPermisosUsuarioCBLS(actorUsuario);
  const actorNombre =
    actorUsuario && 'nombre' in actorUsuario && typeof actorUsuario.nombre === 'string'
      ? actorUsuario.nombre.trim()
      : actorUsuario &&
          'observerName' in actorUsuario &&
          typeof actorUsuario.observerName === 'string'
        ? actorUsuario.observerName.trim()
        : '';
  const actorId =
    actorUsuario && 'id' in actorUsuario && typeof actorUsuario.id === 'string'
      ? actorUsuario.id
      : actorUsuario &&
          'userId' in actorUsuario &&
          typeof actorUsuario.userId === 'string'
        ? actorUsuario.userId
        : '';

  const actorIsAdmin = Boolean(actorUsuario) && permisosActor.rol === ROLES_CBLS.ADMIN;
  const actorIsCoordinator =
    Boolean(actorUsuario) && permisosActor.rol === ROLES_CBLS.COORDINADOR;
  const isSelf =
    Boolean(actorUsuario) &&
    ((Boolean(actorId) && actorId === target.id) ||
      (Boolean(actorNombre) &&
        normalizeBrigadistaKey(actorNombre) === normalizeBrigadistaKey(target.nombre)));

  const pinVerif = String(opciones?.pinActualVerificacion || '').trim();
  const isPendingSelfWithPin =
    target.estadoAprobacion === ESTADOS_APROBACION_CBLS.PENDIENTE &&
    Boolean(pinVerif) &&
    PIN_REGEX.test(pinVerif);

  if (isPendingSelfWithPin && target.pin !== pinVerif) {
    throw new Error(
      'El PIN actual de 4 dígitos no coincide con el registrado en tu solicitud.',
    );
  }

  const targetKey = normalizeBrigadistaKey(target.nombre);
  const targetIsAdmin =
    target.isAdmin || target.rol === ROLES_CBLS.ADMIN || targetKey === 'jorge c';
  const targetIsErikS = targetKey === 'eriks';
  const targetIsCoordinator =
    target.rol === ROLES_CBLS.COORDINADOR || targetIsErikS;

  // Authorization gate
  if (!isPendingSelfWithPin && !isSelf && !actorIsAdmin && !actorIsCoordinator) {
    throw new Error('No tienes permisos para editar este perfil de usuario.');
  }

  if (
    !isPendingSelfWithPin &&
    !actorIsAdmin &&
    actorIsCoordinator &&
    !isSelf &&
    (targetIsAdmin || targetIsCoordinator)
  ) {
    throw new Error(
      'Solo el Administrador (Jorge C) puede modificar cuentas de Administrador o Coordinador.',
    );
  }

  const canEditPrivilegedFields =
    !isPendingSelfWithPin && (actorIsAdmin || (actorIsCoordinator && !isSelf));
  const camposModificados: string[] = [];

  // 1. Nombre / alias
  let nuevoNombre = target.nombre;
  if (cambios.nombre !== undefined) {
    const limpio = String(cambios.nombre).trim();
    if (limpio !== target.nombre) {
      if (targetIsAdmin || targetIsErikS) {
        throw new Error(
          `El nombre de ${target.nombre} está reservado por la estructura institucional del CBLS.`,
        );
      }
      if (limpio.length < 3 || limpio.length > 80) {
        throw new Error('El nombre o alias debe tener entre 3 y 80 caracteres.');
      }
      const nuevoKey = normalizeBrigadistaKey(limpio);
      if (nuevoKey === 'jorge c' || nuevoKey === 'eriks') {
        throw new Error('Ese nombre está reservado para el Administrador o Coordinador.');
      }
      const duplicado = listaUsuarios.some(
        (u) =>
          u.id !== target.id &&
          u.estadoAprobacion !== ESTADOS_APROBACION_CBLS.ELIMINADO &&
          normalizeBrigadistaKey(u.nombre) === nuevoKey,
      );
      if (duplicado) {
        throw new Error(
          'Ya existe otro usuario registrado con ese nombre o alias.',
        );
      }
      nuevoNombre = limpio;
      camposModificados.push('nombre');
    }
  }

  // 2. Rol
  let nuevoRol: RolBrigadista = target.rol;
  if (cambios.rol !== undefined && cambios.rol !== target.rol) {
    if (!canEditPrivilegedFields) {
      throw new Error(
        'Solo el Administrador o Coordinador autorizado puede cambiar el rol de una cuenta.',
      );
    }
    if (targetIsAdmin) {
      throw new Error('El rol del Administrador principal no puede modificarse.');
    }
    if (targetIsErikS) {
      throw new Error('El rol de ErikS (Coordinador General) está protegido.');
    }
    if (cambios.rol === ROLES_CBLS.ADMIN) {
      throw new Error('No se puede asignar el rol de Administrador principal.');
    }
    if (cambios.rol === ROLES_CBLS.COORDINADOR && !actorIsAdmin) {
      throw new Error(
        'Solo el Administrador (Jorge C) puede asignar el rol de Coordinador.',
      );
    }
    nuevoRol = cambios.rol;
    camposModificados.push('rol');
  }

  // 3. Brigada
  let nuevaBrigada: BrigadaAsignacion = target.brigada;
  if (targetIsErikS) {
    nuevaBrigada = COORDINADOR_GENERAL_LABEL;
  } else if (nuevoRol === ROLES_CBLS.ALIADO) {
    nuevaBrigada = ALIADO_COMUNITARIO_LABEL;
    if (nuevaBrigada !== target.brigada) {
      camposModificados.push('brigada');
    }
  } else if (cambios.brigada !== undefined && cambios.brigada !== target.brigada) {
    if (!isValidBrigada(cambios.brigada)) {
      throw new Error(
        'Selecciona una brigada cantonal válida: Tarrazú, Dota o León Cortés.',
      );
    }
    nuevaBrigada = cambios.brigada;
    camposModificados.push('brigada');
  } else if (!isValidBrigada(nuevaBrigada)) {
    // Switching from Aliado -> Brigadista/Curador/Coordinador requires a cantonal brigade
    nuevaBrigada = 'Tarrazú';
    camposModificados.push('brigada');
  }

  // 4. PIN personal de 4 dígitos
  let nuevoPin = target.pin;
  if (cambios.pin !== undefined && String(cambios.pin).trim() !== '') {
    const pinLimpio = String(cambios.pin).trim();
    if (pinLimpio !== target.pin) {
      if (targetIsAdmin) {
        throw new Error('El PIN del Administrador principal está protegido.');
      }
      if (!PIN_REGEX.test(pinLimpio)) {
        throw new Error('El PIN debe tener exactamente 4 dígitos numéricos.');
      }
      nuevoPin = pinLimpio;
      camposModificados.push('PIN');
    }
  }

  // 5. Especialidad de Curador Taxonómico
  let nuevaEspecialidad: string | null =
    nuevoRol === ROLES_CBLS.CURADOR
      ? target.especialidadCurador || 'General'
      : null;
  let nuevoDesignadoPor: string | null =
    nuevoRol === ROLES_CBLS.CURADOR ? target.designadoPor || null : null;

  if (nuevoRol === ROLES_CBLS.CURADOR) {
    if (cambios.especialidadCurador !== undefined) {
      const espLimpia =
        String(cambios.especialidadCurador || '').trim().slice(0, 120) || 'General';
      if (espLimpia !== (target.especialidadCurador || 'General')) {
        if (!canEditPrivilegedFields && !isSelf) {
          throw new Error('No tienes permisos para editar la especialidad.');
        }
        nuevaEspecialidad = espLimpia;
        camposModificados.push('especialidad');
      }
    }
    if (!nuevoDesignadoPor && actorNombre) {
      nuevoDesignadoPor = `${actorNombre} (${permisosActor.etiquetaRol})`;
    }
  } else {
    nuevaEspecialidad = null;
    nuevoDesignadoPor = null;
  }

  // 6. Estado de aprobación
  let nuevoEstado: EstadoAprobacionBrigadista = target.estadoAprobacion;
  let nuevoAprobadoPor: string | null = target.aprobadoPor ?? null;
  if (
    cambios.estadoAprobacion !== undefined &&
    cambios.estadoAprobacion !== target.estadoAprobacion
  ) {
    if (!canEditPrivilegedFields) {
      throw new Error(
        'Solo el Administrador o Coordinador puede cambiar el estado de aprobación.',
      );
    }
    if (targetIsAdmin || targetIsErikS) {
      throw new Error(
        'El estado de aprobación del Administrador y Coordinador General no puede modificarse.',
      );
    }
    if (
      cambios.estadoAprobacion !== ESTADOS_APROBACION_CBLS.APROBADO &&
      cambios.estadoAprobacion !== ESTADOS_APROBACION_CBLS.PENDIENTE &&
      cambios.estadoAprobacion !== ESTADOS_APROBACION_CBLS.RECHAZADO
    ) {
      throw new Error('Estado de aprobación no válido.');
    }
    nuevoEstado = cambios.estadoAprobacion;
    nuevoAprobadoPor =
      nuevoEstado === ESTADOS_APROBACION_CBLS.APROBADO
        ? `${actorNombre || 'Jorge C'} (${permisosActor.etiquetaRol})`
        : null;
    camposModificados.push('estado');
  }

  if (camposModificados.length === 0) {
    return {
      listaActualizada: listaUsuarios,
      anterior: target,
      actualizado: target,
      camposModificados: [],
    };
  }

  const nowIso = new Date().toISOString();
  const actualizado: BrigadistaProfile = {
    ...target,
    nombre: nuevoNombre,
    brigada: nuevaBrigada,
    pin: nuevoPin,
    rol: nuevoRol,
    isAdmin: nuevoRol === ROLES_CBLS.ADMIN,
    especialidadCurador: nuevaEspecialidad,
    designadoPor: nuevoDesignadoPor,
    estadoAprobacion: nuevoEstado,
    aprobadoPor: nuevoAprobadoPor,
    actualizadoEn: nowIso,
  };

  const listaActualizada = listaUsuarios.map((u) =>
    u.id === target.id ? actualizado : u,
  );

  return {
    listaActualizada,
    anterior: target,
    actualizado,
    camposModificados,
  };
}

/**
 * Determina si el actor (Jorge C Admin, ErikS o cualquier Coordinador) puede eliminar
 * a un integrante del equipo/ranking. Nunca permite eliminar al Admin ni a ningún Coordinador.
 */
export function puedeEliminarUsuarioCBLS(
  actorUsuario: UsuarioPermisoInput,
  objetivo:
    | Partial<BrigadistaProfile>
    | {
        id?: string;
        nombre?: string;
        rol?: RolBrigadista;
        brigada?: BrigadaAsignacion;
        isAdmin?: boolean;
        estadoAprobacion?: EstadoAprobacionBrigadista;
      }
    | null
    | undefined,
): boolean {
  if (!actorUsuario || !objetivo) return false;
  const permisosActor = obtenerPermisosUsuarioCBLS(actorUsuario);
  const actorAutorizado =
    permisosActor.rol === ROLES_CBLS.ADMIN ||
    permisosActor.rol === ROLES_CBLS.COORDINADOR;
  if (!actorAutorizado) return false;

  if (objetivo.estadoAprobacion === ESTADOS_APROBACION_CBLS.ELIMINADO) {
    return false;
  }

  const targetKey = normalizeBrigadistaKey(objetivo.nombre || '');
  const targetRol = normalizeRolCBLS(objetivo.rol, objetivo.nombre, objetivo.isAdmin);
  const targetEsAdmin =
    Boolean(objetivo.isAdmin) ||
    targetRol === ROLES_CBLS.ADMIN ||
    targetKey === 'jorge c';
  const targetEsCoordinador =
    targetRol === ROLES_CBLS.COORDINADOR ||
    targetKey === 'eriks' ||
    objetivo.brigada === COORDINADOR_GENERAL_LABEL;

  if (targetEsAdmin || targetEsCoordinador) {
    return false;
  }

  return true;
}

/**
 * Elimina a una persona (brigadista, curador o aliado) del padrón activo y del ranking CBLS.
 * Solo autorizado para el Administrador (Jorge C) o cualquier Coordinador (incluido ErikS).
 * Protege estrictamente al Administrador y a todos los Coordinadores.
 */
export function eliminarUsuarioCBLS(
  listaUsuarios: BrigadistaProfile[] = [],
  usuarioObjetivoId: string,
  actorUsuario: UsuarioPermisoInput,
): {
  listaActualizada: BrigadistaProfile[];
  eliminado: BrigadistaProfile;
} {
  const permisosActor = obtenerPermisosUsuarioCBLS(actorUsuario);
  if (
    permisosActor.rol !== ROLES_CBLS.ADMIN &&
    permisosActor.rol !== ROLES_CBLS.COORDINADOR
  ) {
    throw new Error(
      'Solo el Administrador (Jorge C) o un Coordinador puede eliminar personas del equipo.',
    );
  }

  const target = listaUsuarios.find((u) => u.id === usuarioObjetivoId);
  if (!target) {
    throw new Error('No se encontró la persona seleccionada en el padrón.');
  }

  if (!puedeEliminarUsuarioCBLS(actorUsuario, target)) {
    throw new Error(
      'No está permitido eliminar al Administrador ni a ningún Coordinador.',
    );
  }

  const nowIso = new Date().toISOString();
  const eliminado: BrigadistaProfile = {
    ...target,
    estadoAprobacion: ESTADOS_APROBACION_CBLS.ELIMINADO,
    aprobadoPor: null,
    especialidadCurador: null,
    designadoPor: null,
    actualizadoEn: nowIso,
  };

  return {
    listaActualizada: listaUsuarios.map((u) =>
      u.id === target.id ? eliminado : u,
    ),
    eliminado,
  };
}

/**
 * Resuelve la brigada/asignación de un observador a partir del padrón de brigadistas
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
  if (match) {
    if (match.rol === ROLES_CBLS.ALIADO) return ALIADO_COMUNITARIO_LABEL;
    if (isValidBrigadaAsignacion(match.brigada)) {
      return match.brigada;
    }
  }
  return 'Tarrazú';
}

export function resolveRolForObserver(
  observerName: string | null | undefined,
  brigadistas: BrigadistaProfile[] = [],
  fallbackRol?: RolBrigadista,
): RolBrigadista {
  if (!observerName) return fallbackRol || ROLES_CBLS.BRIGADISTA;
  const target = normalizeBrigadistaKey(observerName);
  if (target === 'jorge c') return ROLES_CBLS.ADMIN;
  if (target === 'eriks') return ROLES_CBLS.COORDINADOR;
  const match = brigadistas.find(
    (u) => normalizeBrigadistaKey(u.nombre) === target,
  );
  if (match) {
    return normalizeRolCBLS(match.rol, match.nombre, match.isAdmin);
  }
  return fallbackRol || ROLES_CBLS.BRIGADISTA;
}
