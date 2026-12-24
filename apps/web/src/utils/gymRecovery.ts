import type { AppState, DayOfWeek, GymAttendanceLog, GymExercise, GymRoutine, UserGymProfile } from '../types';
import { dayOfWeekOf } from './gymPlan';
import { addIsoDays } from './gymScheduleSync';
import { ORDERED_DAYS } from './routineGenerator';

/**
 * Recuperación de rutinas vaciadas (spec 027, C15). Hasta la 027, «Mover solo esta semana» pasaba la rutina guardada al
 * día de destino y dejaba el de origen vacío, con el nombre «Sesión reprogramada al jueves», para siempre. Aquí solo se
 * detecta ese rastro y se deshace; nada se guarda ni se lee del reloj.
 */

/** Parte de `AppState` que hace falta para detectar y deshacer el daño. */
export type GymRecoveryState = Pick<
  AppState,
  'gymRoutines' | 'gymProfile' | 'gymAttendanceLogs' | 'dismissedGymScheduleAlerts' | 'gymDisabled'
>;

/** Una rutina vaciada por «Mover solo esta semana» que se puede devolver entera a su día. */
export interface RecoverableRoutine {
  /** Clave del rechazo en `dismissedGymScheduleAlerts`: `<fecha del movimiento>#rutina`. */
  key: string;
  /** Fecha de la sesión que se movió. */
  movedOn: string;
  /** Día vaciado, que recupera su rutina. */
  originDay: DayOfWeek;
  /** Día que la tiene ahora y que pasa a descanso. */
  holderDay: DayOfWeek;
  before: { origin: GymRoutine; holder: GymRoutine };
  after: { origin: GymRoutine; holder: GymRoutine };
}

/** Un día de entreno vaciado que no se puede reconstruir (p. ej. por «Correr semana»): solo se avisa. */
export interface EmptiedTrainingDay {
  /** Clave de «Entendido» en `dismissedGymScheduleAlerts`: `<fecha del movimiento>#vacio`. */
  key: string;
  movedOn: string;
  day: DayOfWeek;
}

// La app compara estas alertas con fechas exactas, así que el sufijo impide que silencien el aviso de calendario de ese día.
const routineKey = (dateIso: string): string => `${dateIso}#rutina`;
const emptiedKey = (dateIso: string): string => `${dateIso}#vacio`;

const PLACEHOLDER_NAME = new RegExp(`^Sesión reprogramada al (${ORDERED_DAYS.join('|')})$`);
const MOVED_TAG_SUFFIX = /\s*·\s*Reprogramado$/;

const movedToByName = (routine: GymRoutine | undefined): DayOfWeek | undefined =>
  routine?.name.match(PLACEHOLDER_NAME)?.[1] as DayOfWeek | undefined;

/** Rutina que una reprogramación antigua dejó sin ejercicios. */
const isEmptiedRoutine = (routine: GymRoutine): boolean =>
  routine.exercises.length === 0 && movedToByName(routine) !== undefined;

const routineOn = (routines: GymRoutine[], day: DayOfWeek): GymRoutine | undefined =>
  routines.find((r) => r.dayOfWeek === day);

/** Días por los que pasó la sesión desde `from`: sigue los nombres mientras el día esté vacío. */
function followMoves(routines: GymRoutine[], from: DayOfWeek): DayOfWeek[] {
  const chain = [from];
  for (;;) {
    const routine = routineOn(routines, chain[chain.length - 1]);
    const next = routine?.exercises.length === 0 ? movedToByName(routine) : undefined;
    if (!next || chain.includes(next)) return chain;
    chain.push(next);
  }
}

function lastMoveFrom(day: DayOfWeek, logs: GymAttendanceLog[]): GymAttendanceLog | undefined {
  return logs
    .filter((log) => log.status === 'rescheduled' && log.dayOfWeek === day)
    .reduce<GymAttendanceLog | undefined>((last, log) => (last && last.date >= log.date ? last : log), undefined);
}

/** La misma semana se volvió a mover ya con la 027: el registro sigue hasta el último destino, y las rutinas no cambian. */
const wasMovedAgain = (move: GymAttendanceLog, laterDays: DayOfWeek[], logs: GymAttendanceLog[]): boolean =>
  logs.some(
    (log) =>
      log.status === 'rescheduled' &&
      laterDays.includes(log.dayOfWeek) &&
      mondayOf(log.date) === mondayOf(move.date) &&
      log.rescheduledToDate === move.rescheduledToDate,
  );

