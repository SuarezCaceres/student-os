import { describe, expect, it, vi } from 'vitest';
import type { CalendarBlock, DayOfWeek, GymAttendanceLog, GymRoutine, GymScheduleOverride, UserGymProfile } from '../types';
import type { FreeTwoHourSlot } from './calendarSlotFinder';
import { findPendingMissedDays, getCurrentWeekDateMap } from './gymAttendance';
import { getKeptDays, isWeekChange, parseRoutineRef, resolveGymBlocks, resolveGymWeek } from './gymPlan';
import {
  getMoveOptions,
  getWeekChangeNeeds,
  moveSessions,
  type MoveRequest,
  type MoveResult,
  type WeekMoveContext,
} from './gymWeekChange';
import { ORDERED_DAYS } from './routineGenerator';

// Semana fija y ya pasada: lunes 16 a domingo 22 de noviembre de 2026.
const WEEK = getCurrentWeekDateMap(new Date(2026, 10, 18));
const NEXT_WEEK = getCurrentWeekDateMap(new Date(2026, 10, 25));
const NOW = 1_795_000_000_000;

type WeekChange = Extract<MoveResult, { kind: 'week-change' }>;

const routine = (day: DayOfWeek, exercises = 1): GymRoutine => ({
  id: `gym-${day.toLowerCase()}`,
  name: `Rutina ${day}`,
  dayOfWeek: day,
  tag: 'Fuerza',
  exercises: Array.from({ length: exercises }, (_, i) => ({
    id: `ex-${day}-${i}`,
    name: 'Press',
    sets: 2,
    reps: '8',
    weightKg: 50,
    personalRecordKg: 60,
    history: [{ date: '2026-11-09', weightKg: 50, reps: '8' }],
    completedSets: [false, false],
  })),
});

const HOURS: Record<DayOfWeek, [string, string]> = {
  Lunes: ['07:00', '08:00'],
  Martes: ['08:00', '09:00'],
  Miércoles: ['09:00', '10:30'],
  Jueves: ['10:00', '11:00'],
  Viernes: ['17:00', '18:00'],
  Sábado: ['12:00', '13:00'],
  Domingo: ['19:00', '20:00'],
};
const slot = (day: DayOfWeek) => ({ day, startTime: HOURS[day][0], endTime: HOURS[day][1] });

const profileFor = (days: DayOfWeek[], overrides?: GymScheduleOverride[]): UserGymProfile => ({
  gymType: 'smart_fit', trainingDaysCount: days.length, selectedDays: days, goal: 'fuerza', experience: 'intermedio',
  heightCm: 175, weightKg: 70, bmi: 22.9, bmiCategory: 'normal', configuredAt: '2026-01-01',
  habitualSlots: days.map(slot),
  ...(overrides ? { scheduleOverrides: overrides } : {}),
});

const contextFor = (days: DayOfWeek[], today: DayOfWeek, patch: Partial<WeekMoveContext> = {}): WeekMoveContext => ({
  profile: profileFor(days),
  routines: days.map((day) => routine(day)),
  logs: [],
  weekDates: WEEK,
  todayIso: WEEK[today],
  occupancy: { calendarBlocks: [] },
  ...patch,
});

const log = (day: DayOfWeek, status: GymAttendanceLog['status'], patch: Partial<GymAttendanceLog> = {}): GymAttendanceLog => ({
  id: `att-${WEEK[day]}`, date: WEEK[day], dayOfWeek: day, routineId: `gym-${day.toLowerCase()}`,
  routineName: `Rutina ${day}`, status, ...patch,
});

const block = (day: DayOfWeek, startTime: string, endTime: string, category: CalendarBlock['category'] = 'universidad'): CalendarBlock => ({
  id: `b-${day}-${startTime}`, day, startTime, endTime, title: 'Clase', category,
});

/** Mueve y exige que se pueda. El modo se deduce de lo que se ofrece, como en la pantalla. */
function move(context: WeekMoveContext, fromDay: DayOfWeek, toDay: DayOfWeek, patch: Partial<MoveRequest> = {}): WeekChange {
  const option = getMoveOptions(context, fromDay).find((o) => o.targetDay === toDay);
  if (!option) throw new Error(`No se ofrece ${fromDay} → ${toDay}`);
  const result = moveSessions(context, { fromDay, toDay, mode: option.mode, nowMs: NOW, ...patch });
  if (result.kind !== 'week-change') throw new Error(`No se aplica ${fromDay} → ${toDay}`);
  return result;
}

