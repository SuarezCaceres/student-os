import { describe, expect, it } from 'vitest';
import type { DayOfWeek, GymAttendanceLog, GymRoutine, GymScheduleOverride, UserGymProfile } from '../types';
import { getCurrentWeekDateMap } from './gymAttendance';
import { buildPastGymWeek, formatWeekRange } from './gymWeekView';
import { ORDERED_DAYS } from './routineGenerator';

const WEEK = getCurrentWeekDateMap(new Date(2026, 10, 9)); // del lunes 9 al domingo 15 de noviembre
const PROFILE: UserGymProfile = {
  gymType: 'smart_fit', trainingDaysCount: 3, selectedDays: ['Lunes', 'Miércoles', 'Viernes'], goal: 'fuerza',
  experience: 'intermedio', heightCm: 175, weightKg: 70, bmi: 22.9, bmiCategory: 'normal', configuredAt: '2026-01-01',
};
const ROUTINES: GymRoutine[] = ORDERED_DAYS.map((day) => ({
  id: `r-${day}`, name: `Rutina actual ${day}`, dayOfWeek: day, tag: '',
  exercises: [{ id: 'ex-1', name: 'Nombre actual', sets: 1, reps: '8', completedSets: [true] }],
}));
const log = (day: DayOfWeek, changes: Partial<GymAttendanceLog>): GymAttendanceLog => ({
  id: `att-${WEEK[day]}`, date: WEEK[day], dayOfWeek: day, routineId: `r-${day}`, routineName: `Sesión ${day}`,
  status: 'completed', ...changes,
});
const SETS = [{ exerciseId: 'ex-1', name: 'Press banca', done: [true, false] }];

const build = (logs: GymAttendanceLog[] = [], profile: UserGymProfile | undefined = PROFILE) =>
  buildPastGymWeek({ profile, routines: ROUTINES, logs, weekDates: WEEK });
const dayOf = (day: DayOfWeek, logs: GymAttendanceLog[] = [], profile = PROFILE) =>
  build(logs, profile).days.find((d) => d.day === day)!;
const statuses = (logs: GymAttendanceLog[] = [], profile: UserGymProfile | undefined = PROFILE) =>
  build(logs, profile).days.map((d) => d.status);

