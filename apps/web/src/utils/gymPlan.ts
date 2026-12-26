import type {
  CalendarBlock,
  DayOfWeek,
  GymAttendanceLog,
  GymExercise,
  GymRoutine,
  GymScheduleOverride,
  GymScheduleSlot,
  UserGymProfile,
} from '../types';
import type { GoogleCalendarEvent } from '../services/googleCalendar';
import { isStudentOsGymGoogleEvent } from './gymScheduleFilter';
import { addIsoDays } from './gymScheduleSync';
import { withDateSets } from './gymSets';
import { ORDERED_DAYS } from './routineGenerator';

/**
 * Horario de gym vigente en cada fecha (spec 026). El habitual vive en `selectedDays` + rutinas; los temporales, en
 * `scheduleOverrides`. Ninguno se «activa» ni se «desactiva»: se elige por fecha, así que al pasar la fecha límite
 * vuelve a regir el habitual sin ejecutar nada.
 */

export type GymScheduleScope = 'week' | 'month' | 'always';

/** «Un mes» son cuatro semanas contando hoy (decisión del humano, 2026-12-17). */
export const MONTH_SCOPE_DAYS = 28;

/** Días que se conserva un horario temporal ya terminado, para que el pasado reciente no cambie de sentido. */
const KEEP_FINISHED_DAYS = 14;

const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

// --- Fechas ---------------------------------------------------------------------------------------

export function dayOfWeekOf(dateIso: string): DayOfWeek {
  const [y, m, d] = dateIso.split('-').map(Number);
  return ORDERED_DAYS[(new Date(y, m - 1, d).getDay() + 6) % 7];
}

/** «20 de diciembre». */
export function formatSpanishDay(dateIso: string): string {
  const [, m, d] = dateIso.split('-').map(Number);
  return `${d} de ${MONTHS[m - 1]}`;
}

/** «domingo 20 de diciembre», con el año solo si no es el de `todayIso`. */
export function formatLongSpanishDate(dateIso: string, todayIso: string): string {
  const base = `${dayOfWeekOf(dateIso).toLowerCase()} ${formatSpanishDay(dateIso)}`;
  return dateIso.slice(0, 4) === todayIso.slice(0, 4) ? base : `${base} de ${dateIso.slice(0, 4)}`;
}

/** Primera fecha en la que se puede aplicar un cambio: hoy, o mañana si la sesión de hoy ya empezó o terminó. */
export function getScheduleStart(todayIso: string, logs: GymAttendanceLog[] = []): string {
  const today = logs.find((log) => log.date === todayIso);
  const started = today?.status === 'in_progress' || today?.status === 'completed';
  return started ? addIsoDays(todayIso, 1) : todayIso;
}

/** Fecha límite más lejana de una vigencia temporal: el domingo de esta semana o el último de los 28 días. */
export function getScopeMaxEnd(scope: 'week' | 'month', todayIso: string): string {
  return scope === 'week'
    ? addIsoDays(todayIso, 6 - ORDERED_DAYS.indexOf(dayOfWeekOf(todayIso)))
    : addIsoDays(todayIso, MONTH_SCOPE_DAYS - 1);
}

/** Mensaje para el campo de fecha límite, o `null` si vale. */
export function validateEndDate(endDate: string, startDate: string, maxEnd: string, todayIso: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(endDate)) return 'Elige una fecha límite.';
  if (endDate < startDate || endDate > maxEnd) {
    return `Elige una fecha entre el ${formatLongSpanishDate(startDate, todayIso)} y el ${formatLongSpanishDate(maxEnd, todayIso)}.`;
  }
  return null;
}

export function firstDateOnOrAfter(day: DayOfWeek, fromIso: string): string {
  const offset = (ORDERED_DAYS.indexOf(day) - ORDERED_DAYS.indexOf(dayOfWeekOf(fromIso)) + 7) % 7;
  return addIsoDays(fromIso, offset);
}