/** Lo que hará quien conecte el módulo: guardar los horarios y la asistencia. */
function applyResult(context: WeekMoveContext, result: WeekChange): WeekMoveContext {
  const logs = (context.logs ?? []).filter((l) => !result.attendance.some((change) => change.date === l.date));
  const changed = result.attendance.map((change) =>
    change.status === 'idle'
      ? log(change.day, 'idle')
      : log(change.day, 'rescheduled', { rescheduledToDay: change.toDay, rescheduledToDate: change.toDate }),
  );
  return {
    ...context,
    profile: context.profile && { ...context.profile, scheduleOverrides: result.scheduleOverrides },
    logs: [...logs, ...changed],
  };
}

const daysOf = (result: WeekChange) => result.change.days.map((d) => [d.day, d.sourceDay]);
const timesOf = (result: WeekChange) => Object.fromEntries(result.change.days.map((d) => [d.day, `${d.startTime}-${d.endTime}`]));
const targets = (context: WeekMoveContext, fromDay: DayOfWeek, mode?: string): DayOfWeek[] => {
  return getMoveOptions(context, fromDay).filter((o) => !mode || o.mode === mode).map((o) => o.targetDay);
};

/** Días que siguen como en el habitual, según lo que queda guardado. */
const keptBy = (context: WeekMoveContext, result: WeekChange) => getKeptDays(context.profile, result.change);
const needsAfter = (context: WeekMoveContext, result: WeekChange) => {
  const after = applyResult(context, result);
  return getWeekChangeNeeds(after.profile!, result.change, after.logs);
};

/** Qué rutina se entrena cada día según la app; las reprogramadas ya no cuentan en su día de origen. */
function trainedWeek(context: WeekMoveContext, weekDates = WEEK): Array<[DayOfWeek, DayOfWeek | undefined]> {
  const week = resolveGymWeek(context.profile, context.routines, weekDates, context.logs);
  return ORDERED_DAYS.filter(
    (day) =>
      week.profile?.selectedDays.includes(day) &&
      !context.logs?.some((l) => l.date === weekDates[day] && l.status === 'rescheduled'),
  ).map((day) => {
    const shown = week.routines.find((r) => r.dayOfWeek === day);
    return [day, context.routines.find((r) => r.id === parseRoutineRef(shown?.id ?? '').routineId)?.dayOfWeek];
  });
}

describe('un cambio de semana', () => {
  it('es un horario temporal de esta semana, reconocible por su id, con todas las sesiones que quedan', () => {
    const { change } = move(contextFor(['Lunes', 'Miércoles', 'Viernes'], 'Lunes'), 'Lunes', 'Martes');
    expect(change).toEqual({
      id: `cambio-semana-${NOW}`,
      scope: 'week',
      startDate: WEEK.Lunes,
      endDate: WEEK.Domingo,
      days: [
        { day: 'Martes', startTime: '07:00', endTime: '08:00', sourceDay: 'Lunes' },
        { ...slot('Miércoles'), sourceDay: 'Miércoles' },
        { ...slot('Viernes'), sourceDay: 'Viernes' },
      ],
    });
    expect(isWeekChange(change)).toBe(true);
    expect(isWeekChange({ id: 'horario-1795000000000' })).toBe(false);
  });

  it('solo queda pendiente de Google si la cuenta está vinculada', () => {
    const context = contextFor(['Lunes'], 'Lunes');
    expect(move(context, 'Lunes', 'Martes').change.google).toBeUndefined();
    expect(move(context, 'Lunes', 'Martes', { hasGoogleLink: true }).change.google).toEqual({
      synced: false, events: [], exceptions: [],
    });
  });

  it('no se calcula sin perfil de gym ni si la semana cambió desde que se ofreció', () => {
    const request: MoveRequest = { fromDay: 'Lunes', toDay: 'Miércoles', mode: 'move_to_rest', nowMs: NOW };
    expect(moveSessions(contextFor(['Lunes'], 'Lunes', { profile: undefined }), request)).toEqual({ kind: 'unavailable' });
    expect(moveSessions(contextFor(['Lunes', 'Miércoles'], 'Lunes'), request)).toEqual({ kind: 'unavailable' });
  });
});

describe('C8: la semana siguiente vuelve el horario habitual', () => {
  it('las rutinas guardadas no cambian y la semana siguiente se resuelve igual que antes', () => {
    const before = contextFor(['Lunes', 'Miércoles', 'Viernes'], 'Lunes');
    const saved = structuredClone(before.routines);
    const expected = structuredClone(resolveGymWeek(before.profile, before.routines, NEXT_WEEK, before.logs));

    const after = applyResult(before, move(before, 'Lunes', 'Miércoles'));

    expect(after.routines).toEqual(saved);
    const next = resolveGymWeek(after.profile, after.routines, NEXT_WEEK, after.logs);
    expect(next.routines).toEqual(expected.routines);
    expect(next.profile?.selectedDays).toEqual(expected.profile?.selectedDays);
    expect(next.overrideByDay).toEqual({});
  });
});

