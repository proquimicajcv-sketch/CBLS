import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  CheckCircle2,
  CloudDownload,
  Crosshair,
  HardDrive,
  Loader2,
  MapPin,
  Radio,
  ShieldAlert,
  X,
} from 'lucide-react';
import type {
  AlertaEmergenciaCBLS,
  NotificacionInternaCBLS,
  SpeciesRecord,
  UserSession,
} from '../types/cbls';
import { formatBrigadaLabel } from '../utils/brigadistas';
import {
  contarEstadoCacheEspeciesCBLS,
  descargarPaqueteEspeciesOfflineCBLS,
  obtenerGeolocalizacionForzadaCBLS,
  type UbicacionForzadaCBLS,
} from '../utils/platformCore';
import { Button } from './ui';

const EMERGENCY_PRESETS = [
  'Emergencia médica / picadura o mordedura',
  'Extravío o desorientación en montaña',
  'Accidente o lesión en sendero',
  'Alerta de extracción ilegal o riesgo ambiental',
] as const;

function formatRelativeDate(iso?: string): string {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return iso;
  const diffMin = Math.max(0, Math.round((Date.now() - ts) / 60000));
  if (diffMin < 1) return 'Hace un momento';
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffH = Math.round(diffMin / 60);
  if (diffH < 24) return `Hace ${diffH} h`;
  try {
    return new Date(ts).toLocaleDateString('es-CR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

export const ActiveEmergencyBanner: React.FC<{
  alerts: AlertaEmergenciaCBLS[];
  canSupervise: boolean;
  onResolve: (alertaId: string) => Promise<{ ok: boolean; error?: string }>;
  onOpenMap?: () => void;
}> = ({ alerts, canSupervise, onResolve, onOpenMap }) => {
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!canSupervise || alerts.length === 0) return null;

  return (
    <div
      role="alert"
      className="border-b border-coral/60 bg-[#260c0a] px-4 py-3 text-emerald-50 sm:px-6"
    >
      <div className="mx-auto max-w-[90rem] space-y-2.5">
        {alerts.slice(0, 3).map((alerta) => (
          <div
            key={alerta.id}
            className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-coral/60 bg-coral/20 text-coral">
                <ShieldAlert className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-coral">
                  Alerta de Emergencia Activa · {formatRelativeDate(alerta.timestamp)}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-white">
                  {alerta.emisor}{' '}
                  <span className="font-normal text-emerald-200/85">
                    ({formatBrigadaLabel(alerta.brigada)})
                  </span>
                </p>
                <p className="mt-0.5 font-mono text-xs tabular-nums text-emerald-100/90">
                  GPS: {alerta.lat.toFixed(5)}, {alerta.lng.toFixed(5)} · Alt.{' '}
                  {alerta.altitud} m · Precisión ±{alerta.precisionMetros} m
                </p>
                {alerta.nota && (
                  <p className="mt-0.5 text-xs text-amber-200/95">
                    Detalle: {alerta.nota}
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {onOpenMap && (
                <button
                  type="button"
                  onClick={onOpenMap}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-[#0b1f18] px-3 text-xs font-semibold text-emerald-100 transition hover:border-emerald-400"
                >
                  <MapPin className="h-3.5 w-3.5 text-emerald-300" />
                  Mapa SIG
                </button>
              )}
              <Button
                tone="coral"
                disabled={busyId === alerta.id}
                onClick={async () => {
                  setBusyId(alerta.id);
                  try {
                    await onResolve(alerta.id);
                  } finally {
                    setBusyId(null);
                  }
                }}
                className="min-h-9 px-3 text-xs"
              >
                <Check className="h-3.5 w-3.5" />
                {busyId === alerta.id ? 'Actualizando...' : 'Marcar como atendida'}
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const EmergencyAlertModal: React.FC<{
  open: boolean;
  currentUser: UserSession | null;
  onClose: () => void;
  onTrigger: (input: {
    ubicacion: UbicacionForzadaCBLS;
    nota?: string;
  }) => Promise<{ ok: boolean; alerta?: AlertaEmergenciaCBLS; error?: string }>;
}> = ({ open, currentUser, onClose, onTrigger }) => {
  const [nota, setNota] = useState<string>('');
  const [phase, setPhase] = useState<'confirm' | 'locating' | 'sent' | 'gps_error'>(
    'confirm',
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentAlert, setSentAlert] = useState<AlertaEmergenciaCBLS | null>(null);

  useEffect(() => {
    if (open) {
      setPhase('confirm');
      setErrorMsg(null);
      setSentAlert(null);
      setNota('');
    }
  }, [open]);

  if (!open) return null;

  const handleConfirmSend = async (useFallbackCblsCenter = false) => {
    setErrorMsg(null);
    setPhase('locating');

    let ubicacion: UbicacionForzadaCBLS;
    if (useFallbackCblsCenter) {
      ubicacion = {
        lat: 9.5525,
        lng: -83.8065,
        altitud: 1800,
        precisionMetros: 2500,
        timestamp: new Date().toISOString(),
      };
    } else {
      try {
        ubicacion = await obtenerGeolocalizacionForzadaCBLS();
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'No se pudo obtener el GPS del dispositivo.',
        );
        setPhase('gps_error');
        return;
      }
    }

    const res = await onTrigger({
      ubicacion,
      nota: nota.trim() || undefined,
    });
    if (!res.ok) {
      setErrorMsg(res.error || 'No se pudo transmitir la alerta.');
      setPhase('confirm');
      return;
    }
    setSentAlert(res.alerta || null);
    setPhase('sent');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sos-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg rounded-2xl border border-coral/60 bg-[#0b1f18] p-5 text-emerald-50 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-emerald-900/70 pb-3.5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-coral/50 bg-coral/15 text-coral">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h2
                id="sos-modal-title"
                className="text-base font-bold text-white"
              >
                Alerta de Emergencia CBLS (SOS)
              </h2>
              <p className="mt-0.5 text-xs text-emerald-200/80">
                Emisor: <strong className="text-white">{currentUser?.observerName || 'Brigadista'}</strong>{' '}
                · {formatBrigadaLabel(currentUser?.brigada)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar alerta de emergencia"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-800/70 bg-[#071711] text-emerald-200 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {phase === 'confirm' && (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-coral/40 bg-coral/10 p-3.5 text-xs leading-relaxed text-emerald-50">
              <strong className="text-coral">ATENCIÓN:</strong> Estás a punto de
              emitir una alerta de emergencia. Se solicitará tu ubicación GPS
              exacta y se transmitirá de inmediato a los{' '}
              <strong>Delegados de Sector, Coordinadores y Administrador</strong>.
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-emerald-200">
                Motivo o situación (opcional)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {EMERGENCY_PRESETS.map((preset) => {
                  const selected = nota === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setNota(selected ? '' : preset)}
                      className={`rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                        selected
                          ? 'border-coral bg-coral/20 text-white'
                          : 'border-emerald-800/80 bg-[#071711] text-emerald-200/85 hover:border-emerald-600'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
              <textarea
                rows={2}
                maxLength={400}
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                placeholder="Describe brevemente el incidente, referencia del sendero o apoyo requerido..."
                className="mt-2 w-full rounded-xl border border-emerald-800/80 bg-[#071711] px-3 py-2 text-xs text-white placeholder:text-emerald-300/45 focus:border-coral focus:outline-none"
              />
            </div>

            {errorMsg && (
              <p className="rounded-lg border border-coral/40 bg-coral/10 px-3 py-2 text-xs text-coral">
                {errorMsg}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-emerald-900/70 pt-3.5">
              <Button tone="quiet" onClick={onClose} className="min-h-10 text-xs">
                Cancelar
              </Button>
              <Button
                tone="coral"
                onClick={() => void handleConfirmSend(false)}
                className="min-h-10 text-xs"
              >
                <Radio className="h-4 w-4" />
                Confirmar y enviar alerta GPS
              </Button>
            </div>
          </div>
        )}

        {phase === 'locating' && (
          <div className="my-6 flex flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-coral" />
            <p className="text-sm font-semibold text-white">
              Obteniendo coordenadas GPS de alta precisión...
            </p>
            <p className="text-xs text-emerald-200/75">
              Mantén la pantalla activa mientras se transmite la alerta al equipo de supervisión.
            </p>
          </div>
        )}

        {phase === 'gps_error' && (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-100">
              <p className="font-semibold text-amber-200">
                No se pudo obtener el GPS exacto
              </p>
              <p className="mt-1">{errorMsg}</p>
              <p className="mt-1.5 text-emerald-200/80">
                Puedes reintentar el GPS o enviar la alerta inmediatamente usando las coordenadas de referencia del Corredor Biológico Los Santos e indicando tu sector en la nota.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button tone="quiet" onClick={onClose} className="min-h-10 text-xs">
                Cancelar
              </Button>
              <Button
                tone="secondary"
                onClick={() => void handleConfirmSend(false)}
                className="min-h-10 text-xs"
              >
                <Crosshair className="h-3.5 w-3.5" />
                Reintentar GPS
              </Button>
              <Button
                tone="coral"
                onClick={() => void handleConfirmSend(true)}
                className="min-h-10 text-xs"
              >
                Enviar con ubicación de referencia
              </Button>
            </div>
          </div>
        )}

        {phase === 'sent' && sentAlert && (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-emerald-500/45 bg-emerald-500/10 p-4 text-xs text-emerald-100">
              <div className="flex items-center gap-2 font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Alerta transmitida a Delegados, Coordinadores y Administrador
              </div>
              <p className="mt-2 font-mono tabular-nums text-white">
                Lat: {sentAlert.lat.toFixed(6)} · Lng: {sentAlert.lng.toFixed(6)} ·
                Alt: {sentAlert.altitud} m (±{sentAlert.precisionMetros} m)
              </p>
              {sentAlert.nota && (
                <p className="mt-1.5 text-emerald-200/85">
                  Detalle: {sentAlert.nota}
                </p>
              )}
            </div>

            <div className="flex justify-end">
              <Button tone="primary" onClick={onClose} className="min-h-10 text-xs">
                Entendido
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const NotificationsModal: React.FC<{
  open: boolean;
  notifications: NotificacionInternaCBLS[];
  emergencyAlerts: AlertaEmergenciaCBLS[];
  canSuperviseAlerts: boolean;
  onMarkAllRead: () => Promise<void> | void;
  onResolveAlert: (alertaId: string) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}> = ({
  open,
  notifications,
  emergencyAlerts,
  canSuperviseAlerts,
  onMarkAllRead,
  onResolveAlert,
  onClose,
}) => {
  const [tab, setTab] = useState<'notificaciones' | 'alertas'>('notificaciones');
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.leido).length;
  const activeCount = emergencyAlerts.filter((a) => a.estado === 'activa').length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="notifs-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-emerald-800/80 bg-[#091a14] text-emerald-50 shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-emerald-900/70 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Bell className="h-4 w-4 text-emerald-300" />
            <h2
              id="notifs-modal-title"
              className="text-base font-bold text-white"
            >
              Centro de Notificaciones CBLS
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && tab === 'notificaciones' && (
              <button
                type="button"
                onClick={() => void onMarkAllRead()}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Marcar leídas
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar notificaciones"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-800/70 bg-[#071711] text-emerald-200 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {canSuperviseAlerts && (
          <div className="flex items-center gap-1 border-b border-emerald-900/70 bg-[#071711] px-5 py-2">
            <button
              type="button"
              onClick={() => setTab('notificaciones')}
              className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition ${
                tab === 'notificaciones'
                  ? 'bg-emerald-500/20 text-white'
                  : 'text-emerald-300/75 hover:text-white'
              }`}
            >
              Mis avisos ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('alertas')}
              className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition ${
                tab === 'alertas'
                  ? 'bg-coral/20 text-coral'
                  : 'text-emerald-300/75 hover:text-white'
              }`}
            >
              Alertas SOS ({activeCount} activas)
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto divide-y divide-emerald-900/60 p-2">
          {tab === 'notificaciones' ? (
            notifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-emerald-300/70">
                No tienes notificaciones pendientes. Aquí recibirás avisos cuando tus avistamientos sean verificados o ante alertas del corredor.
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`flex items-start gap-3 rounded-xl px-3.5 py-3 ${
                    notif.leido ? 'opacity-75' : 'bg-emerald-500/10'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                      notif.tipo === 'emergencia'
                        ? 'bg-coral/20 text-coral'
                        : notif.tipo === 'validacion'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-cyan-500/15 text-cyan-300'
                    }`}
                  >
                    {notif.tipo === 'emergencia' ? (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    ) : notif.tipo === 'validacion' ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <Bell className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs leading-relaxed text-emerald-50">
                      {notif.mensaje}
                    </p>
                    <p className="mt-1 text-[11px] text-emerald-300/65">
                      {formatRelativeDate(notif.fecha)}
                      {!notif.leido && ' · Nuevo'}
                    </p>
                  </div>
                </div>
              ))
            )
          ) : emergencyAlerts.length === 0 ? (
            <div className="p-8 text-center text-xs text-emerald-300/70">
              No se han registrado alertas de emergencia en el corredor.
            </div>
          ) : (
            emergencyAlerts.map((alerta) => (
              <div
                key={alerta.id}
                className="flex flex-col gap-2 rounded-xl px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white">
                    {alerta.emisor} · {formatBrigadaLabel(alerta.brigada)}
                    <span
                      className={`ml-2 font-mono text-[11px] ${
                        alerta.estado === 'activa'
                          ? 'text-coral'
                          : 'text-emerald-300'
                      }`}
                    >
                      {alerta.estado === 'activa' ? 'ACTIVA' : 'ATENDIDA'}
                    </span>
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] tabular-nums text-emerald-200/85">
                    {alerta.lat.toFixed(5)}, {alerta.lng.toFixed(5)} · Alt.{' '}
                    {alerta.altitud} m (±{alerta.precisionMetros} m)
                  </p>
                  {alerta.nota && (
                    <p className="mt-0.5 text-xs text-amber-200/90">
                      {alerta.nota}
                    </p>
                  )}
                  <p className="mt-0.5 text-[11px] text-emerald-300/65">
                    {formatRelativeDate(alerta.timestamp)}
                    {alerta.atendidaPor ? ` · Atendida por ${alerta.atendidaPor}` : ''}
                  </p>
                </div>

                {alerta.estado === 'activa' && (
                  <Button
                    tone="coral"
                    disabled={busyId === alerta.id}
                    onClick={async () => {
                      setBusyId(alerta.id);
                      try {
                        await onResolveAlert(alerta.id);
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="min-h-8 shrink-0 px-2.5 text-xs"
                  >
                    {busyId === alerta.id ? '...' : 'Atender'}
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

const AUTO_PRELOAD_STORAGE_KEY = 'cbls_auto_preload_species_v1';

export const OfflineSpeciesCacheBar: React.FC<{
  species: SpeciesRecord[];
}> = ({ species }) => {
  const [cachedCount, setCachedCount] = useState<number>(0);
  const [totalUrls, setTotalUrls] = useState<number>(species.length);
  const [missingCount, setMissingCount] = useState<number>(0);
  const [running, setRunning] = useState<boolean>(false);
  const [autoPreloadEnabled, setAutoPreloadEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(AUTO_PRELOAD_STORAGE_KEY);
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [progress, setProgress] = useState<{
    procesadas: number;
    total: number;
    exitosas: number;
    fallidas: number;
  } | null>(null);
  const lastAutoPreloadSignatureRef = React.useRef<string>('');

  const runPreload = React.useCallback(
    async (forceRefresh = false) => {
      if (running || species.length === 0) return;
      setRunning(true);
      try {
        const res = await descargarPaqueteEspeciesOfflineCBLS(
          species,
          (state) => {
            setProgress(state);
          },
          { forceRefresh },
        );
        setProgress({
          procesadas: res.total,
          total: res.total,
          exitosas: res.exitosas,
          fallidas: res.fallidas,
        });
        const statusNow = await contarEstadoCacheEspeciesCBLS(species);
        setCachedCount(statusNow.cachedCount);
        setTotalUrls(statusNow.totalUrls);
        setMissingCount(statusNow.missingCount);
      } catch {
        // Ignore cache API errors in restricted environments
      } finally {
        setRunning(false);
      }
    },
    [running, species],
  );

  useEffect(() => {
    let active = true;
    void contarEstadoCacheEspeciesCBLS(species).then((status) => {
      if (!active) return;
      setCachedCount(status.cachedCount);
      setTotalUrls(status.totalUrls);
      setMissingCount(status.missingCount);

      const navConn = (
        navigator as Navigator & { connection?: { saveData?: boolean } }
      ).connection;
      const sig = `${species.length}:${status.missingCount}`;
      const shouldAutoPreload =
        autoPreloadEnabled &&
        status.missingCount > 0 &&
        lastAutoPreloadSignatureRef.current !== sig &&
        typeof navigator !== 'undefined' &&
        navigator.onLine &&
        !navConn?.saveData &&
        species.length > 0;

      if (shouldAutoPreload) {
        lastAutoPreloadSignatureRef.current = sig;
        window.setTimeout(() => {
          if (active && navigator.onLine) {
            void runPreload(false);
          }
        }, 2000);
      }
    });
    return () => {
      active = false;
    };
  }, [autoPreloadEnabled, species, runPreload]);

  const toggleAutoPreload = () => {
    setAutoPreloadEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(AUTO_PRELOAD_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const pct =
    progress && progress.total > 0
      ? Math.round((progress.procesadas / progress.total) * 100)
      : 0;

  return (
    <div className="rounded-2xl border border-emerald-800/70 bg-[#091a14] p-4 text-emerald-50">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-500/15 text-emerald-300">
            <HardDrive className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white">
              Caché offline de fotografías ({species.length} especies)
            </p>
            <p className="mt-0.5 text-[11px] text-emerald-300/75">
              {running && progress
                ? `Descargando ${progress.procesadas}/${progress.total} imágenes (${progress.exitosas} actualizadas en caché)...`
                : missingCount > 0
                  ? `${cachedCount}/${totalUrls} fotos guardadas · faltan ${missingCount} imágenes nuevas por descargar.`
                  : cachedCount > 0
                    ? `${cachedCount}/${totalUrls} fotografías actualizadas y listas para uso 100% offline.`
                    : `Descarga las imágenes del catálogo para consultar especies sin señal en el corredor.`}
            </p>
            <label className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-emerald-200/80">
              <input
                type="checkbox"
                checked={autoPreloadEnabled}
                onChange={toggleAutoPreload}
                className="h-3.5 w-3.5 rounded border-emerald-700 bg-[#071711] accent-emerald-400"
              />
              Descargar automáticamente imágenes nuevas al tener señal
            </label>
          </div>
        </div>

        <button
          type="button"
          disabled={running || species.length === 0}
          onClick={() => void runPreload(true)}
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-60"
        >
          {running ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <CloudDownload className="h-3.5 w-3.5" />
          )}
          {running
            ? `${pct}%`
            : missingCount > 0
              ? `Descargar ${missingCount} nuevas`
              : cachedCount > 0
                ? 'Actualizar imágenes'
                : 'Descargar paquete offline'}
        </button>
      </div>

      {running && progress && progress.total > 0 && (
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#05100c]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-green-300 transition-all duration-300"
            style={{ width: `${Math.max(4, pct)}%` }}
          />
        </div>
      )}
    </div>
  );
};
