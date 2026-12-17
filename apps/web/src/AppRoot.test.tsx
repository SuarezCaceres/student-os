// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ status: 'signedOut', appLoads: 0, failLoad: false }));

vi.mock('./components/auth/useAuthState', () => ({
  useAuthState: () => ({ status: h.status, isSignedIn: h.status === 'signedIn' }),
}));
vi.mock('./components/landing/LandingPage', () => ({ LandingPage: () => <p>landing</p> }));
async function renderRoot(status: string) {
  h.status = status;
  const { AppRoot } = await import('./AppRoot');
  const view = render(<AppRoot />);
  return (next: string) => {
    h.status = next;
    view.rerender(<AppRoot />);
  };
}

describe('AppRoot', () => {
  beforeEach(() => {
    vi.resetModules();
    h.appLoads = 0;
    h.failLoad = false;
    // `doMock` en cada caso: `resetModules` no olvida lo que devolvió un `vi.mock` anterior.
    vi.doMock('./App', () => {
      h.appLoads += 1;
      if (h.failLoad) throw new Error('sin red');
      return { default: () => <p>app</p> };
    });
  });
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it.each(['signedOut', 'disabled', 'loading'])('sin sesión guardada (%s) pinta la landing y no descarga la app', async (status) => {
    await renderRoot(status);
    expect(screen.getByText('landing')).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(h.appLoads).toBe(0);
  });

  it('con una sesión guardada no muestra la landing mientras se restaura y adelanta la descarga', async () => {
    localStorage.setItem('sb-proyecto-auth-token', '{}');
    const update = await renderRoot('loading');
    expect(screen.queryByText('landing')).toBeNull();
    await vi.waitFor(() => expect(h.appLoads).toBe(1));
    update('signedIn');
    expect(await screen.findByText('app')).toBeTruthy();
  });

  it('si la sesión guardada ya no vale, muestra la landing', async () => {
    localStorage.setItem('sb-proyecto-auth-token', '{}');
    const update = await renderRoot('loading');
    update('signedOut');
    expect(screen.getByText('landing')).toBeTruthy();
  });

  it('al cerrar sesión la app sigue montada: termina ella el cierre', async () => {
    const update = await renderRoot('signedIn');
    expect(await screen.findByText('app')).toBeTruthy();
    update('signedOut');
    expect(screen.getByText('app')).toBeTruthy();
    expect(screen.queryByText('landing')).toBeNull();
  });

  it('si la app no se puede descargar, lo explica y ofrece reintentar', async () => {
    h.failLoad = true;
    await renderRoot('signedIn');
    expect((await screen.findByRole('alert')).textContent).toContain('No se pudo abrir StudentOS');
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
  });

  it('borra los restos del prototipo aunque no haya sesión', async () => {
    localStorage.setItem('student_os_user_session', '{"isLoggedIn":true}');
    await renderRoot('signedOut');
    expect(localStorage.getItem('student_os_user_session')).toBeNull();
  });
});
