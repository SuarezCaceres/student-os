import React, { useCallback, useRef, useState } from 'react';
import { ModuleCard } from './ModuleCard';
import { ModuleDialog } from './ModuleDialog';
import { SHOWCASE_MODULES, type ModuleId } from './modules/modulesShowcase';

/**
 * «Conoce la app» (spec 017): una tarjeta por módulo; su botón «+» abre un popup con 3 pantallas reales de ese módulo.
 */
export const ModulesSection: React.FC = () => {
  const [openId, setOpenId] = useState<ModuleId | null>(null);
  const [openKey, setOpenKey] = useState(0);
  const triggerRef = useRef<HTMLElement | null>(null);

  const open = useCallback((id: ModuleId, trigger: HTMLButtonElement) => {
    triggerRef.current = trigger;
    setOpenKey((k) => k + 1);
    setOpenId(id);
  }, []);
  const close = useCallback(() => setOpenId(null), []);

  return (
    <section id="conoce-la-app" className="relative border-b border-[var(--line)] bg-[var(--bg)] py-16 sm:py-24" aria-labelledby="conoce-la-app-title">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 id="conoce-la-app-title" className="text-3xl font-semibold tracking-[-0.03em] text-[var(--ink)] sm:text-4xl">
            Conoce la app <span className="text-[var(--action)]">por dentro</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[var(--muted)]">
            Estas son las pantallas que usarás cada día. Pulsa el «+» de una tarjeta para recorrerlas paso a paso.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6">
          {SHOWCASE_MODULES.map((module) => (
            <ModuleCard key={module.id} module={module} onOpen={(trigger) => open(module.id, trigger)} />
          ))}
        </div>
      </div>

      <ModuleDialog module={SHOWCASE_MODULES.find((m) => m.id === openId) ?? null} openKey={openKey} returnFocusRef={triggerRef} onClose={close} />
    </section>
  );
};
