import React from 'react';

/** Aviso cuando la primera sincronizacion tarda demasiado (sin red o con la API caida): se explica en vez de seguir cargando. */
export const ChoresOffline: React.FC = () => (
  <div className="t-card p-6" data-testid="chores-offline">
    <h3 className="text-base font-medium text-[var(--ink)]">Quehaceres</h3>
    <p role="status" className="text-[13px] text-[var(--muted)] mt-2">
      Sin conexión: tus quehaceres aparecerán cuando se sincronice tu cuenta
    </p>
  </div>
);

/** Esqueleto de carga mientras la lista base aun no esta lista. */
export const ChoresSkeleton: React.FC = () => (
  <div className="t-card p-6" role="status" aria-busy="true" aria-label="Cargando quehaceres" data-testid="chores-skeleton">
    <div className="h-5 w-32 rounded-full bg-[var(--surface-2)] motion-safe:animate-pulse" />
    <div className="h-3 w-48 rounded-full bg-[var(--surface-2)] mt-2 motion-safe:animate-pulse" />
    <div className="mt-6 space-y-4">
      {[0, 1, 2, 3].map((n) => (
        <div key={n} className="h-5 rounded-full bg-[var(--surface-2)] motion-safe:animate-pulse" />
      ))}
    </div>
  </div>
);
