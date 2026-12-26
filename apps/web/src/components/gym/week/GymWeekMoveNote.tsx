import React from 'react';
import { AlertTriangle, CalendarCheck2 } from 'lucide-react';
import type { DayOfWeek } from '../../../types';
import type { RescheduleOption } from '../../../utils/gymAttendance';
import { formatLongSpanishDate } from '../../../utils/gymPlan';
import { addIsoDays } from '../../../utils/gymScheduleSync';

export interface GymWeekMoveNoteProps {
  option: RescheduleOption;
  weekDates: Record<DayOfWeek, string>;
  todayIso: string;
  /** Ya se eligió una hora para la sesión que se mueve: su cruce, si lo hay, se avisa junto a la hora. */
  hasChosenSlot: boolean;
}

/** Hasta cuándo vale un «Mover» o un «Correr», y qué sesiones se cruzarían con otra cosa (spec 027). */
export const GymWeekMoveNote: React.FC<GymWeekMoveNoteProps> = ({ option, weekDates, todayIso, hasChosenSlot }) => {
  // Con un horario temporal de por medio no hay cambio de semana: la sesión sigue las fechas de ese horario.
  if (!option.slot) return null;
  const clashDays = (option.clashDays ?? []).filter((day) => !hasChosenSlot || day !== option.targetDay);
  return (
    <div className="space-y-2 text-[14px] text-[var(--ink)]">
      <p className="flex items-start gap-2">
        <CalendarCheck2 className="w-4 h-4 text-[var(--ok)] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          Vale solo esta semana. El {formatLongSpanishDate(addIsoDays(weekDates.Domingo, 1), todayIso)} vuelve tu horario
          habitual.
        </span>
      </p>
      {clashDays.length > 0 && (
        <p className="flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-[var(--warn)] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            No queda hueco el {new Intl.ListFormat('es').format(clashDays.map((day) => day.toLowerCase()))}: la sesión
            conserva su hora y se cruza con otra cosa de tu calendario.
          </span>
        </p>
      )}
    </div>
  );
};
