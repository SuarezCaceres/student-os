import React from 'react';
import { AlertCircle, ArrowLeft, History } from 'lucide-react';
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
  /** Se está consultando la semana anterior. */
  isPastWeek: boolean;
  onTogglePastWeek: () => void;
}

/** Línea de asistencia de la semana, encima de las pestañas de días. */
export const GymWeekHeader: React.FC<GymWeekHeaderProps> = ({
  completedCount,
  plannedCount,
  rescheduledCount,
  pendingDay,
  selectedDay,
  onSelectDay,
  isPastWeek,
  onTogglePastWeek,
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
      {/* El mismo botón abre y cierra: así conserva el foco al volver. */}
      <button type="button" onClick={onTogglePastWeek} className="t-btn t-btn-ghost min-h-[44px] px-3 text-[14px]">
        {isPastWeek ? (
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : (
          <History className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
        <span>{isPastWeek ? 'Volver a esta semana' : 'Ver semana anterior'}</span>
      </button>
    </div>

    {pendingDay && selectedDay !== pendingDay && (
      <button
        type="button"
        onClick={() => onSelectDay(pendingDay)}
        className="min-h-[44px] inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--warn)] hover:underline cursor-pointer"
      >
        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Registrar falta pendiente ({pendingDay})</span>
      </button>
    )}
  </div>
);
