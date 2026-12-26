// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { emptyAppState } from './data/emptyState';
import { APP_STATE_STORAGE_KEY } from './hooks/useSyncedAppState';
import { syncStore } from './sync/syncStore';
import { OFF_STATUS } from './sync/types';
import type { AppState, DayOfWeek, GymAttendanceLog, GymScheduleOverride } from './types';

/** Series del gym por fecha, en las pantallas reales (spec 027: C1, C3, C5, C6 y C13). */

const session = vi.hoisted(() => ({
  status: 'signedIn' as const,
  session: null,
  user: { id: 'user-1', email: 'ana@example.com', user_metadata: { full_name: 'Ana' } },
}));
vi.mock('./services/supabase', async (orig) => ({
  ...(await orig<typeof import('./services/supabase')>()),
  isSupabaseConfigured: () => true,
  isSyncConfigured: () => true,
  useSupabaseSession: () => session,
}));
vi.mock('./services/api', async (orig) => ({
  ...(await orig<typeof import('./services/api')>()),
  getApiClient: () => null,
}));
vi.mock('./components/landing/LandingPage', () => ({ LandingPage: () => null }));
// jsdom no tiene canvas.
vi.mock('./utils/confetti', () => ({ triggerConfetti: () => {}, triggerBigCelebration: () => {} }));
vi.mock('./services/googleCalendar', async (orig) => ({
  ...(await orig<typeof import('./services/googleCalendar')>()),
  refreshGoogleCloudConnection: async () => null,
}));

const MONDAY = '2026-11-16';
const FRIDAY = '2026-11-20';
const at = (dateIso: string, hour = 18, minute = 0) => {
  const [y, m, d] = dateIso.split('-').map(Number);
  return new Date(y, m - 1, d, hour, minute);
};

const seed = (patch: { days?: DayOfWeek[]; overrides?: GymScheduleOverride[]; logs?: GymAttendanceLog[]; marked?: boolean } = {}): AppState => {
  const days = patch.days ?? ['Lunes', 'Viernes'];
  return {
    ...emptyAppState,
    gymProfile: {
      gymType: 'smart_fit', trainingDaysCount: days.length, selectedDays: days, goal: 'fuerza', experience: 'intermedio',
      heightCm: 175, weightKg: 70, bmi: 22.9, bmiCategory: 'normal', configuredAt: '2026-01-01',
      ...(patch.overrides ? { scheduleOverrides: patch.overrides } : {}),
    },
    gymRoutines: days.map((day) => ({
      id: `gym-${day}`, name: `Rutina ${day}`, dayOfWeek: day, tag: 'Fuerza',
      exercises: [{ id: `ex-${day}`, name: `Press ${day}`, sets: 2, reps: '8', weightKg: 50, personalRecordKg: 60, completedSets: [patch.marked ?? false, patch.marked ?? false] }],
    })),
    gymAttendanceLogs: patch.logs ?? [],
  };
};

const open = async (state: AppState, now: Date) => {
  vi.setSystemTime(now);
  localStorage.setItem(APP_STATE_STORAGE_KEY, JSON.stringify(state));
  render(<App />);
  await screen.findByRole('tablist', { name: 'Vistas principales' });
};
const goTo = (name: string | RegExp) =>
  fireEvent.click(within(screen.getByRole('tablist', { name: 'Vistas principales' })).getByRole('tab', { name }));