describe('C9: correr la semana mueve solo lo que choca', () => {
  it('lunes, miércoles y viernes: el lunes pasa al miércoles y el miércoles al jueves', () => {
    const context = contextFor(['Lunes', 'Miércoles', 'Viernes'], 'Lunes');
    const result = move(context, 'Lunes', 'Miércoles');
    expect(result.summary).toEqual(['Lunes → Miércoles', 'Miércoles → Jueves']);
    expect(daysOf(result)).toEqual([['Miércoles', 'Lunes'], ['Jueves', 'Miércoles'], ['Viernes', 'Viernes']]);
    expect(trainedWeek(applyResult(context, result))).toEqual(daysOf(result));
  });

  it('lunes, miércoles y domingo: el domingo se queda en domingo', () => {
    const context = contextFor(['Lunes', 'Miércoles', 'Domingo'], 'Lunes');
    const result = move(context, 'Lunes', 'Miércoles');
    expect(daysOf(result)).toEqual([['Miércoles', 'Lunes'], ['Jueves', 'Miércoles'], ['Domingo', 'Domingo']]);
    expect(trainedWeek(applyResult(context, result))).toEqual(daysOf(result));
  });

  it('lunes, jueves y viernes: el viernes pasa al jueves y el jueves ocupa el viernes, sin repetirse', () => {
    const context = contextFor(['Lunes', 'Jueves', 'Viernes'], 'Martes');
    const result = move(context, 'Viernes', 'Jueves');
    expect(result.summary).toEqual(['Viernes → Jueves', 'Jueves → Viernes']);
    expect(daysOf(result)).toEqual([['Jueves', 'Viernes'], ['Viernes', 'Jueves']]);
    // Cada fecha es origen y destino: ninguna queda libre, así que no hay nada reprogramado.
    expect(result.attendance).toEqual([]);
    expect(trainedWeek(applyResult(context, result))).toEqual([['Lunes', 'Lunes'], ['Jueves', 'Viernes'], ['Viernes', 'Jueves']]);
  });

  it('una sesión desplazada cuenta como falta en su fecha nueva si no se hace', () => {
    const context = contextFor(['Lunes', 'Miércoles', 'Viernes'], 'Lunes');
    const after = applyResult(context, move(context, 'Lunes', 'Miércoles'));
    const week = resolveGymWeek(after.profile, after.routines, WEEK, after.logs);
    const pending = findPendingMissedDays(week.profile, week.routines, after.logs, WEEK, WEEK.Domingo);
    expect(pending.map((p) => [p.dayOfWeek, p.routine.name])).toEqual([
      ['Miércoles', 'Rutina Lunes'], ['Jueves', 'Rutina Miércoles'], ['Viernes', 'Rutina Viernes'],
    ]);
  });

  it('si no cabe antes del domingo no se ofrece ni se aplica', () => {
    const context = contextFor(['Lunes', 'Viernes', 'Sábado', 'Domingo'], 'Jueves');
    expect(targets(context, 'Lunes')).toEqual(['Jueves']);
    expect(moveSessions(context, { fromDay: 'Lunes', toDay: 'Viernes', mode: 'shift_schedule', nowMs: NOW })).toEqual({
      kind: 'unavailable',
    });
  });

  it('una sesión ya entrenada no se desplaza ni se ofrece su día', () => {
    const context = contextFor(['Lunes', 'Miércoles', 'Jueves'], 'Martes', { logs: [log('Jueves', 'completed')] });
    expect(targets(context, 'Lunes')).not.toContain('Jueves');
    expect(daysOf(move(context, 'Lunes', 'Miércoles'))).toEqual([
      ['Miércoles', 'Lunes'], ['Jueves', 'Jueves'], ['Viernes', 'Miércoles'],
    ]);
    const marked = contextFor(['Lunes', 'Miércoles'], 'Martes', { doneDates: [WEEK.Miércoles] });
    expect(targets(marked, 'Lunes')).not.toContain('Miércoles');
    expect(targets(marked, 'Miércoles')).toEqual([]);
  });
});

