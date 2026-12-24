import React from 'react';
import { AlertCircle, AlertTriangle, CalendarClock, Check, Clock } from 'lucide-react';
import type { DayOfWeek, GymAttendanceLog, GymRoutine, UserGymProfile } from '../../../types';
import { ORDERED_DAYS } from '../../../utils/routineGenerator';

export interface GymDayTabsProps {
  /** Fechas de la semana que se muestra. */
  weekDates: Record<DayOfWeek, string>;
  todayIso: string;
  /** Sin valor si se está viendo una sesión de otra semana. */
  selectedDay?: DayOfWeek;
  routines: GymRoutine[];
  gymProfile?: UserGymProfile;
  attendanceLogs: GymAttendanceLog[];
  /** Días con una falta sin registrar. */
  pendingDays: DayOfWeek[];
  /** Días de entreno cuya sesión no está en el calendario. */
  missingFromCalendarDays: DayOfWeek[];
  onSelectDay: (day: DayOfWeek) => void;
}

/** Pestañas de lunes a domingo, con el estado de la sesión de cada día. */
export const GymDayTabs: React.FC<GymDayTabsProps> = ({
  weekDates,
  todayIso,
  selectedDay,
  routines,
  gymProfile,
  attendanceLogs,
  pendingDays,
  missingFromCalendarDays,
  onSelectDay,
}) => (
  <div
    role="tablist"
    aria-label="Seleccionar día de entrenamiento"
    className="w-full max-w-full min-w-0 flex md:grid md:grid-cols-7 items-center gap-1.5 p-1.5 rounded-[16px] bg-[var(--surface-2)] border border-[var(--line)] overflow-x-auto no-scrollbar"
  >
    {ORDERED_DAYS.map((day) => {
      const isToday = weekDates[day] === todayIso;
      const isSelected = day === selectedDay;
      const dayDateIso = weekDates[day];
      const dayLog = attendanceLogs.find((l) => l.date === dayDateIso);
      const dayRoutine = routines.find((r) => r.dayOfWeek === day);
      const hasExercises = Boolean(dayRoutine && dayRoutine.exercises.length > 0);
      const isScheduledDay = gymProfile ? gymProfile.selectedDays.includes(day) : hasExercises;
      // Un día quitado del horario conserva su rutina guardada, pero ya no está programado.
      const isMovedHere = hasExercises && attendanceLogs.some((l) => l.rescheduledToDate === dayDateIso);
      const isPendingMissTab = pendingDays.includes(day);
      const isMissingFromCalendarTab = missingFromCalendarDays.includes(day);

      let statusIcon: React.ReactNode = null;
      let dayStatusLabel = 'descanso';
      if (dayLog?.status === 'completed') {
        statusIcon = <Check className="w-3.5 h-3.5 text-[var(--ok)] shrink-0" aria-hidden="true" />;
        dayStatusLabel = 'completada';
      } else if (isMissingFromCalendarTab) {
        statusIcon = (
          <AlertTriangle className="w-3.5 h-3.5 text-[var(--warn)] shrink-0" aria-hidden="true" />
        );
        dayStatusLabel = 'sesión eliminada del calendario';
      } else if (isPendingMissTab) {
        statusIcon = (
          <AlertCircle className="w-3.5 h-3.5 text-[var(--warn)] shrink-0" aria-hidden="true" />
        );
        dayStatusLabel = 'falta pendiente por registrar';
      } else if (dayLog?.status === 'missed') {
        statusIcon = (
          <AlertCircle className="w-3.5 h-3.5 text-[var(--warn)] shrink-0" aria-hidden="true" />
        );
        dayStatusLabel = 'falta registrada';
      } else if (dayLog?.status === 'rescheduled') {
        statusIcon = (
          <CalendarClock className="w-3.5 h-3.5 text-[var(--muted)] shrink-0" aria-hidden="true" />
        );
        dayStatusLabel = 'reprogramada';
      } else if (dayLog?.status === 'in_progress') {
        statusIcon = <Clock className="w-3.5 h-3.5 text-[var(--action)] shrink-0" aria-hidden="true" />;
        dayStatusLabel = 'sesión en curso';
      } else if (isScheduledDay || isMovedHere) {
        statusIcon = (
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full shrink-0 bg-[var(--gym)]"
          />
        );
        dayStatusLabel = 'rutina programada';
      }

      return (
        <button
          key={day}
          type="button"
          role="tab"
          aria-selected={isSelected}
          aria-label={`${day}${isToday ? ', hoy' : ''}: ${dayStatusLabel}`}
          onClick={() => onSelectDay(day)}
          className={`min-h-[46px] min-w-[86px] md:min-w-0 px-3 py-2 rounded-[12px] text-[14px] font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer select-none transition-all focus-visible:outline-2 focus-visible:outline-[var(--action)] ${
            isSelected
              ? isMissingFromCalendarTab
                ? 'bg-[var(--surface)] text-[var(--ink)] border border-[var(--warn)] shadow-2xs'
                : 'bg-[var(--surface)] text-[var(--ink)] border border-[var(--line-strong)] shadow-2xs'
              : isMissingFromCalendarTab
                ? 'border border-[color-mix(in_oklab,var(--warn)_42%,transparent)] bg-[color-mix(in_oklab,var(--warn)_8%,transparent)] text-[var(--ink)]'
                : 'border border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          {statusIcon}
          <span>{day}</span>
          {isToday && ' '}
          {isToday && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[13px] leading-none font-medium ${
                isSelected
                  ? 'bg-[color-mix(in_oklab,var(--action)_16%,transparent)] text-[var(--action)]'
                  : 'bg-[var(--surface)] text-[var(--muted)] border border-[var(--line)]'
              }`}
            >
              Hoy
            </span>
          )}
        </button>
      );
    })}
  </div>
);
