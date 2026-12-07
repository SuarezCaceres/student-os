import React from 'react';
import { useSwipe } from '../../hooks/useSwipe';
import type { KanbanStatus } from '../../types';
import { triggerConfetti } from '../../utils/confetti';
import { adjacentStatus, statusColor, statusLabel } from '../../utils/kanbanOptions';

export interface KanbanSwipeableProps {
  status: KanbanStatus;
  onMove: (next: KanbanStatus) => void;
  children: React.ReactNode;
}

/** Deslizar a la derecha avanza de estado y a la izquierda retrocede (spec 021, C5 a C9). Solo dedo o lápiz. */
export const KanbanSwipeable: React.FC<KanbanSwipeableProps> = ({ status, onMove, children }) => {
  const { offset, direction, dragging, handlers } = useSwipe({
    ignoreMouse: true,
    onSwipe: (dir) => {
      const next = adjacentStatus(status, dir === 'right' ? 1 : -1);
      if (!next) return;
      if (next === 'done') triggerConfetti();
      onMove(next);
    },
  });
  const target = direction ? adjacentStatus(status, direction === 'right' ? 1 : -1) : null;
  // En un extremo no hay destino: la tarjeta apenas cede.
  const shift = target ? offset : offset * 0.12;

  return (
    <div className="relative touch-pan-y" data-testid="kanban-swipeable" {...handlers}>
      {target && (
        <div
          aria-hidden="true"
          data-testid="swipe-target"
          className={`absolute inset-0 flex items-center rounded-[var(--r-lg)] px-4 text-[15px] font-semibold text-[var(--status-ink)] ${
            direction === 'right' ? 'justify-start' : 'justify-end'
          }`}
          style={{ backgroundColor: statusColor(target) }}
        >
          {statusLabel(target)}
        </div>
      )}
      <div
        className={`relative ${dragging ? '' : 'transition-transform duration-200 motion-reduce:transition-none'}`}
        // Sin transform en reposo: crearía una capa y taparía los desplegables de la tarjeta.
        style={shift === 0 ? undefined : { transform: `translateX(${shift}px)` }}
      >
        {children}
      </div>
    </div>
  );
};
