import { describe, expect, it } from 'vitest';
import type { AppState, DayOfWeek, GymAttendanceLog, GymRoutine, GymScheduleOverride, UserGymProfile } from '../types';
import { findOpenSession, findPendingMissedDays, getWeekDateMapFor, isSessionOpen } from './gymAttendance';
import { getTodayGymSessionSummary } from './academicStats';
import { resolveGymWeek } from './gymPlan';
import { findMissingScheduledGymDays } from './gymScheduleSync';
import { isDayDone, toggleSet } from './gymSets';
import { restoreKeepingSets, routineOn, saveDayLog, toggleSetOn, withLegacySets } from './gymSessions';

const FRIDAY = '2026-11-20';
const NEXT_FRIDAY = '2026-11-27';
const MONDAY = '2026-11-16';
const WEDNESDAY = '2026-11-18';

const routine = (day: DayOfWeek, legacy = [true, true]): GymRoutine => ({
  id: `gym-${day.toLowerCase()}`, name: `Rutina ${day}`, dayOfWeek: day, tag: 'Fuerza',
  exercises: [
    { id: `press-${day}`, name: 'Press', sets: 2, reps: '8', weightKg: 50, personalRecordKg: 60, completedSets: legacy },
    { id: `remo-${day}`, name: 'Remo', sets: 1, reps: '8', completedSets: [legacy[0]] },
  ],
});
const PROFILE: UserGymProfile = {
  gymType: 'smart_fit', trainingDaysCount: 3, selectedDays: ['Lunes', 'Miércoles', 'Viernes'], goal: 'fuerza',
  experience: 'intermedio', heightCm: 175, weightKg: 70, bmi: 22.9, bmiCategory: 'normal', configuredAt: '2026-01-01',
};
const DATA = {
  gymProfile: PROFILE,
  gymRoutines: [routine('Lunes'), routine('Miércoles'), routine('Viernes')],
  gymAttendanceLogs: [] as GymAttendanceLog[],
};
const log = (date: string, patch: Partial<GymAttendanceLog> = {}): GymAttendanceLog => ({
  id: `att-${date}`, date, dayOfWeek: 'Viernes', routineId: 'gym-viernes', routineName: 'Rutina Viernes', status: 'completed', ...patch,
});
const marksOn = (data: typeof DATA, dateIso: string, today: string) =>
  routineOn(data, dateIso, today)?.exercises.map((ex) => ex.completedSets);

/** Marca todas las series de una fecha, una a una, como en la pantalla. */
const markAll = (data: typeof DATA, dateIso: string, today: string): typeof DATA => {
  const exercises = routineOn(data, dateIso, today)?.exercises ?? [];
  return exercises.reduce(
    (acc, ex) =>
      Array.from({ length: ex.sets }, (_, i) => i).reduce(
        (inner, i) => ({ ...inner, gymAttendanceLogs: toggleSetOn(inner, dateIso, ex.id, i, today) }),
        acc,
      ),
    data,
  );
};

describe('cada semana empieza limpia (C1, C5)', () => {
  it('lo marcado un viernes no aparece el viernes siguiente, y se puede volver a marcar', () => {
    const done = markAll(DATA, FRIDAY, FRIDAY);
    expect(marksOn(done, FRIDAY, FRIDAY)).toEqual([[true, true], [true]]);
    expect(marksOn(done, NEXT_FRIDAY, NEXT_FRIDAY)).toEqual([[false, false], [false]]);

    const again = { ...done, gymAttendanceLogs: toggleSetOn(done, NEXT_FRIDAY, 'press-Viernes', 0, NEXT_FRIDAY) };
    expect(marksOn(again, NEXT_FRIDAY, NEXT_FRIDAY)).toEqual([[true, false], [false]]);
    expect(marksOn(again, FRIDAY, NEXT_FRIDAY)).toEqual([[true, true], [true]]);
  });

  it('marcar el lunes desde el miércoles se guarda en la fecha del lunes y ninguna otra cambia', () => {
    const before = [log(WEDNESDAY, { dayOfWeek: 'Miércoles', status: 'in_progress', sets: [] })];
    const after = toggleSetOn({ ...DATA, gymAttendanceLogs: before }, MONDAY, 'press-Lunes', 1, WEDNESDAY);
    expect(after).toHaveLength(2);
    expect(after[0]).toBe(before[0]);
    expect(after[1]).toEqual({
      id: `att-${MONDAY}`, date: MONDAY, dayOfWeek: 'Lunes', routineId: 'gym-lunes', routineName: 'Rutina Lunes', status: 'idle',
      sets: [{ exerciseId: 'press-Lunes', name: 'Press', done: [false, true] }, { exerciseId: 'remo-Lunes', name: 'Remo', done: [false] }],
    });
  });

  it('un ejercicio que no es de ese día no cambia nada', () => {
    expect(toggleSetOn(DATA, MONDAY, 'press-Viernes', 0, WEDNESDAY)).toBe(DATA.gymAttendanceLogs);
    expect(toggleSetOn(DATA, '2026-11-17', 'press-Lunes', 0, WEDNESDAY)).toBe(DATA.gymAttendanceLogs);
  });
});

