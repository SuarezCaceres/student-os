// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LandingNavbar } from './LandingNavbar';
import { LANDING_SECTIONS } from './sections/landingSections';
import { stubMatchMedia } from './test/landingTestUtils';

beforeEach(() => stubMatchMedia({ desktop: false }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const toggle = () => screen.getByRole('button', { name: /menú/ });
const menu = () => document.getElementById('landing-menu-movil');

describe('LandingNavbar (spec 022)', () => {
  it('C8: enlaza a las cinco secciones de la landing', () => {
    render(<LandingNavbar onOpenAuth={() => undefined} />);
    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(LANDING_SECTIONS.map((s) => s.href)).toEqual(['#conoce-la-app', '#problema', '#para-que-sirve', '#para-quienes', '#manifiesto']);
    for (const s of LANDING_SECTIONS) expect(hrefs).toContain(s.href);
  });

  it('C9: el botón abre el menú móvil, indica aria-expanded y Esc lo cierra devolviendo el foco', async () => {
    render(<LandingNavbar onOpenAuth={() => undefined} />);
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    expect(toggle().getAttribute('aria-controls')).toBe('landing-menu-movil');

    fireEvent.click(toggle());
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
    expect(menu()).not.toBeNull();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    await waitFor(() => expect(menu()).toBeNull());
    expect(document.activeElement).toBe(toggle());
  });

  it('C9: elegir un enlace del menú lo cierra', async () => {
    render(<LandingNavbar onOpenAuth={() => undefined} />);
    fireEvent.click(toggle());
    const link = menu()!.querySelector('a[href="#para-quienes"]')!;
    fireEvent.click(link);
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    await waitFor(() => expect(menu()).toBeNull());
  });

  it('C9: al ensanchar la ventana a 768 px o más el menú se cierra', () => {
    const original = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    render(<LandingNavbar onOpenAuth={() => undefined} />);
    fireEvent.click(toggle());
    fireEvent(window, new Event('resize'));
    expect(toggle().getAttribute('aria-expanded')).toBe('true'); // sigue estrecho: no se cierra

    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
    fireEvent(window, new Event('resize'));
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: original });
  });

  it('C2: «Continuar con Google» de la barra y del menú abren el acceso', () => {
    const onOpenAuth = vi.fn();
    render(<LandingNavbar onOpenAuth={onOpenAuth} />);
    fireEvent.click(screen.getByRole('button', { name: 'Continuar con Google' }));
    fireEvent.click(toggle());
    const inMenu = screen.getAllByRole('button', { name: 'Continuar con Google' });
    expect(inMenu).toHaveLength(2);
    fireEvent.click(inMenu[1]);
    expect(onOpenAuth).toHaveBeenCalledTimes(2);
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
  });
});
