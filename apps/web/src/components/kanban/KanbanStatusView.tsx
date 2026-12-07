import React, { useRef, useState } from 'react';
import type { KanbanItem, KanbanStatus } from '../../types';
import { SegmentedControl } from '../common/SegmentedControl';
import { STATUS_OPTIONS } from '../../utils/kanbanOptions';
import { KanbanColumnTitle } from './KanbanColumnTitle';
import { KanbanQuickAdd } from './KanbanQuickAdd';

export interface KanbanStatusViewProps {
  items: KanbanItem[];
  renderItem: (item: KanbanItem) => React.ReactNode;
  onAdd: (status: KanbanStatus, title: string) => void;
  onDropItem: (id: string, status: KanbanStatus) => void;
}

/** Una columna por estado. Bajo 1024 px se deslizan de lado con imán y asoma la siguiente (spec 021, C3 y C4). */
export const KanbanStatusView: React.FC<KanbanStatusViewProps> = ({ items, renderItem, onAdd, onDropItem }) => {
  const [active, setActive] = useState<KanbanStatus>('todo');
  const [over, setOver] = useState<KanbanStatus | null>(null);
  const track = useRef<HTMLDivElement>(null);

  const columnAt = (index: number) => track.current?.children[index] as HTMLElement | undefined;

  const goTo = (status: KanbanStatus) => {
    setActive(status);
    const column = columnAt(STATUS_OPTIONS.findIndex((o) => o.id === status));
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (column) {
      track.current?.scrollTo?.({ left: column.offsetLeft - column.parentElement!.offsetLeft, behavior: reduced ? 'auto' : 'smooth' });
    }
  };

  /** La pestaña sigue a la columna que queda más centrada al deslizar. */
  const handleScroll = () => {
    const el = track.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const ratio = el.scrollLeft / (el.scrollWidth - el.clientWidth);
    const next = STATUS_OPTIONS[Math.round(ratio * (STATUS_OPTIONS.length - 1))];
    if (next && next.id !== active) setActive(next.id);
  };

  return (
    <div className="space-y-3">
      <div className="lg:hidden">
        <SegmentedControl
          fullWidth
          ariaLabel="Seleccionar columna del tablero"
          options={STATUS_OPTIONS.map((col) => ({
            id: col.id,
            label: col.label,
            shortLabel: col.shortLabel,
            badge: items.filter((item) => item.status === col.id).length,
          }))}
          value={active}
          onChange={goTo}
        />
      </div>

      <div
        ref={track}
        onScroll={handleScroll}
        data-testid="kanban-columns"
        className="flex items-start gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar lg:grid lg:grid-cols-3 lg:gap-5 lg:overflow-visible lg:items-stretch"
      >
        {STATUS_OPTIONS.map((col) => {
          const colItems = items.filter((item) => item.status === col.id);
          return (
            <div
              key={col.id}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                setOver(col.id);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setOver(null);
                const id = e.dataTransfer.getData('text/plain');
                if (id) onDropItem(id, col.id);
              }}
              className="flex w-[88%] shrink-0 snap-start flex-col rounded-[20px] border p-3 pb-24 min-h-[320px] transition-colors lg:w-auto lg:p-4 lg:min-h-[480px]"
              style={{
                borderColor: over === col.id ? col.dotColor : `color-mix(in oklab, ${col.dotColor} 30%, transparent)`,
                backgroundColor: `color-mix(in oklab, ${col.dotColor} ${over === col.id ? 14 : 7}%, var(--surface-2))`,
              }}
            >
              <div className="mb-3">
                <KanbanColumnTitle status={col.id} count={colItems.length} />
              </div>
              <KanbanQuickAdd status={col.id} onAdd={onAdd} />
              <div className="space-y-3 flex-1">
                {colItems.length === 0 ? (
                  <p className="rounded-[14px] border border-dashed border-[var(--line-strong)] p-4 text-center text-[14px] text-[var(--muted)]">
                    {over === col.id ? 'Suelta la tarjeta aquí' : 'Sin tareas en esta columna'}
                  </p>
                ) : (
                  colItems.map(renderItem)
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