describe('C10: el día libre conserva sus ejercicios guardados', () => {
  it('se ofrece como libre, recibe la sesión y no pierde lo suyo', () => {
    const context = contextFor(['Lunes'], 'Lunes', { routines: [routine('Lunes'), routine('Jueves', 3)] });
    const after = applyResult(context, move(context, 'Lunes', 'Jueves'));
    expect(targets(context, 'Lunes', 'move_to_rest')).toContain('Jueves');
    expect(after.routines.find((r) => r.dayOfWeek === 'Jueves')).toEqual(routine('Jueves', 3));
    expect(trainedWeek(after)).toEqual([['Jueves', 'Lunes']]);
  });
});

describe('opciones', () => {
  it('primero los días libres y después correr, con los cambios que se aplicarán', () => {
    const options = getMoveOptions(contextFor(['Lunes', 'Miércoles', 'Viernes'], 'Martes'), 'Lunes');
    expect(options.map((o) => [o.title, o.badge, o.shiftSummary])).toEqual([
      ['Hoy (Martes)', 'Día libre', undefined],
      ['Jueves', 'Día libre', undefined],
      ['Sábado', 'Día libre', undefined],
      ['Domingo', 'Día libre', undefined],
      ['Miércoles', 'Correr semana', ['Lunes → Miércoles', 'Miércoles → Jueves']],
      ['Viernes', 'Correr semana', ['Lunes → Viernes', 'Viernes → Sábado']],
    ]);
  });

  it('un día que ya recibió una sesión deja de ser un día libre', () => {
    const context = contextFor(['Lunes', 'Miércoles', 'Viernes'], 'Lunes');
    const after = applyResult(context, move(context, 'Lunes', 'Jueves'));
    expect(targets(after, 'Miércoles', 'move_to_rest')).not.toContain('Jueves');
    expect(targets(after, 'Miércoles', 'shift_schedule')).toContain('Jueves');
  });

  it('una sesión sin ejercicios no se puede mover', () => {
    const context = contextFor(['Lunes', 'Viernes'], 'Martes', { routines: [routine('Lunes', 0), routine('Viernes')] });
    expect(getMoveOptions(context, 'Lunes')).toEqual([]);
    expect(moveSessions(context, { fromDay: 'Lunes', toDay: 'Jueves', mode: 'move_to_rest', nowMs: NOW }).kind).toBe('unavailable');
  });

  it('un día de entreno sin ejercicios cuenta como libre', () => {
    const context = contextFor(['Lunes', 'Jueves'], 'Lunes', { routines: [routine('Lunes'), routine('Jueves', 0)] });
    expect(targets(context, 'Lunes', 'move_to_rest')).toContain('Jueves');
    // Si no se usa, sigue siendo día de entreno.
    expect(daysOf(move(context, 'Lunes', 'Martes'))).toEqual([['Martes', 'Lunes'], ['Jueves', 'Jueves']]);
  });
});

