// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KanbanCardMenu } from './KanbanCardMenu';

afterEach(() => cleanup());

function setup() {
  const onDelete = vi.fn();
  const onOpenChange = vi.fn();
  render(<KanbanCardMenu label="Acciones de la tarea: Informe" deleteLabel="Eliminar tarea: Informe" onDelete={onDelete} onOpenChange={onOpenChange} />);
  return { trigger: screen.getByRole('button', { name: 'Acciones de la tarea: Informe' }), onDelete, onOpenChange };
}

describe('KanbanCardMenu (spec 016, C9)', () => {
  it('empieza cerrado, con el botón «⋯» accesible y sin «Eliminar» suelto', () => {
    const { trigger } = setup();
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('menuitem')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Eliminar tarea: Informe' })).toBeNull();
  });

  it('al abrir enfoca «Eliminar»; elegirlo elimina y cierra', () => {
    const { trigger, onDelete } = setup();
    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const item = screen.getByRole('menuitem', { name: 'Eliminar tarea: Informe' });
    expect(item.textContent).toBe('Eliminar');
    expect(document.activeElement).toBe(item);
    fireEvent.click(item);
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('↓ en el botón cerrado abre el menú', () => {
    const { trigger } = setup();
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    expect(screen.getByRole('menu')).toBeTruthy();
  });

  it('Escape cierra sin eliminar y devuelve el foco al botón', () => {
    const { trigger, onDelete } = setup();
    fireEvent.click(trigger);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('pulsar fuera cierra sin eliminar; Tab cierra y vuelve al botón', () => {
    const { trigger, onDelete } = setup();
    fireEvent.click(trigger);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.click(trigger);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Tab' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('avisa de que se abrió y se cerró, y los objetivos miden al menos 44 px', () => {
    const { trigger, onOpenChange } = setup();
    expect(trigger.className).toContain('t-btn-icon');
    fireEvent.click(trigger);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(screen.getByRole('menuitem').className).toContain('min-h-[44px]');
    fireEvent.click(screen.getByRole('menuitem'));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });
});