// --- Horarios temporales --------------------------------------------------------------------------

/** Los cambios de una sola semana (spec 027) comparten formato con los temporales y se distinguen por su id. */
export const WEEK_CHANGE_PREFIX = 'cambio-semana-';

/** ¿Es un cambio de semana («Mover» o «Correr») y no un horario temporal que la persona configuró? */
export const isWeekChange = (override: Pick<GymScheduleOverride, 'id'>): boolean =>
  override.id.startsWith(WEEK_CHANGE_PREFIX);

const covers = (override: GymScheduleOverride, dateIso: string): boolean =>
  override.startDate <= dateIso && dateIso <= override.endDate;

export function overrideOn(profile: UserGymProfile | undefined, dateIso: string): GymScheduleOverride | undefined {
  return profile?.scheduleOverrides?.find((override) => covers(override, dateIso));
}

/** El horario temporal que la persona tiene puesto: rige hoy, o empieza mañana porque hoy ya entrenó. */
export function currentOverride(profile: UserGymProfile | undefined, todayIso: string): GymScheduleOverride | undefined {
  return profile?.scheduleOverrides?.find((o) => o.startDate <= o.endDate && o.endDate >= todayIso);
}

/** ¿Falta llevar este horario (o su anulación) a Google Calendar? */
export function needsGoogleSync(override: GymScheduleOverride, todayIso: string): boolean {
  if (!override.google || override.google.synced) return false;
  const isLive = override.startDate <= override.endDate && override.endDate >= todayIso;
  const limit = override.endDate.replaceAll('-', '');
  const hasLeftovers =
    override.google.exceptions.some((e) => e.keys.some((key) => key.slice(0, 8) > limit)) ||
    (override.google.moved ?? []).some((m) => m.dateIso > override.endDate) ||
    // Recortado o anulado: sus series siguen hasta la fecha límite antigua hasta que se corten.
    override.google.events.length > 0;
  return isLive || hasLeftovers;
}

/**
 * Termina los horarios temporales justo antes de `fromIso`. Los días anteriores siguen rigiéndose por ellos; uno que
 * aún no había empezado queda anulado (`endDate < startDate`) y desaparece cuando no hay nada que deshacer en Google.
 */
export function endOverridesBefore(
  overrides: GymScheduleOverride[] | undefined,
  fromIso: string,
): GymScheduleOverride[] {
  const lastDay = addIsoDays(fromIso, -1);
  return (overrides ?? []).map((override) =>
    override.endDate < fromIso
      ? override
      : {
          ...override,
          endDate: lastDay,
          ...(override.google ? { google: { ...override.google, synced: false } } : {}),
        },
  );
}

/**
 * Días de un cambio de semana que quedan como en el horario habitual: misma rutina, mismo día y misma hora. Sus sesiones
 * del calendario ya están bien y no se tocan. Un horario temporal no tiene: publica todas las suyas.
 */
export function getKeptDays(
  profile: Pick<UserGymProfile, 'selectedDays' | 'habitualSlots'> | undefined,
  override: GymScheduleOverride,
): DayOfWeek[] {
  if (!isWeekChange(override)) return [];
  return override.days
    .filter(
      (session) =>
        session.sourceDay === session.day &&
        profile?.selectedDays.includes(session.day) &&
        profile.habitualSlots?.some(
          (slot) =>
            slot.day === session.day && slot.startTime === session.startTime && slot.endTime === session.endTime,
        ),
    )
    .map((session) => session.day);
}

/** Quita los que ya no aportan nada: anulados sin nada pendiente y terminados hace tiempo. */
export function pruneOverrides(overrides: GymScheduleOverride[], todayIso: string): GymScheduleOverride[] {
  const oldest = addIsoDays(todayIso, -KEEP_FINISHED_DAYS);
  return overrides.filter(
    (o) => needsGoogleSync(o, todayIso) || (o.startDate <= o.endDate && o.endDate >= oldest),
  );
}

// --- Semana vigente -------------------------------------------------------------------------------