describe('cambios encadenados', () => {
  it('mover dos veces la misma sesión: rige el último cambio y el anterior se cierra', () => {
    const start = contextFor(['Lunes', 'Miércoles', 'Viernes'], 'Lunes');
    const first = applyResult(start, move(start, 'Lunes', 'Martes'));
    const tuesday = { ...first, todayIso: WEEK.Martes };
    const second = move(tuesday, 'Martes', 'Sábado', { nowMs: NOW + 1 });
    const after = applyResult(tuesday, second);

    expect(second.moves[0]).toMatchObject({ sourceDay: 'Lunes', fromDay: 'Martes', toDay: 'Sábado' });
    expect(second.scheduleOverrides.map((o) => [o.id, o.startDate, o.endDate])).toEqual([
      [`cambio-semana-${NOW}`, WEEK.Lunes, WEEK.Lunes],
      [`cambio-semana-${NOW + 1}`, WEEK.Martes, WEEK.Domingo],
    ]);
    expect(second.attendance.map((a) => [a.day, a.status, a.status === 'rescheduled' && a.toDay])).toEqual([
      ['Martes', 'rescheduled', 'Sábado'], ['Lunes', 'rescheduled', 'Sábado'],
    ]);
    expect(trainedWeek(after)).toEqual([['Miércoles', 'Miércoles'], ['Viernes', 'Viernes'], ['Sábado', 'Lunes']]);
    // El lunes y el martes ya no tienen nada que mover.
    expect(targets(after, 'Lunes')).toEqual([]);
    expect(targets(after, 'Martes')).toEqual([]);
  });

  it('una sesión movida a la que también se faltó se vuelve a mover una sola vez', () => {
    const start = contextFor(['Lunes', 'Viernes'], 'Lunes');
    const moved = applyResult(start, move(start, 'Lunes', 'Miércoles'));
    const thursday = { ...moved, todayIso: WEEK.Jueves };
    const result = move(thursday, 'Miércoles', 'Sábado', { nowMs: NOW + 1 });
    const after = applyResult(thursday, result);
    // El lunes y el miércoles ya pasaron: ninguno debe seguir en Google.
    expect(needsAfter(thursday, result).leftDates.sort()).toEqual([WEEK.Lunes, WEEK.Miércoles]);
    expect(trainedWeek(after)).toEqual([['Viernes', 'Viernes'], ['Sábado', 'Lunes']]);
    expect(targets(after, 'Miércoles')).toEqual([]);
    expect(targets(after, 'Lunes')).toEqual([]);
  });

  it('mover y luego correr parte de la semana tal como quedó', () => {
    const start = contextFor(['Lunes', 'Miércoles', 'Viernes'], 'Lunes');
    const moved = applyResult(start, move(start, 'Lunes', 'Jueves'));
    const after = applyResult(moved, move(moved, 'Miércoles', 'Jueves', { nowMs: NOW + 1 }));
    expect(trainedWeek(after)).toEqual([['Jueves', 'Miércoles'], ['Viernes', 'Lunes'], ['Sábado', 'Viernes']]);
    expect(after.logs?.map((l) => [l.dayOfWeek, l.rescheduledToDay]).sort()).toEqual([['Lunes', 'Viernes'], ['Miércoles', 'Jueves']]);
    // Un cambio que aún no había empezado y no llegó a Google desaparece.
    expect(after.profile?.scheduleOverrides?.map((o) => o.id)).toEqual([`cambio-semana-${NOW + 1}`]);
  });

  it('un cambio anterior ya publicado en Google se conserva para poder deshacerlo', () => {
    const start = contextFor(['Lunes', 'Miércoles'], 'Lunes');
    const first = move(start, 'Lunes', 'Jueves', { hasGoogleLink: true });
    first.scheduleOverrides[0].google = { synced: true, events: [{ day: 'Jueves', eventId: 'e1' }], exceptions: [] };
    const second = move(applyResult(start, first), 'Jueves', 'Viernes', { nowMs: NOW + 1, hasGoogleLink: true });
    expect(second.scheduleOverrides[0]).toMatchObject({ endDate: '2026-11-15', google: { synced: false } });
  });

  it('devolver la sesión a su día lo deja como el habitual y la asistencia vuelve a idle', () => {
    const start = contextFor(['Lunes', 'Miércoles'], 'Lunes');
    const moved = applyResult(start, move(start, 'Lunes', 'Jueves'));
    const back = move(moved, 'Jueves', 'Lunes', { nowMs: NOW + 1 });
    expect(keptBy(moved, back)).toEqual(['Lunes', 'Miércoles']);
    expect(back.attendance).toContainEqual({ status: 'idle', day: 'Lunes', date: WEEK.Lunes });
    expect(trainedWeek(applyResult(moved, back))).toEqual([['Lunes', 'Lunes'], ['Miércoles', 'Miércoles']]);
  });

  it('respeta una sesión movida antes de actualizar la app, con su hora', () => {
    // La versión anterior vaciaba el origen y dejaba la rutina en el destino.
    const context = contextFor(['Lunes', 'Viernes'], 'Miércoles', {
      routines: [routine('Lunes', 0), routine('Jueves'), routine('Viernes')],
      logs: [log('Lunes', 'rescheduled', { rescheduledToDay: 'Jueves', rescheduledToDate: WEEK.Jueves, rescheduledSlotStart: '15:00', rescheduledSlotEnd: '16:00', googleEventId: 'suelto' })],
    });
    expect(targets(context, 'Viernes', 'move_to_rest')).not.toContain('Jueves');
    const result = move(context, 'Viernes', 'Sábado');
    expect(result.change.days[0]).toEqual({ day: 'Jueves', startTime: '15:00', endTime: '16:00', sourceDay: 'Jueves' });
    // No es una sesión habitual: el cambio publica la suya y quita el evento suelto que creó la versión anterior.
    expect(keptBy(context, result)).toEqual([]);
    expect(needsAfter(context, result)).toMatchObject({ leftDates: [WEEK.Lunes, WEEK.Viernes], looseEventIds: ['suelto'] });
  });
});

