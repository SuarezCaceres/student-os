// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LandingFooter } from './LandingFooter';
import { LANDING_SECTIONS } from './sections/landingSections';
import { stubIntersectionObserver, stubMatchMedia } from './test/landingTestUtils';

// `motion` lee la preferencia de movimiento una sola vez por proceso: se controla el hook directamente.
const reduce = vi.hoisted(() => ({ value: false }));
vi.mock('motion/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('motion/react')>()),
  useReducedMotion: () => reduce.value,
}));

beforeEach(() => {
  reduce.value = false;
  stubMatchMedia();
  stubIntersectionObserver();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('LandingFooter (spec 022, C12)', () => {
  it('muestra el acceso con Google, la navegación y los enlaces legales', () => {
    const onOpenAuth = vi.fn();
    render(<LandingFooter onOpenAuth={onOpenAuth} />);
    fireEvent.click(screen.getByRole('button', { name: /Continuar con Google/ }));
    expect(onOpenAuth).toHaveBeenCalledTimes(1);

    const nav = screen.getByRole('navigation', { name: 'Secciones de la página' });
    const hrefs = [...nav.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(LANDING_SECTIONS.map((s) => s.href));

    expect(screen.getByRole('link', { name: 'Política de privacidad' }).getAttribute('href')).toBe('/legal/privacidad.html');
    expect(screen.getByRole('link', { name: 'Términos de uso' }).getAttribute('href')).toBe('/legal/terminos.html');
  });

  it('«Subir» lleva al inicio de la página', () => {
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    render(<LandingFooter onOpenAuth={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: /Subir/ }));
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
  });

  it('C7: el pie aparece al hacer scroll; con movimiento reducido se pinta sin animar (C6)', () => {
    const { container, unmount } = render(<LandingFooter onOpenAuth={() => undefined} />);
    expect(container.querySelector('footer')?.getAttribute('data-reveal')).toBe('motion');
    unmount();

    reduce.value = true;
    const reduced = render(<LandingFooter onOpenAuth={() => undefined} />);
    const footer = reduced.container.querySelector('footer')!;
    expect(footer.getAttribute('data-reveal')).toBe('static');
    expect(footer.style.opacity).toBe('');
  });
});
