import { describe, expect, it } from 'vitest';
import type { DayOfWeek, GymAttendanceLog, GymRoutine, GymScheduleOverride, UserGymProfile } from '../types';
import { findPendingMissedDays, getCurrentWeekDateMap } from './gymAttendance';
import { getRescheduleOptions } from './gymWeekChange';
import {
  copyRoutineToDay,
  fillEmptyTrainingDays,
  currentOverride,
  endOverridesBefore,
  firstDateOnOrAfter,
  formatLongSpanishDate,
  getScheduleStart,
  getScopeMaxEnd,
  mergeEditedExercise,
  needsGoogleSync,
  parseRoutineRef,
  planGymWeek,
  pruneOverrides,
  readHabitualSlots,
  resolveGymBlocks,
  resolveGymWeek,
  suggestSourceDay,
  validateEndDate,
} from './gymPlan';
import { applyFixedGymDaySwap, findMissingScheduledGymDays } from './gymScheduleSync';
import { toggleSetOn } from './gymSessions';

const TODAY = '2026-12-17'; // jueves
const WEEK = getCurrentWeekDateMap(new Date(2026, 11, 17));

const routine = (day: DayOfWeek, name = `Rutina ${day}`): GymRoutine => ({
  id: `gym-${day.toLowerCase()}`,
  name,
  dayOfWeek: day,
  tag: 'Fuerza',
  exercises: [{ id: `ex-${day}`, name: 'Press', sets: 2, reps: '8', weightKg: 50, personalRecordKg: 60, completedSets: [true, true] }],
});
const ROUTINES = [routine('Lunes'), routine('Miércoles'), routine('Viernes')];

const profile = (overrides?: GymScheduleOverride[]): UserGymProfile => ({
  gymType: 'smart_fit', trainingDaysCount: 3, selectedDays: ['Lunes', 'Miércoles', 'Viernes'], goal: 'fuerza',
  experience: 'intermedio', heightCm: 175, weightKg: 70, bmi: 22.9, bmiCategory: 'normal', configuredAt: '2026-01-01',
  ...(overrides ? { scheduleOverrides: overrides } : {}),
});
const slot = (day: DayOfWeek, sourceDay: DayOfWeek = day) => ({ day, startTime: '18:00', endTime: '19:00', sourceDay });
const override = (patch: Partial<GymScheduleOverride> = {}): GymScheduleOverride => ({
  id: 'o1', scope: 'week', startDate: TODAY, endDate: '2026-12-20', days: [slot('Sábado', 'Lunes')], ...patch,
});
const log = (patch: Partial<GymAttendanceLog>): GymAttendanceLog => ({
  id: 'l', date: TODAY, dayOfWeek: 'Jueves', routineId: 'gym-lunes', routineName: 'x', status: 'completed', ...patch,
});

describe('vigencias y fechas (C2, C3)', () => {
  it.each([
    ['jueves', '2026-12-17', '2026-12-20', '2027-01-13'],
    ['domingo: solo queda hoy', '2026-12-20', '2026-12-20', '2027-01-16'],
    ['semana que cruza de mes', '2026-12-31', '2027-01-03', '2027-01-27'],
    ['año bisiesto', '2028-02-28', '2028-03-05', '2028-03-26'],
  ])('%s', (_caso, today, week, month) => {
    expect(getScopeMaxEnd('week', today)).toBe(week);
    expect(getScopeMaxEnd('month', today)).toBe(month);
  });

  it('escribe la fecha completa y añade el año solo cuando cambia', () => {
    expect(formatLongSpanishDate('2026-12-20', TODAY)).toBe('domingo 20 de diciembre');
    expect(formatLongSpanishDate('2027-01-13', TODAY)).toBe('miércoles 13 de enero de 2027');
  });

  it('acepta los dos extremos del rango y rechaza el dia anterior, el siguiente y el vacio', () => {
    const check = (end: string) => validateEndDate(end, TODAY, '2027-01-13', TODAY);
    expect(check(TODAY)).toBeNull();
    expect(check('2027-01-13')).toBeNull();
    expect(check('2026-12-16')).toContain('entre el jueves 17 de diciembre y el miércoles 13 de enero de 2027');
    expect(check('2027-01-14')).not.toBeNull();
    expect(check('')).toBe('Elige una fecha límite.');
  });

  it('el cambio empieza hoy, o mañana si la sesion de hoy ya empezo o termino (C10)', () => {
    expect(getScheduleStart(TODAY)).toBe(TODAY);
    expect(getScheduleStart(TODAY, [log({ status: 'missed' })])).toBe(TODAY);
    expect(getScheduleStart(TODAY, [log({ status: 'in_progress' })])).toBe('2026-12-18');
    expect(getScheduleStart(TODAY, [log({ status: 'completed' })])).toBe('2026-12-18');
  });

  it('encuentra la primera fecha de un dia desde otra', () => {
    expect(firstDateOnOrAfter('Jueves', TODAY)).toBe(TODAY);
    expect(firstDateOnOrAfter('Lunes', TODAY)).toBe('2026-12-21');
  });
});

