import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { KanbanItem, KanbanStatus } from '../../types';
import { triggerConfetti } from '../../utils/confetti';
import { adjacentStatus, statusColor, statusLabel } from '../../utils/kanbanOptions';
import { PriorityBadge } from './KanbanBadges';

/** Fila de la vista «Compacta»: título, prioridad, progreso y botones equivalentes al gesto. */
export const KanbanCompactRow: React.FC<{ item: KanbanItem; onMove: (next: KanbanStatus) => void }> = ({ item, onMove }) => {
  const checklist = item.checklist ?? [];
  const arrow = (step: 1 | -1) => {
    const next = adjacentStatus(item.status, step);
    if (!next) return null;
    const Icon = step === 1 ? ArrowRight : ArrowLeft;
    return (
      <button
        type="button"
        className="t-btn t-btn-ghost t-btn-icon shrink-0"
        aria-label={`Mover «${item.title}» a ${statusLabel(next)}`}
        onClick={() => {
          if (next === 'done') triggerConfetti();
          onMove(next);
        }}
      >
        <Icon className="w-4 h-4" aria-hidden="true" />
      </button>
    );
  };

  return (
    <article
      className="t-card flex items-center gap-1.5 py-1 pl-3 pr-1"
      style={{ borderLeft: `4px solid ${statusColor(item.status)}` }}
    >
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-[15px] font-medium text-[var(--ink)]">{item.title}</h3>
        <div className="flex items-center gap-2">
          <PriorityBadge priority={item.priority} />
          {checklist.length > 0 && (
            <span className="t-num text-[13px] text-[var(--muted)]">
              {checklist.filter((c) => c.done).length}/{checklist.length}
            </span>
          )}
        </div>
      </div>
      {arrow(-1)}
      {arrow(1)}
    </article>
  );
};
