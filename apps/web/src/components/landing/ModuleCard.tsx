import React from 'react';
import { Plus } from 'lucide-react';
import { useIsDark } from '../../hooks/useIsDark';
import { showcaseImageSrc, type ShowcaseModule } from './modules/modulesShowcase';

interface ModuleCardProps {
  module: ShowcaseModule;
  /** Recibe el botón pulsado para devolverle el foco al cerrar el popup. */
  onOpen: (trigger: HTMLButtonElement) => void;
}

/** Tarjeta de un módulo: portada con la primera pantalla, nombre y botón «+» que abre el popup. */
export const ModuleCard: React.FC<ModuleCardProps> = ({ module, onOpen }) => {
  const theme = useIsDark() ? 'dark' : 'light';
  return (
    <article className="group overflow-hidden rounded-[20px] border border-[var(--line-strong)] bg-[var(--surface)] shadow-sm transition-shadow hover:shadow-lg motion-reduce:transition-none">
      <div className="aspect-[16/10] overflow-hidden bg-[var(--surface-2)]">
        <img
          src={showcaseImageSrc(module.id, 0, 'desktop', theme)}
          alt=""
          width={1440}
          height={900}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-top transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-[var(--line)] p-4 sm:px-5">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-semibold tracking-[-0.02em] text-[var(--ink)]">{module.title}</h3>
          <p className="truncate text-sm text-[var(--muted)]">{module.tagline}</p>
        </div>
        <button
          type="button"
          onClick={(event) => onOpen(event.currentTarget)}
          aria-haspopup="dialog"
          aria-label={`Ver ${module.title}`}
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--line-strong)] bg-[var(--surface-2)] text-[var(--ink)] transition-colors duration-150 hover:border-[var(--action)] hover:bg-[var(--action)] hover:text-[var(--action-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--action)] motion-reduce:transition-none"
        >
          <Plus className="h-5 w-5 transition-transform duration-200 group-hover:rotate-90 motion-reduce:transition-none motion-reduce:group-hover:rotate-0" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
};