const openGym = async () => {
  // Sin sesiones en el calendario, la pestaña lleva también un aviso en su nombre.
  goTo(/^Gym/);
  return screen.findByRole('tablist', { name: 'Seleccionar día de entrenamiento' }, { timeout: 5_000 });
};
const saved = (): AppState => JSON.parse(localStorage.getItem(APP_STATE_STORAGE_KEY)!);
const setButtons = () => screen.getAllByRole('button', { name: /^S\d · |[Ss]erie \d/ });
const pressed = () => setButtons().map((b) => b.getAttribute('aria-pressed'));

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  // `getLocalIsoDate` prefiere `Temporal`, que las fechas simuladas no cubren.
  vi.stubGlobal('Temporal', undefined);
});
afterEach(() => {
  cleanup();
  syncStore.disable();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('las mismas series en Gym, en el resumen y en la cabecera (C3)', () => {
  const slot = (day: DayOfWeek, sourceDay: DayOfWeek) => ({ day, sourceDay, startTime: '18:00', endTime: '19:00' });
  const override = (days: GymScheduleOverride['days']): GymScheduleOverride[] => [
    { id: 'o', scope: 'week', startDate: MONDAY, endDate: '2026-11-22', days },
  ];
  it.each([
    ['horario habitual', undefined, 'Press Viernes'],
    ['horario temporal', override([slot('Viernes', 'Viernes')]), 'Press Viernes'],
    ['rutina prestada', override([slot('Viernes', 'Lunes')]), 'Press Lunes'],
  ])('%s', async (_name, overrides, exercise) => {
    // El lunes ya está registrado: sin eso, Gym pregunta primero por esa falta.
    const monday: GymAttendanceLog = { id: 'att-lunes', date: MONDAY, dayOfWeek: 'Lunes', routineId: 'gym-Lunes', routineName: 'Rutina Lunes', status: 'missed' };
    await open(seed({ overrides, logs: [monday] }), at(FRIDAY));
    fireEvent.click(screen.getByRole('button', { name: `S1 · ${exercise}, serie 1` }));
    expect(screen.getByRole('button', { name: `S1 · ${exercise}, serie 1` }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getAllByText('1/2').length).toBeGreaterThan(0);

    await openGym();
    await waitFor(() => expect(pressed()).toEqual(['true', 'false']));
    expect(screen.getByText('1/2 series · 50%')).toBeTruthy();
    expect(saved().gymAttendanceLogs).toMatchObject([monday, { id: `att-${FRIDAY}`, date: FRIDAY, status: 'idle', sets: [{ done: [true, false] }] }]);
    expect(saved().gymRoutines.map((r) => r.exercises[0].completedSets)).toEqual([[false, false], [false, false]]);
  });
});

describe('Gym por fecha', () => {
  const done = (date: string, day: DayOfWeek, sets = true): GymAttendanceLog => ({
    id: `att-${date}`, date, dayOfWeek: day, routineId: `gym-${day}`, routineName: `Rutina ${day}`, status: 'completed',
    ...(sets ? { sets: [{ exerciseId: `ex-${day}`, name: `Press ${day}`, done: [true, true] }] } : {}),
  });

  it('el viernes siguiente sale con 0 series, y la semana pasada no se borra (C1)', async () => {
    await open(seed({ logs: [done(FRIDAY, 'Viernes'), done('2026-11-23', 'Lunes')] }), at('2026-11-27'));
    expect(screen.getByRole('button', { name: 'S1 · Press Viernes, serie 1' }).getAttribute('aria-pressed')).toBe('false');
    expect(saved().gymAttendanceLogs?.[0].sets?.[0].done).toEqual([true, true]);
  });

  it('«Sí entrené» deja marcar el lunes desde el miércoles, en la fecha del lunes (C5)', async () => {
    await open(seed(), at('2026-11-18'));
    await openGym();
    fireEvent.click(await screen.findByRole('button', { name: 'Sí entrené: marcar mis series' }));
    await waitFor(() => expect(pressed()).toEqual(['false', 'false']));
    fireEvent.click(setButtons()[1]);
    expect(pressed()).toEqual(['false', 'true']);
    expect(saved().gymAttendanceLogs).toMatchObject([{ date: MONDAY, status: 'idle', sets: [{ done: [false, true] }] }]);
  });

  it('las marcas antiguas de una sesión terminada esta semana se ven, y se guardan tras sincronizar (C13)', async () => {
    await open(seed({ marked: true, logs: [done(MONDAY, 'Lunes', false)] }), at('2026-11-18'));
    expect(saved().gymAttendanceLogs?.[0].sets).toBeUndefined();
    act(() => syncStore.publish({ ...OFF_STATUS, phase: 'idle', lastSyncAt: Date.now() }));
    await waitFor(() => expect(saved().gymAttendanceLogs?.[0].sets?.[0].done).toEqual([true, true]));
  });
});

describe('la sesión del domingo por la noche (C6)', () => {
  const SUNDAY = '2026-11-22';
  const running: GymAttendanceLog = {
    id: `att-${SUNDAY}`, date: SUNDAY, dayOfWeek: 'Domingo', routineId: 'gym-Domingo', routineName: 'Rutina Domingo',
    status: 'in_progress', startedAt: at(SUNDAY, 23, 30).toISOString(), sets: [],
  };

  it('al abrir la app el lunes a las 00:10 se abre sola, y series y cierre van al domingo', async () => {
    await open(seed({ days: ['Lunes', 'Domingo'], logs: [running] }), at('2026-11-23', 0, 10));
    await openGym();
    expect(await screen.findByText('Sesión en curso · empezó el domingo 22 de noviembre')).toBeTruthy();

    fireEvent.click(setButtons()[0]);
    expect(saved().gymAttendanceLogs).toMatchObject([{ date: SUNDAY, status: 'in_progress', sets: [{ done: [true, false] }] }]);

    // Mirar otro día no la pierde.
    fireEvent.click(screen.getByRole('tab', { name: /^Martes/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Volver a la sesión' }));
    fireEvent.click(screen.getByRole('button', { name: 'Terminar rutina del domingo' }));
    expect(saved().gymAttendanceLogs).toMatchObject([{ date: SUNDAY, status: 'completed', durationMinutes: 40, sets: [{ done: [true, false] }] }]);
    expect(saved().streak).toBe(emptyAppState.streak + 1);
    expect(screen.getByRole('tab', { name: /^Lunes, hoy/ }).getAttribute('aria-selected')).toBe('true');
  });

  it('pasadas seis horas ya no se abre', async () => {
    await open(seed({ days: ['Lunes', 'Domingo'], logs: [running] }), at('2026-11-23', 9));
    await openGym();
    expect(screen.queryByText(/Sesión en curso/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Volver a la sesión' })).toBeNull();
  });
});
