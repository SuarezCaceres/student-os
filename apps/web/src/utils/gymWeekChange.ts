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
import { getWeekDateMapFor, habitualDayCounts, type RescheduleMode, type RescheduleOption } from './gymAttendance';
import {
  WEEK_CHANGE_PREFIX,
  endOverridesBefore,
  getKeptDays,
  getScheduleStart,
  isWeekChange,
  overrideOn,
  parseRoutineRef,
  pruneOverrides,
  resolveGymWeek,
} from './gymPlan';
import { stripMatchingGymSources } from './gymScheduleFilter';
import { addIsoDays } from './gymScheduleSync';
import { normalizeGymDurationMinutes, validateGymSlotAgainstCalendar } from './gymSchedulePlanner';
import { ORDERED_DAYS } from './routineGenerator';

/**
 * «Mover solo esta semana» y «Correr semana» (spec 027). El cambio se guarda como un horario temporal que termina el
 * domingo, con todas las sesiones que quedan. Las rutinas guardadas no se tocan, así que el lunes vuelve el horario
 * habitual sin ejecutar nada.
 *
 * Con un horario temporal de la spec 026 de por medio (el origen o el destino caen en él) se sigue su funcionamiento:
 * solo se anota la asistencia. Si termina a mitad de semana, el cambio empieza al día siguiente y no lo toca.
 */

/** Último recurso cuando no se conoce la hora de la sesión y el día está lleno. */
const FALLBACK_START = '18:00';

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
  /** El origen o el destino caen en un horario temporal: se sigue la spec 026, sin cambio de semana ni correr. */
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
    };

interface WeekSession {
  sourceDay: DayOfWeek;
  time?: SessionTime;
}

const UNAVAILABLE: MoveResult = { kind: 'unavailable' };

function habitualTime(context: WeekMoveContext, day: DayOfWeek): SessionTime | undefined {
  const { profile, habitualSlots } = context;
  if (!profile?.selectedDays.includes(day)) return undefined;
  return [...(habitualSlots ?? []), ...(profile.habitualSlots ?? [])].find((slot) => slot.day === day);
}

/** Horarios temporales de la spec 026 que tocan esta semana. */
const temporarySchedules = ({ profile, weekDates }: WeekMoveContext): GymScheduleOverride[] =>
  (profile?.scheduleOverrides ?? []).filter(
    (o) =>
      !isWeekChange(o) && o.startDate <= o.endDate && o.startDate <= weekDates.Domingo && o.endDate >= weekDates.Lunes,
  );

const isTemporaryDate = (context: WeekMoveContext, date: string): boolean =>
  temporarySchedules(context).some((o) => o.startDate <= date && date <= o.endDate);