describe('las tres pantallas ven lo mismo (C3)', () => {
  const override = (days: GymScheduleOverride['days']): GymScheduleOverride => ({ id: 'o', scope: 'week', startDate: MONDAY, endDate: '2026-11-22', days });
  const slot = (day: DayOfWeek, sourceDay: DayOfWeek) => ({ day, sourceDay, startTime: '18:00', endTime: '19:00' });
  it.each([
    ['habitual', undefined],
    ['horario temporal', [override([slot('Viernes', 'Viernes')])]],
    ['rutina prestada', [override([slot('Viernes', 'Lunes')])]],
  ])('%s', (_name, scheduleOverrides) => {
    const data = markAll({ ...DATA, gymProfile: { ...PROFILE, scheduleOverrides } }, FRIDAY, FRIDAY);
    const week = resolveGymWeek(data.gymProfile, data.gymRoutines, getWeekDateMapFor(FRIDAY), data.gymAttendanceLogs);
    const today = week.routines.find((r) => r.dayOfWeek === 'Viernes');
    expect(today?.exercises.every((ex) => ex.completedSets.every(Boolean))).toBe(true);
    const summary = (todayRoutine?: GymRoutine) =>
      getTodayGymSessionSummary({ todayRoutine, todayDateIso: FRIDAY, attendanceLogs: data.gymAttendanceLogs }).label;
    expect(summary(today)).toBe('Series listas');
    expect(data.gymRoutines).toEqual(DATA.gymRoutines);
  });
});

describe('faltas y avisos por fecha (C4)', () => {
  const SATURDAY = '2026-11-28';
  const pending = (data: typeof DATA) => {
    const dates = getWeekDateMapFor(SATURDAY);
    const week = resolveGymWeek(data.gymProfile, data.gymRoutines, dates, data.gymAttendanceLogs);
    return {
      missed: findPendingMissedDays(week.profile, week.routines, data.gymAttendanceLogs, dates, SATURDAY).map((d) => d.dayOfWeek),
      unscheduled: findMissingScheduledGymDays({
        gymProfile: week.profile, routines: week.routines, attendanceLogs: data.gymAttendanceLogs, weekDates: dates,
        todayIso: SATURDAY, isGoogleConnected: true, hasGoogleWeekReady: true,
      }).map((d) => d.dayOfWeek),
    };
  };
  const ALL = ['Lunes', 'Miércoles', 'Viernes'];

  it('haberlo hecho la semana pasada no tapa la falta de esta', () => {
    expect(pending(markAll(DATA, FRIDAY, FRIDAY))).toEqual({ missed: ALL, unscheduled: ALL });
  });

  it('con todas las series de esta semana deja de avisar', () => {
    const rest = ['Lunes', 'Miércoles'];
    expect(pending(markAll(DATA, NEXT_FRIDAY, SATURDAY))).toEqual({ missed: rest, unscheduled: rest });
  });

  it('añadir un ejercicio después no convierte en falta un día ya hecho', () => {
    const done = markAll(DATA, NEXT_FRIDAY, SATURDAY);
    const extra = { ...DATA.gymRoutines[0].exercises[0], id: 'nuevo' };
    const gymRoutines = done.gymRoutines.map((r) => (r.dayOfWeek === 'Viernes' ? { ...r, exercises: [...r.exercises, extra] } : r));
    expect(pending({ ...done, gymRoutines }).missed).toEqual(['Lunes', 'Miércoles']);
  });
});

