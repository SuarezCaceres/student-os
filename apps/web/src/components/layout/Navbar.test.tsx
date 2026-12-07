// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Navbar, type NavbarProps } from './Navbar';

afterEach(() => cleanup());

const baseProps: NavbarProps = {
  activeTab: 'overview',
  setActiveTab: () => undefined,
  isDark: false,
  toggleTheme: () => undefined,
  onOpenQuickAdd: () => undefined,
  onResetData: () => undefined,
};

describe('Navbar: pestana Gym opcional (spec 011, C3)', () => {
  it('con el gym activo muestra «Gym» en escritorio y en movil', () => {
    render(<Navbar {...baseProps} />);
    // En la barra de escritorio como pestaña y en la inferior como botón (solo icono si no está activa, spec 019).
    expect(within(screen.getByRole('tablist', { name: 'Vistas principales' })).getByRole('tab', { name: /Gym/ })).toBeTruthy();
    expect(within(screen.getByRole('navigation', { name: 'Navegación móvil' })).getByRole('button', { name: 'Gym' })).toBeTruthy();
  });

  it('con el gym desactivado no hay pestana «Gym» en ninguna barra y quedan las demas', () => {
    render(<Navbar {...baseProps} gymEnabled={false} />);
    expect(screen.queryByText('Gym')).toBeNull();
    expect(screen.queryByRole('button', { name: /Gym/ })).toBeNull();
    expect(screen.getAllByText('Kanban').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Horario').length).toBeGreaterThanOrEqual(1);
  });

  it('con el gym desactivado no muestra alertas de horario de gym aunque lleguen', () => {
    render(<Navbar {...baseProps} gymEnabled={false} gymScheduleAlertCount={3} />);
    expect(screen.queryByLabelText(/Gym:/)).toBeNull();
  });
});

describe('Navbar: barra superior de escritorio con 7 pestañas (spec 015, C1)', () => {
  const desktopTabs = () => within(screen.getByRole('tablist', { name: 'Vistas principales' })).getAllByRole('tab');

  it('con el gym activo hay 7 pestañas y «Quehaceres» es la segunda', () => {
    render(<Navbar {...baseProps} />);
    const tabs = desktopTabs();
    expect(tabs).toHaveLength(7);
    expect(tabs.map((t) => t.textContent).slice(0, 3)).toEqual(['Resumen', 'Quehaceres', 'Kanban']);
  });

  it('con el gym desactivado hay 6 pestañas y no existe «Gym»', () => {
    render(<Navbar {...baseProps} gymEnabled={false} />);
    const tabs = desktopTabs();
    expect(tabs).toHaveLength(6);
    expect(tabs.map((t) => t.textContent)).not.toContain('Gym');
    expect(tabs[1].textContent).toBe('Quehaceres');
  });

  it('«Quehaceres» queda seleccionada cuando está activa y pulsarla la activa', () => {
    const setActiveTab = vi.fn();
    render(<Navbar {...baseProps} activeTab="chores" setActiveTab={setActiveTab} />);
    const selected = desktopTabs().filter((t) => t.getAttribute('aria-selected') === 'true');
    expect(selected).toHaveLength(1);
    expect(selected[0].textContent).toBe('Quehaceres');
    fireEvent.click(desktopTabs()[0]);
    expect(setActiveTab).toHaveBeenCalledWith('overview');
  });
});

describe('Navbar: barra inferior flotante (spec 013, C2 y C3; spec 019, C3, C4 y C10)', () => {
  const mobileNav = () => screen.getByRole('navigation', { name: 'Navegación móvil' });

  it('con el gym activo hay 7 pestañas y con el gym desactivado hay 6 (spec 015, C1)', () => {
    const { rerender } = render(<Navbar {...baseProps} />);
    expect(within(mobileNav()).getAllByRole('button')).toHaveLength(7);
    rerender(<Navbar {...baseProps} gymEnabled={false} />);
    expect(within(mobileNav()).getAllByRole('button')).toHaveLength(6);
    expect(within(mobileNav()).queryByText('Gym')).toBeNull();
  });

  it('«Quehaceres» es la segunda pestaña y su nombre accesible es completo (spec 015, C1)', () => {
    render(<Navbar {...baseProps} />);
    const buttons = within(mobileNav()).getAllByRole('button');
    expect(buttons[0].getAttribute('aria-label')).toBe('Resumen');
    expect(buttons[1].getAttribute('aria-label')).toBe('Quehaceres');
    expect(within(mobileNav()).getByRole('button', { name: 'Quehaceres' })).toBe(buttons[1]);
  });

  it('«Quehaceres» lleva aria-current cuando está activa y pulsarla la activa (spec 015, C1)', () => {
    const setActiveTab = vi.fn();
    render(<Navbar {...baseProps} activeTab="chores" setActiveTab={setActiveTab} />);
    const current = within(mobileNav()).getAllByRole('button').filter((b) => b.getAttribute('aria-current') === 'page');
    expect(current).toHaveLength(1);
    expect(current[0].getAttribute('aria-label')).toBe('Quehaceres');
    fireEvent.click(within(mobileNav()).getByRole('button', { name: 'Resumen' }));
    expect(setActiveTab).toHaveBeenCalledWith('overview');
    fireEvent.click(within(mobileNav()).getByRole('button', { name: 'Quehaceres' }));
    expect(setActiveTab).toHaveBeenCalledWith('chores');
  });

  it('spec 019, C3: las inactivas son solo icono y la activa lleva su nombre (corto de 390 a 419 px, completo desde 420 px)', () => {
    render(<Navbar {...baseProps} activeTab="learning" />);
    const buttons = within(mobileNav()).getAllByRole('button');
    for (const b of buttons) {
      const active = b.getAttribute('aria-current') === 'page';
      // Ninguna inactiva tiene texto visible: el nombre lo da aria-label.
      expect(b.querySelectorAll('[data-nav-label]').length, b.getAttribute('aria-label') ?? '').toBe(active ? 2 : 0);
    }
    const active = within(mobileNav()).getByRole('button', { name: 'Aprendizaje' });
    const short = active.querySelector('[data-nav-label="short"]')!;
    const full = active.querySelector('[data-nav-label="full"]')!;
    expect(short.textContent).toBe('Aprender');
    expect(short.className).toContain('min-[390px]:inline');
    expect(short.className).toContain('min-[420px]:hidden');
    expect(full.textContent).toBe('Aprendizaje');
    expect(full.className).toContain('min-[420px]:inline');
    // Bajo 390 px ninguna etiqueta se muestra (las dos parten de hidden): la activa queda solo con el icono.
    expect(short.className.split(' ')[0]).toBe('hidden');
    expect(full.className.split(' ')[0]).toBe('hidden');
  });

  it('spec 019, C3: el nombre accesible es siempre el completo, también en la activa', () => {
    render(<Navbar {...baseProps} activeTab="university" />);
    const names = within(mobileNav()).getAllByRole('button').map((b) => b.getAttribute('aria-label'));
    expect(names).toEqual(['Resumen', 'Quehaceres', 'Kanban', 'Universidad', 'Gym', 'Horario', 'Aprendizaje']);
  });

  it('spec 019, C4: un único indicador deslizante, dentro de la pestaña activa, que se muda al cambiar de pestaña', () => {
    const { rerender } = render(<Navbar {...baseProps} activeTab="kanban" />);
    const indicators = () => mobileNav().querySelectorAll('[data-nav-indicator]');
    expect(indicators()).toHaveLength(1);
    expect(indicators()[0].closest('button')?.getAttribute('aria-label')).toBe('Kanban');
    expect(indicators()[0].className).toContain('glass-indicator');
    rerender(<Navbar {...baseProps} activeTab="calendar" />);
    expect(indicators()).toHaveLength(1);
    expect(indicators()[0].closest('button')?.getAttribute('aria-label')).toBe('Horario');
  });

  it('spec 019, C10: los puntos de aviso de gym y aprendizaje siguen en sus iconos', () => {
    render(<Navbar {...baseProps} gymScheduleAlertCount={2} hasReflectionThisWeek={false} />);
    const gym = within(mobileNav()).getByRole('button', { name: 'Gym: 2 alertas de horario' });
    expect(gym.querySelector('[aria-hidden="true"][class*="bg-[var(--warn)]"]')).not.toBeNull();
    const learning = within(mobileNav()).getByRole('button', { name: 'Aprendizaje' });
    expect(learning.querySelector('[aria-hidden="true"][class*="bg-[var(--action)]"]')).not.toBeNull();
  });

  it('solo la pestaña activa lleva aria-current y usa el material de cristal', () => {
    render(<Navbar {...baseProps} activeTab="kanban" />);
    const current = within(mobileNav()).getAllByRole('button').filter((b) => b.getAttribute('aria-current') === 'page');
    expect(current).toHaveLength(1);
    expect(current[0].getAttribute('aria-label')).toBe('Kanban');
    expect(mobileNav().firstElementChild?.className).toContain('glass');
  });

  it('pulsar una pestaña la activa', () => {
    const setActiveTab = vi.fn();
    render(<Navbar {...baseProps} setActiveTab={setActiveTab} />);
    fireEvent.click(within(mobileNav()).getByRole('button', { name: 'Horario' }));
    expect(setActiveTab).toHaveBeenCalledWith('calendar');
  });

  it('se oculta mientras hay un campo de texto con foco y vuelve al salir de él', () => {
    render(
      <>
        <input aria-label="Nota" />
        <input type="checkbox" aria-label="Casilla" />
        <Navbar {...baseProps} />
      </>,
    );
    const nav = mobileNav();
    expect(nav.hasAttribute('inert')).toBe(false);
    act(() => screen.getByLabelText('Nota').focus());
    expect(nav.hasAttribute('inert')).toBe(true);
    act(() => screen.getByLabelText('Casilla').focus());
    expect(nav.hasAttribute('inert')).toBe(false);
  });
});