const BORROWED_SEPARATOR = '@';

/** Id de una rutina prestada: `<id de la rutina>@<fecha>`. Así sus series se marcan sin tocar la original. */
export function parseRoutineRef(routineId: string): { routineId: string; borrowedOn?: string } {
  const at = routineId.lastIndexOf(BORROWED_SEPARATOR);
  return at === -1
    ? { routineId }
    : { routineId: routineId.slice(0, at), borrowedOn: routineId.slice(at + 1) };
}

export interface GymWeekPlan {
  /** Perfil con `selectedDays` de la semana que se ve. Solo para mostrar: nunca se guarda. */
  profile: UserGymProfile | undefined;
  /** Rutina de cada día según el horario vigente en su fecha. Solo para mostrar: nunca se guarda. */
  routines: GymRoutine[];
  /** Fecha de cada día de la semana que se ve. */
  dates: Record<DayOfWeek, string>;
  /** Horario temporal o cambio de semana que rige cada día, si lo hay. */
  overrideByDay: Partial<Record<DayOfWeek, GymScheduleOverride>>;
}

function borrowRoutine(source: GymRoutine, day: DayOfWeek, dateIso: string, override: GymScheduleOverride): GymRoutine {
  const marks = override.completedByDate?.[dateIso];
  return {
    ...source,
    id: `${source.id}${BORROWED_SEPARATOR}${dateIso}`,
    dayOfWeek: day,
    exercises: source.exercises.map((ex) => ({
      ...ex,
      completedSets: marks?.[ex.id] ?? Array<boolean>(ex.sets).fill(false),
    })),
  };
}

/** Día cuya rutina se entrena en `dateIso`; `undefined` si es descanso. Incluye las sesiones reprogramadas a esa fecha. */
function sourceDayOn(
  profile: UserGymProfile,
  routines: GymRoutine[],
  override: GymScheduleOverride,
  dateIso: string,
  logs: GymAttendanceLog[],
): DayOfWeek | undefined {
  const day = dayOfWeekOf(dateIso);
  const planned = override.days.find((d) => d.day === day);
  if (planned) return planned.sourceDay;
  // Un cambio de semana ya trae todas las sesiones que quedan, también las movidas.
  if (isWeekChange(override)) return undefined;
  const moved = logs.find((log) => log.status === 'rescheduled' && log.rescheduledToDate === dateIso);
  if (!moved) return undefined;
  const origin = overrideOn(profile, moved.date)?.days.find((d) => d.day === moved.dayOfWeek);
  if (origin) return origin.sourceDay;
  // Reprogramada antes de haber temporal: la rutina ya se guardó en el día de destino y el de origen quedó vacío.
  const stillAtOrigin = routines.some((r) => r.dayOfWeek === moved.dayOfWeek && r.exercises.length > 0);
  return stillAtOrigin ? moved.dayOfWeek : day;
}

/**
 * Sesión de un horario temporal reprogramada a `dateIso`, cuando esa fecha ya no la cubre ningún temporal (p. ej. se
 * volvió al habitual después de moverla). Sus series se guardan en el temporal de donde salió.
 */
function movedFromOverride(
  profile: UserGymProfile | undefined,
  dateIso: string,
  logs: GymAttendanceLog[],
): { override: GymScheduleOverride; sourceDay: DayOfWeek } | undefined {
  const moved = logs.find((log) => log.status === 'rescheduled' && log.rescheduledToDate === dateIso);
  const override = moved && overrideOn(profile, moved.date);
  const origin = override?.days.find((d) => d.day === moved?.dayOfWeek);
  return override && origin ? { override, sourceDay: origin.sourceDay } : undefined;
}

/**
 * Qué rutina toca cada día de una semana, sin las series de cada fecha: sus `completedSets` son los de versiones
 * anteriores a la spec 027. Para mostrar algo, usa `resolveGymWeek`.
 */
