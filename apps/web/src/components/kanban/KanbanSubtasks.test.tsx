// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { KanbanChecklistItem } from '../../types';
import { KanbanSubtasks } from './KanbanSubtasks';

afterEach(() => cleanup());

const list: KanbanChecklistItem[] = [
  { id: 's1', text: 'Tokens de diseño', done: false },
  { id: 's2', text: 'Sistema de color', done: true },
  { id: 's3', text: 'Sistema tipográfico', done: true },
  { id: 's4', text: 'Documentación', done: true },
];

describe('KanbanSubtasks (spec 016, C7)', () => {
  it('con subtareas muestra la píldora «3 de 4» y el 75 %, y las subtareas plegadas', () => {
    render(<KanbanSubtasks checklist={list} onChange={vi.fn()} />);
    const pill = screen.getByRole('button', { name: 'Subtareas: 3 de 4, 75%' });
    expect(pill.textContent).toContain('3 de 4');
    expect(pill.textContent).toContain('75%');
    expect(pill.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.queryByText('Agregar subtareas')).toBeNull();
  });

  it('la píldora despliega las subtareas en árbol y las vuelve a plegar', () => {
    render(<KanbanSubtasks checklist={list} onChange={vi.fn()} />);
    const pill = screen.getByRole('button', { name: /^Subtareas:/ });
    fireEvent.click(pill);
    expect(pill.getAttribute('aria-expanded')).toBe('true');
    const tree = screen.getByRole('list');
    expect(tree.className).toContain('k-tree');
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(4);
    for (const item of items) expect(item.className).toContain('k-tree-item');
    expect(screen.getAllByRole('checkbox').map((c) => (c as HTMLInputElement).checked)).toEqual([false, true, true, true]);
    fireEvent.click(pill);
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('la barra de la píldora refleja el porcentaje', () => {
    const { container } = render(<KanbanSubtasks checklist={list} onChange={vi.fn()} />);
    const fill = container.querySelector('[style*="width"]') as HTMLElement;
    expect(fill.style.width).toBe('75%');
  });

  it('marcar una subtarea la cambia y no toca las demás', () => {
    const onChange = vi.fn();
    render(<KanbanSubtasks checklist={list} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /^Subtareas:/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Tokens de diseño' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith(list.map((s) => (s.id === 's1' ? { ...s, done: true } : s)));
  });

  it('eliminar una subtarea la quita de la lista', () => {
    const onChange = vi.fn();
    render(<KanbanSubtasks checklist={list} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /^Subtareas:/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar subtarea: Documentación' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith(list.slice(0, 3));
  });

  it('añadir una subtarea la suma al final, sin vacíos', () => {
    const onChange = vi.fn();
    render(<KanbanSubtasks checklist={list} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /^Subtareas:/ }));
    expect((screen.getByRole('button', { name: 'Sumar subtarea' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByRole('textbox', { name: 'Nueva subtarea' }), { target: { value: '  Revisar  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sumar subtarea' }));
    const next = onChange.mock.calls[0][0] as KanbanChecklistItem[];
    expect(next).toHaveLength(5);
    expect(next[4]).toMatchObject({ text: 'Revisar', done: false });
  });

  it('sin subtareas no hay píldora y se conserva «Agregar subtareas»', () => {
    const onChange = vi.fn();
    render(<KanbanSubtasks checklist={[]} onChange={onChange} />);
    expect(screen.queryByRole('button', { name: /^Subtareas:/ })).toBeNull();
    expect(screen.queryByText(/ de /)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Agregar subtareas' }));
    expect(screen.getByRole('button', { name: 'Ocultar subtareas' })).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
    fireEvent.change(screen.getByRole('textbox', { name: 'Nueva subtarea' }), { target: { value: 'Primera' } });
    fireEvent.submit(screen.getByRole('textbox', { name: 'Nueva subtarea' }).closest('form') as HTMLFormElement);
    expect(onChange.mock.calls[0][0]).toMatchObject([{ text: 'Primera', done: false }]);
  });

  it('con todo hecho la píldora marca 100 %', () => {
    render(<KanbanSubtasks checklist={list.map((s) => ({ ...s, done: true }))} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Subtareas: 4 de 4, 100%' })).toBeTruthy();
  });
});
