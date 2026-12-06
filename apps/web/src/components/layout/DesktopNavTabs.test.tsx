// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Navbar, type NavbarProps } from './Navbar';
import { NAV_TABS } from './navTabs';
import { NAV_PANEL_WIDTH, panelOffset } from './navPanelGeometry';

afterEach(() => cleanup());

const baseProps: NavbarProps = {
  activeTab: 'overview',
  setActiveTab: () => undefined,
  isDark: false,
  toggleTheme: () => undefined,
  onOpenQuickAdd: () => undefined,
  onResetData: () => undefined,
};

const tablist = () => screen.getByRole('tablist', { name: 'Vistas principales' });

describe('pestañas de la barra superior (spec 019)', () => {
  it('C1: hay un único indicador y está dentro de la pestaña seleccionada; al cambiar de pestaña se muda', () => {
    const { rerender } = render(<Navbar {...baseProps} activeTab="kanban" />);
    const indicators = () => tablist().querySelectorAll('[data-nav-indicator]');
    expect(indicators()).toHaveLength(1);
    expect(indicators()[0].closest('[role="tab"]')?.getAttribute('aria-selected')).toBe('true');
    expect(indicators()[0].closest('[role="tab"]')?.textContent).toBe('Kanban');
    expect(indicators()[0].className).toContain('glass-indicator');

    rerender(<Navbar {...baseProps} activeTab="learning" />);
    expect(indicators()).toHaveLength(1);
    expect(indicators()[0].closest('[role="tab"]')?.textContent).toBe('Aprendizaje');
  });

  it('C8: cada pestaña tiene como descripción accesible la frase de su tarjeta', () => {
    render(<Navbar {...baseProps} />);
    for (const tab of NAV_TABS) {
      const el = within(tablist()).getByRole('tab', { name: tab.label });
      const id = el.getAttribute('aria-describedby')!;
      expect(document.getElementById(id)?.textContent).toBe(tab.description);
    }
  });

  it('bajo 1280 px las inactivas quedan solo con icono y la activa conserva su nombre (spec 015)', () => {
    render(<Navbar {...baseProps} activeTab="calendar" />);
    for (const tab of within(tablist()).getAllByRole('tab')) {
      const label = tab.querySelector('[data-nav-label]')!;
      if (tab.getAttribute('aria-selected') === 'true') expect(label.className).not.toContain('sr-only');
      else expect(label.className).toContain('max-xl:sr-only');
    }
  });

  it('C10: las alertas de gym siguen como insignia y nombre accesible; sin gym no hay pestaña ni frase', () => {
    const { rerender } = render(<Navbar {...baseProps} gymScheduleAlertCount={3} />);
    expect(within(tablist()).getByRole('tab', { name: 'Gym: 3 alertas de horario' }).textContent).toBe('Gym3');
    rerender(<Navbar {...baseProps} gymEnabled={false} />);
    expect(within(tablist()).queryByRole('tab', { name: /Gym/ })).toBeNull();
    expect(document.getElementById('nav-desc-gym')).toBeNull();
  });

  it('C9: sin un puntero con hover (jsdom, táctil) pasar o enfocar una pestaña no abre el panel, y el clic navega', () => {
    const setActiveTab = vi.fn();
    render(<Navbar {...baseProps} setActiveTab={setActiveTab} />);
    const kanban = within(tablist()).getByRole('tab', { name: 'Kanban' });
    fireEvent.pointerEnter(kanban);
    fireEvent.focus(kanban);
    fireEvent.click(kanban);
    expect(setActiveTab).toHaveBeenCalledWith('kanban');
    expect(document.querySelector('[data-nav-panel]')).toBeNull();
  });
});

describe('posición del panel bajo la pestaña (spec 019, casos límite)', () => {
  it('se centra bajo la pestaña cuando cabe', () => {
    expect(panelOffset(600, 1200, NAV_PANEL_WIDTH)).toBe(600 - NAV_PANEL_WIDTH / 2);
  });

  it('no se sale por la izquierda ni por la derecha (pestañas de los extremos)', () => {
    expect(panelOffset(20, 1200, NAV_PANEL_WIDTH)).toBe(0);
    expect(panelOffset(1190, 1200, NAV_PANEL_WIDTH)).toBe(1200 - NAV_PANEL_WIDTH);
  });

  it('si el contenedor es más estrecho que el panel, se pega a la izquierda', () => {
    expect(panelOffset(150, 300, 300)).toBe(0);
  });
});
