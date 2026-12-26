import type { AppState, GymAttendanceLog, GymRoutine } from '../types';
import { getWeekDateMapFor } from './gymAttendance';
import { dayOfWeekOf, planGymWeek, resolveGymWeek } from './gymPlan';
import { copySets, toggleSet } from './gymSets';

/** Asistencia por fecha (spec 027): guardar un día, marcar sus series y traer las marcas de versiones anteriores. */

type GymData = Pick<AppState, 'gymProfile' | 'gymRoutines' | 'gymAttendanceLogs'>;

/** Id de los registros que crea esta versión. */
const dayLogId = (dateIso: string): string => `att-${dateIso}`;

// --- Marcas de versiones anteriores ----------------------------------------------------------------

/**
 * Pasa a su fecha las series marcadas antes de la spec 027 (decisión C): solo las de días de esta semana con sesión en
 * curso o terminada. La señal de «ya convertido» es el propio `sets`, porque una versión anterior borraría cualquier otra.
 * Si alguna semana anterior ya tiene series por fecha, las marcas antiguas son viejas y se ignoran (C14).
 *
 * Un dispositivo con la versión anterior descarta `sets` al recibir un registro. Al actualizarse parece antiguo sin serlo, y
 * convertirlo borraría las series del otro dispositivo. Por eso no se tocan los registros que creó la 027 (se reconocen por
 * su id: antes siempre llevaba la rutina detrás de la fecha), ni se guarda nada si no había ninguna marca.
 */
export function withLegacySets(data: GymData, todayIso: string): GymAttendanceLog[] {
  const logs = data.gymAttendanceLogs ?? [];
  const weekDates = getWeekDateMapFor(todayIso);
  const isLegacy = (log: GymAttendanceLog): boolean =>
    log.sets === undefined &&
    log.id !== dayLogId(log.date) &&
    log.date >= weekDates.Lunes &&
    log.date <= weekDates.Domingo &&
    (log.status === 'in_progress' || log.status === 'completed');
  if (!logs.some(isLegacy) || logs.some((log) => log.date < weekDates.Lunes && log.sets !== undefined)) return logs;

  const { routines } = planGymWeek(data.gymProfile, data.gymRoutines, weekDates, logs);
  const converted = logs.map((log) => {
    const routine = isLegacy(log) ? routines.find((r) => r.dayOfWeek === dayOfWeekOf(log.date)) : undefined;
    const sets = routine ? copySets(routine) : [];
    return sets.some((mark) => mark.done.some(Boolean)) ? { ...log, sets } : log;
  });
  return converted.some((log, i) => log !== logs[i]) ? converted : logs;
}

/**
 * Restaura una copia de seguridad. Si es anterior a las series por fecha, conserva las que ya había: la copia no las trae
 * y sin ellas sus marcas antiguas pasarían por ser de esta semana (C14).
 */
export function restoreKeepingSets(restored: AppState, current: AppState): AppState {
  const restoredLogs = restored.gymAttendanceLogs ?? [];
  const dated = (current.gymAttendanceLogs ?? []).filter((log) => log.sets !== undefined);
  if (dated.length === 0 || restoredLogs.some((log) => log.sets !== undefined)) return restored;
  const byDate = new Map(dated.map((log) => [log.date, log]));
  const merged = restoredLogs.map((log) => {
    const kept = byDate.get(log.date);
    byDate.delete(log.date);
    return kept ? { ...log, sets: kept.sets } : log;
  });
  return {
    ...restored,
    gymAttendanceLogs: [...merged, ...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)),
  };
}

// --- Guardar un día --------------------------------------------------------------------------------

export type DayLogChanges = Omit<GymAttendanceLog, 'id' | 'date' | 'sets'> & Pick<Partial<GymAttendanceLog>, 'sets'>;

/**
 * Guarda la asistencia de una fecha: la única forma de escribirla, para no perder sus series al iniciar, terminar, registrar
 * una falta o mover. `change` recibe lo que había y devuelve el registro entero, salvo id, fecha y series.
 *
 * El id nuevo es `att-<fecha>`: si dos dispositivos creasen ids distintos para el mismo día, el sync elegiría el estado más
 * avanzado en vez de la última edición. Los registros que ya existen conservan el suyo.
 */
export function saveDayLog(
  data: GymData,
  dateIso: string,
  todayIso: string,
  change: (previous: GymAttendanceLog | undefined) => DayLogChanges,
): GymAttendanceLog[] {
  const previous = withLegacySets(data, todayIso).find((log) => log.date === dateIso);
  const changes = change(previous);
  const next: GymAttendanceLog = {
    ...changes,
    id: previous?.id ?? dayLogId(dateIso),
    date: dateIso,
    sets: changes.sets ?? previous?.sets ?? [],
  };
  return [...(data.gymAttendanceLogs ?? []).filter((log) => log.date !== dateIso), next];
}

/** Quita de la asistencia el destino que tenía. El evento suelto de Google se olvida cuando ya no existe. */
export function withoutDestination(log: GymAttendanceLog): GymAttendanceLog {
  const next = { ...log };
  delete next.rescheduledToDay;
  delete next.rescheduledToDate;
  delete next.rescheduledSlotStart;
  delete next.rescheduledSlotEnd;
  delete next.rescheduledCalendarBlockId;
  return next;
}

/** Deja de ser una falta: ese día sí se entrenó, recibe otra sesión o la suya vuelve a su sitio. */
export function toIdle(log: GymAttendanceLog): GymAttendanceLog {
  const next = { ...withoutDestination(log), status: 'idle' as const };
  delete next.missReason;
  delete next.missNote;
  delete next.encouragementMessage;
  delete next.streakProtected;
  return next;
}

/** Rutina que toca en una fecha, de cualquier semana, con sus series marcadas. */
export function routineOn(data: GymData, dateIso: string, todayIso: string): GymRoutine | undefined {
  const day = dayOfWeekOf(dateIso);
  return resolveGymWeek(
    data.gymProfile,
    data.gymRoutines,
    getWeekDateMapFor(dateIso),
    withLegacySets(data, todayIso),
  ).routines.find((r) => r.dayOfWeek === day);
}

/** Marca o desmarca una serie en su fecha. Sin asistencia ese día, crea una sin iniciar; si era una falta, deja de serlo. */
export function toggleSetOn(
  data: GymData,
  dateIso: string,
  exerciseId: string,
  setIndex: number,
  todayIso: string,
): GymAttendanceLog[] {
  const routine = routineOn(data, dateIso, todayIso);
  if (!routine?.exercises.some((ex) => ex.id === exerciseId)) return data.gymAttendanceLogs ?? [];
  return saveDayLog(data, dateIso, todayIso, (previous) => ({
    ...((previous?.status === 'missed' ? toIdle(previous) : previous) ?? {
      dayOfWeek: dayOfWeekOf(dateIso),
      routineId: routine.id,
      routineName: routine.name,
      status: 'idle' as const,
    }),
    sets: toggleSet(previous?.sets, routine, exerciseId, setIndex),
  }));
}
