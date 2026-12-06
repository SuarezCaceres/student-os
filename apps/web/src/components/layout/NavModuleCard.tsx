import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { NavTabDef } from './navTabs';

export interface NavModuleCardProps {
  tab: NavTabDef;
  onGo: () => void;
}

/**
 * Tarjeta del módulo dentro del panel de la barra superior (spec 019): título, frase y «Ir a…» sobre el cristal
 * (contraste del texto de la navegación) y, a la derecha, una tesela con el degradado del módulo y su icono grande.
 */
export const NavModuleCard: React.FC<NavModuleCardProps> = ({ tab, onGo }) => {
  const Icon = tab.Icon;
  return (
    <div className="flex items-stretch gap-4" data-nav-card={tab.id}>
      <div className="flex-1 min-w-0 py-1.5 pl-2 flex flex-col">
        <p className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--glass-ink)]">{tab.label}</p>
        <p className="mt-1 text-[13px] leading-snug text-[var(--glass-ink-muted)]">{tab.description}</p>
        {/* Sin tabulación: con teclado la propia pestaña ya lleva a la sección (el panel es solo una ayuda visual). */}
        <button
          type="button"
          tabIndex={-1}
          onClick={onGo}
          className="mt-auto pt-3 self-start inline-flex items-center gap-1.5 min-h-[32px] text-[13px] font-semibold text-[var(--glass-ink)] cursor-pointer hover:underline underline-offset-4"
        >
          Ir a {tab.label}
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
      <div
        aria-hidden="true"
        data-nav-card-tile=""
        className="relative w-[132px] h-[124px] shrink-0 rounded-[18px] overflow-hidden flex items-center justify-center"
        style={{ background: `linear-gradient(140deg, var(--mod-${tab.id}-from), var(--mod-${tab.id}-to))` }}
      >
        {/* Brillo de cristal sobre el degradado: decorativo. */}
        <span className="absolute inset-0 bg-[radial-gradient(120%_80%_at_20%_0%,rgba(255,255,255,0.28),transparent_60%)]" />
        <Icon className="relative w-12 h-12 text-[var(--mod-ink)]" strokeWidth={1.6} />
      </div>
    </div>
  );
};
