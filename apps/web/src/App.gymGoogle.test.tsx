// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { emptyAppState } from './data/emptyState';
import { APP_STATE_STORAGE_KEY } from './hooks/useSyncedAppState';
import { google, seen } from './services/__tests__/fakeGoogle';
import { buildWeeklyRecurrenceRule, upsertGoogleGymEvent } from './services/googleCalendar';
import { syncStore } from './sync/syncStore';
import { OFF_STATUS } from './sync/types';
import type { AppState, DayOfWeek } from './types';

/** «Sincronizar Gym con Google» después de mover una sesión, con el calendario en memoria (spec 027, C12). */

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
vi.mock('./services/googleCloud', async (orig) => ({
  ...(await orig<typeof import('./services/googleCloud')>()),
  googleCloudFetch: (await import('./services/__tests__/fakeGoogle')).fakeGoogleFetch,
}));
vi.mock('./services/googleCalendar', async (orig) => ({
  ...(await orig<typeof import('./services/googleCalendar')>()),
  refreshGoogleCloudConnection: async () => null,
  getStoredGoogleMeta: () => ({ connected: true }),
  getStoredAccessToken: () => 'marcador',
  trySilentGoogleReconnect: async () => 'marcador',
}));

// Hoy es miércoles 18 de noviembre de 2026, y el lunes no se entrenó.
const DAYS: DayOfWeek[] = ['Lunes', 'Miércoles', 'Viernes'];
const FIRST_DATES = ['2026-11-02', '2026-11-04', '2026-11-06'];
const seed = (): AppState => ({
  ...emptyAppState,
  gymProfile: {
    gymType: 'smart_fit', trainingDaysCount: 3, selectedDays: DAYS, goal: 'fuerza', experience: 'intermedio',
    heightCm: 175, weightKg: 70, bmi: 22.9, bmiCategory: 'normal', configuredAt: '2026-01-01', defaultSessionMinutes: 60,
    habitualSlots: DAYS.map((day) => ({ day, startTime: '18:00', endTime: '19:00' })),
  },
  gymRoutines: DAYS.map((day) => ({
    id: `gym-${day}`, name: day, dayOfWeek: day, tag: 'Fuerza',
    exercises: [{ id: `ex-${day}`, name: `Press ${day}`, sets: 2, reps: '8', weightKg: 50, completedSets: [false, false] }],
  })),
  gymAttendanceLogs: [
    { id: 'att-2026-11-16', date: '2026-11-16', dayOfWeek: 'Lunes', routineId: 'gym-Lunes', routineName: 'Lunes', status: 'missed', missReason: 'cansancio_sueno', sets: [] },
  ],
});
const saved = (): AppState => JSON.parse(localStorage.getItem(APP_STATE_STORAGE_KEY)!);
const NORMAL_WEEK = ['2026-11-23 18:00 Gym: Lunes', '2026-11-25 18:00 Gym: Miércoles', '2026-11-27 18:00 Gym: Viernes'];

const openGym = async () => {
  localStorage.setItem(APP_STATE_STORAGE_KEY, JSON.stringify(seed()));
  render(<App />);
  act(() => syncStore.publish({ ...OFF_STATUS, phase: 'idle', lastSyncAt: Date.now() }));
  fireEvent.click(within(await screen.findByRole('tablist', { name: 'Vistas principales' })).getByRole('tab', { name: /^Gym/ }));
  await screen.findByRole('tablist', { name: 'Seleccionar día de entrenamiento' }, { timeout: 10_000 });
};
const moveMondayToThursday = async () => {
  fireEvent.click(screen.getByRole('tab', { name: /^Lunes/ }));
  fireEvent.click(screen.getByRole('button', { name: /Reprogramar/ }));
  fireEvent.click(screen.getByRole('radio', { name: /^Jueves.*Día libre/ }));
  fireEvent.click(screen.getByRole('button', { name: /^Reprogramar rutina/ }));
  await waitFor(() => expect(saved().gymProfile?.scheduleOverrides?.[0]?.google?.synced).toBe(true), { timeout: 5_000 });
};
const syncGym = async () => {
  const button = () => screen.getByRole<HTMLButtonElement>('button', { name: /Sincronizar Gym con Google/ });
  await waitFor(() => expect(button().disabled).toBe(false));
  fireEvent.click(button());
  // Al terminar, la app deja en Google todas las sesiones y se queda sin bloques propios.
  await waitFor(() => expect(seen('2026-11-25', '2026-11-25')).toHaveLength(1));
  await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 200))));
};

beforeEach(() => {
  localStorage.clear();
  google.reset();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 10, 18, 8) });
  // `getLocalIsoDate` prefiere `Temporal`, que las fechas simuladas no cubren.
  vi.stubGlobal('Temporal', undefined);
});
afterEach(() => {
  cleanup();
  syncStore.disable();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('sincronizar tras mover la sesión de un día pasado', { timeout: 30_000 }, () => {
  it('no crea otra serie del día movido: las semanas siguientes siguen igual', async () => {
    for (const [i, day] of DAYS.entries()) {
      await upsertGoogleGymEvent('marcador', {
        title: `Gym: ${day}`, dateIso: FIRST_DATES[i], startTime: '18:00', endTime: '19:00', studentOsCategory: 'gym',
        recurrence: buildWeeklyRecurrenceRule([day]),
      });
    }
    await openGym();
    await moveMondayToThursday();
    await syncGym();
    expect(seen('2026-11-23', '2026-11-29')).toEqual(NORMAL_WEEK);
    expect(seen('2026-11-16', '2026-11-16')).toEqual([]);
  });

  it('si el gym aún no estaba en Google, la serie del día movido empieza la semana siguiente', async () => {
    await openGym();
    await moveMondayToThursday();
    await syncGym();
    expect(seen('2026-11-16', '2026-11-16')).toEqual([]);
    expect(seen('2026-11-23', '2026-11-29').map((line) => line.slice(0, 10))).toEqual(['2026-11-23', '2026-11-25', '2026-11-27']);
  });
});