const mondayOf = (dateIso: string): string => addIsoDays(dateIso, -ORDERED_DAYS.indexOf(dayOfWeekOf(dateIso)));

/** Horario temporal o cambio de semana sin terminar. Uno que empieza mañana también cuenta: usa las rutinas guardadas. */
const hasPendingOverride = (state: GymRecoveryState, todayIso: string): boolean =>
  Boolean(state.gymProfile?.scheduleOverrides?.some((o) => o.startDate <= o.endDate && o.endDate >= todayIso));

interface EmptiedDay {
  day: DayOfWeek;
  routine: GymRoutine;
  /** Del día vaciado al último que tocó la sesión. */
  chain: DayOfWeek[];
  /** Último movimiento de cada día de la cadena que cedió la sesión. */
  moves: GymAttendanceLog[];
}

/** Días de entreno vaciados en semanas anteriores cuyo rastro (nombres y asistencia) es coherente. */
function findEmptiedDays(state: GymRecoveryState, todayIso: string): EmptiedDay[] {
  const { gymProfile, gymRoutines, gymAttendanceLogs = [] } = state;
  if (!gymProfile || state.gymDisabled === true || hasPendingOverride(state, todayIso)) return [];
  const thisMonday = mondayOf(todayIso);

  return ORDERED_DAYS.filter((day) => gymProfile.selectedDays.includes(day)).flatMap((day): EmptiedDay[] => {
    const routine = routineOn(gymRoutines, day);
    const chain = followMoves(gymRoutines, day);
    if (!routine || chain.length < 2) return [];
    const moves = chain.slice(0, -1).flatMap((from, i) => {
      const move = lastMoveFrom(from, gymAttendanceLogs);
      // Al encadenar en la misma semana, la app reescribe el destino de los registros anteriores: puede saltarse días.
      const matches =
        move?.rescheduledToDay && (chain.indexOf(move.rescheduledToDay) > i || wasMovedAgain(move, chain.slice(i + 1), gymAttendanceLogs));
      return move && matches ? [move] : [];
    });
    if (moves.length < chain.length - 1 || moves.some((move) => move.date >= thisMonday)) return [];
    return [{ day, routine, chain, moves }];
  });
}

const restDay = (routine: GymRoutine): GymRoutine => ({
  id: routine.id,
  name: 'Día de Descanso Activo',
  dayOfWeek: routine.dayOfWeek,
  tag: 'Descanso',
  exercises: [],
});

/** La rutina de `holder` de vuelta en `origin`: mismos ejercicios, sin las marcas del movimiento en nombre y etiqueta. */
function routineBackAt(origin: GymRoutine, holder: GymRoutine): GymRoutine {
  const tag = holder.tag.replace(MOVED_TAG_SUFFIX, '');
  return {
    ...holder,
    id: origin.id,
    dayOfWeek: origin.dayOfWeek,
    // Si se volvió a llenar un día vaciado y se movió otra vez, lo que viajó fue el nombre provisional.
    name: movedToByName(holder) ? `Rutina de ${origin.dayOfWeek}` : holder.name,
    tag: tag === 'Reprogramado' ? 'Entrenamiento' : tag,
  };
}

function toRecoverable(emptied: EmptiedDay, state: GymRecoveryState): RecoverableRoutine | undefined {
  const { day, routine: origin, chain, moves } = emptied;
  const holderDay = chain[chain.length - 1];
  const holder = routineOn(state.gymRoutines, holderDay);
  if (!holder || holder.exercises.length === 0) return undefined;
  // «Correr semana» deja el mismo rastro, pero su destino siempre es día de entreno.
  if (state.gymProfile?.selectedDays.includes(holderDay)) return undefined;
  // Si el destino recibió después otra rutina, su nombre o su etiqueta ya no son los del movimiento.
  if (!holder.tag.includes('Reprogramado') || moves.some((move) => move.routineName !== holder.name)) return undefined;
  const isShared = ORDERED_DAYS.some(
    (other) => !chain.includes(other) && followMoves(state.gymRoutines, other).at(-1) === holderDay,
  );
  if (isShared) return undefined;

  return {
    key: routineKey(moves[0].date),
    movedOn: moves[0].date,
    originDay: day,
    holderDay,
    before: { origin, holder },
    after: { origin: routineBackAt(origin, holder), holder: restDay(holder) },
  };
}

/** Rutinas que se pueden devolver a su día, en el orden de la semana. No incluye las que ya se dejaron como están. */
export function findRecoverableRoutines(state: GymRecoveryState, todayIso: string): RecoverableRoutine[] {
  return findEmptiedDays(state, todayIso).flatMap((emptied) => {
    const found = toRecoverable(emptied, state);
    return found && !state.dismissedGymScheduleAlerts?.includes(found.key) ? [found] : [];
  });
}

