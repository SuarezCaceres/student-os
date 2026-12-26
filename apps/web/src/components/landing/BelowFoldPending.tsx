import React from 'react';

interface BelowFoldPendingProps {
  failed: boolean;
  onRetry: () => void;
  /** Al recargar o volver atrás: tan alto como las secciones, para que el navegador pueda recuperar la altura de antes. */
  reserveHeight: boolean;
}

/** Hueco debajo del Hero mientras llegan las secciones: deja sitio para bajar y, si no se pudieron descargar, lo explica. */
export const BelowFoldPending: React.FC<BelowFoldPendingProps> = ({ failed, onRetry, reserveHeight }) => (
  <div className={`grid justify-items-center px-5 pt-20 ${reserveHeight ? 'min-h-[12000px]' : 'min-h-screen'}`}>
    {failed && (
      <div role="alert" className="max-w-sm text-center">
        <p className="text-lg text-[var(--ink)]">No se pudo cargar el resto de la página</p>
        <p className="mt-2 text-base text-[var(--muted)]">Revisa tu conexión y vuelve a intentarlo.</p>
        <button type="button" onClick={onRetry} className="t-btn t-btn-primary mt-5 min-h-[44px] px-5">
          Reintentar
        </button>
      </div>
    )}
  </div>
);
