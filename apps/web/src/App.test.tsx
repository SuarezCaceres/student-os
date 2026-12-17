// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { emptyAppState } from './data/emptyState';
import { APP_STATE_STORAGE_KEY } from './hooks/useSyncedAppState';
import { syncStore } from './sync/syncStore';
import { OFF_STATUS } from './sync/types';
import type { AppState } from './types';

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
