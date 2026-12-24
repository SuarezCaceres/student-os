import React from 'react';
import { AlertCircle } from 'lucide-react';
import type { DayOfWeek } from '../../../types';

export interface GymWeekHeaderProps {
  completedCount: number;
  plannedCount: number;
  rescheduledCount: number;
  /** Primer día de la semana con una falta sin registrar. */
  pendingDay?: DayOfWeek;
  /** Sin valor si se está viendo una sesión de otra semana. */
  selectedDay?: DayOfWeek;
  onSelectDay: (day: DayOfWeek) => void;
}

/** Línea de asistencia de la semana, encima de las pestañas de días. */
export const GymWeekHeader: React.FC<GymWeekHeaderProps> = ({
  completedCount,
  plannedCount,
  rescheduledCount,
  pendingDay,
  selectedDay,
  onSelectDay,
}) => (
  <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[13px] text-[var(--muted)]">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span>
        Asistencia esta semana:{' '}
        <strong className="t-num font-semibold text-[var(--ink)]">
          {completedCount}/{plannedCount}
        </strong>{' '}
        completadas
      </span>
      {rescheduledCount > 0 && (
        <span className="t-num">· {rescheduledCount} reprogramada{rescheduledCount > 1 ? 's' : ''}</span>
      )}
    </div>

    {pendingDay && selectedDay !== pendingDay && (
      <button
        type="button"
        onClick={() => onSelectDay(pendingDay)}
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--warn)] hover:underline cursor-pointer"
      >
        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Registrar falta pendiente ({pendingDay})</span>
      </button>
    )}
  </div>
);