describe('resolveGymWeek', () => {
  it('sin horario temporal devuelve lo mismo, sin copiar (C13)', () => {
    const p = profile();
    const week = planGymWeek(p, ROUTINES, WEEK);
    expect(week.profile).toBe(p);
    expect(week.routines).toBe(ROUTINES);
  });

  it('lo que se muestra lleva las series de cada fecha, no las guardadas en la rutina (027, C1)', () => {
    const before = structuredClone(ROUTINES);
    const logs = [log({ date: WEEK.Lunes, dayOfWeek: 'Lunes', sets: [{ exerciseId: 'ex-Lunes', name: 'Press', done: [true, false] }] })];
    const { routines } = resolveGymWeek(profile(), ROUTINES, WEEK, logs);
    expect(routines.map((r) => r.exercises[0].completedSets)).toEqual([[true, false], [false, false], [false, false]]);
    expect(ROUTINES).toEqual(before);
  });

  it('el temporal rige solo dentro de sus fechas: antes manda el habitual (C10)', () => {
    const week = planGymWeek(profile([override()]), ROUTINES, WEEK);
    expect(week.profile?.selectedDays).toEqual(['Lunes', 'Miércoles', 'Sábado']);
    expect(week.routines.find((r) => r.dayOfWeek === 'Lunes')).toBe(ROUTINES[0]);
    expect(week.routines.find((r) => r.dayOfWeek === 'Viernes')?.exercises).toEqual([]);
  });

  it('pasada la fecha limite vuelve el habitual sin hacer nada (C4)', () => {
    const p = profile([override()]);
    const nextWeek = getCurrentWeekDateMap(new Date(2026, 11, 21));
    expect(resolveGymWeek(p, ROUTINES, nextWeek).profile).toBe(p);
    expect(currentOverride(p, '2026-12-20')?.id).toBe('o1');
    expect(currentOverride(p, '2026-12-21')).toBeUndefined();
  });

  it('un dia añadido usa la rutina elegida, sin sus series marcadas y sin cambiar la original (C5)', () => {
    const before = structuredClone(ROUTINES);
    const saturday = resolveGymWeek(profile([override()]), ROUTINES, WEEK).routines.find((r) => r.dayOfWeek === 'Sábado');
    expect(saturday).toMatchObject({ id: 'gym-lunes@2026-12-19', name: 'Rutina Lunes' });
    expect(saturday?.exercises[0]).toMatchObject({ weightKg: 50, personalRecordKg: 60, completedSets: [false, false] });
    expect(ROUTINES).toEqual(before);
  });

  it('una sesion reprogramada dentro del periodo aparece en su nueva fecha', () => {
    const p = profile([override({ days: [slot('Viernes', 'Lunes')] })]);
    const moved = log({ date: '2026-12-18', dayOfWeek: 'Viernes', status: 'rescheduled', rescheduledToDay: 'Domingo', rescheduledToDate: '2026-12-20' });
    const sunday = resolveGymWeek(p, ROUTINES, WEEK, [moved]).routines.find((r) => r.dayOfWeek === 'Domingo');
    expect(sunday?.name).toBe('Rutina Lunes');
  });
});