/** Primer día que puede cubrir el cambio: hoy, mañana si hoy ya se entrenó, o al terminar el horario temporal. */
function getChangeStart(context: WeekMoveContext): string {
  const start = getScheduleStart(context.todayIso, context.logs);
  return temporarySchedules(context).reduce(
    (latest, o) => (o.endDate >= latest ? addIsoDays(o.endDate, 1) : latest),
    start,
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
 * Hora de una sesión en un día que no es el suyo (decisión 5 del plan): la habitual de ese día; si no se entrena o ya
 * pasó, la que tenía la sesión; y si está ocupada, el primer hueco que proponga el buscador.
 */
function timeOnDay(
  context: WeekMoveContext,
  session: WeekSession,
  day: DayOfWeek,
): SessionTime & { hasClash: boolean } {
  const { occupancy, weekDates, profile, findFreeSlots = findFreeTwoHourSlots } = context;
  /** Hoy, una hora que ya pasó no sirve. */
  const isTooEarly = (time: SessionTime): boolean =>
    timeStringToMinutes(time.startTime) < (occupancy.minStartMinutesByDay?.[day] ?? 0);
  const habitual = habitualTime(context, day);
  if (habitual && !isTooEarly(habitual)) {
    return { startTime: habitual.startTime, endTime: habitual.endTime, hasClash: false };
  }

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
    const { hasConflict } = validateGymSlotAgainstCalendar({
      day,
      dateIso: weekDates[day],
      startTime: own.startTime,
      durationMinutes,
      calendarBlocks,
      externalBusyByDate,
    });
    if (!isTooEarly(own) && !hasConflict) return { startTime: own.startTime, endTime: own.endTime, hasClash: false };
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

  if (isTemporaryDate(context, weekDates[fromDay]) || isTemporaryDate(context, weekDates[toDay])) return { kind: 'temporary' };
  const start = getChangeStart(context);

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
  // Un día vaciado por una reprogramación antigua no tiene sesión que mover, y moverlo taparía su recuperación (C15).
  if (!moving || !hasExercises(moving) || fromDay === toDay || weekDates[toDay] < start || isDone(fromDay) || isDone(toDay)) return UNAVAILABLE;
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

  return {
    kind: 'week-change',
    change,
    scheduleOverrides: [...pruneOverrides(endOverridesBefore(profile.scheduleOverrides, start), todayIso), change],
    moves,
    summary: moves.map((move) => `${move.fromDay} → ${move.toDay}`),
    attendance: attendanceAfter(moves, logs, new Set(days.map((session) => weekDates[session.day]))),
  };
}

/**
 * Con un horario temporal de por medio (spec 026): los días libres que cubre, porque la semana no se puede «correr» y una
 * sesión suya no sale de sus fechas. `routines` y `gymProfile` son los de la semana que se ve.
 */
export function getRescheduleOptions(
  fromDay: DayOfWeek,
  routines: GymRoutine[],
  gymProfile: UserGymProfile | undefined,
  weekDates: Record<DayOfWeek, string>,
  todayIso: string,
): RescheduleOption[] {
  const fromRoutine = routines.find((r) => r.dayOfWeek === fromDay);
  if (!fromRoutine?.exercises.length) return [];

  return ORDERED_DAYS.filter((day) => {
    const date = weekDates[day];
    return (
      day !== fromDay &&
      date >= todayIso &&
      gymProfile?.scheduleOverrides?.some((o) => !isWeekChange(o) && o.startDate <= date && date <= o.endDate) &&
      // Uno que ya recibió otra sesión tiene ejercicios aunque no sea día de entreno.
      !routines.some((r) => r.dayOfWeek === day && r.exercises.length > 0)
    );
  }).map((day) => ({
    targetDay: day,
    targetDate: weekDates[day],
    mode: 'move_to_rest',
    badge: 'Día libre',
    title: weekDates[day] === todayIso ? `Hoy (${day})` : day,
    subtitle: `Mover "${fromRoutine.name}" a este día de descanso sin doblar carga.`,
    recommended: true,
  }));
}

/**
 * Días a los que se puede mover la sesión de `fromDay`, primero los libres. Cada opción sale de `moveSessions`, así que
 * lo que se ofrece es lo que se aplica; en los días de un horario temporal, de la spec 026.
 */
export function getMoveOptions(context: WeekMoveContext, fromDay: DayOfWeek): RescheduleOption[] {
  const { profile, routines, logs, weekDates, todayIso } = context;
  const status = logs?.find((log) => log.date === weekDates[fromDay])?.status;
  const week = resolveGymWeek(profile, routines, weekDates, logs);
  const temporary =
    status === 'rescheduled' || status === 'completed'
      ? []
      : getRescheduleOptions(fromDay, week.routines, week.profile, weekDates, todayIso);

  const moves = (['move_to_rest', 'shift_schedule'] as const).flatMap((mode) =>
    ORDERED_DAYS.flatMap((toDay): RescheduleOption[] => {
      const result = moveSessions(context, { fromDay, toDay, mode, nowMs: 0 });
      if (result.kind !== 'week-change') return [];
      const [first] = result.moves;
      const name = routines.find((r) => r.dayOfWeek === first.sourceDay)?.name ?? `Entrenamiento del ${fromDay}`;
      const isFree = mode === 'move_to_rest';
      const clashDays = result.moves.filter((move) => move.hasClash).map((move) => move.toDay);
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
          slot: { startTime: first.startTime, endTime: first.endTime },
          ...(clashDays.length > 0 ? { clashDays } : {}),
        },
      ];
    }),
  );
  return [...temporary, ...moves].sort((a, b) =>
    a.recommended === b.recommended ? a.targetDate.localeCompare(b.targetDate) : a.recommended ? -1 : 1,
  );
}

// --- Lo que se deduce de lo guardado ---------------------------------------------------------------

/** Lo que un cambio de semana necesita saber para publicarse en Google. Sale de lo guardado: reintentar da lo mismo. */
export interface WeekChangeNeeds {
  /** Días que siguen como en el habitual: su sesión de Google no se toca. */
  keepDays: DayOfWeek[];
  /** Fechas de las que salió una sesión. En las que ya pasaron, su evento original sobra. */
  leftDates: string[];
  /** Eventos sueltos de reprogramaciones anteriores a la spec 027: el cambio los sustituye por los suyos. */
  looseEventIds: string[];
  /** Avisos elegidos al mover, por día de destino. */
  remindersByDay: Partial<Record<DayOfWeek, number[]>>;
}

export function getWeekChangeNeeds(
  profile: UserGymProfile,
  change: GymScheduleOverride,
  logs: GymAttendanceLog[] = [],
): WeekChangeNeeds {
  const weekDates = getWeekDateMapFor(change.startDate);
  const ofWeek = logs.filter((log) => log.date >= weekDates.Lunes && log.date <= weekDates.Domingo);
  const isInChange = (date: string | undefined): boolean => date !== undefined && date >= change.startDate;
  const moved = ofWeek.filter((log) => log.status === 'rescheduled' && isInChange(log.rescheduledToDate));
  return {
    keepDays: getKeptDays(profile, change),
    leftDates: moved.map((log) => log.date),
    looseEventIds: ofWeek.flatMap((log) =>
      log.googleEventId && isInChange(log.rescheduledToDate ?? log.date) ? [log.googleEventId] : [],
    ),
    remindersByDay: Object.fromEntries(
      moved.flatMap((log) => (log.rescheduledToDay && log.reminderMinutes ? [[log.rescheduledToDay, log.reminderMinutes]] : [])),
    ),
  };
}
