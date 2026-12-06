import React, { useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import type { LearningResource, ResourceCategory } from '../../../types';
import { YoutubeIcon } from '../../common/YoutubeIcon';
import { TiktokIcon } from '../../common/TiktokIcon';
import { InstagramIcon } from '../../common/InstagramIcon';
import { AddSourceForm } from './AddSourceForm';
import { CategoryCard } from './CategoryCard';
import { SourceCard } from './SourceCard';
import { RESOURCE_CATEGORIES, categoryOf } from './cardCatalog';

/** `null` = vista de categorías; `'todas'` = todas las fuentes; o una categoría concreta. */
export type SourcesView = ResourceCategory | 'todas' | null;

interface SourcesPanelProps {
  week: number;
  resources: LearningResource[];
  view: SourcesView;
  onViewChange: (view: SourcesView) => void;
  onAdd: (resource: LearningResource) => void;
  onDelete: (id: string) => void;
}

const GRID = 'grid grid-cols-1 sm:grid-cols-2 gap-3';

/** Bóveda de fuentes de la semana: categorías → fuentes, con tarjetas (spec 018). */
export const SourcesPanel: React.FC<SourcesPanelProps> = ({
  week,
  resources,
  view,
  onViewChange,
  onAdd,
  onDelete,
}) => {
  const [showForm, setShowForm] = useState(false);

  const countOf = (id: ResourceCategory) => resources.filter((r) => categoryOf(r.category).id === id).length;
  const populated = RESOURCE_CATEGORIES.filter((c) => countOf(c.id) > 0);
  const visible =
    view === null || view === 'todas' ? resources : resources.filter((r) => categoryOf(r.category).id === view);

  const handleAdd = (resource: LearningResource) => {
    onAdd(resource);
    setShowForm(false);
    // Dentro de otra categoría la tarjeta nueva no se vería: se pasa a la suya.
    const own = categoryOf(resource.category).id;
    if (view !== null && view !== 'todas' && view !== own) onViewChange(own);
  };

  return (
    <div className="space-y-4 pt-3 border-t border-[var(--line)]">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-[var(--ink)] flex items-center gap-2">
            <YoutubeIcon className="w-4 h-4 text-[#FF0000]" />
            <TiktokIcon className="w-3.5 h-3.5 text-[var(--ink)]" />
            <InstagramIcon className="w-3.5 h-3.5 text-[var(--ink)]" />
            <span>Videos, Reels y Lecturas Técnicas ({resources.length})</span>
          </h4>
          <p className="text-xs text-[var(--muted)] mt-0.5">
            Micro-tutoriales de TikTok e Instagram Reels, videos de YouTube y documentación con categorías de IA.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="t-btn t-btn-secondary min-h-[38px] px-3 text-xs font-medium shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{showForm ? 'Cerrar' : '+ Nueva Fuente'}</span>
        </button>
      </div>

      {showForm && <AddSourceForm week={week} onAdd={handleAdd} onCancel={() => setShowForm(false)} />}

      {resources.length === 0 ? (
        <p className="text-xs font-mono text-[var(--muted)] py-3 text-center border border-dashed border-[var(--line)] rounded-xl">
          Aún no guardaste fuentes esta semana. Pega un enlace de YouTube o TikTok.
        </p>
      ) : view === null ? (
        <div className="space-y-3">
          <div className={GRID}>
            {populated.map((cat) => (
              <CategoryCard key={cat.id} category={cat} count={countOf(cat.id)} onSelect={() => onViewChange(cat.id)} />
            ))}
          </div>
          <button
            type="button"
            onClick={() => onViewChange('todas')}
            className="t-btn t-btn-ghost min-h-[44px] px-3 text-xs font-medium cursor-pointer"
          >
            Ver todas las fuentes ({resources.length})
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 text-xs font-mono">
            <button
              type="button"
              onClick={() => onViewChange(null)}
              className="t-btn t-btn-secondary min-h-[44px] px-3 text-xs font-medium shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Volver</span>
            </button>
            <FilterChip active={view === 'todas'} onClick={() => onViewChange('todas')}>
              Todas ({resources.length})
            </FilterChip>
            {RESOURCE_CATEGORIES.map((cat) => {
              const count = countOf(cat.id);
              if (count === 0 && view !== cat.id) return null;
              return (
                <FilterChip key={cat.id} active={view === cat.id} onClick={() => onViewChange(cat.id)}>
                  <span aria-hidden="true">{cat.emoji}</span> {cat.shortLabel} ({count})
                </FilterChip>
              );
            })}
          </div>

          {visible.length === 0 ? (
            <p className="text-xs font-mono text-[var(--muted)] py-3 text-center border border-dashed border-[var(--line)] rounded-xl">
              No hay fuentes en la categoría seleccionada.
            </p>
          ) : (
            <div className={GRID}>
              {visible.map((res) => (
                <SourceCard key={res.id} resource={res} onDelete={onDelete} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const FilterChip: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({
  active,
  onClick,
  children,
}) => (
  <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className={`px-2.5 py-1 min-h-[44px] rounded-lg border whitespace-nowrap cursor-pointer transition-colors shrink-0 ${
      active
        ? 'bg-[var(--action)] text-[var(--action-ink)] border-[var(--action)] font-semibold'
        : 'bg-[var(--surface-2)] text-[var(--muted)] border-[var(--line)] hover:text-[var(--ink)]'
    }`}
  >
    {children}
  </button>
);