describe('desde cuándo rige', () => {
  it('una falta del lunes movida el miércoles: el cambio empieza hoy y se avisa del día pasado', () => {
    const context = contextFor(['Lunes', 'Miércoles', 'Viernes'], 'Miércoles', { logs: [log('Lunes', 'missed')] });
    const result = move(context, 'Lunes', 'Jueves');
    expect(result.change.startDate).toBe(WEEK.Miércoles);
    expect(needsAfter(context, result).leftDates).toEqual([WEEK.Lunes]);
    expect(result.attendance).toEqual([
      { status: 'rescheduled', day: 'Lunes', date: WEEK.Lunes, toDay: 'Jueves', toDate: WEEK.Jueves, startTime: '07:00', endTime: '08:00' },
    ]);
    expect(keptBy(context, result)).toEqual(['Miércoles', 'Viernes']);
  });

  it.each(['in_progress', 'completed'] as const)('con la sesión de hoy %s empieza mañana y hoy no se toca', (status) => {
    const context = contextFor(['Lunes', 'Miércoles', 'Viernes'], 'Miércoles', { logs: [log('Miércoles', status)] });
    const result = move(context, 'Lunes', 'Viernes');
    expect(result.change.startDate).toBe(WEEK.Jueves);
    expect(daysOf(result)).toEqual([['Viernes', 'Lunes'], ['Sábado', 'Viernes']]);
    expect(targets(context, 'Lunes')).not.toContain('Miércoles');
    expect(targets(context, 'Miércoles')).toEqual([]);
  });

  it('un día pasado sin terminar todavía se puede recuperar', () => {
    const context = contextFor(['Lunes', 'Viernes'], 'Miércoles', { logs: [log('Lunes', 'in_progress')] });
    expect(targets(context, 'Lunes', 'move_to_rest')).toEqual(['Miércoles', 'Jueves', 'Sábado', 'Domingo']);
  });

  it('un domingo solo queda hoy, y nada si ya se entrenó', () => {
    const sunday = contextFor(['Lunes', 'Miércoles'], 'Domingo');
    expect(targets(sunday, 'Lunes')).toEqual(['Domingo']);
    expect(targets(sunday, 'Domingo')).toEqual([]);
    expect(move(sunday, 'Lunes', 'Domingo').change).toMatchObject({ startDate: WEEK.Domingo, endDate: WEEK.Domingo });
    expect(targets({ ...sunday, logs: [log('Domingo', 'completed')] }, 'Lunes')).toEqual([]);
  });

  it('una falta de hoy que recibe otra sesión deja de ser falta', () => {
    const context = contextFor(['Lunes', 'Miércoles'], 'Miércoles', { logs: [log('Miércoles', 'missed')] });
    expect(move(context, 'Lunes', 'Miércoles').attendance).toContainEqual({ status: 'idle', day: 'Miércoles', date: WEEK.Miércoles });
  });
});

describe('hora de las sesiones desplazadas (decisión 5)', () => {
  it('la habitual del destino si se entrena ese día; si no, la que tenía', () => {
    const result = move(contextFor(['Lunes', 'Miércoles', 'Viernes'], 'Lunes'), 'Lunes', 'Miércoles');
    expect(timesOf(result)).toEqual({ Miércoles: '09:00-10:30', Jueves: '09:00-10:30', Viernes: '17:00-18:00' });
  });

  it('si la que tenía está ocupada, el hueco que da el buscador, con la misma duración', () => {
    const findFreeSlots = vi.fn(() => [{ startTime: '15:00', endTime: '16:30' } as FreeTwoHourSlot]);
    const context = contextFor(['Lunes', 'Miércoles'], 'Lunes', {
      occupancy: { calendarBlocks: [block('Jueves', '09:30', '11:00')] },
      findFreeSlots,
    });
    expect(timesOf(move(context, 'Lunes', 'Miércoles')).Jueves).toBe('15:00-16:30');
    expect(findFreeSlots).toHaveBeenCalledWith(expect.objectContaining({ daysCandidate: ['Jueves'], preferredDurationMinutes: 90 }));
  });

  it('con el buscador real no se cruza con Google ni propone una hora que ya pasó', () => {
    const context = contextFor(['Lunes'], 'Martes', {
      occupancy: {
        calendarBlocks: [],
        externalBusyByDate: { [WEEK.Jueves]: [{ startTime: '06:00', endTime: '20:00', title: 'Turno', source: 'google' }] },
        minStartMinutesByDay: { Martes: 21 * 60 },
      },
    });
    expect(timesOf(move(context, 'Lunes', 'Jueves')).Jueves).toBe('21:00-22:00');
    expect(timesOf(move(context, 'Lunes', 'Martes')).Martes).toBe('21:00-22:00');
  });

  it('las sesiones de gym de la agenda no ocupan: son las que se recolocan', () => {
    const context = contextFor(['Lunes'], 'Lunes', { occupancy: { calendarBlocks: [block('Jueves', '07:00', '08:00', 'gym')] } });
    expect(timesOf(move(context, 'Lunes', 'Jueves')).Jueves).toBe('07:00-08:00');
  });

  it('manda la hora elegida, y solo para la sesión movida', () => {
    const chosen = { startTime: '20:00', endTime: '21:30' };
    const result = move(contextFor(['Lunes', 'Miércoles'], 'Lunes'), 'Lunes', 'Miércoles', { slot: chosen });
    expect(timesOf(result)).toEqual({ Miércoles: '20:00-21:30', Jueves: '09:00-10:30' });
    expect(keptBy(contextFor(['Lunes', 'Miércoles'], 'Lunes'), result)).toEqual([]);
  });

  it('sin ningún hueco conserva su hora y avisa del cruce', () => {
    const context = contextFor(['Lunes'], 'Lunes', { occupancy: { calendarBlocks: [block('Jueves', '06:00', '22:00')] } });
    expect(move(context, 'Lunes', 'Jueves').moves[0]).toMatchObject({ startTime: '07:00', endTime: '08:00', hasClash: true });
    expect(getMoveOptions(context, 'Lunes').find((o) => o.targetDay === 'Jueves')).toMatchObject({
      slot: { startTime: '07:00', endTime: '08:00' }, clashDays: ['Jueves'],
    });
  });

  it('un perfil sin horas guardadas recibe un hueco con su duración preferida', () => {
    const profile: UserGymProfile = { ...profileFor(['Lunes']), habitualSlots: undefined, defaultSessionMinutes: 60 };
    const [moved] = move(contextFor(['Lunes'], 'Lunes', { profile }), 'Lunes', 'Jueves').moves;
    expect(Number(moved.endTime.slice(0, 2)) - Number(moved.startTime.slice(0, 2))).toBe(1);
  });
});

