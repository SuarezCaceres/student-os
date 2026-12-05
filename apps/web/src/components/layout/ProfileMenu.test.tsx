// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProfileMenu, type ProfileMenuProps } from './ProfileMenu';

afterEach(() => cleanup());

const session = { name: 'Ana Pérez', email: 'ana@example.com', provider: 'google' as const };

const makeProps = (over: Partial<ProfileMenuProps> = {}): ProfileMenuProps => ({
  isDark: false,
  toggleTheme: vi.fn(),
  onResetData: vi.fn(),
  onNavigateLanding: vi.fn(),
  onOpenLearning: vi.fn(),
  onLogout: vi.fn(),
  currentAcademicWeek: 7,
  isFreeWeek: false,
  hasReflectionThisWeek: false,
  userSession: session,
  ...over,
});

const trigger = () => screen.getByRole('button', { name: 'Menú de perfil' });
const menu = () => screen.getByRole('group', { name: 'Opciones de cuenta' });

describe('ProfileMenu (spec 013, C5 y C6)', () => {
  it('empieza cerrado y el avatar lo abre con nombre, correo y todas las opciones', () => {
    render(<ProfileMenu {...makeProps()} />);
    expect(screen.queryByRole('group', { name: 'Opciones de cuenta' })).toBeNull();
    expect(trigger().getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(trigger());
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    const m = within(menu());
    expect(m.getByText('Ana Pérez')).toBeTruthy();
    expect(m.getByText('ana@example.com')).toBeTruthy();
    for (const name of [/Semana 7/, 'Cambiar a modo oscuro', 'Restaurar datos de ejemplo', 'Portal de StudentOS', 'Cerrar sesión']) {
      expect(m.getByRole('button', { name })).toBeTruthy();
    }
  });

  it('Escape lo cierra y devuelve el foco al avatar', () => {
    render(<ProfileMenu {...makeProps()} />);
    fireEvent.click(trigger());
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('group', { name: 'Opciones de cuenta' })).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it('pulsar fuera lo cierra', () => {
    render(
      <>
        <p>Contenido</p>
        <ProfileMenu {...makeProps()} />
      </>,
    );
    fireEvent.click(trigger());
    fireEvent.pointerDown(screen.getByText('Contenido'));
    expect(screen.queryByRole('group', { name: 'Opciones de cuenta' })).toBeNull();
  });

  it('pulsar dentro del menú no lo cierra', () => {
    render(<ProfileMenu {...makeProps()} />);
    fireEvent.click(trigger());
    fireEvent.pointerDown(screen.getByText('Ana Pérez'));
    expect(menu()).toBeTruthy();
  });

  it('Cerrar sesión llama una vez a onLogout y cierra el menú', () => {
    const props = makeProps();
    render(<ProfileMenu {...props} />);
    fireEvent.click(trigger());
    fireEvent.click(within(menu()).getByRole('button', { name: 'Cerrar sesión' }));
    expect(props.onLogout).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('group', { name: 'Opciones de cuenta' })).toBeNull();
  });

  it('cambiar el tema llama a toggleTheme y deja el menú abierto', () => {
    const props = makeProps();
    render(<ProfileMenu {...props} />);
    fireEvent.click(trigger());
    fireEvent.click(within(menu()).getByRole('button', { name: 'Cambiar a modo oscuro' }));
    expect(props.toggleTheme).toHaveBeenCalledTimes(1);
    expect(menu()).toBeTruthy();
  });

  it('restaurar datos pide confirmación y solo restaura si se acepta', () => {
    const props = makeProps();
    const confirm = vi.spyOn(window, 'confirm');
    render(<ProfileMenu {...props} />);

    confirm.mockReturnValueOnce(false);
    fireEvent.click(trigger());
    fireEvent.click(within(menu()).getByRole('button', { name: 'Restaurar datos de ejemplo' }));
    expect(props.onResetData).not.toHaveBeenCalled();

    confirm.mockReturnValueOnce(true);
    fireEvent.click(trigger());
    fireEvent.click(within(menu()).getByRole('button', { name: 'Restaurar datos de ejemplo' }));
    expect(props.onResetData).toHaveBeenCalledTimes(1);
  });

  it('la semana lleva al aprendizaje y el portal a la landing', () => {
    const props = makeProps({ isFreeWeek: true });
    render(<ProfileMenu {...props} />);
    fireEvent.click(trigger());
    expect(within(menu()).getByText('Libre')).toBeTruthy();
    fireEvent.click(within(menu()).getByRole('button', { name: /Semana 7/ }));
    expect(props.onOpenLearning).toHaveBeenCalledTimes(1);

    fireEvent.click(trigger());
    fireEvent.click(within(menu()).getByRole('button', { name: 'Portal de StudentOS' }));
    expect(props.onNavigateLanding).toHaveBeenCalledTimes(1);
  });

  it('sin sesión ni onLogout no muestra datos de cuenta ni «Cerrar sesión»', () => {
    render(<ProfileMenu {...makeProps({ userSession: null, onLogout: undefined })} />);
    fireEvent.click(trigger());
    expect(within(menu()).queryByText('ana@example.com')).toBeNull();
    expect(within(menu()).queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
    // Sin avatar usa la inicial del nombre por defecto.
    expect(trigger().textContent).toBe('T');
  });

  it('un cambio de alto sin cambio de ancho (barra de direcciones del móvil) no lo cierra', () => {
    render(<ProfileMenu {...makeProps()} />);
    fireEvent.click(trigger());
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(menu()).toBeTruthy();
  });

  it('cambiar el ancho de la ventana cierra el menú', () => {
    render(<ProfileMenu {...makeProps()} />);
    fireEvent.click(trigger());
    act(() => {
      window.innerWidth += 100;
      window.dispatchEvent(new Event('resize'));
    });
    expect(screen.queryByRole('group', { name: 'Opciones de cuenta' })).toBeNull();
  });

  it('Tab desde el último elemento y Shift+Tab desde el primero cierran el menú y devuelven el foco al avatar', () => {
    render(<ProfileMenu {...makeProps()} />);
    fireEvent.click(trigger());
    const buttons = within(menu()).getAllByRole('button');

    act(() => buttons[buttons.length - 1].focus());
    fireEvent.keyDown(buttons[buttons.length - 1], { key: 'Tab' });
    expect(screen.queryByRole('group', { name: 'Opciones de cuenta' })).toBeNull();
    expect(document.activeElement).toBe(trigger());

    fireEvent.click(trigger());
    const again = within(menu()).getAllByRole('button');
    act(() => again[0].focus());
    fireEvent.keyDown(again[0], { key: 'Tab', shiftKey: true });
    expect(screen.queryByRole('group', { name: 'Opciones de cuenta' })).toBeNull();
  });

  it('Tab entre elementos intermedios no cierra el menú', () => {
    render(<ProfileMenu {...makeProps()} />);
    fireEvent.click(trigger());
    const buttons = within(menu()).getAllByRole('button');
    act(() => buttons[1].focus());
    fireEvent.keyDown(buttons[1], { key: 'Tab' });
    expect(menu()).toBeTruthy();
  });

  it('el avatar no declara aria-haspopup (el contenido no es un role=menu)', () => {
    render(<ProfileMenu {...makeProps()} />);
    expect(trigger().hasAttribute('aria-haspopup')).toBe(false);
  });
});
