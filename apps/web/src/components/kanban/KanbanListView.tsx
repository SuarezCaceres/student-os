import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { KanbanItem, KanbanStatus } from '../../types';
import { STATUS_OPTIONS, statusColor } from '../../utils/kanbanOptions';
import { KanbanQuickAdd } from './KanbanQuickAdd';

export interface KanbanListViewProps {
  items: KanbanItem[];
  compact: boolean;
  renderItem: (item: KanbanItem) => React.ReactNode;
  onAdd: (status: KanbanStatus, title: string) => void;
}

/** Vistas «Lista» y «Compacta»: una sección plegable por estado (spec 021, C11). */
export const KanbanListView: React.FC<KanbanListViewProps> = ({ items, compact, renderItem, onAdd }) => {
  const [closed, setClosed] = useState<Partial<Record<KanbanStatus, boolean>>>({});

  return (
    <div className="space-y-4">
      {STATUS_OPTIONS.map((col) => {
        const colItems = items.filter((item) => item.status === col.id);
        const open = !closed[col.id];
        return (
          <section
            key={col.id}
            aria-label={col.label}
            className="rounded-[20px] border p-3 sm:p-4"
            style={{
              borderColor: `color-mix(in oklab, ${statusColor(col.id)} 30%, transparent)`,
              backgroundColor: `color-mix(in oklab, ${statusColor(col.id)} 7%, var(--surface-2))`,
            }}
          >
            <h3>
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setClosed((prev) => ({ ...prev, [col.id]: open }))}
                className="flex w-full min-h-[44px] items-center gap-2.5 text-left text-[17px] font-semibold text-[var(--ink)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--action)]"
              >
                <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: col.dotColor }} aria-hidden="true" />
                <span>{col.label}</span>
                <span className="t-badge t-num ml-auto">{colItems.length}</span>
                <ChevronDown className={`w-4 h-4 transition-transform motion-reduce:transition-none ${open ? '' : '-rotate-90'}`} aria-hidden="true" />
              </button>
            </h3>
            {open && (
              <div className="mt-3">
                <KanbanQuickAdd status={col.id} onAdd={onAdd} dense={compact} />
                {colItems.length === 0 ? (
                  <p className="text-center text-[14px] text-[var(--muted)]">Sin tareas en esta sección</p>
                ) : (
                  <div className={compact ? 'space-y-2' : 'grid gap-3 md:grid-cols-2 xl:grid-cols-3 items-start'}>
                    {colItems.map(renderItem)}
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
};