describe('con un horario temporal de la spec 026', () => {
  const temporary = (patch: Partial<GymScheduleOverride> = {}): GymScheduleOverride => ({
    id: 'horario-1', scope: 'month', startDate: WEEK.Lunes, endDate: '2026-12-13',
    days: [{ ...slot('Martes'), sourceDay: 'Lunes' }, { ...slot('Viernes'), sourceDay: 'Viernes' }], ...patch,
  });
  const withOverride = (override: GymScheduleOverride, today: DayOfWeek, logs: GymAttendanceLog[] = []) =>
    contextFor(['Lunes', 'Viernes'], today, { profile: profileFor(['Lunes', 'Viernes'], [override]), logs });

  it('activo: no hay cambio de semana ni se ofrece correr, solo sus días libres', () => {
    const context = withOverride(temporary(), 'Martes');
    expect(getMoveOptions(context, 'Martes').map((o) => [o.targetDay, o.mode])).toEqual([
      ['Miércoles', 'move_to_rest'], ['Jueves', 'move_to_rest'], ['Sábado', 'move_to_rest'], ['Domingo', 'move_to_rest'],
    ]);
    expect(moveSessions(context, { fromDay: 'Martes', toDay: 'Jueves', mode: 'move_to_rest', nowMs: NOW })).toEqual({ kind: 'temporary' });
  });

  it('también si empieza mañana porque hoy ya se entrenó', () => {
    const context = withOverride(temporary({ startDate: WEEK.Miércoles }), 'Martes', [log('Martes', 'completed')]);
    expect(targets(context, 'Lunes', 'shift_schedule')).toEqual([]);
    expect(moveSessions(context, { fromDay: 'Lunes', toDay: 'Jueves', mode: 'move_to_rest', nowMs: NOW })).toEqual({ kind: 'temporary' });
  });

  it('un día que ya recibió una sesión del temporal no se ofrece como libre', () => {
    const logs = [log('Martes', 'rescheduled', { rescheduledToDay: 'Jueves', rescheduledToDate: WEEK.Jueves })];
    const context = withOverride(temporary(), 'Martes', logs);
    expect(targets(context, 'Viernes')).toEqual(['Miércoles', 'Sábado', 'Domingo']);
    expect(targets(context, 'Martes')).toEqual([]);
  });

  describe('que termina a mitad de semana (decisión 1)', () => {
    const ending = () => temporary({ endDate: WEEK.Miércoles });

    it('entre dos días posteriores, el cambio empieza al terminar y no toca el temporal', () => {
      const context = withOverride(ending(), 'Martes');
      const result = move(context, 'Viernes', 'Sábado');
      expect(result.scheduleOverrides[0]).toEqual(ending());
      expect(result.change).toMatchObject({ startDate: WEEK.Jueves, endDate: WEEK.Domingo });
      expect(trainedWeek(applyResult(context, result))).toEqual([['Martes', 'Lunes'], ['Sábado', 'Viernes']]);
    });

    it('si el origen cae dentro, solo sus días libres; si el destino cae dentro, no se corre', () => {
      const context = withOverride(ending(), 'Martes');
      expect(targets(context, 'Martes')).toEqual(['Miércoles']);
      expect(targets(context, 'Viernes', 'shift_schedule')).toEqual([]);
      expect(targets(context, 'Viernes')).toEqual(['Miércoles', 'Jueves', 'Sábado', 'Domingo']);
      expect(moveSessions(context, { fromDay: 'Viernes', toDay: 'Miércoles', mode: 'move_to_rest', nowMs: NOW })).toEqual({ kind: 'temporary' });
    });

    it('una falta anterior al temporal se puede mover a después', () => {
      const context = withOverride(temporary({ startDate: WEEK.Martes, endDate: WEEK.Miércoles }), 'Martes');
      const result = move(context, 'Lunes', 'Jueves');
      expect(result.change.startDate).toBe(WEEK.Jueves);
      expect(needsAfter(context, result).leftDates).toEqual([WEEK.Lunes]);
    });
  });

  it('terminado o anulado: se puede mover una sesión habitual', () => {
    for (const patch of [{ endDate: WEEK.Martes }, { startDate: WEEK.Jueves, endDate: WEEK.Miércoles }]) {
      expect(targets(withOverride(temporary(patch), 'Jueves'), 'Viernes', 'move_to_rest')).toEqual(['Jueves', 'Sábado', 'Domingo']);
    }
  });
});