describe('faltas y avisos con un horario temporal (C6)', () => {
  const sunday = '2026-12-20';
  const unchecked = ROUTINES.map((r) => ({ ...r, exercises: r.exercises.map((ex) => ({ ...ex, completedSets: [false, false] })) }));
  const pendingDays = (overrides?: GymScheduleOverride[]) => {
    const week = resolveGymWeek(profile(overrides), unchecked, WEEK);
    return findPendingMissedDays(week.profile, week.routines, [], WEEK, sunday).map((d) => d.dayOfWeek);
  };
  const missingDays = (overrides?: GymScheduleOverride[]) => {
    const week = resolveGymWeek(profile(overrides), unchecked, WEEK);
    return findMissingScheduledGymDays({
      gymProfile: week.profile, routines: week.routines, isGoogleConnected: true, hasGoogleWeekReady: true,
      weekDates: WEEK, todayIso: TODAY,
    }).map((d) => d.dayOfWeek);
  };

  it('con el habitual, el viernes sin entrenar cuenta', () => {
    expect(pendingDays()).toEqual(['Lunes', 'Miércoles', 'Viernes']);
    expect(missingDays()).toEqual(['Lunes', 'Miércoles', 'Viernes']);
  });

  it('un dia fijo movido a otro ya pasado no es falta, y las faltas anteriores siguen', () => {
    const swap = applyFixedGymDaySwap({
      profile: profile(), routines: unchecked, fromDay: 'Viernes', toDay: 'Martes',
      slot: { startTime: '09:00', endTime: '10:00' }, countsFrom: TODAY,
    });
    const pending = (dates: typeof WEEK, today: string) =>
      findPendingMissedDays(swap.nextProfile, swap.nextRoutines, [], dates, today).map((d) => d.dayOfWeek);
    expect(pending(WEEK, sunday)).toEqual(['Lunes', 'Miércoles']);
    expect(
      findMissingScheduledGymDays({
        gymProfile: swap.nextProfile, routines: swap.nextRoutines, isGoogleConnected: true, hasGoogleWeekReady: true,
        weekDates: WEEK, todayIso: TODAY,
      }).map((d) => d.dayOfWeek)
    ).toEqual(['Lunes', 'Miércoles']);
    // La semana siguiente el martes ya cuenta.
    expect(pending(getCurrentWeekDateMap(new Date(2026, 11, 22)), '2026-12-27')).toEqual(['Lunes', 'Martes', 'Miércoles']);
  });

  it('un dia quitado no cuenta como falta ni avisa; el añadido si', () => {
    expect(pendingDays([override()])).toEqual(['Lunes', 'Miércoles', 'Sábado']);
    expect(missingDays([override()])).toEqual(['Lunes', 'Miércoles', 'Sábado']);
  });

  it('sin ningun dia, el resto de la semana es descanso', () => {
    expect(pendingDays([override({ days: [] })])).toEqual(['Lunes', 'Miércoles']);
    expect(missingDays([override({ days: [] })])).toEqual(['Lunes', 'Miércoles']);
  });
});

describe('sustituir y terminar horarios temporales', () => {
  const google = { synced: true, events: [{ day: 'Sábado' as const, eventId: 'e1' }], exceptions: [{ seriesId: 's1', keys: ['20261218T180000'] }] };

  it('al cortarlo conserva los dias que ya rigio', () => {
    const [ended] = endOverridesBefore([override()], '2026-12-19');
    expect(ended).toMatchObject({ startDate: TODAY, endDate: '2026-12-18' });
  });

  it('uno que no llego a empezar queda anulado y se elimina si no hay nada que deshacer en Google', () => {
    expect(pruneOverrides(endOverridesBefore([override()], TODAY), TODAY)).toEqual([]);
    const pending = pruneOverrides(endOverridesBefore([override({ google })], TODAY), TODAY);
    expect(pending).toHaveLength(1);
    expect(needsGoogleSync(pending[0], TODAY)).toBe(true);
    expect(currentOverride(profile(pending), TODAY)).toBeUndefined();
  });

  it('los terminados se conservan dos semanas y uno vencido sin publicar ya no queda pendiente', () => {
    const done = override({ startDate: '2026-12-01', endDate: '2026-12-03', google: { synced: false, events: [], exceptions: [] } });
    expect(needsGoogleSync(done, TODAY)).toBe(false);
    expect(pruneOverrides([done], TODAY)).toHaveLength(1);
    expect(pruneOverrides([done], '2026-12-18')).toEqual([]);
  });
});

