import React, { useCallback, useRef, useState } from 'react';
import { ModuleCard } from './ModuleCard';
import { ModuleDialog } from './ModuleDialog';
import { Reveal } from './motion/Reveal';
import { SHOWCASE_MODULES, type ModuleId } from './modules/modulesShowcase';

/**
 * Mosaico asimétrico (spec 022): dos tarjetas por fila desde 768 px, una ancha y una estrecha que se alternan, para
 * respetar la rejilla 2 × 2 de la spec 017. Por debajo, una columna.
 */
const SPANS = ['md:col-span-3', 'md:col-span-2', 'md:col-span-2', 'md:col-span-3'];

/**
 * «Conoce la app» (specs 017 y 022): una tarjeta por módulo; su botón «+» abre un popup con 3 pantallas reales de ese
 * módulo. Aparece al hacer scroll.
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
    <Reveal as="section" id="conoce-la-app" className="relative scroll-mt-20 py-20 sm:py-28" aria-labelledby="conoce-la-app-title">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <h2 id="conoce-la-app-title" className="max-w-2xl text-balance font-serif text-4xl font-normal leading-[1.05] tracking-[-0.02em] text-[var(--l-paper)] sm:text-5xl">
            Conoce la app por dentro
          </h2>
          <p className="max-w-sm text-pretty text-base leading-relaxed text-[var(--muted)]">
            Son las pantallas que usarás cada día. Pulsa el «+» de una tarjeta para recorrerlas paso a paso.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-5 md:gap-6">
          {SHOWCASE_MODULES.map((module, i) => (
            <ModuleCard key={module.id} module={module} className={SPANS[i]} onOpen={(trigger) => open(module.id, trigger)} />
          ))}
        </div>
      </div>

      <ModuleDialog module={SHOWCASE_MODULES.find((m) => m.id === openId) ?? null} openKey={openKey} returnFocusRef={triggerRef} onClose={close} />
    </Reveal>
  );
};
