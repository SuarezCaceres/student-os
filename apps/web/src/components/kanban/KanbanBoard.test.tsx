// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { KanbanItem } from '../../types';
import { KanbanBoard } from './KanbanBoard';

vi.mock('../../utils/confetti', () => ({ triggerConfetti: vi.fn() }));
afterEach(() => cleanup());

const item = (id: string, extra: Partial<KanbanItem> = {}): KanbanItem => ({
  id,
  title: `Tarea ${id}`,
  status: 'todo',
  category: 'personal',
  priority: 'media',
  createdAt: '2026-11-01',
  ...extra,
});

const ITEMS: KanbanItem[] = [
  item('uno', { priority: 'urgente', assignees: ['Chloe'] }),
  item('dos', { priority: 'alta', status: 'in_progress', assignees: ['Ana Ruiz'] }),
  item('tres', { priority: 'media', status: 'done' }),
  item('cuatro', { priority: 'baja' }),
];

function setup(items: KanbanItem[] = ITEMS) {
  const handlers = {
    onUpdateStatus: vi.fn(),
    onDeleteItem: vi.fn(),
    onAddItem: vi.fn(),
    onUpdateItem: vi.fn(),
  };
  render(<KanbanBoard items={items} {...handlers} />);
  return handlers;
}
const visibleTitles = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent ?? '').filter((t) => t.startsWith('Tarea '));
const priorityFilter = () => screen.getByLabelText('Filtrar por prioridad') as HTMLSelectElement;

describe('KanbanBoard (spec 016)', () => {
  it('sigue repartiendo las tarjetas en las tres columnas de siempre', () => {
    setup();
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent).filter((t) => !t?.startsWith('Tarea '))).toEqual([
      'Por hacer',
      'En progreso',
      'Completado',
    ]);
    expect(screen.queryByText('En revisión')).toBeNull();
  });

  it('C10: el filtro de prioridad ofrece «Urgente» y solo deja las urgentes', () => {
    setup();
    expect(Array.from(priorityFilter().options).map((o) => o.value)).toEqual(['todas', 'urgente', 'alta', 'media', 'baja']);
    expect(Array.from(priorityFilter().options).map((o) => o.textContent)).toContain('Prioridad urgente');
    fireEvent.change(priorityFilter(), { target: { value: 'urgente' } });
    expect(visibleTitles()).toEqual(['Tarea uno']);
  });

  it('C10: la búsqueda encuentra tareas por el nombre de un asignado', () => {
    setup();
    fireEvent.change(screen.getByLabelText('Buscar tareas en el tablero'), { target: { value: 'ruiz' } });
    expect(visibleTitles()).toEqual(['Tarea dos']);
  });

  it('C3: la tarjeta urgente lleva su insignia propia (palabra, icono y relleno) y la alta, la suya', () => {
    setup();
    const badgeOf = (title: string) => {
      const card = screen.getByText(title).closest('article') as HTMLElement;
      return within(card).getByRole('button', { name: /^Prioridad:/ }).querySelector('.t-badge') as HTMLElement;
    };
    const urgent = badgeOf('Tarea uno');
    const high = badgeOf('Tarea dos');
    expect(urgent.textContent).toBe('Urgente');
    expect(urgent.className).toContain('t-badge-urgent');
    expect(urgent.querySelector('svg')).not.toBeNull();
    expect(high.textContent).toBe('Alta');
    expect(high.className).not.toContain('t-badge-urgent');
  });

  it('C4: elegir «Completado» en el desplegable de una tarjeta pasa por onUpdateStatus', () => {
    const { onUpdateStatus } = setup();
    const card = screen.getByText('Tarea uno').closest('article') as HTMLElement;
    fireEvent.click(within(card).getByRole('button', { name: /^Estado:/ }));
    fireEvent.click(screen.getByRole('option', { name: 'Completado' }));
    expect(onUpdateStatus).toHaveBeenCalledExactlyOnceWith('uno', 'done');
  });

  it('C2: cambiar la prioridad desde la tarjeta guarda la tarea con onUpdateItem', () => {
    const { onUpdateItem } = setup();
    const card = screen.getByText('Tarea cuatro').closest('article') as HTMLElement;
    fireEvent.click(within(card).getByRole('button', { name: /^Prioridad:/ }));
    fireEvent.click(screen.getByRole('option', { name: 'Urgente' }));
    expect(onUpdateItem).toHaveBeenCalledExactlyOnceWith({ ...ITEMS[3], priority: 'urgente' });
  });

  it('una tarea que se añade en línea hereda la prioridad del filtro, también «Urgente»', () => {
    const { onAddItem } = setup([]);
    fireEvent.change(priorityFilter(), { target: { value: 'urgente' } });
    const input = screen.getByLabelText('Agregar tarea en Por hacer');
    fireEvent.change(input, { target: { value: 'Nueva' } });
    fireEvent.submit(input.closest('form') as HTMLFormElement);
    expect(onAddItem.mock.calls[0][0]).toMatchObject({ title: 'Nueva', priority: 'urgente', status: 'todo' });
  });
});
