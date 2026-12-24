// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { emptyAppState } from './data/emptyState';
import { APP_STATE_STORAGE_KEY } from './hooks/useSyncedAppState';
import type { GoogleCalendarEvent } from './services/googleCalendar';
import { syncStore } from './sync/syncStore';
import { OFF_STATUS } from './sync/types';
import type { AppState, DayOfWeek } from './types';
import { GOOGLE_SNAPSHOT_STORAGE_KEY } from './utils/googleCalendarDiff';

const session = vi.hoisted(() => ({
  status: 'signedIn' as const,
  session: null,
  user: { id: 'user-1', email: 'ana@example.com', user_metadata: { full_name: 'Ana' } },
}));
const google = vi.hoisted(() => ({
  fetchWeek: vi.fn<(token: string, weekDates: Record<string, string>) => Promise<unknown>>(),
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
  getStoredGoogleMeta: () => ({ connected: true }),
  getStoredAccessToken: () => 'token',
  trySilentGoogleReconnect: async () => 'token',
  fetchGoogleEventsAndBusyForWeek: google.fetchWeek,
}));

const SUNDAY = new Date(2026, 10, 22, 21, 0);
const MONDAY = new Date(2026, 10, 23, 9, 0);

const weekEvents = (weekDates: Record<string, string>): GoogleCalendarEvent[] =>
  (['Lunes', 'Domingo'] as DayOfWeek[]).map((day) => ({
    id: `gym_${weekDates[day]}`,
    title: `Gym: Rutina ${day}`,
    day,
    dateIso: weekDates[day],
    startTime: '18:00',
    endTime: '19:00',
  }));
const weekResponse = (weekDates: Record<string, string>) => ({ events: weekEvents(weekDates), busyByDate: {} });

const seededState = (): AppState => ({
  ...emptyAppState,
  gymProfile: {
    gymType: 'smart_fit', trainingDaysCount: 2, selectedDays: ['Lunes', 'Domingo'], goal: 'fuerza', experience: 'intermedio',
    heightCm: 175, weightKg: 70, bmi: 22.9, bmiCategory: 'normal', configuredAt: '2026-01-01',
  },
  gymRoutines: (['Lunes', 'Domingo'] as DayOfWeek[]).map((day) => ({
    id: `gym-${day}`, name: `Rutina ${day}`, dayOfWeek: day, tag: 'Fuerza',
    exercises: [{ id: `ex-${day}`, name: 'Press', sets: 2, reps: '8', completedSets: [false, false] }],
  })),
  gymAttendanceLogs: [
    { id: 'att-2026-11-16', date: '2026-11-16', dayOfWeek: 'Lunes', routineId: 'gym-Lunes', routineName: 'Rutina Lunes', status: 'completed' },
  ],
  universityAssignments: [
    { id: 'u1', title: 'Informe', course: 'Física', week: 1, dueDate: '2026-11-23', status: 'pendiente', type: 'tarea' },
  ],
  // Bloque enlazado a la sesión del domingo 22: al cambiar de semana, Google deja de devolverla.
  calendarBlocks: [
    { id: 'estudio', day: 'Domingo', startTime: '10:00', endTime: '11:00', title: 'Repaso', category: 'universidad', googleEventId: 'repaso-22' },
  ],
});

const dayTab = (name: RegExp) =>
  within(screen.getByRole('tablist', { name: 'Seleccionar día de entrenamiento' })).getByRole('tab', { name });
const changeBanner = () => screen.queryByRole('region', { name: /sincronización automática con Google Calendar/ });
const missingBanner = () => document.getElementById('gym-schedule-mismatch-title');
const savedBlocks = () => (JSON.parse(localStorage.getItem(APP_STATE_STORAGE_KEY)!) as AppState).calendarBlocks;
const snapshotWeek = () => JSON.parse(localStorage.getItem(GOOGLE_SNAPSHOT_STORAGE_KEY) ?? 'null')?.weekStart;

/** Vuelve a la pestaña el lunes por la mañana, sin recargar. */
const comeBackOnMonday = () =>
  act(async () => {
    vi.setSystemTime(MONDAY);
    window.dispatchEvent(new Event('focus'));
  });

function openOnSunday(tab: string): void {
  render(<App />);
  act(() => syncStore.publish({ ...OFF_STATUS, phase: 'idle', lastSyncAt: Date.now() }));
  fireEvent.click(within(screen.getByRole('tablist', { name: 'Vistas principales' })).getByRole('tab', { name: tab }));
}

