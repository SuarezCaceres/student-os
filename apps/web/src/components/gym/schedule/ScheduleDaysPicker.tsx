import React from 'react';
import { Check, Moon } from 'lucide-react';
import type { DayOfWeek } from '../../../types';
import { formatSpanishDay } from '../../../utils/gymPlan';
import { ORDERED_DAYS } from '../../../utils/routineGenerator';

export interface ScheduleDaysPickerProps {
  idPrefix: string;
  days: DayOfWeek[];
  /** Días que no caen dentro de la vigencia elegida. */
  unavailableDays: DayOfWeek[];
  planDates: Record<DayOfWeek, string>;
  isAlways: boolean;
  onToggleDay: (day: DayOfWeek) => void;
}

/** Días de entreno, de 0 a 7. Los que no caen dentro de la vigencia se ven, pero no se pueden elegir. */
export const ScheduleDaysPicker: React.FC<ScheduleDaysPickerProps> = ({
  idPrefix,
  days,
  unavailableDays,
  planDates,
  isAlways,
  onToggleDay,
}) => (
  <section aria-labelledby={`${idPrefix}-days-title`} className="space-y-3 min-w-0">
    <div>
      <h3 id={`${idPrefix}-days-title`} className="text-[15px] font-semibold text-[var(--ink)]">
        ¿Qué días entrenas?
      </h3>
      <p className="text-[13px] text-[var(--muted)] mt-0.5">
        {days.length === 1 ? '1 día elegido' : `${days.length} días elegidos`}. Pulsa un día para añadirlo o quitarlo.
      </p>
    </div>

    <div id={`${idPrefix}-days`} tabIndex={-1} role="group" aria-labelledby={`${idPrefix}-days-title`} className="grid grid-cols-4 sm:grid-cols-7 gap-2">
      {ORDERED_DAYS.map((day) => {
        const isSelected = days.includes(day);
        const isUnavailable = unavailableDays.includes(day);
        return (
          <button
            key={day}
            type="button"
            aria-pressed={isSelected}
            aria-label={`${day}${isUnavailable ? ', fuera de la vigencia' : `, desde el ${formatSpanishDay(planDates[day])}`}`}
            disabled={isUnavailable}
            onClick={() => onToggleDay(day)}
            className={`min-h-[56px] px-1.5 py-2 rounded-[12px] border text-[14px] font-medium flex flex-col items-center justify-center gap-0.5 transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[var(--action)] focus-visible:outline-offset-2 ${
              isUnavailable
                ? 'border-dashed border-[var(--line-strong)] text-[var(--muted)] cursor-not-allowed'
                : isSelected
                  ? 'bg-[var(--action)] text-[var(--action-ink)] border-[var(--action)] cursor-pointer'
                  : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--line-strong)] hover:border-[var(--action)] cursor-pointer'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              {isSelected && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
              {day.slice(0, 3)}
            </span>
            <span className="text-[12px] font-normal">{isUnavailable ? 'Fuera' : isSelected ? 'Entreno' : 'Descanso'}</span>
          </button>
        );
      })}
    </div>

    {unavailableDays.length > 0 && (
      <p className="text-[13px] text-[var(--muted)]">
        {unavailableDays.join(', ')}: {unavailableDays.length === 1 ? 'no cae' : 'no caen'} dentro de estas fechas.
      </p>
    )}
    {days.length === 0 && !isAlways && (
      <p role="status" className="flex items-start gap-2 text-[13px] text-[var(--ink)]">
        <Moon className="w-4 h-4 text-[var(--action)] shrink-0 mt-px" aria-hidden="true" />
        <span>Descanso todo el periodo: no se contará ninguna falta.</span>
      </p>
    )}
  </section>
);
