// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { LandingPage } from './LandingPage';
import { LANDING_THEME_CLASS } from './landingTheme';
import { belowFold } from './useBelowFold';
import { stubIntersectionObserver, stubMatchMedia } from './test/landingTestUtils';

// Lo de debajo del Hero llega en otro archivo (`useBelowFold.test.tsx`): aquí ya está descargado.
beforeAll(() => belowFold.load());
beforeEach(() => {
  stubMatchMedia();
  stubIntersectionObserver();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove(LANDING_THEME_CLASS, 'dark');
  document.body.style.overflow = '';
});

describe('LandingPage (spec 022)', () => {
  it('C1 y C16: activa la paleta de la landing en <html> mientras se ve y la quita al entrar a la app', () => {
    document.documentElement.classList.remove('dark'); // la app en tema claro no cambia la landing
    const { unmount } = render(<LandingPage />);
    expect(document.documentElement.classList.contains(LANDING_THEME_CLASS)).toBe(true);
    unmount();
    expect(document.documentElement.classList.contains(LANDING_THEME_CLASS)).toBe(false);
  });

  it('C2: cada «Continuar con Google» de la página abre el mismo modal de acceso', () => {
    const first = render(<LandingPage />);
    const count = screen.getAllByRole('button', { name: /Continuar con Google/ }).length;
    first.unmount();
    expect(count).toBeGreaterThanOrEqual(3); // barra, Hero y pie

    for (let i = 0; i < count; i++) {
      const view = render(<LandingPage />);
      expect(screen.queryByRole('dialog')).toBeNull();
      fireEvent.click(screen.getAllByRole('button', { name: /Continuar con Google/ })[i]);
      expect(screen.getByRole('dialog')).toBeTruthy();
      view.unmount();
    }
  });

  it('C2: no ofrece demo, registro ni inicio de sesión con correo', () => {
    render(<LandingPage />);
    for (const prohibited of [/Demo/i, /Crear cuenta/i, /Iniciar sesión/i]) {
      expect(screen.queryByText(prohibited)).toBeNull();
    }
  });

  it('al entrar con un ancla (/#para-quienes) salta a esa sección aunque React pinte después', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    window.history.replaceState(null, '', '/#para-quienes');
    try {
      render(<LandingPage />);
      expect(scrollIntoView).toHaveBeenCalledTimes(1);
      expect(scrollIntoView.mock.contexts[0]).toBe(document.getElementById('para-quienes'));
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });
});