export function planGymWeek(
  profile: UserGymProfile | undefined,
  routines: GymRoutine[],
  weekDates: Record<DayOfWeek, string>,
  logs: GymAttendanceLog[] = [],
): GymWeekPlan {
  const overrideByDay: GymWeekPlan['overrideByDay'] = {};
  for (const day of ORDERED_DAYS) {
    const override = overrideOn(profile, weekDates[day]);
    if (override) overrideByDay[day] = override;
  }
  const hasMovedSessions = ORDERED_DAYS.some((day) => movedFromOverride(profile, weekDates[day], logs));
  if (!profile || (Object.keys(overrideByDay).length === 0 && !hasMovedSessions)) {
    return { profile, routines, dates: weekDates, overrideByDay };
  }

  const selectedDays = ORDERED_DAYS.filter((day) => {
    const override = overrideByDay[day];
    return override ? override.days.some((d) => d.day === day) : profile.selectedDays.includes(day);
  });

  const resolved: GymRoutine[] = [];
  for (const day of ORDERED_DAYS) {
    const own = routines.find((r) => r.dayOfWeek === day);
    const override = overrideByDay[day];
    if (!override) {
      const moved = movedFromOverride(profile, weekDates[day], logs);
      const source = moved && routines.find((r) => r.dayOfWeek === moved.sourceDay);
      if (moved && source) resolved.push(borrowRoutine(source, day, weekDates[day], moved.override));
      else if (own) resolved.push(own);
      continue;
    }
    const dateIso = weekDates[day];
    const sourceDay = sourceDayOn(profile, routines, override, dateIso, logs);
    if (sourceDay === undefined) {
      resolved.push({
        id: `gym-descanso${BORROWED_SEPARATOR}${dateIso}`,
        name: 'Día de Descanso Activo',
        dayOfWeek: day,
        tag: 'Descanso',
        exercises: [],
      });
      continue;
    }
    const source = routines.find((r) => r.dayOfWeek === sourceDay);
    if (sourceDay !== day && source) resolved.push(borrowRoutine(source, day, dateIso, override));
    else if (own) resolved.push(own);
  }

  return { profile: { ...profile, selectedDays }, routines: resolved, dates: weekDates, overrideByDay };
}

/** La semana que se ve: la rutina de cada día con las series marcadas en su fecha (spec 027). */
export function resolveGymWeek(
  profile: UserGymProfile | undefined,
  routines: GymRoutine[],
  weekDates: Record<DayOfWeek, string>,
  logs: GymAttendanceLog[] = [],
): GymWeekPlan {
  const plan = planGymWeek(profile, routines, weekDates, logs);
  return {
    ...plan,
    routines: plan.routines.map((routine) =>
      withDateSets(routine, logs.find((log) => log.date === weekDates[routine.dayOfWeek])),
    ),
  };
}

// --- Editar desde la semana que se ve --------------------------------------------------------------

/** Lleva a la rutina guardada lo que se edita entrenando (peso, récord, historial), sin sus series: son de una fecha. */
export function mergeEditedExercise(original: GymExercise, edited: GymExercise): GymExercise {
  return { ...edited, completedSets: original.completedSets };
}

// --- Elegir la rutina de un día añadido -----------------------------------------------------------

/** Propone la rutina que lleva más tiempo sin completarse; a igualdad, la primera de la semana. */
export function suggestSourceDay(
  routines: GymRoutine[],
  logs: GymAttendanceLog[] = [],
  avoid: DayOfWeek[] = [],
): DayOfWeek | undefined {
  const lastTrained = (routine: GymRoutine): string =>
    logs
      .filter((log) => log.status === 'completed' && parseRoutineRef(log.routineId).routineId === routine.id)
      .reduce((last, log) => (log.date > last ? log.date : last), '');
  const trainable = ORDERED_DAYS.flatMap((day) =>
    routines.filter((r) => r.dayOfWeek === day && r.exercises.length > 0),
  );
  const fresh = trainable.filter((r) => !avoid.includes(r.dayOfWeek));
  const pool = fresh.length > 0 ? fresh : trainable;
  return pool
    .map((routine) => ({ day: routine.dayOfWeek, last: lastTrained(routine) }))
    .sort((a, b) => (a.last < b.last ? -1 : a.last > b.last ? 1 : 0))[0]?.day;
}

