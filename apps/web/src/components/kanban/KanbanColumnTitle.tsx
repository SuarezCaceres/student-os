import React from 'react';
import type { KanbanStatus } from '../../types';
import { statusColor, statusLabel } from '../../utils/kanbanOptions';

/** Nombre del estado con su color y el contador de tareas. */
export const KanbanColumnTitle: React.FC<{ status: KanbanStatus; count: number }> = ({ status, count }) => (
  <div className="flex w-full items-center justify-between gap-2 px-0.5">
    <div className="flex items-center gap-2.5">
      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: statusColor(status) }} aria-hidden="true" />
      <h3 className="text-[17px] font-semibold text-[var(--ink)]">{statusLabel(status)}</h3>
    </div>
    <span className="t-badge t-num">{count}</span>
  </div>
);
