import React, { useState } from 'react';
import type { LearningResource, ResourceCategory } from '../../../types';
import { ModalShell } from '../../common/ModalShell';
import { AddCard } from './AddCard';
import { AddSourceForm } from './AddSourceForm';
import { SourceCard } from './SourceCard';
import { RESOURCE_CATEGORIES, categoryOf } from './cardCatalog';

type Filter = ResourceCategory | 'todas';

interface SourcesGridProps {
  week: number;
  resources: LearningResource[];
  /** Tarjeta fija al inicio de la cuadrícula (la «Nota de la semana»). */
  leading?: React.ReactNode;
  onAdd: (resource: LearningResource) => void;
  onDelete: (id: string) => void;
}

/** Cuadrícula de la semana: nota + fuentes con filtro por categoría + tarjeta «+» (spec 019). */
export const SourcesGrid: React.FC<SourcesGridProps> = ({ week, resources, leading, onAdd, onDelete }) => {
  const [filter, setFilter] = useState<Filter>('todas');
  const [adding, setAdding] = useState(false);

  const countOf = (id: ResourceCategory) => resources.filter((r) => categoryOf(r.category).id === id).length;
  const visible = filter === 'todas' ? resources : resources.filter((r) => categoryOf(r.category).id === filter);

  const handleAdd = (resource: LearningResource) => {
    onAdd(resource);
    setAdding(false);
    // Con un filtro activo la fuente nueva podría quedar oculta: se pasa a su categoría.
    const own = categoryOf(resource.category).id;
    if (filter !== 'todas' && filter !== own) setFilter(own);
  };

  return (
    <div className="space-y-3">
      {resources.length > 0 && (
        <div role="group" aria-label="Filtrar fuentes por categoría" className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 text-xs font-mono">
          <Chip active={filter === 'todas'} onClick={() => setFilter('todas')}>
            Todas ({resources.length})
          </Chip>
          {RESOURCE_CATEGORIES.map((cat) => {
            const count = countOf(cat.id);
            if (count === 0 && filter !== cat.id) return null;
            return (
              <Chip key={cat.id} active={filter === cat.id} onClick={() => setFilter(cat.id)}>
                <span aria-hidden="true">{cat.emoji}</span> {cat.shortLabel} ({count})
              </Chip>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {leading}
        {visible.map((res) => (
          <SourceCard key={res.id} resource={res} onDelete={onDelete} />
        ))}
        <AddCard onClick={() => setAdding(true)} />
      </div>

      {resources.length === 0 ? (
        <p className="text-xs text-[var(--muted)]">
          Aún no guardaste fuentes esta semana. Pulsa «+» y pega un enlace de YouTube, TikTok o un artículo.
        </p>
      ) : (
        visible.length === 0 && <p className="text-xs text-[var(--muted)]">No hay fuentes en la categoría seleccionada.</p>
      )}

      <ModalShell
        isOpen={adding}
        onClose={() => setAdding(false)}
        maxWidth="lg"
        badge={`Semana ${week}`}
        title="Agregar fuente"
        subtitle="Un video, un reel, un artículo o un apunte de esta semana."
      >
        <AddSourceForm week={week} onAdd={handleAdd} onCancel={() => setAdding(false)} />
      </ModalShell>
    </div>
  );
};

const Chip: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({ active, onClick, children }) => (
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