describe('entrenar una rutina prestada', () => {
  it('marca la serie en la fecha y no en la rutina original (C5)', () => {
    const data = { gymProfile: profile([override()]), gymRoutines: ROUTINES, gymAttendanceLogs: [] };
    const marked = toggleSetOn(data, '2026-12-19', 'ex-Lunes', 1, TODAY);
    expect(marked).toEqual([
      expect.objectContaining({ date: '2026-12-19', dayOfWeek: 'Sábado', sets: [{ exerciseId: 'ex-Lunes', name: 'Press', done: [false, true] }] }),
    ]);
    const week = resolveGymWeek(data.gymProfile, ROUTINES, WEEK, marked);
    expect(week.routines.find((r) => r.dayOfWeek === 'Sábado')?.exercises[0].completedSets).toEqual([false, true]);
    expect(week.routines.find((r) => r.dayOfWeek === 'Lunes')?.exercises[0].completedSets).toEqual([false, false]);
    expect(toggleSetOn({ ...data, gymAttendanceLogs: marked }, '2026-12-19', 'ex-Lunes', 1, TODAY)[0].sets?.[0].done).toEqual([false, false]);
  });

  it('el peso nuevo llega a la original, pero no las series marcadas', () => {
    const original = ROUTINES[0].exercises[0];
    expect(mergeEditedExercise(original, { ...original, weightKg: 55, completedSets: [false, false] })).toMatchObject({ weightKg: 55, completedSets: [true, true] });
  });

  it('distingue una rutina propia de una prestada', () => {
    expect(parseRoutineRef('gym-lunes')).toEqual({ routineId: 'gym-lunes' });
    expect(parseRoutineRef('gym-lunes@2026-12-19')).toEqual({ routineId: 'gym-lunes', borrowedOn: '2026-12-19' });
  });
});

describe('rutina de un dia añadido', () => {
  it('sugiere la que lleva mas tiempo sin entrenarse', () => {
    const logs = [log({ routineId: 'gym-lunes', date: '2026-12-14' }), log({ routineId: 'gym-miércoles', date: '2026-12-09' }), log({ routineId: 'gym-viernes@2026-12-12', date: '2026-12-12' })];
    expect(suggestSourceDay(ROUTINES, logs)).toBe('Miércoles');
    expect(suggestSourceDay(ROUTINES, logs, ['Miércoles'])).toBe('Viernes');
    expect(suggestSourceDay([], logs)).toBeUndefined();
  });

  it('en el horario habitual copia la rutina sin series marcadas y deja la original igual (C11)', () => {
    const next = copyRoutineToDay(ROUTINES, 'Lunes', 'Martes');
    expect(next.map((r) => r.dayOfWeek)).toEqual(['Lunes', 'Martes', 'Miércoles', 'Viernes']);
    expect(next[0]).toBe(ROUTINES[0]);
    expect(next[1]).toMatchObject({ id: 'gym-martes', name: 'Rutina Lunes' });
    expect(next[1].exercises[0]).toMatchObject({ weightKg: 50, completedSets: [false, false] });
  });
});

