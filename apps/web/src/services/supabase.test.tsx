// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ session: null as null | { user: { id: string } }, created: 0, failDownloads: 0, signIns: 0 }));

/** Supabase falso: `createClient` solo se llega a pedir cuando la app descarga la librería. */
vi.mock('@supabase/supabase-js', () => ({
  get createClient() {
    if (h.failDownloads > 0) {
      h.failDownloads -= 1;
      throw new Error('Failed to fetch dynamically imported module');
    }
    return () => {
      h.created += 1;
      return {
        auth: {
          onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
          getSession: async () => ({ data: { session: h.session } }),
          signInWithOAuth: async () => {
            h.signIns += 1;
            return { error: null };
          },
        },
      };
    };
  },
}));

import { __resetSupabaseForTests, getSupabase, signInWithGoogle, useSupabaseSession } from './supabase';

const SESSION_KEY = 'sb-proyecto-auth-token';
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
const storageEvent = (key: string, newValue: string | null) =>
  act(() => void window.dispatchEvent(new StorageEvent('storage', { key, newValue })));

describe('useSupabaseSession: Supabase solo se descarga cuando hace falta', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://proyecto.example');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'clave-publica');
    Object.assign(h, { session: null, created: 0, failDownloads: 0, signIns: 0 });
    localStorage.clear();
    __resetSupabaseForTests();
  });
  afterEach(() => {
    cleanup();
    __resetSupabaseForTests();
    vi.unstubAllEnvs();
    window.history.replaceState(null, '', '/');
  });

  it('sin sesión guardada informa «sin sesión» desde el primer render y no crea el cliente', async () => {
    const { result } = renderHook(() => useSupabaseSession());
    expect(result.current.status).toBe('signedOut');
    await settle();
    expect(h.created).toBe(0);
  });

  it('con una sesión guardada la restaura', async () => {
    localStorage.setItem(SESSION_KEY, '{}');
    h.session = { user: { id: 'u1' } };
    const { result } = renderHook(() => useSupabaseSession());
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('signedIn'));
    expect(result.current.user?.id).toBe('u1');
  });

  it('al volver de Google (?code=) carga Supabase para que procese la URL', async () => {
    window.history.replaceState(null, '', '/?code=abc');
    const { result } = renderHook(() => useSupabaseSession());
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(h.created).toBe(1));
  });

  it('si se entra desde otra pestaña, esta también entra', async () => {
    const { result } = renderHook(() => useSupabaseSession());
    storageEvent('student_os_state_v1', '{}');
    storageEvent(`${SESSION_KEY}-code-verifier`, 'x');
    storageEvent(SESSION_KEY, null);
    await settle();
    expect(h.created).toBe(0);

    h.session = { user: { id: 'u1' } };
    storageEvent(SESSION_KEY, '{}');
    await waitFor(() => expect(result.current.status).toBe('signedIn'));
  });

  it('si la descarga falla al pulsar «Continuar con Google» lo explica y el siguiente intento funciona', async () => {
    h.failDownloads = 1;
    await expect(signInWithGoogle()).rejects.toThrow('Revisa tu conexión');
    await signInWithGoogle();
    expect(h.signIns).toBe(1);
  });

  it('el cliente se crea una sola vez aunque se pida varias', async () => {
    const [a, b] = await Promise.all([getSupabase(), getSupabase()]);
    expect(a).toBe(b);
    expect(h.created).toBe(1);
  });
});
