import type {
  CalendarBlock,
  DayOfWeek,
  GymAttendanceLog,
  GymRoutine,
  GymScheduleOverride,
  GymScheduleSlot,
  UserGymProfile,
} from '../types';
import type { GoogleCalendarEvent } from '../services/googleCalendar';
import {
  findFreeTwoHourSlots,
  minutesToTimeString,
  timeStringToMinutes,
  type BusyInterval,
  type FreeTwoHourSlot,
  type SlotFinderOptions,
} from './calendarSlotFinder';
import { habitualDayCounts, type RescheduleMode, type RescheduleOption } from './gymAttendance';
import {
  endOverridesBefore,
  getScheduleStart,
  overrideOn,
  parseRoutineRef,
  pruneOverrides,
  resolveGymWeek,
} from './gymPlan';
import { stripMatchingGymSources } from './gymScheduleFilter';
import { normalizeGymDurationMinutes, validateGymSlotAgainstCalendar } from './gymSchedulePlanner';
import { ORDERED_DAYS } from './routineGenerator';

/**
 * «Mover solo esta semana» y «Correr semana» (spec 027). El cambio se guarda como un horario temporal que termina el
 * domingo, con todas las sesiones que quedan. Las rutinas guardadas no se tocan, así que el lunes vuelve el horario
 * habitual sin ejecutar nada.
 */

const WEEK_CHANGE_PREFIX = 'cambio-semana-';

/** Último recurso cuando no se conoce la hora de la sesión y el día está lleno. */
const FALLBACK_START = '18:00';

/** ¿Este horario temporal es un cambio de semana y no uno que la persona configuró (spec 026)? */
export const isWeekChange = (override: Pick<GymScheduleOverride, 'id'>): boolean =>
  override.id.startsWith(WEEK_CHANGE_PREFIX);

type SessionTime = Pick<GymScheduleSlot, 'startTime' | 'endTime'>;

/** Agenda de la semana. Las sesiones de gym que contenga se ignoran: son las que se están recolocando. */
export interface WeekOccupancy {
  calendarBlocks: CalendarBlock[];
  externalBusyByDate?: Record<string, BusyInterval[]>;
  /** Solo sirven para reconocer qué intervalos de `externalBusyByDate` son de gym. */
  googleEvents?: GoogleCalendarEvent[];
  /** Hora mínima por día; por ejemplo, la actual para no proponer hoy una hora que ya pasó. */
  minStartMinutesByDay?: Partial<Record<DayOfWeek, number>>;
}

export interface WeekMoveContext {
  /** Perfil, rutinas y asistencia guardados, no los de `resolveGymWeek`. */
  profile: UserGymProfile | undefined;
  routines: GymRoutine[];
  logs?: GymAttendanceLog[];
  weekDates: Record<DayOfWeek, string>;
  todayIso: string;
  /** Horas habituales (`readHabitualSlots`). Si faltan, se usan las del perfil. */
  habitualSlots?: GymScheduleSlot[];
  occupancy: WeekOccupancy;
  /** Fechas entrenadas aunque su asistencia no esté terminada (p. ej. con todas las series marcadas). No se mueven. */
  doneDates?: string[];
  findFreeSlots?: (options: SlotFinderOptions) => FreeTwoHourSlot[];
}

export interface MoveRequest {
  fromDay: DayOfWeek;
  toDay: DayOfWeek;
  /** El que se ofreció. Si la semana cambió entretanto y ya no corresponde, no se aplica. */
  mode: RescheduleMode;
  /** Hora elegida por la persona para la sesión que mueve. */
  slot?: SessionTime;
  /** Milisegundo del cambio, para su id. */
  nowMs: number;
  /** Con Google vinculado, el cambio nace pendiente de publicar. */
  hasGoogleLink?: boolean;
}

export interface SessionMove extends SessionTime {
  /** Día de la rutina que se entrena. No siempre es `fromDay`: la sesión pudo moverse antes. */
  sourceDay: DayOfWeek;
  fromDay: DayOfWeek;
  fromDate: string;
  toDay: DayOfWeek;
  toDate: string;
  /** El día está lleno: la sesión conserva su hora aunque se cruce con otra cosa. */
  hasClash: boolean;
}

/** Cómo queda la asistencia de una fecha. Las que no aparecen no cambian. */
export type AttendanceChange =
  | ({ status: 'rescheduled'; day: DayOfWeek; date: string; toDay: DayOfWeek; toDate: string } & SessionTime)
  /** Recibe otra sesión: deja de ser falta o reprogramada y conserva sus series. */
  | { status: 'idle'; day: DayOfWeek; date: string };