describe('horas habituales y bloques de la app', () => {
  const event = (day: DayOfWeek, startTime: string, recurringEventId: string) => ({
    id: `${recurringEventId}_1`, recurringEventId, title: 'Gym: x', day, dateIso: WEEK[day], startTime, endTime: '21:00', isStudentOsGym: true,
  });
  const block = (day: DayOfWeek, id = `cal-gym-${day}`) => ({ id, day, startTime: '18:00', endTime: '19:00', title: 'Gym: x', category: 'gym' as const });

  it('lee la hora de Google y, en los dias que tapa el temporal, la guardada', () => {
    const p = {
      ...profile([override({ days: [slot('Viernes')], google: { synced: true, events: [{ day: 'Viernes', eventId: 'temp' }], exceptions: [] } })]),
      habitualSlots: [{ day: 'Viernes' as const, startTime: '07:00', endTime: '08:00' }],
    };
    expect(readHabitualSlots(p, WEEK, [event('Lunes', '20:00', 'fija'), event('Viernes', '18:00', 'temp')], [block('Miércoles')])).toEqual([
      { day: 'Lunes', startTime: '20:00', endTime: '21:00' },
      { day: 'Miércoles', startTime: '18:00', endTime: '19:00' },
      { day: 'Viernes', startTime: '07:00', endTime: '08:00' },
    ]);
  });

  it('sustituye los bloques de gym del periodo y conserva el resto, incluido uno reprogramado a mano', () => {
    const blocks = [block('Lunes'), block('Viernes'), block('Domingo', 'movido'), { ...block('Viernes', 'clase'), category: 'universidad' as const }];
    const week = resolveGymWeek(profile([override()]), ROUTINES, WEEK);
    const shown = resolveGymBlocks(blocks, week, [log({ status: 'rescheduled', rescheduledCalendarBlockId: 'movido' })]);
    expect(shown.map((b) => b.id)).toEqual(['cal-gym-Lunes', 'movido', 'clase', 'cal-gym-temporal-sábado']);
    expect(shown.at(-1)).toMatchObject({ day: 'Sábado', startTime: '18:00', title: 'Gym: Rutina Lunes' });
    expect(resolveGymBlocks(blocks, resolveGymWeek(profile(), ROUTINES, WEEK))).toBe(blocks);
  });

  it('no repite en la app una sesion que ya esta en Google', () => {
    const p = profile([override({ google: { synced: true, events: [{ day: 'Sábado', eventId: 'e' }], exceptions: [] } })]);
    expect(resolveGymBlocks([], resolveGymWeek(p, ROUTINES, WEEK))).toEqual([]);
  });
});

describe('reprogramar con un horario temporal', () => {
  it('una sesion del temporal solo se mueve a un dia libre de sus fechas', () => {
    const week = resolveGymWeek(profile([override({ days: [slot('Viernes'), slot('Sábado', 'Lunes')] })]), ROUTINES, WEEK);
    const options = getRescheduleOptions('Viernes', week.routines, week.profile, WEEK, TODAY);
    expect(options.map((o) => [o.targetDay, o.mode])).toEqual([['Jueves', 'move_to_rest'], ['Domingo', 'move_to_rest']]);
  });
});

describe('revisión: casos que faltaban', () => {
  it('una sesión movida desde un temporal sigue viéndose y marcándose aunque luego se vuelva al habitual', () => {
    const ended = override({ id: 'o1', startDate: TODAY, endDate: TODAY, days: [slot('Jueves', 'Viernes')] });
    const logs = [log({ date: TODAY, dayOfWeek: 'Jueves', status: 'rescheduled', rescheduledToDate: WEEK.Sábado })];
    const week = resolveGymWeek(profile([ended]), ROUTINES, WEEK, logs);
    const saturday = week.routines.find((r) => r.dayOfWeek === 'Sábado');
    expect(saturday).toMatchObject({ name: 'Rutina Viernes', id: `gym-viernes@${WEEK.Sábado}` });

    const marked = toggleSetOn({ gymProfile: profile([ended]), gymRoutines: ROUTINES, gymAttendanceLogs: logs }, WEEK.Sábado, 'ex-Viernes', 0, TODAY);
    expect(marked.find((l) => l.date === WEEK.Sábado)?.sets).toEqual([{ exerciseId: 'ex-Viernes', name: 'Press', done: [true, false] }]);
  });

  it('el asistente no deja un día nuevo sin rutina y no cambia las que ya tienen ejercicios', () => {
    const filled = fillEmptyTrainingDays(ROUTINES, ['Lunes', 'Sábado']);
    expect(filled.filter((r) => ROUTINES.includes(r))).toHaveLength(3);
    expect(filled.find((r) => r.dayOfWeek === 'Sábado')?.exercises).toHaveLength(1);
    expect(fillEmptyTrainingDays([], ['Sábado'])).toEqual([]);
  });
});