/**
 * Días de entreno que quedaron vacíos porque su sesión pasó a otro día de entreno, como hace «Correr semana». Las demás
 * rutinas pudieron desplazarse, así que solo se informa.
 */
export function findEmptiedTrainingDays(state: GymRecoveryState, todayIso: string): EmptiedTrainingDay[] {
  const dismissed = state.dismissedGymScheduleAlerts ?? [];
  return findEmptiedDays(state, todayIso).flatMap((emptied) => {
    const { day, chain, moves } = emptied;
    const wentToTrainingDay = chain.slice(1).some((d) => state.gymProfile?.selectedDays.includes(d));
    const movedOn = moves[0].date;
    if (!wentToTrainingDay || toRecoverable(emptied, state)) return [];
    // Quien ya dejó la rutina como estaba no recibe otro aviso por el mismo movimiento.
    if (dismissed.includes(emptiedKey(movedOn)) || dismissed.includes(routineKey(movedOn))) return [];
    return [{ key: emptiedKey(movedOn), movedOn, day }];
  });
}

/** Si el día de esta semana ya pasó, estaba vacío y no se pudo entrenar: que no salga como falta al llenarlo. */
function countFromToday(profile: UserGymProfile | undefined, day: DayOfWeek, todayIso: string): UserGymProfile | undefined {
  const dateIso = addIsoDays(mondayOf(todayIso), ORDERED_DAYS.indexOf(day));
  return profile && dateIso < todayIso
    ? { ...profile, dayStartDates: { ...profile.dayStartDates, [day]: todayIso } }
    : profile;
}

/** Añade un ejercicio a la rutina guardada de un día. Si una reprogramación la había vaciado, deja de llamarse así. */
export function addExerciseTo<S extends GymRecoveryState>(
  state: S,
  day: DayOfWeek,
  exercise: GymExercise,
  todayIso: string,
): S {
  const routine = routineOn(state.gymRoutines, day);
  const isEmptied = routine !== undefined && isEmptiedRoutine(routine);
  const fresh = { name: `Rutina de ${day}`, tag: 'Entrenamiento' };
  const next: GymRoutine = {
    ...(routine ?? { id: `gym-${day}`, dayOfWeek: day, ...fresh }),
    ...(isEmptied ? fresh : {}),
    exercises: [...(routine?.exercises ?? []), exercise],
  };
  return {
    ...state,
    ...(isEmptied ? { gymProfile: countFromToday(state.gymProfile, day, todayIso) } : {}),
    gymRoutines: routine ? state.gymRoutines.map((r) => (r === routine ? next : r)) : [...state.gymRoutines, next],
  };
}

/**
 * Devuelve la rutina a su día. Vuelve a detectar con el estado actual: si la oferta ya no se cumple, devuelve el mismo
 * objeto `state`, sin cambios.
 */
export function restoreRoutine<S extends GymRecoveryState>(state: S, offer: RecoverableRoutine, todayIso: string): S {
  const emptied = findEmptiedDays(state, todayIso).find((e) => e.day === offer.originDay);
  const current = emptied && toRecoverable(emptied, state);
  if (
    !emptied ||
    !current ||
    current.key !== offer.key ||
    current.holderDay !== offer.holderDay ||
    state.dismissedGymScheduleAlerts?.includes(current.key)
  ) {
    return state;
  }
  // Los días de paso siguen diciendo «Sesión reprogramada al…» hacia un día que ya descansa. Los de entreno se dejan.
  const passed = emptied.chain
    .slice(1, -1)
    .filter((day) => !state.gymProfile?.selectedDays.includes(day))
    .map((day) => routineOn(state.gymRoutines, day));
  return {
    ...state,
    gymProfile: countFromToday(state.gymProfile, offer.originDay, todayIso),
    gymRoutines: state.gymRoutines.map((routine) => {
      if (routine === current.before.origin) return current.after.origin;
      if (routine === current.before.holder) return current.after.holder;
      return passed.includes(routine) ? restDay(routine) : routine;
    }),
  };
}

/** Guarda «Dejarlo como está» o «Entendido» para no volver a preguntar por ese movimiento. */
export function dismissRecovery<S extends GymRecoveryState>(state: S, key: string): S {
  const dismissed = state.dismissedGymScheduleAlerts ?? [];
  return dismissed.includes(key) ? state : { ...state, dismissedGymScheduleAlerts: [...dismissed, key] };
}