/**
 * Copia la rutina de `sourceDay` en `day` para el horario habitual, sin series marcadas. El origen no cambia. `from` son
 * las rutinas de donde se lee, para encadenar varias copias sin copiar una copia.
 */
export function copyRoutineToDay(
  routines: GymRoutine[],
  sourceDay: DayOfWeek,
  day: DayOfWeek,
  from: GymRoutine[] = routines,
): GymRoutine[] {
  const source = from.find((r) => r.dayOfWeek === sourceDay);
  if (!source || sourceDay === day) return routines;
  const previous = routines.find((r) => r.dayOfWeek === day);
  const copy: GymRoutine = {
    ...source,
    id: previous?.id ?? `gym-${day.toLowerCase()}`,
    dayOfWeek: day,
    exercises: source.exercises.map((ex) => ({
      ...ex,
      id: `${ex.id}-${day.toLowerCase()}`,
      completedSets: Array<boolean>(ex.sets).fill(false),
    })),
  };
  return ORDERED_DAYS.flatMap((d) => (d === day ? [copy] : routines.filter((r) => r.dayOfWeek === d)));
}

// --- Horas del horario habitual y bloques de la app -----------------------------------------------

/** Ids de las series de Google que pertenecen a horarios temporales. */
export function temporaryEventIds(profile: UserGymProfile | undefined): Set<string> {
  return new Set(profile?.scheduleOverrides?.flatMap((o) => o.google?.events.map((e) => e.eventId) ?? []) ?? []);
}

/**
 * Horas del horario habitual. Manda lo que haya esta semana en Google o en la app; en los días que tapa un horario
 * temporal no se ve, y se usa lo guardado en el perfil.
 */
export function readHabitualSlots(
  profile: UserGymProfile,
  weekDates: Record<DayOfWeek, string>,
  googleEvents: GoogleCalendarEvent[],
  calendarBlocks: CalendarBlock[],
): GymScheduleSlot[] {
  const temporary = temporaryEventIds(profile);
  return ORDERED_DAYS.filter((day) => profile.selectedDays.includes(day)).flatMap((day) => {
    const event = overrideOn(profile, weekDates[day])
      ? undefined
      : googleEvents.find(
          (ev) =>
            ev.dateIso === weekDates[day] &&
            !ev.isAllDay &&
            isStudentOsGymGoogleEvent(ev) &&
            !temporary.has(ev.recurringEventId ?? ev.id),
        );
    const found =
      event ??
      calendarBlocks.find((b) => b.category === 'gym' && b.day === day) ??
      profile.habitualSlots?.find((s) => s.day === day);
    return found ? [{ day, startTime: found.startTime, endTime: found.endTime }] : [];
  });
}

/** Días de entreno habituales sin hora guardada: pasa en perfiles antiguos si Google aún no había cargado la semana. */
export const daysWithoutHabitualSlot = (profile: UserGymProfile): DayOfWeek[] =>
  profile.selectedDays.filter((day) => !profile.habitualSlots?.some((s) => s.day === day));

/** Añade a las horas habituales las que falten, leídas de las series de Google. Las ya guardadas no cambian. */
export function completeHabitualSlots(
  profile: UserGymProfile,
  weekDates: Record<DayOfWeek, string>,
  googleEvents: GoogleCalendarEvent[],
): GymScheduleSlot[] {
  const temporary = temporaryEventIds(profile);
  const found = daysWithoutHabitualSlot(profile).flatMap((day) => {
    // Solo series: un evento suelto puede ser una sesión reprogramada.
    const event = googleEvents.find(
      (ev) =>
        ev.dateIso === weekDates[day] &&
        !ev.isAllDay &&
        ev.recurringEventId &&
        isStudentOsGymGoogleEvent(ev) &&
        !temporary.has(ev.recurringEventId),
    );
    return event ? [{ day, startTime: event.startTime, endTime: event.endTime }] : [];
  });
  return [...(profile.habitualSlots ?? []), ...found].sort(
    (a, b) => ORDERED_DAYS.indexOf(a.day) - ORDERED_DAYS.indexOf(b.day),
  );
}