describe('copia de las series de un día', () => {
  const monday = routine('Lunes');
  const marked = toggleSet(undefined, monday, 'press-Lunes', 0);

  it('conserva un ejercicio borrado si se hizo, con el nombre de ese día', () => {
    const changed: GymRoutine = { ...monday, exercises: [{ ...monday.exercises[1], name: 'Remo con barra' }] };
    expect(toggleSet(marked, changed, 'remo-Lunes', 0)).toEqual([
      { exerciseId: 'remo-Lunes', name: 'Remo con barra', done: [true] },
      { exerciseId: 'press-Lunes', name: 'Press', done: [true, false] },
    ]);
  });

  it('se adapta si cambia el número de series, e ignora una serie que no existe', () => {
    const more: GymRoutine = { ...monday, exercises: [{ ...monday.exercises[0], sets: 3 }] };
    expect(toggleSet(marked, more, 'press-Lunes', 2)[0].done).toEqual([true, false, true]);
    expect(toggleSet(marked, monday, 'press-Lunes', 7)).toEqual(marked);
  });

  it('un día sin ejercicios nunca está hecho', () => {
    expect(isDayDone(undefined)).toBe(false);
    expect(isDayDone({ ...monday, exercises: [] }, log(MONDAY, { sets: [] }))).toBe(false);
  });
});

describe('sesión que cruza la medianoche (C6)', () => {
  const SUNDAY = '2026-11-22';
  const TODAY = '2026-11-23';
  const startedAt = new Date(2026, 10, 22, 23, 30).toISOString();
  const open = log(SUNDAY, { dayOfWeek: 'Domingo', status: 'in_progress', startedAt, sets: [] });
  const after = (hours: number, minutes = 0) => Date.parse(startedAt) + (hours * 60 + minutes) * 60_000;

  it('sigue abierta 5 h 59 min y deja de estarlo a las 6 h', () => {
    expect(isSessionOpen(open, TODAY, after(5, 59))).toBe(true);
    expect(isSessionOpen(open, TODAY, after(6))).toBe(false);
  });

  it('la de hoy sigue abierta todo el día; sin hora de inicio, la de ayer no', () => {
    expect(isSessionOpen(open, SUNDAY, after(20))).toBe(true);
    expect(isSessionOpen({ ...open, startedAt: undefined }, TODAY, after(0, 40))).toBe(false);
    expect(isSessionOpen({ ...open, status: 'completed' }, TODAY, after(0, 40))).toBe(false);
  });

  it('con dos abiertas manda la que empezó más tarde y ninguna es falta', () => {
    const dates = getWeekDateMapFor('2026-11-19');
    const wednesday = log(WEDNESDAY, { dayOfWeek: 'Miércoles', status: 'in_progress', startedAt: new Date(2026, 10, 18, 22, 0).toISOString(), sets: [] });
    const thursday = log('2026-11-19', { dayOfWeek: 'Jueves', status: 'in_progress', startedAt: new Date(2026, 10, 19, 0, 20).toISOString(), sets: [] });
    const now = new Date(2026, 10, 19, 1, 0).getTime();
    expect(findOpenSession([thursday, wednesday], '2026-11-19', now)).toBe(thursday);
    const week = resolveGymWeek(PROFILE, DATA.gymRoutines, dates, [wednesday, thursday]);
    const missed = (nowMs: number) =>
      findPendingMissedDays(week.profile, week.routines, [wednesday, thursday], dates, '2026-11-19', nowMs).map((d) => d.dayOfWeek);
    expect(missed(now)).toEqual(['Lunes']);
    expect(missed(new Date(2026, 10, 19, 9, 0).getTime())).toEqual(['Lunes', 'Miércoles']);
  });

  it('de domingo a lunes, sus series se guardan en el domingo', () => {
    const data = { ...DATA, gymRoutines: [...DATA.gymRoutines, routine('Domingo')], gymAttendanceLogs: [open] };
    const next = toggleSetOn(data, SUNDAY, 'press-Domingo', 0, TODAY);
    expect(next).toEqual([{ ...open, sets: [expect.objectContaining({ done: [true, false] }), expect.objectContaining({ done: [false] })] }]);
  });
});