export type MoveResult =
  /** Rige un horario temporal de la spec 026: se sigue su funcionamiento, sin cambio de semana ni correr. */
  | { kind: 'temporary' }
  /** No se puede: no hay sesión que mover, el destino ya pasó o se entrenó, o no cabe antes del domingo. */
  | { kind: 'unavailable' }
  | {
      kind: 'week-change';
      change: GymScheduleOverride;
      /** Lista completa para el perfil: los anteriores ya cerrados y `change`. */
      scheduleOverrides: GymScheduleOverride[];
      /** La sesión elegida primero y, si se corre la semana, las que desplaza en cadena. */
      moves: SessionMove[];
      /** «Lunes → Miércoles», uno por sesión. */
      summary: string[];
      attendance: AttendanceChange[];
      /** Días que quedan como en el horario habitual: su sesión de Google no se toca. */
      keepDays: DayOfWeek[];
      /** La sesión sale de un día ya pasado, que el cambio no cubre: hay que quitar su evento de Google aparte. */
      pastOrigin?: { day: DayOfWeek; date: string };
    };

interface WeekSession {
  sourceDay: DayOfWeek;
  time?: SessionTime;
}

const UNAVAILABLE: MoveResult = { kind: 'unavailable' };

const isSameTime = (a: SessionTime, b: SessionTime): boolean =>
  a.startTime === b.startTime && a.endTime === b.endTime;

function habitualTime(context: WeekMoveContext, day: DayOfWeek): SessionTime | undefined {
  const { profile, habitualSlots } = context;
  if (!profile?.selectedDays.includes(day)) return undefined;
  return [...(habitualSlots ?? []), ...(profile.habitualSlots ?? [])].find((slot) => slot.day === day);
}

function followsTemporarySchedule(context: WeekMoveContext, fromDay: DayOfWeek, start: string): boolean {
  const origin = overrideOn(context.profile, context.weekDates[fromDay]);
  if (origin && !isWeekChange(origin)) return true;
  return Boolean(
    context.profile?.scheduleOverrides?.some(
      (o) => !isWeekChange(o) && o.startDate <= o.endDate && o.endDate >= start,
    ),
  );
}

/** Sesiones de la semana tal como están ahora, con los cambios anteriores aplicados. */
function readWeek(context: WeekMoveContext, profile: UserGymProfile, start: string): Map<DayOfWeek, WeekSession> {
  const { routines, logs = [], weekDates } = context;
  const shown = resolveGymWeek(profile, routines, weekDates, logs).routines;
  const sessions = new Map<DayOfWeek, WeekSession>();

  for (const day of ORDERED_DAYS) {
    const date = weekDates[day];
    const hasLeft = logs.some((log) => log.date === date && log.status === 'rescheduled');
    const override = overrideOn(profile, date);
    if (override) {
      const planned = override.days.find((d) => d.day === day);
      // Desde `start` manda el horario; en un día pasado, solo la asistencia dice que su sesión se fue.
      if (planned && !(hasLeft && date < start)) sessions.set(day, { sourceDay: planned.sourceDay, time: planned });
      continue;
    }

    // Movida a esta fecha antes de la spec 027, o desde un temporal que ya terminó.
    const received = logs.find((log) => log.status === 'rescheduled' && log.rescheduledToDate === date);
    const routine = shown.find((r) => r.dayOfWeek === day);
    if (received ? !routine?.exercises.length : hasLeft || !habitualDayCounts(profile, day, date)) continue;
    const ref = parseRoutineRef(routine?.id ?? '');
    sessions.set(day, {
      sourceDay: (ref.borrowedOn && routines.find((r) => r.id === ref.routineId)?.dayOfWeek) || day,
      time:
        received?.rescheduledSlotStart && received.rescheduledSlotEnd
          ? { startTime: received.rescheduledSlotStart, endTime: received.rescheduledSlotEnd }
          : habitualTime(context, day),
    });
  }
  return sessions;
}

/**
 * Hora de una sesión en un día que no es el suyo (decisión 5 del plan): la habitual de ese día; si no se entrena, la que
 * tenía la sesión; y si está ocupada, el primer hueco que proponga el buscador.
 */
