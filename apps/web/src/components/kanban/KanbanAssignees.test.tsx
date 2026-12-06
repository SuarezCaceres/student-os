// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAX_ASSIGNEES, MAX_ASSIGNEE_LENGTH } from '../../utils/kanbanAssignees';
import { KanbanAssignees } from './KanbanAssignees';

afterEach(() => cleanup());

const input = () => screen.getByRole('textbox', { name: 'Nombre de la persona' }) as HTMLInputElement;
const type = (value: string) => fireEvent.change(input(), { target: { value } });
const submit = () => fireEvent.submit(input().closest('form') as HTMLFormElement);
const openForm = () => fireEvent.click(screen.getByRole('button', { name: /Añadir persona/ }));

describe('KanbanAssignees (spec 016, C8)', () => {
  it('sin asignados solo ofrece «Añadir persona» y no pinta lista', () => {
    render(<KanbanAssignees assignees={undefined} onChange={vi.fn()} />);
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.getByRole('button', { name: 'Añadir persona' })).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('muestra un chip por persona con su inicial y un botón para quitarla', () => {
    render(<KanbanAssignees assignees={['Chloe', 'ana']} onChange={vi.fn()} />);
    const chips = screen.getAllByRole('listitem');
    expect(chips.map((c) => c.textContent)).toEqual(['CChloe', 'Aana']);
    expect(screen.getByRole('button', { name: 'Quitar a Chloe' })).toBeTruthy();
  });

  it('añade una persona con el campo (recortada) y entrega la lista nueva', () => {
    const onChange = vi.fn();
    render(<KanbanAssignees assignees={['Chloe']} onChange={onChange} />);
    openForm();
    type('  Ana  ');
    submit();
    expect(onChange).toHaveBeenCalledExactlyOnceWith(['Chloe', 'Ana']);
    expect(input().value).toBe('');
  });

  it('no añade vacíos ni avisa por ellos', () => {
    const onChange = vi.fn();
    render(<KanbanAssignees assignees={[]} onChange={onChange} />);
    openForm();
    expect((screen.getByRole('button', { name: 'Añadir persona' }) as HTMLButtonElement).disabled).toBe(true);
    type('   ');
    submit();
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('no añade repetidos (sin distinguir mayúsculas) y lo explica', () => {
    const onChange = vi.fn();
    render(<KanbanAssignees assignees={['Chloe']} onChange={onChange} />);
    openForm();
    type('CHLOE');
    submit();
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toBe('Esa persona ya está en la lista.');
    type('Ana');
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('el campo no admite más de 30 caracteres', () => {
    render(<KanbanAssignees assignees={[]} onChange={vi.fn()} />);
    openForm();
    expect(input().maxLength).toBe(MAX_ASSIGNEE_LENGTH);
  });

  it('un nombre pegado de más de 30 caracteres se corta al guardar', () => {
    const onChange = vi.fn();
    render(<KanbanAssignees assignees={[]} onChange={onChange} />);
    openForm();
    type('x'.repeat(50));
    submit();
    expect(onChange.mock.calls[0][0]).toEqual(['x'.repeat(MAX_ASSIGNEE_LENGTH)]);
  });

  it('quitar a una persona entrega la lista sin ella; al quitar a la última, undefined', () => {
    const onChange = vi.fn();
    const { rerender } = render(<KanbanAssignees assignees={['Chloe', 'Ana']} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Quitar a Chloe' }));
    expect(onChange).toHaveBeenLastCalledWith(['Ana']);
    rerender(<KanbanAssignees assignees={['Ana']} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Quitar a Ana' }));
    expect(onChange).toHaveBeenLastCalledWith(undefined);
  });

  it('con el máximo de personas no deja añadir más y lo dice', () => {
    const ten = Array.from({ length: MAX_ASSIGNEES }, (_, i) => `Persona ${i + 1}`);
    render(<KanbanAssignees assignees={ten} onChange={vi.fn()} />);
    const button = screen.getByRole('button', { name: `Máximo ${MAX_ASSIGNEES} personas por tarea.` }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(screen.getAllByRole('listitem')).toHaveLength(MAX_ASSIGNEES);
  });

  it('Escape cierra el campo y devuelve el foco al botón', () => {
    render(<KanbanAssignees assignees={[]} onChange={vi.fn()} />);
    openForm();
    fireEvent.keyDown(input(), { key: 'Escape' });
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Añadir persona' }));
  });

  it('un nombre largo no desborda: el chip lo corta con puntos suspensivos y conserva el nombre completo', () => {
    const long = 'Nombre larguísimo sin espacios 12';
    render(<KanbanAssignees assignees={[long]} onChange={vi.fn()} />);
    const label = screen.getByTitle(long);
    expect(label.className).toContain('truncate');
    expect(screen.getByRole('listitem').className).toContain('max-w-full');
  });
});