async function openGymOnSunday(): Promise<void> {
  openOnSunday('Gym');
  await waitFor(() => expect(dayTab(/^Domingo, hoy/).getAttribute('aria-selected')).toBe('true'), { timeout: 10_000 });
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('Temporal', undefined);
  vi.useFakeTimers({ now: SUNDAY, toFake: ['Date'] });
  localStorage.setItem(APP_STATE_STORAGE_KEY, JSON.stringify(seededState()));
});
afterEach(() => {
  cleanup();
  syncStore.disable();
  google.fetchWeek.mockReset();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('App abierta desde el domingo (spec 027, C7)', { timeout: 20_000 }, () => {
  it('el lunes muestra la semana nueva sin recargar y sin anunciar cambios falsos en Google', async () => {
    google.fetchWeek.mockImplementation(async (_token, weekDates) => weekResponse(weekDates));
    await openGymOnSunday();
    await waitFor(() => expect(snapshotWeek()).toBe('2026-11-16'));
    expect(dayTab(/^Lunes: completada/)).toBeTruthy();
    expect(screen.getByText('Domingo · 22 nov')).toBeTruthy();

    await comeBackOnMonday();

    expect(dayTab(/^Lunes, hoy: rutina programada/).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('Lunes · 23 nov')).toBeTruthy();
    await waitFor(() => expect(snapshotWeek()).toBe('2026-11-23'));
    expect(google.fetchWeek.mock.lastCall?.[1]).toMatchObject({ Lunes: '2026-11-23', Domingo: '2026-11-29' });
    expect(changeBanner()).toBeNull();
    expect(missingBanner()).toBeNull();
    expect(savedBlocks().map((b) => b.id)).toEqual(['estudio']);
  });

  it('si Google responde tarde con la semana anterior, se ignora', async () => {
    const late: Array<() => void> = [];
    google.fetchWeek.mockImplementation((_token, weekDates) =>
      weekDates.Lunes === '2026-11-16'
        ? new Promise((resolve) => late.push(() => resolve(weekResponse(weekDates))))
        : Promise.resolve(weekResponse(weekDates))
    );
    await openGymOnSunday();
    await waitFor(() => expect(late.length).toBeGreaterThan(0));
    await comeBackOnMonday();
    await waitFor(() => expect(snapshotWeek()).toBe('2026-11-23'));

    await act(async () => late.forEach((respond) => respond()));

    expect(snapshotWeek()).toBe('2026-11-23');
    expect(missingBanner()).toBeNull();
    expect(changeBanner()).toBeNull();
  });

  it('si Google falla el lunes, no da por borradas las sesiones de la semana nueva', async () => {
    google.fetchWeek.mockImplementation(async (_token, weekDates) => {
      if (weekDates.Lunes !== '2026-11-16') throw new Error('sin conexión');
      return weekResponse(weekDates);
    });
    await openGymOnSunday();
    await waitFor(() => expect(snapshotWeek()).toBe('2026-11-16'));
    await comeBackOnMonday();

    await waitFor(() => expect(google.fetchWeek.mock.lastCall?.[1].Lunes).toBe('2026-11-23'));
    await act(async () => {});
    expect(missingBanner()).toBeNull();
    expect(dayTab(/^Lunes, hoy: rutina programada/)).toBeTruthy();
  });

  it('una instantánea guardada por la versión anterior no anuncia cambios', async () => {
    localStorage.setItem(
      GOOGLE_SNAPSHOT_STORAGE_KEY,
      JSON.stringify({ savedAt: '2026-11-15T10:00:00.000Z', events: weekEvents({ Lunes: '2026-11-09', Domingo: '2026-11-15' }) })
    );
    google.fetchWeek.mockImplementation(async (_token, weekDates) => weekResponse(weekDates));
    await openGymOnSunday();
    await waitFor(() => expect(snapshotWeek()).toBe('2026-11-16'));
    expect(changeBanner()).toBeNull();
  });

  it('quien miraba otro día se queda en él', async () => {
    google.fetchWeek.mockImplementation(async (_token, weekDates) => weekResponse(weekDates));
    await openGymOnSunday();
    fireEvent.click(dayTab(/^Jueves/));
    await comeBackOnMonday();
    expect(dayTab(/^Jueves/).getAttribute('aria-selected')).toBe('true');
    expect(dayTab(/^Lunes, hoy/)).toBeTruthy();
  });

  it('en «Resumen», la rutina de hoy cambia al momento y sus series se guardan en el lunes (C3, C7)', async () => {
    openOnSunday('Resumen');
    expect(screen.getAllByText(/Entrenamiento \(Dom\)/).length).toBeGreaterThan(0);

    await comeBackOnMonday();

    expect(screen.queryByText(/Entrenamiento \(Dom\)/)).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: /^S1 · / })[0]);
    const logs = (JSON.parse(localStorage.getItem(APP_STATE_STORAGE_KEY)!) as AppState).gymAttendanceLogs;
    expect(logs?.find((log) => log.date === '2026-11-23')?.sets).toMatchObject([{ exerciseId: 'ex-Lunes', done: [true, false] }]);
  });

  it('en «Horario», el día señalado también cambia solo', async () => {
    google.fetchWeek.mockImplementation(async (_token, weekDates) => weekResponse(weekDates));
    openOnSunday('Horario');
    fireEvent.click(await screen.findByRole('tab', { name: /por días/i }, { timeout: 10_000 }));
    const todayCard = () => within(screen.getByText('Hoy', { selector: 'article *' }).closest('article')!);
    expect(todayCard().getByRole('heading', { name: 'Domingo' })).toBeTruthy();
    await comeBackOnMonday();
    expect(todayCard().getByRole('heading', { name: 'Lunes' })).toBeTruthy();
  });

  it('en «Universidad», lo que vencía mañana pasa a vencer hoy', async () => {
    google.fetchWeek.mockImplementation(async (_token, weekDates) => weekResponse(weekDates));
    openOnSunday('Universidad');
    expect(await screen.findByText(/Vence mañana/, {}, { timeout: 10_000 })).toBeTruthy();
    await comeBackOnMonday();
    expect(screen.getByText(/Vence hoy/)).toBeTruthy();
  });
});