describe('marcas de versiones anteriores (C13)', () => {
  const legacy = (patch: Partial<typeof DATA> = {}) => ({
    ...DATA,
    gymAttendanceLogs: [
      log('2026-11-13', { id: 'att-2026-11-13-gym-viernes' }),
      log(MONDAY, { id: `att-${MONDAY}-gym-lunes`, dayOfWeek: 'Lunes' }),
      log(WEDNESDAY, { dayOfWeek: 'Miércoles', status: 'missed' }),
      log(FRIDAY, { id: `att-${FRIDAY}-gym-viernes`, status: 'in_progress' }),
    ],
    ...patch,
  });

  it('conserva las de esta semana con sesión iniciada o terminada, y nada más', () => {
    const data = legacy();
    const [old, monday, wednesday, friday] = withLegacySets(data, FRIDAY);
    expect(old).toBe(data.gymAttendanceLogs[0]);
    expect(wednesday).toBe(data.gymAttendanceLogs[2]);
    expect(monday).toEqual({ ...data.gymAttendanceLogs[1], sets: [{ exerciseId: 'press-Lunes', name: 'Press', done: [true, true] }, { exerciseId: 'remo-Lunes', name: 'Remo', done: [true] }] });
    expect(friday.sets).toHaveLength(2);
    expect(marksOn(data, MONDAY, FRIDAY)).toEqual([[true, true], [true]]);
    expect(marksOn(data, WEDNESDAY, FRIDAY)).toEqual([[false, false], [false]]);
  });

  it('convertir dos veces da lo mismo, y desmarcarlo todo no las resucita', () => {
    const once = withLegacySets(legacy(), FRIDAY);
    expect(withLegacySets({ ...legacy(), gymAttendanceLogs: once }, FRIDAY)).toBe(once);
    const cleared = once.map((l) => (l.sets ? { ...l, sets: [] } : l));
    expect(marksOn({ ...DATA, gymAttendanceLogs: cleared }, MONDAY, FRIDAY)).toEqual([[false, false], [false]]);
  });

  it('terminar una sesión antes de la primera sincronización no pierde sus marcas, ni toca otras fechas', () => {
    const data = legacy();
    const next = saveDayLog(data, FRIDAY, FRIDAY, () => ({ dayOfWeek: 'Viernes', routineId: 'gym-viernes', routineName: 'x', status: 'completed' }));
    expect(next.find((l) => l.date === FRIDAY)?.sets?.[0].done).toEqual([true, true]);
    expect(next.slice(0, 3)).toEqual(data.gymAttendanceLogs.slice(0, 3));
  });

  it('un día sin marcas no se reescribe, y sale sin ninguna', () => {
    const data = legacy({ gymRoutines: [{ ...routine('Lunes'), exercises: routine('Lunes').exercises.map((ex) => ({ ...ex, completedSets: ex.completedSets.map(() => false) })) }] });
    expect(withLegacySets(data, FRIDAY)).toBe(data.gymAttendanceLogs);
    expect(marksOn(data, MONDAY, FRIDAY)).toEqual([[false, false], [false]]);
  });

  it('un registro de esta versión que perdió sus series en un dispositivo atrasado no se toma por antiguo (C14)', () => {
    const data = legacy({ gymAttendanceLogs: [log(MONDAY, { dayOfWeek: 'Lunes' })] });
    expect(withLegacySets(data, FRIDAY)).toBe(data.gymAttendanceLogs);
  });
});

describe('dispositivo atrasado o copia antigua (C14)', () => {
  it('si ya hay series por fecha de semanas anteriores, las marcas antiguas no cuentan', () => {
    const logs = [log(FRIDAY, { sets: [] }), log(NEXT_FRIDAY, { status: 'in_progress' })];
    expect(withLegacySets({ ...DATA, gymAttendanceLogs: logs }, NEXT_FRIDAY)).toBe(logs);
  });

  const state = (gymAttendanceLogs?: GymAttendanceLog[]) => ({ ...DATA, streak: 3, gymAttendanceLogs }) as unknown as AppState;
  const kept = [{ exerciseId: 'press-Viernes', name: 'Press', done: [false, true] }];

  it('restaurar una copia antigua conserva las series por fecha', () => {
    const current = state([log(FRIDAY, { sets: kept }), log(NEXT_FRIDAY, { status: 'in_progress', sets: kept })]);
    const restored = restoreKeepingSets(state([log('2026-11-13'), log(FRIDAY, { durationMinutes: 50 })]), current);
    expect(restored.gymAttendanceLogs).toEqual([
      log('2026-11-13'),
      log(FRIDAY, { durationMinutes: 50, sets: kept }),
      log(NEXT_FRIDAY, { status: 'in_progress', sets: kept }),
    ]);
    expect(withLegacySets(restored, NEXT_FRIDAY)).toBe(restored.gymAttendanceLogs);
  });

  it('una copia nueva, o sin nada que conservar, se restaura tal cual', () => {
    const fresh = state([log(FRIDAY, { sets: [] })]);
    expect(restoreKeepingSets(fresh, state([log(NEXT_FRIDAY, { sets: kept })]))).toBe(fresh);
    const old = state([log(FRIDAY)]);
    expect(restoreKeepingSets(old, state())).toBe(old);
  });
});
