// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mayHaveStoredSession } from './storedSession';

describe('mayHaveStoredSession', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('sin nada guardado no espera ninguna sesión', () => {
    localStorage.setItem('student_os_state_v1', '{}');
    localStorage.setItem('student_os_user_session', '{"isLoggedIn":true}');
    localStorage.setItem('sb-proyecto-auth-token-code-verifier', 'x');
    expect(mayHaveStoredSession()).toBe(false);
  });

  it('con la sesión de Supabase guardada, sí', () => {
    localStorage.setItem('sb-proyecto-auth-token', '{}');
    expect(mayHaveStoredSession()).toBe(true);
  });

  it('al volver de Google con ?code=, sí', () => {
    window.history.replaceState(null, '', '/?code=abc');
    expect(mayHaveStoredSession()).toBe(true);
  });

  it('con el almacenamiento bloqueado espera a Supabase', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    expect(mayHaveStoredSession()).toBe(true);
  });
});
