// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Priority } from '../../types';
import { PRIORITY_OPTIONS } from '../../utils/kanbanOptions';
import { KanbanFieldSelect } from './KanbanFieldSelect';

afterEach(() => cleanup());

function setup(value: Priority = 'media') {
  const onChange = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <KanbanFieldSelect label="Prioridad" value={value} options={PRIORITY_OPTIONS} onChange={onChange} onOpenChange={onOpenChange} />,
  );
  const trigger = screen.getByRole('button', { name: /^Prioridad:/ });
  return { trigger, onChange, onOpenChange };
}
const list = () => screen.getByRole('listbox', { name: 'Prioridad' });

describe('KanbanFieldSelect (spec 016, C5)', () => {
  it('el botón dice el valor actual y anuncia que abre una lista', () => {
    const { trigger } = setup('alta');
    expect(trigger.getAttribute('aria-label')).toBe('Prioridad: Alta');
    expect(trigger.getAttribute('aria-haspopup')).toBe('listbox');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('al abrir muestra las cuatro prioridades, marca la actual y enfoca la lista', () => {
    const { trigger } = setup('media');
    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const options = screen.getAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual(['Urgente', 'Alta', 'Media', 'Baja']);
    expect(options.map((o) => o.getAttribute('aria-selected'))).toEqual(['false', 'false', 'true', 'false']);
    expect(document.activeElement).toBe(list());
    expect(list().getAttribute('aria-activedescendant')).toBe(options[2].id);
  });

  it('las flechas, Inicio y Fin recorren la lista sin salirse de ella', () => {
    const { trigger } = setup('media');
    fireEvent.click(trigger);
    const activeText = () => document.getElementById(list().getAttribute('aria-activedescendant') ?? '')?.textContent;
    fireEvent.keyDown(list(), { key: 'ArrowDown' });
    expect(activeText()).toBe('Baja');
    fireEvent.keyDown(list(), { key: 'ArrowDown' });
    expect(activeText()).toBe('Baja');
    fireEvent.keyDown(list(), { key: 'Home' });
    expect(activeText()).toBe('Urgente');
    fireEvent.keyDown(list(), { key: 'ArrowUp' });
    expect(activeText()).toBe('Urgente');
    fireEvent.keyDown(list(), { key: 'End' });
    expect(activeText()).toBe('Baja');
  });

  it('Enter elige la opción activa, cierra y devuelve el foco al botón', () => {
    const { trigger, onChange } = setup('media');
    fireEvent.click(trigger);
    fireEvent.keyDown(list(), { key: 'Home' });
    fireEvent.keyDown(list(), { key: 'Enter' });
    expect(onChange).toHaveBeenCalledExactlyOnceWith('urgente');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('Espacio también elige, y un clic en una opción elige esa', () => {
    const { trigger, onChange } = setup('media');
    fireEvent.click(trigger);
    fireEvent.keyDown(list(), { key: 'ArrowDown' });
    fireEvent.keyDown(list(), { key: ' ' });
    expect(onChange).toHaveBeenLastCalledWith('baja');
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('option', { name: 'Alta' }));
    expect(onChange).toHaveBeenLastCalledWith('alta');
  });

  it('elegir el valor actual no llama a onChange', () => {
    const { trigger, onChange } = setup('media');
    fireEvent.click(trigger);
    fireEvent.keyDown(list(), { key: 'Enter' });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('↓ en el botón cerrado abre la lista', () => {
    const { trigger } = setup();
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    expect(screen.getByRole('listbox')).toBeTruthy();
  });

  it('Escape cierra sin elegir y devuelve el foco; pulsar fuera cierra sin elegir', () => {
    const { trigger, onChange } = setup();
    fireEvent.click(trigger);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    fireEvent.click(trigger);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('avisa de que se abrió y de que se cerró', () => {
    const { trigger, onOpenChange } = setup();
    fireEvent.click(trigger);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    fireEvent.click(trigger);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('el botón y las opciones miden al menos 44 px (clases de altura mínima)', () => {
    const { trigger } = setup();
    expect(trigger.className).toContain('min-h-[44px]');
    fireEvent.click(trigger);
    for (const option of screen.getAllByRole('option')) expect(option.className).toContain('min-h-[44px]');
  });
});
