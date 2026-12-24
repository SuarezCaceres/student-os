// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppState, DayOfWeek, GymRoutine, GymScheduleOverride, UserGymProfile } from '../types';
import type { GoogleCalendarEvent } from '../services/googleCalendar';
import { emptyAppState } from '../data/emptyState';
import { publishHabitualSchedule, syncOverridesToGoogle } from '../services/gymScheduleGoogle';
import { findPendingMissedDays, getCurrentWeekDateMap } from '../utils/gymAttendance';
import { useGymSchedule } from './useGymSchedule';

vi.mock('../services/gymScheduleGoogle', () => ({ syncOverridesToGoogle: vi.fn(), publishHabitualSchedule: vi.fn() }));

const syncOverrides = vi.mocked(syncOverridesToGoogle);
const publishSeries = vi.mocked(publishHabitualSchedule);
const WEEK = getCurrentWeekDateMap(new Date(2026, 11, 17));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 17, 8) }); // jueves
  // El reloj falso no simula `Temporal`, que Node 26 ya trae y `getLocalIsoDate` prefiere.
  vi.stubGlobal('Temporal', undefined);
  syncOverrides.mockReset().mockImplementation(async (_token, overrides) => ({
    status: 'ok',
    failedDays: [],
    overrides: overrides.map((o) => ({ ...o, google: { synced: true, events: [], exceptions: [] } })),
  }));
  publishSeries.mockReset().mockImplementation(async (_token, { overrides }) => ({ savedIds: [], failedSlots: [], overrides, cleanup: null }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const routine = (day: DayOfWeek): GymRoutine => ({
  id: `gym-${day}`, name: `Rutina ${day}`, dayOfWeek: day, tag: 'Fuerza',
  exercises: [{ id: `ex-${day}`, name: 'Press', sets: 2, reps: '8', weightKg: 50, personalRecordKg: 60, completedSets: [true, true] }],
});
const PROFILE: UserGymProfile = {
  gymType: 'smart_fit', trainingDaysCount: 2, selectedDays: ['Lunes', 'Viernes'], goal: 'fuerza', experience: 'intermedio',
  heightCm: 175, weightKg: 70, bmi: 22.9, bmiCategory: 'normal', configuredAt: '2026-01-01',
  habitualSlots: [{ day: 'Lunes', startTime: '18:00', endTime: '19:00' }, { day: 'Viernes', startTime: '18:00', endTime: '19:00' }],
};
const slot = (day: DayOfWeek, sourceDay: DayOfWeek = day) => ({ day, startTime: '09:00', endTime: '10:00', sourceDay });
const ACTIVE: GymScheduleOverride = { id: 'activo', scope: 'month', startDate: '2026-12-10', endDate: '2027-01-06', days: [slot('Lunes')] };

function setup({ profile = PROFILE, linked = false, token = 'tok' as string | null, inGoogle = () => [] as GoogleCalendarEvent[] } = {}) {
  const banners: Array<{ tone: string; text: string } | null> = [];
  const { result } = renderHook(() => {
    const [state, setState] = useState<AppState>({
      ...emptyAppState,
      gymProfile: profile,
      gymRoutines: [routine('Lunes'), routine('Viernes')],
      dismissedGymScheduleAlerts: ['2026-12-14', '2026-12-18'],
    });
    const googleEventsRef = useRef<GoogleCalendarEvent[]>([]);
    const schedule = useGymSchedule({
      state, attendanceLogs: state.gymAttendanceLogs ?? [], setState, weekDates: WEEK, googleEvents: [],
      calendarBlocksRef: useRef(state.calendarBlocks), googleEventsRef,
      hasGoogleLink: () => linked, getGoogleToken: async () => token, refreshCalendar: async () => { googleEventsRef.current = inGoogle(); },
      setBanner: (banner) => banners.push(banner), setIsSyncing: () => undefined, onScheduleChanged: () => undefined,
    });
    return { state, schedule };
  });
  return { result, banners };
}

describe('guardar un horario temporal', () => {
  it('C5 · el dia añadido usa la rutina elegida y las habituales, pesos y records no cambian', async () => {
    const { result, banners } = setup();
    const before = structuredClone(result.current.state.gymRoutines);
    await act(() => result.current.schedule.save({ scope: 'week', endDate: '2026-12-20', days: [slot('Viernes'), slot('Sábado', 'Lunes')] }));

    const { state, schedule } = result.current;
    expect(state.gymRoutines).toEqual(before);
    expect(state.gymProfile?.selectedDays).toEqual(['Lunes', 'Viernes']);
    expect(state.gymProfile?.scheduleOverrides).toMatchObject([{ scope: 'week', startDate: '2026-12-17', endDate: '2026-12-20' }]);
    const saturday = schedule.week.routines.find((r) => r.dayOfWeek === 'Sábado');
    expect(saturday).toMatchObject({ name: 'Rutina Lunes', exercises: [{ weightKg: 50, completedSets: [false, false] }] });
    expect(schedule.visibleBlocks.map((b) => b.day)).toEqual(['Viernes', 'Sábado']);
    expect(banners.at(-1)).toEqual({ tone: 'ok', text: 'Horario temporal guardado hasta el domingo 20 de diciembre.' });
    expect(syncOverrides).not.toHaveBeenCalled();
  });

  it('C10 · al sustituir otro temporal conserva la parte ya pasada y los avisos anteriores', async () => {
    const { result } = setup({ profile: { ...PROFILE, scheduleOverrides: [ACTIVE] } });
    await act(() => result.current.schedule.save({ scope: 'week', endDate: '2026-12-20', days: [] }));
    expect(result.current.state.gymProfile?.scheduleOverrides?.map((o) => [o.startDate, o.endDate])).toEqual([
      ['2026-12-10', '2026-12-16'],
      ['2026-12-17', '2026-12-20'],
    ]);
    expect(result.current.state.dismissedGymScheduleAlerts).toEqual(['2026-12-14']);
  });

  it('si Google falla, queda en la app, avisa del dia que falto y se puede reintentar', async () => {
    const { result, banners } = setup({ linked: true });
    syncOverrides.mockImplementationOnce(async (_t, overrides) => ({ status: 'partial', overrides, failedDays: ['Sábado'] }));
    await act(() => result.current.schedule.save({ scope: 'week', endDate: '2026-12-20', days: [slot('Sábado', 'Lunes')] }));
    expect(result.current.schedule.activeOverride?.endDate).toBe('2026-12-20');
    expect(result.current.schedule.isGooglePending).toBe(true);
    expect(banners.at(-1)).toMatchObject({ tone: 'warn', text: expect.stringContaining('No se guardó: Sábado') });

    await act(() => result.current.schedule.retry());
    expect(result.current.schedule.isGooglePending).toBe(false);
    expect(banners.at(-1)?.tone).toBe('ok');
  });

  it('con la sesion de Google caducada tambien se guarda y queda pendiente', async () => {
    const { result, banners } = setup({ linked: true, token: null });
    await act(() => result.current.schedule.save({ scope: 'week', endDate: '2026-12-20', days: [slot('Viernes')] }));
    expect(result.current.schedule.activeOverride).toBeDefined();
    expect(result.current.schedule.isGooglePending).toBe(true);
    expect(banners.at(-1)?.tone).toBe('warn');
    expect(syncOverrides).not.toHaveBeenCalled();
  });
});

describe('perfil antiguo con la semana de Google sin cargar', () => {
  const OLD: UserGymProfile = { ...PROFILE, habitualSlots: undefined };
  const inSeries = (day: DayOfWeek, startTime: string, patch: Partial<GoogleCalendarEvent> = {}) =>
    ({ id: `${day}-1`, recurringEventId: `serie-${day}`, dateIso: WEEK[day], startTime, endTime: '21:00', title: 'Gym: Rutina', studentOsCategory: 'gym', ...patch }) as GoogleCalendarEvent;
  const HABITUAL = [{ day: 'Lunes', startTime: '20:00', endTime: '21:00' }, { day: 'Viernes', startTime: '19:00', endTime: '21:00' }];

  it('guarda todas las horas habituales, leidas antes de quitar las sesiones de Google', async () => {
    let published = false;
    syncOverrides.mockImplementationOnce(async (_t, overrides) => {
      published = true;
      return { status: 'ok', failedDays: [], overrides };
    });
    // Al publicar el temporal, la sesión habitual del viernes desaparece de Google.
    const inGoogle = () => [inSeries('Lunes', '20:00'), ...(published ? [] : [inSeries('Viernes', '19:00')])];
    const { result } = setup({ profile: OLD, linked: true, inGoogle });
    await act(() => result.current.schedule.save({ scope: 'week', endDate: '2026-12-20', days: [slot('Sábado', 'Lunes')] }));
    expect(result.current.state.gymProfile?.habitualSlots).toEqual(HABITUAL);
  });

  it('si Google no respondia al guardar, las completa al reintentar sin tomar las del temporal', async () => {
    const pending = { ...ACTIVE, days: [slot('Viernes')], google: { synced: false, events: [{ day: 'Viernes' as const, eventId: 'temp' }], exceptions: [] } };
    const inGoogle = () => [inSeries('Viernes', '09:00', { recurringEventId: 'temp' }), inSeries('Viernes', '10:00', { recurringEventId: undefined }), inSeries('Viernes', '19:00')];
    const { result } = setup({ profile: { ...OLD, habitualSlots: [HABITUAL[0] as never], scheduleOverrides: [pending] }, linked: true, inGoogle });
    await act(() => result.current.schedule.retry());
    expect(result.current.state.gymProfile?.habitualSlots).toEqual(HABITUAL);
  });
});

describe('guardar el horario habitual', () => {
  it('C11 · un dia nuevo recibe una copia de la rutina elegida y el quitado conserva la suya', async () => {
    const { result } = setup();
    await act(() => result.current.schedule.save({ scope: 'always', days: [slot('Lunes'), slot('Sábado', 'Viernes')] }));
    const { gymProfile, gymRoutines, calendarBlocks } = result.current.state;
    expect(gymProfile).toMatchObject({ selectedDays: ['Lunes', 'Sábado'], trainingDaysCount: 2, configuredAt: '2026-01-01' });
    const saturday = gymRoutines.find((r) => r.dayOfWeek === 'Sábado');
    expect(saturday).toMatchObject({ name: 'Rutina Viernes', exercises: [{ weightKg: 50, completedSets: [false, false] }] });
    expect(gymRoutines.find((r) => r.dayOfWeek === 'Viernes')).toEqual(routine('Viernes'));
    expect(calendarBlocks.map((b) => [b.day, b.startTime])).toEqual([['Lunes', '09:00'], ['Sábado', '09:00']]);
  });

  it('añadir un dia que ya paso esta semana no es falta ni oculta las anteriores', async () => {
    const { result } = setup();
    const pending = () => {
      const { gymProfile, gymRoutines } = result.current.state;
      const unchecked = gymRoutines.map((r) => ({ ...r, exercises: r.exercises.map((ex) => ({ ...ex, completedSets: [false, false] })) }));
      return findPendingMissedDays(gymProfile, unchecked, [], WEEK, '2026-12-17').map((d) => d.dayOfWeek);
    };
    expect(pending()).toEqual(['Lunes']);
    await act(() => result.current.schedule.save({ scope: 'always', days: [slot('Lunes'), slot('Martes', 'Lunes')] }));
    expect(result.current.state.gymProfile).toMatchObject({ configuredAt: '2026-01-01', dayStartDates: { Martes: '2026-12-17' } });
    expect(pending()).toEqual(['Lunes']);
  });

  it('un dia que el temporal ya entrenaba sigue contando al añadirlo al habitual', async () => {
    const { result } = setup({ profile: { ...PROFILE, scheduleOverrides: [{ ...ACTIVE, days: [slot('Martes', 'Lunes')] }] } });
    await act(() => result.current.schedule.save({ scope: 'always', days: [slot('Lunes'), slot('Martes', 'Lunes')] }));
    expect(result.current.state.gymProfile?.dayStartDates).toBeUndefined();
  });

  it('C10 · publica en Google desde hoy, no desde el lunes', async () => {
    const { result } = setup({ linked: true });
    await act(() => result.current.schedule.save({ scope: 'always', days: [slot('Lunes')] }));
    expect(publishSeries).toHaveBeenCalledWith('tok', expect.objectContaining({ fromIso: '2026-12-17', replacePrevious: true }));
    expect(result.current.state.calendarBlocks).toEqual([]);
  });

  it('lo que Google no guardo queda en la app y se avisa', async () => {
    const { result, banners } = setup({ linked: true });
    publishSeries.mockImplementationOnce(async (_t, { slots, overrides }) => ({ savedIds: [], failedSlots: slots.slice(1), overrides, cleanup: null, message: 'Sin red.' }));
    await act(() => result.current.schedule.save({ scope: 'always', days: [slot('Lunes'), slot('Viernes')] }));
    expect(result.current.state.calendarBlocks.map((b) => b.day)).toEqual(['Viernes']);
    expect(banners.at(-1)).toMatchObject({ tone: 'error', text: expect.stringContaining('Viernes') });
  });

  it('con un temporal activo, este sigue hasta su fecha limite', async () => {
    const { result, banners } = setup({ profile: { ...PROFILE, scheduleOverrides: [ACTIVE] } });
    await act(() => result.current.schedule.save({ scope: 'always', days: [slot('Viernes')] }));
    expect(result.current.schedule.activeOverride).toEqual(ACTIVE);
    expect(result.current.state.gymProfile?.selectedDays).toEqual(['Viernes']);
    expect(banners.at(-1)?.text).toContain('miércoles 6 de enero de 2027');
  });
});

describe('reintentar y fechas que ya pasaron', () => {
  it('sin Google vinculado, «Reintentar» no dice que ya está publicado', async () => {
    const { result, banners } = setup({ profile: { ...PROFILE, scheduleOverrides: [{ ...ACTIVE, google: { synced: false, events: [], exceptions: [] } }] } });
    await act(() => result.current.schedule.retry());
    expect(banners.at(-1)?.tone).toBe('warn');
    expect(syncOverrides).not.toHaveBeenCalled();
  });

  it('una fecha límite pasada no guarda nada y lo avisa', async () => {
    const { result, banners } = setup();
    await act(() => result.current.schedule.save({ scope: 'month', endDate: '2026-12-16', days: [] }));
    expect(result.current.state.gymProfile?.scheduleOverrides).toBeUndefined();
    expect(banners.at(-1)).toMatchObject({ tone: 'warn', text: expect.stringContaining('fecha límite') });
  });
});

describe('volver al habitual (C8)', () => {
  it('rige el habitual desde hoy y lo ya pasado no cambia', async () => {
    const { result, banners } = setup({ profile: { ...PROFILE, scheduleOverrides: [ACTIVE] }, linked: true });
    await act(() => result.current.schedule.revert());
    expect(result.current.schedule.activeOverride).toBeUndefined();
    expect(result.current.state.gymProfile?.scheduleOverrides).toMatchObject([{ startDate: '2026-12-10', endDate: '2026-12-16' }]);
    expect(result.current.schedule.week.profile?.selectedDays).toContain('Viernes');
    expect(banners.at(-1)).toEqual({ tone: 'ok', text: 'Vuelves a tu horario habitual desde hoy.' });
  });
});
