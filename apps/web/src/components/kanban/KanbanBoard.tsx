import React, { useCallback, useState } from 'react';
import { EmptyHint } from '../common/EmptyHint';
import {
  Search,
  X,
  Briefcase,
  GraduationCap,
  Dumbbell,
  User,
} from 'lucide-react';
import type { KanbanItem, KanbanStatus, Category, Priority } from '../../types';
import { triggerConfetti } from '../../utils/confetti';
import { SectionHeader } from '../common/SectionHeader';
import { SegmentedControl } from '../common/SegmentedControl';
import type { SegmentOption } from '../common/SegmentedControl';
import { PRIORITY_OPTIONS, statusLabel } from '../../utils/kanbanOptions';
import { useKanbanView, type KanbanView } from '../../hooks/useKanbanView';
import { KanbanCard } from './KanbanCard';
import { KanbanCompactRow } from './KanbanCompactRow';
import { KanbanListView } from './KanbanListView';
import { KanbanStatusView } from './KanbanStatusView';
import { KanbanSwipeable } from './KanbanSwipeable';
import { KanbanUndo } from './KanbanUndo';

export interface KanbanBoardProps {
  items: KanbanItem[];
  onUpdateStatus: (id: string, newStatus: KanbanStatus) => void;
  onDeleteItem: (id: string) => void;
  onAddItem: (item: KanbanItem) => void;
  onUpdateItem?: (item: KanbanItem) => void;
}

const VIEW_OPTIONS: SegmentOption<KanbanView>[] = [
  { id: 'status', label: 'Por estado' },
  { id: 'list', label: 'Lista' },
  { id: 'compact', label: 'Compacta' },
];