describe('bloques de la app', () => {
  it('los días que siguen como siempre conservan su bloque; los demás muestran el del cambio y el origen queda libre', () => {
    const context = contextFor(['Lunes', 'Miércoles', 'Viernes'], 'Miércoles', { logs: [log('Lunes', 'missed')] });
    const after = applyResult(context, move(context, 'Viernes', 'Jueves'));
    const saved = [block('Lunes', '07:00', '08:00', 'gym'), block('Miércoles', '09:00', '10:30', 'gym'), block('Viernes', '17:00', '18:00', 'gym')];
    const week = resolveGymWeek(after.profile, after.routines, WEEK, after.logs);
    expect(resolveGymBlocks(saved, week, after.logs).map((b) => [b.id, b.title])).toEqual([
      ['b-Lunes-07:00', 'Clase'], ['b-Miércoles-09:00', 'Clase'], ['cal-gym-temporal-jueves', 'Gym: Rutina Viernes'],
    ]);
  });

  it('una sesión ya movida que se vuelve a mover otro día no deja bloque en el día que pasó', () => {
    const start = contextFor(['Lunes', 'Viernes'], 'Lunes');
    const moved = { ...applyResult(start, move(start, 'Lunes', 'Martes')), todayIso: WEEK.Miércoles };
    const after = applyResult(moved, move(moved, 'Martes', 'Jueves', { nowMs: NOW + 1 }));
    const week = resolveGymWeek(after.profile, after.routines, WEEK, after.logs);
    expect(resolveGymBlocks([], week, after.logs).map((b) => b.day)).toEqual(['Jueves']);
  });
});

describe('invariante: cada sesión de la semana aparece exactamente una vez', () => {
  const WEEKS: DayOfWeek[][] = [
    ['Lunes', 'Miércoles', 'Viernes'],
    ['Lunes', 'Miércoles', 'Domingo'],
    ['Lunes', 'Jueves', 'Viernes'],
    ['Lunes', 'Martes', 'Miércoles', 'Viernes', 'Sábado'],
  ];

  const checkEveryMove = (context: WeekMoveContext, sessions: DayOfWeek[], depth: number): number => {
    let checked = 0;
    for (const from of ORDERED_DAYS) {
      for (const to of targets(context, from)) {
        const after = applyResult(context, move(context, from, to, { nowMs: NOW + depth }));
        const trained = trainedWeek(after).map(([, source]) => source);
        expect([...trained].sort(), `${from} → ${to}`).toEqual([...sessions].sort());
        expect(after.routines).toBe(context.routines);
        checked += 1 + (depth > 1 ? checkEveryMove(after, sessions, depth - 1) : 0);
      }
    }
    return checked;
  };

  it.each(WEEKS.map((days) => [days.join(', '), days] as const))('%s, con dos cambios seguidos', (_name, days) => {
    for (const today of ['Lunes', 'Miércoles', 'Viernes'] as const) {
      expect(checkEveryMove(contextFor(days, today), days, 2)).toBeGreaterThan(0);
    }
  });
});