function timeOnDay(
  context: WeekMoveContext,
  session: WeekSession,
  day: DayOfWeek,
): SessionTime & { hasClash: boolean } {
  const habitual = habitualTime(context, day);
  if (habitual) return { startTime: habitual.startTime, endTime: habitual.endTime, hasClash: false };

  const { occupancy, weekDates, profile, findFreeSlots = findFreeTwoHourSlots } = context;
  const own = session.time;
  const ownMinutes = own ? timeStringToMinutes(own.endTime) - timeStringToMinutes(own.startTime) : 0;
  const durationMinutes = ownMinutes > 0 ? ownMinutes : normalizeGymDurationMinutes(profile?.defaultSessionMinutes);
  const calendarBlocks = occupancy.calendarBlocks.filter((block) => block.category !== 'gym');
  const externalBusyByDate = stripMatchingGymSources({
    gymBlocks: occupancy.calendarBlocks.filter((block) => block.category === 'gym'),
    googleEvents: occupancy.googleEvents,
    externalBusyByDate: occupancy.externalBusyByDate,
    weekDates,
    includeOrphanGoogleGymEvents: true,
  }).filteredBusyByDate;

  if (own) {
    const isTooEarly = timeStringToMinutes(own.startTime) < (occupancy.minStartMinutesByDay?.[day] ?? 0);
    const { hasConflict } = validateGymSlotAgainstCalendar({
      day,
      dateIso: weekDates[day],
      startTime: own.startTime,
      durationMinutes,
      calendarBlocks,
      externalBusyByDate,
    });
    if (!isTooEarly && !hasConflict) return { startTime: own.startTime, endTime: own.endTime, hasClash: false };
  }

  const [free] = findFreeSlots({
    daysCandidate: [day],
    calendarBlocks,
    externalBusyByDate,
    weekDates,
    preferredDurationMinutes: durationMinutes,
    minStartMinutesByDay: occupancy.minStartMinutesByDay,
  });
  if (free) return { startTime: free.startTime, endTime: free.endTime, hasClash: false };
  return {
    startTime: own?.startTime ?? FALLBACK_START,
    endTime: own?.endTime ?? minutesToTimeString(timeStringToMinutes(FALLBACK_START) + durationMinutes),
    hasClash: true,
  };
}

function attendanceAfter(
  moves: SessionMove[],
  logs: GymAttendanceLog[],
  plannedDates: Set<string>,
): AttendanceChange[] {
  const rescheduled = (day: DayOfWeek, date: string, move: SessionMove): AttendanceChange => ({
    status: 'rescheduled',
    day,
    date,
    toDay: move.toDay,
    toDate: move.toDate,
    startTime: move.startTime,
    endTime: move.endTime,
  });
  const [first] = moves;
  const changes: AttendanceChange[] = plannedDates.has(first.fromDate)
    ? []
    : [rescheduled(first.fromDay, first.fromDate, first)];

  for (const log of logs) {
    if (log.status !== 'rescheduled' && log.status !== 'missed') continue;
    if (moves.some((move) => move.toDate === log.date)) {
      changes.push({ status: 'idle', day: log.dayOfWeek, date: log.date });
      continue;
    }
    // Un registro anterior que apuntaba a una sesión que ahora vuelve a moverse la sigue hasta su nueva fecha.
    const next =
      log.status === 'rescheduled' && log.date !== first.fromDate && !plannedDates.has(log.date)
        ? moves.find((move) => move.fromDate === log.rescheduledToDate)
        : undefined;
    if (next) changes.push(rescheduled(log.dayOfWeek, log.date, next));
  }
  return changes;
}

/**
 * Mueve una sesión a otro día de esta semana. Si el destino está libre, solo cambia ella; si tiene sesión, esa pasa al
 * día siguiente, y así hasta encontrar un hueco: lo que no choca se queda en su sitio.
 */
