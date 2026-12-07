// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { KanbanItem } from '../../types';
import { KanbanBoard } from './KanbanBoard';

vi.mock('../../utils/confetti', () => ({ triggerConfetti: vi.fn() }));
beforeEach(() => window.localStorage.clear());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const base: KanbanItem = { id: 'a', title: 'Informe', status: 'todo', category: 'personal', priority: 'media', createdAt: '2026-11-01' };

function Harness({ start = [base], spy }: { start?: KanbanItem[]; spy?: (id: string, s: string) => void }) {
  const [items, setItems] = useState(start);
  return (
    <KanbanBoard
      items={items}
      onUpdateStatus={(id, status) => {
        spy?.(id, status);
        setItems((all) => all.map((i) => (i.id === id ? { ...i, status } : i)));
      }}
      onDeleteItem={() => {}}
      onAddItem={(item) => setItems((all) => [...all, item])}
    />
  );
}

const view = (name: string) => screen.getByRole('tab', { name });

function swipe(dx: number, dy = 0, pointerType = 'touch') {
  const el = screen.getByTestId('kanban-swipeable');
  el.getBoundingClientRect = () => ({ width: 300 }) as DOMRect;
  const at = (x: number, y: number) => ({ pointerId: 1, pointerType, button: 0, clientX: x, clientY: y });
  const send = (type: string, x: number, y: number) => {
    const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 });
    Object.assign(event, { pointerId: at(x, y).pointerId, pointerType });
    act(() => {
      el.querySelector('h3')!.dispatchEvent(event);
    });
  };
  send('pointerdown', 0, 0);
  send('pointermove', dx, dy);
  return { release: () => send('pointerup', dx, dy) };
}

describe('KanbanBoard · vistas (spec 021)', () => {
  it('C1 y C2: ofrece tres vistas, conserva las tareas al cambiar y recuerda la elegida', () => {
    render(<Harness />);
    expect(view('Por estado').getAttribute('aria-selected')).toBe('true');
    fireEvent.click(view('Compacta'));
    expect(screen.getByText('Informe')).toBeTruthy();
    cleanup();
    render(<Harness />);
    expect(view('Compacta').getAttribute('aria-selected')).toBe('true');
  });

  it('C11: en «Lista» las secciones se pliegan y despliegan con su contador', () => {
    render(<Harness />);
    fireEvent.click(view('Lista'));
    const header = screen.getByRole('button', { name: /^Por hacer\s*1$/ });
    fireEvent.click(header);
    expect(header.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Informe')).toBeNull();
    fireEvent.click(header);
    expect(screen.getByText('Informe')).toBeTruthy();
  });

  it('C12: el botón «Añadir tarea» crea en su estado y, vacío, lleva el foco al campo', () => {
    render(<Harness start={[]} />);
    const input = screen.getByLabelText('Agregar tarea en En progreso');
    const button = screen.getByRole('button', { name: 'Guardar tarea en En progreso' });
    fireEvent.click(button);
    expect(document.activeElement).toBe(input);
    fireEvent.change(input, { target: { value: 'Nueva' } });
    fireEvent.click(button);
    const column = screen.getByRole('heading', { name: 'En progreso' }).closest('.snap-start') as HTMLElement;
    expect(within(column).getByText('Nueva')).toBeTruthy();
  });
});

describe('KanbanBoard · gesto y deshacer (spec 021)', () => {
  it('C5 y C8: deslizar a la derecha muestra el destino y avanza un estado', () => {
    const spy = vi.fn();
    render(<Harness spy={spy} />);
    const gesture = swipe(200);
    expect(screen.getByTestId('swipe-target').textContent).toBe('En progreso');
    gesture.release();
    expect(spy).toHaveBeenCalledExactlyOnceWith('a', 'in_progress');
    expect(screen.getByText('Informe: En progreso').getAttribute('role')).toBe('status');
  });

  it('C6: a la izquierda retrocede; en los extremos no hace nada', () => {
    const spy = vi.fn();
    render(<Harness spy={spy} start={[{ ...base, status: 'in_progress' }]} />);
    swipe(-200).release();
    expect(spy).toHaveBeenLastCalledWith('a', 'todo');
    swipe(-200).release();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('C7 y C9: no cambia sin llegar al umbral, en vertical ni con el ratón', () => {
    const spy = vi.fn();
    render(<Harness spy={spy} />);
    swipe(50).release();
    swipe(100, 300).release();
    swipe(200, 0, 'mouse').release();
    expect(spy).not.toHaveBeenCalled();
  });

  it('C16: completar ofrece «Deshacer», que devuelve el estado anterior', () => {
    const spy = vi.fn();
    render(<Harness spy={spy} start={[{ ...base, status: 'in_progress' }]} />);
    swipe(200).release();
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(spy).toHaveBeenLastCalledWith('a', 'in_progress');
    expect(screen.queryByRole('button', { name: 'Deshacer' })).toBeNull();
  });

  it('C16: «Deshacer» desaparece a los 5 s', () => {
    vi.useFakeTimers();
    render(<Harness start={[{ ...base, status: 'in_progress' }]} />);
    swipe(200).release();
    act(() => void vi.advanceTimersByTime(4900));
    expect(screen.queryByRole('button', { name: 'Deshacer' })).not.toBeNull();
    act(() => void vi.advanceTimersByTime(200));
    expect(screen.queryByRole('button', { name: 'Deshacer' })).toBeNull();
  });
});
