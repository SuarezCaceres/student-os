import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { LazyModule } from '../../utils/lazyModule';
import { reloadPage } from '../../utils/reloadPage';
import { ModalShell } from './ModalShell';

interface LazyPendingProps {
  module: LazyModule<unknown>;
  /** Nombre visible de lo que se está abriendo («Kanban», «Agregar rápido»…). */
  label: string;
}

const ERROR_TEXT = 'Revisa tu conexión y vuelve a intentarlo. Tus datos siguen guardados.';

/** Pide el trozo al montarse. Quien lo usa deja de pintarse en cuanto el trozo está listo. */
function useLazyLoad(module: LazyModule<unknown>): { failed: boolean; retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    module.load().catch(() => {
      if (cancelled) return;
      // Con red y tras reintentar, lo normal es que el archivo ya no exista porque se publicó otra versión: solo lo arregla
      // recargar. Sin red no se recarga: se perdería la app, que sí funciona.
      if (attempt > 0 && navigator.onLine) reloadPage();
      else setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [module, attempt]);

  const retry = () => {
    setFailed(false);
    setAttempt((n) => n + 1);
  };
  return { failed, retry };
}

const RetryButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button type="button" onClick={onClick} className="t-btn t-btn-primary min-h-[44px] px-5">
    <RefreshCw className="w-4 h-4" aria-hidden="true" />
    <span>Reintentar</span>
  </button>
);

/** Pestaña que aún se descarga. El alto mínimo evita que el pie suba y vuelva a bajar al llegar el contenido. */
export const LazyViewPending: React.FC<LazyPendingProps> = ({ module, label }) => {
  const { failed, retry } = useLazyLoad(module);

  return (
    <div className="min-h-[70vh]">
      {failed ? (
        <div role="alert" className="t-card mx-auto max-w-md p-6 text-center">
          <p className="text-base font-medium text-[var(--ink)]">No se pudo abrir {label}</p>
          <p className="mt-2 mb-5 text-sm text-[var(--muted)]">{ERROR_TEXT}</p>
          <RetryButton onClick={retry} />
        </div>
      ) : (
        <div role="status" className="t-card p-6">
          <p className="text-sm text-[var(--muted)]">Cargando {label}…</p>
          <div aria-hidden="true" className="mt-6 space-y-4">
            {[0, 1, 2, 3].map((n) => (
              <div key={n} className="h-5 rounded-full bg-[var(--surface-2)] motion-safe:animate-pulse" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/** Ventana que aún se descarga: un aviso que no roba el foco, para que la ventana real lo devuelva luego a quien la abrió. */
export const LazyDialogPending: React.FC<LazyPendingProps & { onClose: () => void }> = ({ module, label, onClose }) => {
  const { failed, retry } = useLazyLoad(module);

  if (failed) {
    return (
      <ModalShell isOpen onClose={onClose} title={`No se pudo abrir «${label}»`} maxWidth="md" footer={<RetryButton onClick={retry} />}>
        <p role="alert" className="text-sm text-[var(--muted)]">
          {ERROR_TEXT}
        </p>
      </ModalShell>
    );
  }
  return (
    <div
      role="status"
      className="fixed bottom-[var(--bottom-bar-h)] lg:bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] px-4 py-2 text-[13px] text-[var(--ink)] shadow-lg"
    >
      Abriendo «{label}»…
    </div>
  );
};
