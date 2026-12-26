import React from 'react';
import { Dumbbell } from 'lucide-react';
import type { DayOfWeek, GymRoutine } from '../../../types';

export interface DayRoutineFieldProps {
  idPrefix: string;
  day: DayOfWeek;
  routines: GymRoutine[];
  trainableDays: DayOfWeek[];
  sourceDay: DayOfWeek;
  suggestedDay?: DayOfWeek;
  /** El día ya es de entreno en el horario habitual: usa su propia rutina. */
  isHabitualDay: boolean;
  isAlways: boolean;
  onSelectSource: (day: DayOfWeek, sourceDay: DayOfWeek) => void;
}

/** Rutina de un día. En un día añadido se elige cuál de las propias se repite. */
export const DayRoutineField: React.FC<DayRoutineFieldProps> = ({
  idPrefix,
  day,
  routines,
  trainableDays,
  sourceDay,
  suggestedDay,
  isHabitualDay,
  isAlways,
  onSelectSource,
}) => {
  const nameOf = (d: DayOfWeek) => routines.find((r) => r.dayOfWeek === d)?.name ?? d;

  if (isHabitualDay && sourceDay === day) {
    return (
      <p className="flex items-center gap-2 text-[13px] text-[var(--muted)]">
        <Dumbbell className="w-4 h-4 text-[var(--gym)] shrink-0" aria-hidden="true" />
        <span>
          Rutina: <strong className="font-medium text-[var(--ink)]">{nameOf(day)}</strong>
        </span>
      </p>
    );
  }

  if (trainableDays.length === 0) {
    return (
      <p className="text-[13px] text-[var(--muted)]">
        Aún no tienes rutinas con ejercicios. Puedes añadirlos después en este día.
      </p>
    );
  }

  const selectId = `${idPrefix}-routine-${day}`;
  return (
    <div className="min-w-0">
      <label htmlFor={selectId} className="t-label text-[13px]">
        Rutina que repites el {day.toLowerCase()}
      </label>
      <select
        id={selectId}
        value={sourceDay}
        onChange={(e) => onSelectSource(day, e.target.value as DayOfWeek)}
        aria-describedby={`${selectId}-help`}
        className="t-input min-h-[44px]"
      >
        {trainableDays.map((d) => (
          <option key={d} value={d}>
            {nameOf(d)} ({d.toLowerCase()}){d === suggestedDay ? ' · sugerida' : ''}
          </option>
        ))}
      </select>
      <p id={`${selectId}-help`} className="text-[13px] text-[var(--muted)] mt-1.5">
        {isAlways
          ? 'Se copia en este día sin series marcadas. La original no cambia.'
          : 'La original no cambia; si subes de peso, se guarda también en ella.'}
      </p>
    </div>
  );
};
