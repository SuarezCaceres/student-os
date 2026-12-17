import React, { useEffect, useState } from 'react';
import { useAuthState } from './components/auth/useAuthState';
import { LandingPage } from './components/landing/LandingPage';
import { clearLegacyLocalData } from './utils/accountDataCleanup';
import { mayHaveStoredSession } from './utils/storedSession';

const loadApp = () => import('./App');

/**
 * Entrada de la web. Sin sesión solo se descarga la landing; la app (tableros, gym, calendario y sincronización) va en
 * otro archivo que se pide al haber sesión. Una vez dentro, `App` sigue montada aunque se cierre la sesión: es ella
 * quien termina el cierre (subir lo pendiente, limpiar la cola) y vuelve a mostrar la landing.
 */
export const AppRoot: React.FC = () => {
  const { status, isSignedIn } = useAuthState();
  const [sessionExpected] = useState(mayHaveStoredSession);
  const [LoadedApp, setLoadedApp] = useState<React.ComponentType | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  // Spec 009 (C14): lo que dejó el prototipo en este navegador se borra sin subirlo, haya o no sesión.
  useEffect(() => {
    clearLegacyLocalData();
  }, []);

  // Quien ya tenía sesión no espera dos veces: la app se va descargando mientras Supabase la restaura.
  useEffect(() => {
    if (sessionExpected) loadApp().catch(() => undefined);
  }, [sessionExpected]);

  useEffect(() => {
    if (!isSignedIn || LoadedApp) return;
    let cancelled = false;
    loadApp()
      .then((module) => {
        if (!cancelled) setLoadedApp(() => module.default);
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [isSignedIn, LoadedApp]);

  if (LoadedApp) return <LoadedApp />;
  if (isSignedIn && loadFailed) return <AppLoadError />;
  // Con una sesión por restaurar no se pinta la landing: sería un parpadeo para quien ya había entrado.
  if (isSignedIn || (status === 'loading' && sessionExpected)) {
    return <div className="min-h-screen bg-[var(--bg)]" aria-busy="true" />;
  }
  return <LandingPage />;
};

/** La app no se pudo descargar (sin red o justo durante una actualización). Los datos guardados no se tocan. */
const AppLoadError: React.FC = () => (
  <main className="grid min-h-screen place-items-center bg-[var(--bg)] px-6 text-[var(--ink)]">
    <div role="alert" className="max-w-sm text-center">
      <p className="text-lg font-semibold">No se pudo abrir StudentOS</p>
      <p className="mt-2 text-sm text-[var(--muted)]">Revisa tu conexión y vuelve a intentarlo. Tus datos siguen guardados.</p>
      <button type="button" onClick={() => window.location.reload()} className="t-btn t-btn-primary mt-5 min-h-[44px] px-5">
        Reintentar
      </button>
    </div>
  </main>
);
