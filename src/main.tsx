import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {
  idbGetAllChangeLogs,
  idbGetAllMediaCaptures,
  idbGetAllOutboxItems,
  idbGetAllSightings,
  idbGetAllSpecies,
  idbGetAllSyncLogs,
} from './utils/indexedDb';
import { registerServiceWorker } from './utils/registerSw';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  exportStatus: string | null;
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: '',
    exportStatus: null,
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Fallo inesperado en la interfaz de campo.',
      exportStatus: null,
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Bitácora CBLS ErrorBoundary:', error, info);
  }

  private handleEmergencyJsonExport = async () => {
    try {
      const [species, sightings, syncLogs, changeLogs, pendingOutbox, media] =
        await Promise.all([
          idbGetAllSpecies().catch(() => []),
          idbGetAllSightings().catch(() => []),
          idbGetAllSyncLogs().catch(() => []),
          idbGetAllChangeLogs().catch(() => []),
          idbGetAllOutboxItems().catch(() => []),
          idbGetAllMediaCaptures().catch(() => []),
        ]);
      const payload = JSON.stringify(
        {
          application: 'Bitácora CBLS',
          corridor: 'Corredor Biológico Los Santos, Costa Rica',
          exportedAt: new Date().toISOString(),
          emergencyRecovery: true,
          version: 3,
          species,
          sightings,
          syncLogs,
          changeLogs,
          pendingOutbox,
          pendingMedia: media
            .filter((m) => !m.uploadedUrl)
            .map(({ blob: _omitBlob, ...meta }) => meta),
        },
        null,
        2,
      );
      const blob = new Blob([payload], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
      const link = document.createElement('a');
      link.href = url;
      link.download = `Respaldo_Emergencia_CBLS_${stamp}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      this.setState({
        exportStatus: `Respaldo descargado: ${species.length} especies, ${sightings.length} avistamientos y ${pendingOutbox.length} en cola local.`,
      });
    } catch {
      this.setState({
        exportStatus: 'No se pudo generar el archivo de respaldo local.',
      });
    }
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex min-h-dvh flex-col items-center justify-center bg-background p-6 text-center text-foreground"
        >
          <div className="max-w-md space-y-4 rounded-card border border-border bg-surface p-6">
            <h1 className="text-xl font-semibold text-foreground">
              Interrupción temporal en Bitácora CBLS
            </h1>
            <p className="text-sm text-muted">
              Tus datos de campo y cola pendiente permanecen resguardados en IndexedDB ({this.state.message}).
            </p>
            {this.state.exportStatus && (
              <p className="rounded-control border border-primary/40 bg-primary/10 px-3 py-2 text-xs text-primary">
                {this.state.exportStatus}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => void this.handleEmergencyJsonExport()}
                className="inline-flex min-h-11 items-center justify-center rounded-control border border-amber-400/50 bg-amber-500/20 px-4 text-sm font-semibold text-amber-100"
              >
                Exportar respaldo JSON
              </button>
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '', exportStatus: null })}
                className="inline-flex min-h-11 items-center justify-center rounded-control border border-border bg-surface-elevated px-4 text-sm font-semibold text-foreground"
              >
                Continuar sin recargar
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex min-h-11 items-center justify-center rounded-control bg-primary px-5 text-sm font-semibold text-primary-foreground"
              >
                Recargar plataforma
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

registerServiceWorker();

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>,
);
