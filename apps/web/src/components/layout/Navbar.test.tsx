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
    // Una vez en la barra de escritorio y otra en la inferior de movil.
    expect(screen.getAllByText('Gym').length).toBeGreaterThanOrEqual(2);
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

describe('Navbar: barra inferior flotante (spec 013, C2 y C3)', () => {
  const mobileNav = () => screen.getByRole('navigation', { name: 'Navegación móvil' });

  it('con el gym activo hay 6 pestañas y con el gym desactivado hay 5', () => {
    const { rerender } = render(<Navbar {...baseProps} />);
    expect(within(mobileNav()).getAllByRole('button')).toHaveLength(6);
    rerender(<Navbar {...baseProps} gymEnabled={false} />);
    expect(within(mobileNav()).getAllByRole('button')).toHaveLength(5);
    expect(within(mobileNav()).queryByText('Gym')).toBeNull();
  });

  it('solo la pestaña activa lleva aria-current y usa el material de cristal', () => {
    render(<Navbar {...baseProps} activeTab="kanban" />);
    const current = within(mobileNav()).getAllByRole('button').filter((b) => b.getAttribute('aria-current') === 'page');
    expect(current).toHaveLength(1);
    expect(current[0].textContent).toBe('Kanban');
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