describe('buildPastGymWeek (spec 027, C2)', () => {
  it('devuelve los siete días con su fecha; sin registro, solo dice si tocaba entrenar', () => {
    const { days, isBeforeGym } = build();
    expect(days.map((d) => d.dateIso)).toEqual(ORDERED_DAYS.map((day) => WEEK[day]));
    expect(statuses()).toEqual(['no_record', 'rest', 'no_record', 'rest', 'no_record', 'rest', 'rest']);
    expect(days.every((d) => d.sessionName === undefined && d.sets === undefined)).toBe(true);
    expect(isBeforeGym).toBe(false);
  });

  it('una sesión completada enseña lo registrado ese día, no la rutina actual', () => {
    expect(dayOf('Lunes', [log('Lunes', { sets: SETS, durationMinutes: 55 })])).toMatchObject({
      status: 'completed', sessionName: 'Sesión Lunes', durationMinutes: 55, sets: SETS, isBeforeDatedSets: false,
    });
  });

  it('lo mostrado no depende de las rutinas guardadas', () => {
    const logs = [log('Lunes', { sets: SETS })];
    expect(buildPastGymWeek({ profile: PROFILE, routines: [], logs, weekDates: WEEK })).toEqual(build(logs));
  });

  it('un registro de otra fecha no aparece', () => {
    expect(dayOf('Lunes', [log('Lunes', { date: '2026-11-16' })]).status).toBe('no_record');
  });

  it('una sesión en curso de una semana pasada queda sin terminar', () => {
    expect(dayOf('Domingo', [log('Domingo', { status: 'in_progress', sets: SETS })])).toMatchObject({ status: 'unfinished', sets: SETS });
  });

  it('la sesión que sigue abierta figura en curso; con todas las series y sin terminar, completada', () => {
    const running = log('Domingo', { status: 'in_progress', sets: [{ ...SETS[0], done: [true, true] }] });
    const statusWith = (openDate?: string) =>
      buildPastGymWeek({ profile: PROFILE, routines: ROUTINES, logs: [running], weekDates: WEEK, openDate }).days[6].status;
    expect(statusWith(running.date)).toBe('open');
    expect(statusWith()).toBe('completed');
  });

  it('series marcadas sin iniciar la sesión: sin terminar; completada si están todas y sin registro si no queda ninguna', () => {
    expect(dayOf('Martes', [log('Martes', { status: 'idle', sets: SETS })]).status).toBe('unfinished');
    const all = [{ ...SETS[0], done: [true, true] }];
    expect(dayOf('Martes', [log('Martes', { status: 'idle', sets: all })]).status).toBe('completed');
    const none = [{ ...SETS[0], done: [false, false] }];
    expect(dayOf('Lunes', [log('Lunes', { status: 'idle', sets: none })])).toMatchObject({ status: 'no_record', sessionName: undefined });
    expect(dayOf('Martes', [log('Martes', { status: 'idle' })]).status).toBe('rest');
  });

  it('una falta lleva su motivo y su nota', () => {
    const missed = log('Miércoles', { status: 'missed', missReason: 'cansancio_sueno', missNote: 'Dormí poco' });
    expect(dayOf('Miércoles', [missed])).toMatchObject({
      status: 'missed', missReason: 'Cansancio o falta de sueño', missNote: 'Dormí poco', isBeforeDatedSets: false,
    });
  });

  it('una sesión reprogramada dice a qué día fue, y ese día ya no es de descanso', () => {
    const logs = [log('Lunes', { status: 'rescheduled', rescheduledToDay: 'Jueves', rescheduledToDate: WEEK.Jueves })];
    expect(dayOf('Lunes', logs)).toMatchObject({ status: 'rescheduled', movedTo: { day: 'Jueves', dateIso: WEEK.Jueves } });
    expect(dayOf('Jueves', logs)).toMatchObject({ status: 'no_record', sessionName: 'Sesión Lunes' });
  });

  it('un registro sin series lo dice; uno con la lista vacía, no', () => {
    expect(dayOf('Lunes', [log('Lunes', {})])).toMatchObject({ isBeforeDatedSets: true, sets: undefined });
    expect(dayOf('Lunes', [log('Lunes', { status: 'in_progress' })]).isBeforeDatedSets).toBe(true);
    expect(dayOf('Lunes', [log('Lunes', { sets: [] })])).toMatchObject({ isBeforeDatedSets: false, sets: [] });
  });

  it('en los días con otro horario esa semana, manda ese horario', () => {
    const override: GymScheduleOverride = {
      id: 'cambio-semana-1', scope: 'week', startDate: WEEK.Miércoles, endDate: WEEK.Domingo,
      days: [{ day: 'Jueves', startTime: '18:00', endTime: '19:00', sourceDay: 'Miércoles' }],
    };
    const profile = { ...PROFILE, scheduleOverrides: [override], dayStartDates: { Jueves: '2026-12-01' } };
    expect(statuses([], profile)).toEqual(['no_record', 'rest', 'rest', 'no_record', 'rest', 'rest', 'rest']);
  });

  it('un día añadido al horario después no figura como pendiente', () => {
    expect(dayOf('Viernes', [], { ...PROFILE, dayStartDates: { Viernes: '2026-11-20' } }).status).toBe('rest');
  });

  it('los días anteriores al plan no se dan por descanso ni por falta', () => {
    const profile = { ...PROFILE, configuredAt: WEEK.Miércoles };
    expect(dayOf('Martes', [], profile)).toMatchObject({ status: 'no_record', isBeforePlan: true });
    expect(dayOf('Miércoles', [], profile)).toMatchObject({ status: 'no_record', isBeforePlan: false });
    expect(build([], profile).isBeforeGym).toBe(false);
  });

  it('una semana entera anterior al plan está vacía, salvo que haya algo registrado', () => {
    const later = { ...PROFILE, configuredAt: '2026-11-16T15:00:00.000Z' };
    expect(build([], later).isBeforeGym).toBe(true);
    expect(build([log('Lunes', { sets: SETS })], later).isBeforeGym).toBe(false);
    expect(buildPastGymWeek({ profile: undefined, routines: [], logs: [], weekDates: WEEK }).isBeforeGym).toBe(true);
  });
});

describe('formatWeekRange', () => {
  it.each([
    ['2026-11-09', '2026-11-15', '2026-11-18', 'Semana del 9 al 15 de noviembre'],
    ['2026-11-30', '2026-12-06', '2026-12-09', 'Semana del 30 de noviembre al 6 de diciembre'],
    ['2026-12-28', '2027-01-03', '2027-01-05', 'Semana del 28 de diciembre de 2026 al 3 de enero de 2027'],
    ['2026-12-21', '2026-12-27', '2027-01-02', 'Semana del 21 al 27 de diciembre de 2026'],
  ])('%s a %s', (start, end, today, expected) => {
    expect(formatWeekRange(start, end, today)).toBe(expected);
  });
});
