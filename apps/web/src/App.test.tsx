// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { emptyAppState } from './data/emptyState';
import { APP_STATE_STORAGE_KEY } from './hooks/useSyncedAppState';
import { syncStore } from './sync/syncStore';
import { OFF_STATUS } from './sync/types';
import type { AppState, CalendarBlock, GymRoutine, UserGymProfile } from './types';

// Cuenta con la nube configurada y sesión iniciada, sin red: sin cliente de API no arranca el motor de sync, y la primera
// sincronización se simula publicando en `syncStore`, que es lo que hace el motor al terminar.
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
// `App` pinta la landing hasta adoptar la sesión: un fotograma que aquí no interesa.
vi.mock('./components/landing/LandingPage', () => ({ LandingPage: () => null }));
// jsdom no tiene canvas.
vi.mock('./utils/confetti', () => ({ triggerConfetti: () => {} }));
vi.mock('./services/googleCalendar', async (orig) => ({
  ...(await orig<typeof import('./services/googleCalendar')>()),
  refreshGoogleCloudConnection: async () => null,
}));

const tab = (name: string) => within(screen.getByRole('tablist', { name: 'Vistas principales' })).getByRole('tab', { name });
const selectedTab = () =>
  within(screen.getByRole('tablist', { name: 'Vistas principales' })).getByRole('tab', { selected: true }).textContent;
const finishFirstSync = () => act(() => syncStore.publish({ ...OFF_STATUS, phase: 'idle', lastSyncAt: Date.now() }));
const savedState = (): AppState => JSON.parse(localStorage.getItem(APP_STATE_STORAGE_KEY) ?? 'null');

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  syncStore.disable();
});

describe('App: pestaña inicial (spec 015, C12)', () => {
  it('si nadie navega, al terminar la primera sincronización abre «Quehaceres»', async () => {
    render(<App />);
    expect(selectedTab()).toBe('Resumen');
    finishFirstSync();
    await waitFor(() => expect(selectedTab()).toBe('Quehaceres'));
  });

  it('elegir una pestaña a mano antes de que carguen los quehaceres evita el salto automático', async () => {
    render(<App />);
    fireEvent.click(tab('Kanban'));
    finishFirstSync();
    // Los quehaceres ya se sembraron (hay pendientes): la decisión se tomó y no movió la pestaña.
    await waitFor(() => expect(savedState()?.chores?.length).toBeGreaterThan(0));
    expect(selectedTab()).toBe('Kanban');
  });
});

describe('App: pestañas bajo demanda', () => {
  it('la pestaña elegida se descarga y se pinta', async () => {
    render(<App />);
    fireEvent.click(tab('Aprendizaje'));
    expect(await screen.findByRole('heading', { name: /Aprendizaje/ }, { timeout: 5_000 })).toBeTruthy();
  });

  it('si el gym se desactiva desde otro dispositivo estando en su pestaña, vuelve a «Resumen»', async () => {
    const state: AppState = { ...emptyAppState, gymDisabled: false };
    localStorage.setItem(APP_STATE_STORAGE_KEY, JSON.stringify(state));
    render(<App />);
    fireEvent.click(tab('Gym'));
    expect(selectedTab()).toBe('Gym');

    const newValue = JSON.stringify({ ...state, gymDisabled: true });
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: APP_STATE_STORAGE_KEY, newValue })));
    expect(selectedTab()).toBe('Resumen');
    expect(screen.queryByRole('tab', { name: 'Gym' })).toBeNull();
  });
});

describe('App: respaldo JSON', () => {
  const routine: GymRoutine = {
    id: 'gym-lunes', name: 'Pecho', dayOfWeek: 'Lunes', tag: 'Fuerza',
    exercises: [{ id: 'press', name: 'Press', sets: 2, reps: '8', weightKg: 50, completedSets: [false, false] }],
  };
  const gymBlock: CalendarBlock = {
    id: 'bloque-gym', day: 'Lunes', startTime: '18:00', endTime: '19:00', title: 'Gym', category: 'gym',
  };
  // Horario temporal vigente sea cual sea el día en que corra la prueba: descanso todos los días.
  const gymProfile: UserGymProfile = {
    gymType: 'casa', trainingDaysCount: 1, selectedDays: ['Lunes'], goal: 'salud', experience: 'principiante',
    heightCm: 170, weightKg: 70, bmi: 24.2, bmiCategory: 'normal', configuredAt: '2026-01-01',
    scheduleOverrides: [{ id: 'descanso', scope: 'month', startDate: '2000-01-01', endDate: '2999-12-31', days: [] }],
  };

  /** Descarga el respaldo desde Resumen y devuelve su contenido. */
  const downloadBackup = async (saved: Partial<AppState>): Promise<AppState> => {
    localStorage.setItem(APP_STATE_STORAGE_KEY, JSON.stringify({ ...emptyAppState, ...saved }));
    let file: Blob | undefined;
    URL.createObjectURL = (blob) => {
      file = blob as Blob;
      return 'blob:respaldo';
    };
    URL.revokeObjectURL = () => undefined;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Respaldo JSON/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Descargar respaldo/ }));
    expect(file).toBeDefined();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(JSON.parse(String(reader.result)));
      reader.readAsText(file!);
    });
  };

  const { createObjectURL, revokeObjectURL } = URL;
  afterEach(() => {
    vi.restoreAllMocks();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
  });

  it('con un horario temporal guarda las rutinas habituales, no las que se ven esos días', async () => {
    const backup = await downloadBackup({ gymProfile, gymRoutines: [routine] });
    expect(backup.gymRoutines).toEqual([routine]);
  });

  it('con el gym desactivado conserva sus bloques de calendario, aunque no se muestren', async () => {
    const backup = await downloadBackup({ gymDisabled: true, calendarBlocks: [gymBlock] });
    expect(backup.calendarBlocks).toEqual([gymBlock]);
  });
});