export function moveSessions(context: WeekMoveContext, request: MoveRequest): MoveResult {
  const { profile, routines, logs = [], weekDates, todayIso, doneDates = [] } = context;
  const { fromDay, toDay } = request;
  if (!profile) return UNAVAILABLE;

  const start = getScheduleStart(todayIso, logs);
  if (followsTemporarySchedule(context, fromDay, start)) return { kind: 'temporary' };

  const isDone = (day: DayOfWeek): boolean => {
    const date = weekDates[day];
    const status = logs.find((log) => log.date === date)?.status;
    // Una sesión sin terminar de un día pasado sí se puede recuperar otro día.
    return doneDates.includes(date) || status === 'completed' || (status === 'in_progress' && date >= todayIso);
  };
  const hasExercises = (session: WeekSession | undefined): boolean =>
    routines.some((r) => r.dayOfWeek === session?.sourceDay && r.exercises.length > 0);

  const current = readWeek(context, profile, start);
  const moving = current.get(fromDay);
  if (!moving || fromDay === toDay || weekDates[toDay] < start || isDone(fromDay) || isDone(toDay)) return UNAVAILABLE;
  // Un día de entreno sin ejercicios no tiene nada que desplazar: cuenta como libre.
  const mode: RescheduleMode = hasExercises(current.get(toDay)) ? 'shift_schedule' : 'move_to_rest';
  if (request.mode !== mode) return UNAVAILABLE;

  const remainingDays = ORDERED_DAYS.filter((day) => weekDates[day] >= start);
  const planned = new Map([...current].filter(([day]) => day !== fromDay && remainingDays.includes(day)));
  const moves: SessionMove[] = [];
  let carried: { session: WeekSession; from: DayOfWeek } | undefined = { session: moving, from: fromDay };
  let target: DayOfWeek | undefined = toDay;
  while (carried) {
    if (!target) return UNAVAILABLE;
    const day: DayOfWeek = target;
    const { session, from }: { session: WeekSession; from: DayOfWeek } = carried;
    const { hasClash, ...time } =
      moves.length === 0 && request.slot
        ? { startTime: request.slot.startTime, endTime: request.slot.endTime, hasClash: false }
        : timeOnDay(context, session, day);
    const displaced = planned.get(day);
    planned.set(day, { sourceDay: session.sourceDay, time });
    moves.push({
      ...time,
      sourceDay: session.sourceDay,
      fromDay: from,
      fromDate: weekDates[from],
      toDay: day,
      toDate: weekDates[day],
      hasClash,
    });
    carried = displaced && hasExercises(displaced) ? { session: displaced, from: day } : undefined;
    target = remainingDays.find((next) => weekDates[next] > weekDates[day] && !isDone(next));
  }

  const days = ORDERED_DAYS.flatMap((day) => {
    const session = planned.get(day);
    if (!session) return [];
    const { startTime, endTime } = session.time ?? timeOnDay(context, session, day);
    return [{ day, startTime, endTime, sourceDay: session.sourceDay }];
  });
  const change: GymScheduleOverride = {
    id: `${WEEK_CHANGE_PREFIX}${request.nowMs}`,
    scope: 'week',
    startDate: start,
    endDate: weekDates.Domingo,
    days,
    ...(request.hasGoogleLink ? { google: { synced: false, events: [], exceptions: [] } } : {}),
  };
  const keepDays = days
    .filter((session) => {
      if (session.sourceDay !== session.day) return false;
      const habitual = habitualTime(context, session.day);
      return habitual ? isSameTime(habitual, session) : !moves.some((move) => move.toDay === session.day);
    })
    .map((session) => session.day);

  return {
    kind: 'week-change',
    change,
    scheduleOverrides: [...pruneOverrides(endOverridesBefore(profile.scheduleOverrides, start), todayIso), change],
    moves,
    summary: moves.map((move) => `${move.fromDay} → ${move.toDay}`),
    attendance: attendanceAfter(moves, logs, new Set(days.map((session) => weekDates[session.day]))),
    keepDays,
    ...(weekDates[fromDay] < start ? { pastOrigin: { day: fromDay, date: weekDates[fromDay] } } : {}),
  };
}

/**
 * Días a los que se puede mover la sesión de `fromDay`, primero los libres. Cada opción sale de `moveSessions`, así que
 * lo que se ofrece es lo que se aplica. `temporary` avisa de que rige un horario temporal y toca seguir la spec 026.
 */
export function getMoveOptions(
  context: WeekMoveContext,
  fromDay: DayOfWeek,
): { kind: 'temporary' } | { kind: 'week-change'; options: RescheduleOption[] } {
  const { routines, weekDates, todayIso } = context;
  if (followsTemporarySchedule(context, fromDay, getScheduleStart(todayIso, context.logs))) return { kind: 'temporary' };

  const options = (['move_to_rest', 'shift_schedule'] as const).flatMap((mode) =>
    ORDERED_DAYS.flatMap((toDay): RescheduleOption[] => {
      const result = moveSessions(context, { fromDay, toDay, mode, nowMs: 0 });
      if (result.kind !== 'week-change') return [];
      const name = routines.find((r) => r.dayOfWeek === result.moves[0].sourceDay)?.name ?? `Entrenamiento del ${fromDay}`;
      const isFree = mode === 'move_to_rest';
      return [
        {
          targetDay: toDay,
          targetDate: weekDates[toDay],
          mode,
          badge: isFree ? 'Día libre' : 'Correr semana',
          title: weekDates[toDay] === todayIso ? `Hoy (${toDay})` : toDay,
          subtitle: isFree
            ? `Mover "${name}" a este día de descanso sin doblar carga.`
            : `Tomar "${name}" el ${toDay} y correr solo las sesiones que chocan.`,
          recommended: isFree,
          ...(isFree ? {} : { shiftSummary: result.summary }),
        },
      ];
    }),
  );
  return { kind: 'week-change', options };
}