const CATEGORY_OPTIONS: SegmentOption<Category | 'todas'>[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'universidad', label: 'Uni', icon: <GraduationCap className="w-4 h-4" /> },
  { id: 'trabajo', label: 'Trabajo', icon: <Briefcase className="w-4 h-4" /> },
  { id: 'gym', label: 'Gym', icon: <Dumbbell className="w-4 h-4" /> },
  { id: 'personal', label: 'Personal', icon: <User className="w-4 h-4" /> },
];

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  items,
  onUpdateStatus,
  onDeleteItem,
  onAddItem,
  onUpdateItem,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<Category | 'todas'>('todas');
  const [selectedPriority, setSelectedPriority] = useState<Priority | 'todas'>('todas');
  const [searchQuery, setSearchQuery] = useState('');
  const [view, setView] = useKanbanView();
  const [undo, setUndo] = useState<{ id: string; title: string; previous: KanbanStatus } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const expireUndo = useCallback(() => setUndo(null), []);

  const handleUpdateItemSafe = (updated: KanbanItem) => {
    if (onUpdateItem) {
      onUpdateItem(updated);
    } else {
      onDeleteItem(updated.id);
      onAddItem(updated);
    }
  };

  const filteredItems = items.filter((item) => {
    if (selectedCategory !== 'todas' && item.category !== selectedCategory) return false;
    if (selectedPriority !== 'todas' && item.priority !== selectedPriority) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = item.title.toLowerCase().includes(q);
      const matchDesc = item.description?.toLowerCase().includes(q) || false;
      const matchTag = item.tags?.some((t) => t.toLowerCase().includes(q)) || false;
      const matchPerson = item.assignees?.some((a) => a.toLowerCase().includes(q)) || false;
      if (!matchTitle && !matchDesc && !matchTag && !matchPerson) return false;
    }
    return true;
  });

  const hasActiveFilters =
    selectedCategory !== 'todas' ||
    selectedPriority !== 'todas' ||
    searchQuery.trim().length > 0;

  const handleResetFilters = () => {
    setSelectedCategory('todas');
    setSelectedPriority('todas');
    setSearchQuery('');
  };

  const handleAdd = (status: KanbanStatus, title: string) => {
    if (status === 'done') triggerConfetti();
    onAddItem({
      id: `k-${Date.now()}`,
      title,
      status,
      category: selectedCategory === 'todas' ? 'trabajo' : selectedCategory,
      priority: selectedPriority === 'todas' ? 'media' : selectedPriority,
      createdAt: new Date().toISOString().split('T')[0],
      checklist: [],
    });
  };

  /** Único camino para cambiar de estado: gesto, botones, desplegable y arrastre (spec 021, C10 y C16). */
  const changeStatus = (id: string, next: KanbanStatus) => {
    const target = items.find((i) => i.id === id);
    if (!target || target.status === next) return;
    onUpdateStatus(id, next);
    setAnnouncement(`${target.title}: ${statusLabel(next)}`);
    setUndo(next === 'done' ? { id, title: target.title, previous: target.status } : null);
  };

  const handleDrop = (id: string, status: KanbanStatus) => {
    const target = items.find((i) => i.id === id);
    if (!target || target.status === status) return;
    if (status === 'done') triggerConfetti();
    changeStatus(id, status);
  };

  const renderItem = (item: KanbanItem) => (
    <KanbanSwipeable key={item.id} status={item.status} onMove={(next) => changeStatus(item.id, next)}>
      {view === 'compact' ? (
        <KanbanCompactRow item={item} onMove={(next) => changeStatus(item.id, next)} />
      ) : (
        <KanbanCard
          item={item}
          status={item.status}
          onUpdateStatus={changeStatus}
          onDeleteItem={onDeleteItem}
          onUpdateItem={handleUpdateItemSafe}
        />
      )}
    </KanbanSwipeable>
  );

  const pendingCount = items.filter((item) => item.status !== 'done').length;

  return (
    <section className="k-board space-y-5">
      {items.length === 0 && (
        <EmptyHint>Aún no tienes tareas. Escribe la primera arriba y pulsa Enter.</EmptyHint>
      )}
      {/* Header */}
      <SectionHeader
        title="Tablero de proyectos"
        subtitle="Mueve tus pendientes de la universidad, trabajo o proyectos personales sin complicarte."
        badge={
          <span className="t-badge t-badge-accent t-num">
            {pendingCount} {pendingCount === 1 ? 'pendiente activo' : 'pendientes activos'}
          </span>
        }
      />

      {/* Toolbar: Search, Category SegmentedControl, Priority Filter */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          {/* Search Input */}
          <div className="relative flex-1 min-w-0 sm:max-w-sm">
            <Search
              className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              placeholder="Buscar por título, nota, etiqueta o persona..."
              aria-label="Buscar tareas en el tablero"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="t-input pl-10 min-h-[44px]"
              style={{
                minHeight: '44px',
                paddingLeft: '2.5rem',
                paddingRight: searchQuery ? '2.5rem' : '0.875rem',
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="t-btn t-btn-ghost absolute right-1 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--ink)]"
                style={{ minWidth: '36px', minHeight: '36px', padding: 0 }}
                aria-label="Limpiar búsqueda"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Priority Select */}
          <div className="w-full sm:w-[205px] shrink-0">
            <select
              aria-label="Filtrar por prioridad"
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value as Priority | 'todas')}
              className="t-input w-auto min-h-[44px] cursor-pointer"
              style={{ minHeight: '44px', width: '100%' }}
            >
              <option value="todas">Todas las prioridades</option>
              {PRIORITY_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  Prioridad {o.label.toLowerCase()}
                </option>
              ))}
            </select>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="t-btn t-btn-ghost text-[14px] shrink-0"
              style={{ minHeight: '44px' }}
            >
              Limpiar filtros
            </button>
          )}
        </div>

        {/* Category Filter */}
        <div className="overflow-x-auto no-scrollbar">
          <SegmentedControl
            ariaLabel="Filtrar por categoría"
            options={CATEGORY_OPTIONS}
            value={selectedCategory}
            onChange={setSelectedCategory}
          />
        </div>
      </div>

      <SegmentedControl ariaLabel="Elegir vista del tablero" options={VIEW_OPTIONS} value={view} onChange={setView} />

      {view === 'status' ? (
        <KanbanStatusView items={filteredItems} renderItem={renderItem} onAdd={handleAdd} onDropItem={handleDrop} />
      ) : (
        <KanbanListView items={filteredItems} compact={view === 'compact'} renderItem={renderItem} onAdd={handleAdd} />
      )}

      <p role="status" className="sr-only">{announcement}</p>
      {undo && items.some((i) => i.id === undo.id) && (
        <KanbanUndo
          key={undo.id}
          title={undo.title}
          onExpire={expireUndo}
          onUndo={() => {
            onUpdateStatus(undo.id, undo.previous);
            setAnnouncement(`${undo.title}: ${statusLabel(undo.previous)}`);
            setUndo(null);
          }}
        />
      )}
    </section>
  );
};
