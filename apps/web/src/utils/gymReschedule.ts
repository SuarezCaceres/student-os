import type { AppState, CalendarBlock, DayOfWeek, GymAttendanceLog, GymScheduleOverride, GymScheduleSlot } from '../types';
import { buildGymCalendarBlockPayload } from './calendarSlotFinder';
import { dayOfWeekOf, isWeekChange, resolveGymWeek } from './gymPlan';
import { saveDayLog } from './gymSessions';
import type { MoveResult } from './gymWeekChange';
import { getGymDisplayName } from './routineGenerator';

/** Guarda en la app un movimiento ya calculado (spec 027). Las rutinas guardadas no cambian en ningún caso. */

type GymState = Pick<
  AppState,
  'gymProfile' | 'gymRoutines' | 'gymAttendanceLogs' | 'calendarBlocks' | 'dismissedGymScheduleAlerts'
>;

const withoutDates = (alerts: string[] | undefined, dates: string[]): string[] =>
  (alerts ?? []).filter((date) => !dates.includes(date));

/** Quita de la asistencia el destino que tenía. El evento suelto de Google se olvida cuando ya no existe. */
function withoutDestination(log: GymAttendanceLog): GymAttendanceLog {
  const next = { ...log };
  delete next.rescheduledToDay;
  delete next.rescheduledToDate;
  delete next.rescheduledSlotStart;
  delete next.rescheduledSlotEnd;
  delete next.rescheduledCalendarBlockId;
  return next;
}

/** Deja de ser una falta: ese día recibe otra sesión, o la suya vuelve a su sitio. */
function toIdle(log: GymAttendanceLog): GymAttendanceLog {
  const next = { ...withoutDestination(log), status: 'idle' as const };
  delete next.missReason;
  delete next.missNote;
  delete next.encouragementMessage;
  delete next.streakProtected;
  return next;
}

/** Aplica «Mover solo esta semana» o «Correr semana»: horario de la semana, asistencia, bloques y avisos. */
export function applyWeekChange<T extends GymState>(
  state: T,
  result: Extract<MoveResult, { kind: 'week-change' }>,
  options: {
    weekDates: Record<DayOfWeek, string>;
    todayIso: string;
    habitualSlots: GymScheduleSlot[];
    reminderMinutes?: number[];
  },
): T {
  if (!state.gymProfile) return state;
  const { weekDates, todayIso, habitualSlots, reminderMinutes } = options;
  const [first] = result.moves;
  const gymProfile = { ...state.gymProfile, scheduleOverrides: result.scheduleOverrides, habitualSlots };
  const saved = state.gymAttendanceLogs ?? [];
  const before = resolveGymWeek(state.gymProfile, state.gymRoutines, weekDates, saved);

  // El cambio pinta sus propias sesiones: sobran los bloques de reprogramaciones anteriores.
  const replacedBlocks = new Set(
    saved
      .filter((log) => (log.rescheduledToDate ?? '') >= result.change.startDate)
      .flatMap((log) => log.rescheduledCalendarBlockId ?? []),
  );
  let logs = saved.map((log) => {
    if (!log.rescheduledCalendarBlockId || !replacedBlocks.has(log.rescheduledCalendarBlockId)) return log;
    const next = { ...log };
    delete next.rescheduledCalendarBlockId;
    return next;
  });

  for (const change of result.attendance) {
    logs = saveDayLog({ ...state, gymAttendanceLogs: logs }, change.date, todayIso, (previous) => {
      if (change.status === 'idle') {
        const routine = resolveGymWeek(gymProfile, state.gymRoutines, weekDates).routines.find((r) => r.dayOfWeek === change.day);
        return {
          ...(previous && toIdle(previous)),
          dayOfWeek: change.day,
          routineId: routine?.id ?? previous?.routineId ?? '',
          routineName: routine?.name ?? previous?.routineName ?? '',
          status: 'idle',
        };
      }
      const routine = before.routines.find((r) => r.dayOfWeek === change.day);
      return {
        dayOfWeek: change.day,
        routineId: previous?.routineId ?? routine?.id ?? `gym-${change.day.toLowerCase()}`,
        routineName: previous?.routineName ?? routine?.name ?? `Entrenamiento del ${change.day}`,
        status: 'rescheduled',
        missReason: previous?.missReason,
        missNote: previous?.missNote,
        encouragementMessage: previous?.encouragementMessage,
        rescheduledToDay: change.toDay,
        rescheduledToDate: change.toDate,
        rescheduledSlotStart: change.startTime,
        rescheduledSlotEnd: change.endTime,
        googleEventId: previous?.googleEventId,
        reminderMinutes: change.toDate === first.toDate ? reminderMinutes : previous?.reminderMinutes,
        streakProtected: true,
      };
    });
  }

  return {
    ...state,
    gymProfile,
    gymAttendanceLogs: logs,
    calendarBlocks:
      replacedBlocks.size > 0 ? state.calendarBlocks.filter((b) => !replacedBlocks.has(b.id)) : state.calendarBlocks,
    dismissedGymScheduleAlerts: withoutDates(
      state.dismissedGymScheduleAlerts,
      result.moves.flatMap((move) => [move.fromDate, move.toDate]),
    ),
  };
}