/** Título de una sesión de gym en el calendario. */
export function gymEventTitle(routineName: string): string {
  const name = routineName.trim();
  if (!name) return 'Sesión de Gimnasio';
  return /^(gym|gimnasio)\b/i.test(name) ? name : `Gym: ${name}`;
}

const TEMPORARY_BLOCK_PREFIX = 'cal-gym-temporal-';

export const isTemporaryGymBlock = (blockId: string): boolean => blockId.startsWith(TEMPORARY_BLOCK_PREFIX);

/**
 * Bloques que se ven en el calendario de la app: en los días con horario temporal, los de gym habituales se sustituyen
 * por los suyos, salvo que ya estén en Google. Los guardados no cambian (los reprogramados a mano se respetan). En un
 * cambio de semana, los días que siguen como siempre conservan su bloque habitual.
 */
export function resolveGymBlocks(
  blocks: CalendarBlock[],
  week: GymWeekPlan,
  logs: GymAttendanceLog[] = [],
): CalendarBlock[] {
  if (Object.keys(week.overrideByDay).length === 0) return blocks;
  const rescheduled = new Set(logs.map((log) => log.rescheduledCalendarBlockId).filter(Boolean));
  const isReplaced = (day: DayOfWeek): boolean => {
    const override = week.overrideByDay[day];
    return override !== undefined && !getKeptDays(week.profile, override).includes(day);
  };
  /** Un cambio de semana se llevó la sesión de ese día, que ya pasó: no se pinta en los dos. */
  const hasLeft = (day: DayOfWeek): boolean =>
    logs.some((log) => {
      const target = log.rescheduledToDay && week.overrideByDay[log.rescheduledToDay];
      return log.status === 'rescheduled' && log.date === week.dates[day] && Boolean(target && isWeekChange(target));
    });
  const kept = blocks.filter(
    (b) => b.category !== 'gym' || rescheduled.has(b.id) || (!isReplaced(b.day) && !hasLeft(b.day)),
  );
  const added = ORDERED_DAYS.flatMap((day): CalendarBlock[] => {
    const override = week.overrideByDay[day];
    const slot = override?.days.find((d) => d.day === day);
    if (!override || !slot || !isReplaced(day) || override.google?.events.some((e) => e.day === day)) return [];
    if (hasLeft(day)) return [];
    const routine = week.routines.find((r) => r.dayOfWeek === day);
    return [
      {
        id: `${TEMPORARY_BLOCK_PREFIX}${day.toLowerCase()}`,
        day,
        startTime: slot.startTime,
        endTime: slot.endTime,
        title: gymEventTitle(routine?.name ?? ''),
        category: 'gym',
      },
    ];
  });
  return [...kept, ...added];
}

/**
 * Los días de entreno sin ejercicios reciben una copia de la rutina sugerida, para que «Conservar mis ejercicios» no
 * deje un día nuevo vacío (spec 026, problema 3). Las rutinas que ya tienen ejercicios no cambian.
 */
export function fillEmptyTrainingDays(
  routines: GymRoutine[],
  days: DayOfWeek[],
  logs: GymAttendanceLog[] = [],
): GymRoutine[] {
  const source = suggestSourceDay(routines, logs);
  if (!source) return routines;
  return days.reduce(
    (acc, day) =>
      acc.some((r) => r.dayOfWeek === day && r.exercises.length > 0) ? acc : copyRoutineToDay(acc, source, day, routines),
    routines,
  );
}