export interface TemporaryMove {
  fromDay: DayOfWeek;
  toDay: DayOfWeek;
  slot?: { startTime: string; endTime: string };
  reminderMinutes: number[];
  /** Id del bloque que se crea si hay hora elegida. */
  blockId: string;
  syncWithGoogle: boolean;
}

/** Con un horario temporal de por medio (spec 026) basta con la asistencia y el bloque de la sesión movida. */
export function applyTemporaryMove<T extends GymState>(
  state: T,
  move: TemporaryMove,
  { weekDates, todayIso }: { weekDates: Record<DayOfWeek, string>; todayIso: string },
): T {
  const { fromDay, toDay, slot, reminderMinutes, blockId, syncWithGoogle } = move;
  const fromDate = weekDates[fromDay];
  const saved = state.gymAttendanceLogs ?? [];
  const previous = saved.find((log) => log.date === fromDate);
  const routine = resolveGymWeek(state.gymProfile, state.gymRoutines, weekDates, saved).routines.find(
    (r) => r.dayOfWeek === fromDay,
  );
  const routineName = previous?.routineName ?? routine?.name ?? `Entrenamiento del ${fromDay}`;
  const destination = {
    rescheduledToDay: toDay,
    rescheduledToDate: weekDates[toDay],
    rescheduledSlotStart: slot?.startTime,
    rescheduledSlotEnd: slot?.endTime,
  };
  const block: CalendarBlock | undefined = slot && {
    ...buildGymCalendarBlockPayload({
      day: toDay,
      startTime: slot.startTime,
      endTime: slot.endTime,
      routineName,
      gymLocation: state.gymProfile && getGymDisplayName(state.gymProfile.gymType, state.gymProfile.customGymName),
      googleEventId: previous?.googleEventId,
    }),
    id: blockId,
    reminderMinutes,
    syncWithGoogle,
  };
  const logs = saved.map((log) =>
    log.status === 'rescheduled' && log.rescheduledToDate === fromDate ? { ...log, ...destination } : log,
  );

  return {
    ...state,
    calendarBlocks: block
      ? [...state.calendarBlocks.filter((b) => b.id !== previous?.rescheduledCalendarBlockId), block]
      : state.calendarBlocks,
    dismissedGymScheduleAlerts: withoutDates(state.dismissedGymScheduleAlerts, [fromDate, weekDates[toDay]]),
    gymAttendanceLogs: saveDayLog({ ...state, gymAttendanceLogs: logs }, fromDate, todayIso, () => ({
      dayOfWeek: fromDay,
      routineId: previous?.routineId ?? routine?.id ?? `gym-${fromDay.toLowerCase()}`,
      routineName,
      status: 'rescheduled',
      missReason: previous?.missReason,
      missNote: previous?.missNote,
      encouragementMessage: previous?.encouragementMessage,
      ...destination,
      rescheduledCalendarBlockId: block?.id ?? previous?.rescheduledCalendarBlockId,
      googleEventId: previous?.googleEventId,
      reminderMinutes,
      streakProtected: true,
    })),
  };
}

/**
 * Al guardar un horario temporal encima de un cambio de semana: las sesiones movidas que ese horario no conserva ya no
 * llegan a su destino. La de un día pasado vuelve a ser una falta; la de un día que queda, una sesión sin empezar.
 */
export function releaseMovedSessions(
  logs: GymAttendanceLog[],
  overrides: GymScheduleOverride[] | undefined,
  days: GymScheduleOverride['days'],
  startIso: string,
): GymAttendanceLog[] {
  return logs.map((log) => {
    const date = log.rescheduledToDate;
    if (log.status !== 'rescheduled' || !date || date < startIso) return log;
    const change = overrides?.find((o) => isWeekChange(o) && o.startDate <= date && date <= o.endDate);
    const day = dayOfWeekOf(date);
    const moved = change?.days.find((d) => d.day === day);
    if (!moved || days.some((d) => d.day === day && d.sourceDay === moved.sourceDay)) return log;
    return log.date < startIso ? { ...withoutDestination(log), status: 'missed' } : toIdle(log);
  });
}
