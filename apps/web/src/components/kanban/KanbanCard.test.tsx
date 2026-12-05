// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { KanbanItem, KanbanStatus } from '../../types';
import { triggerConfetti } from '../../utils/confetti';
import { KanbanCard } from './KanbanCard';

vi.mock('../../utils/confetti', () => ({ triggerConfetti: vi.fn() }));

beforeEach(() => vi.mocked(triggerConfetti).mockClear());
afterEach(() => cleanup());

const base: KanbanItem = {
  id: 'k-1',
  title: 'Entregar el informe',
  status: 'todo',
  category: 'universidad',
  priority: 'media',
  createdAt: '2026-11-01',
};

function setup(item: Partial<KanbanItem> = {}, status: KanbanStatus = 'todo') {
  const onUpdateStatus = vi.fn();
  const onDeleteItem = vi.fn();
  const onUpdateItem = vi.fn();
  const full = { ...base, ...item };
  render(<KanbanCard item={full} status={status} onUpdateStatus={onUpdateStatus} onDeleteItem={onDeleteItem} onUpdateItem={onUpdateItem} />);
  return { item: full, onUpdateStatus, onDeleteItem, onUpdateItem, article: screen.getByRole('article') };
}
const priorityButton = () => screen.getByRole('button', { name: /^Prioridad:/ });
const statusButton = () => screen.getByRole('button', { name: /^Estado:/ });

describe('KanbanCard: prioridad editable (spec 016, C2 y C3)', () => {
  it('muestra la fila «Prioridad» con el valor actual', () => {
    setup({ priority: 'alta' });
    expect(priorityButton().getAttribute('aria-label')).toBe('Prioridad: Alta');
    expect(priorityButton().textContent).toContain('Alta');
  });

  it('elegir «Urgente» guarda la tarea con esa prioridad y no toca nada más', () => {
    const { item, onUpdateItem, onUpdateStatus } = setup();
    fireEvent.click(priorityButton());
    fireEvent.click(screen.getByRole('option', { name: 'Urgente' }));
    expect(onUpdateItem).toHaveBeenCalledExactlyOnceWith({ ...item, priority: 'urgente' });
    expect(onUpdateStatus).not.toHaveBeenCalled();
  });

  it('elegir la prioridad que ya tiene no guarda nada', () => {
    const { onUpdateItem } = setup({ priority: 'media' });
    fireEvent.click(priorityButton());
    fireEvent.click(screen.getByRole('option', { name: 'Media' }));
    expect(onUpdateItem).not.toHaveBeenCalled();
  });

  it('«Urgente» se distingue de «Alta» por texto, icono y relleno, no solo por color', () => {
    setup({ priority: 'urgente' });
    const urgent = priorityButton().querySelector('.t-badge') as HTMLElement;
    expect(urgent.textContent).toBe('Urgente');
    expect(urgent.className).toContain('t-badge-urgent');
    expect(urgent.querySelector('svg')).not.toBeNull();
    cleanup();

    setup({ priority: 'alta' });
    const high = priorityButton().querySelector('.t-badge') as HTMLElement;
    expect(high.textContent).toBe('Alta');
    expect(high.className).not.toContain('t-badge-urgent');
    expect(high.className).toContain('t-badge-danger');
    expect(high.querySelector('svg')).toBeNull();
  });
});

describe('KanbanCard: estado editable (spec 016, C4)', () => {
  it('muestra la fila «Estado» con la columna actual', () => {
    setup({ status: 'in_progress' }, 'in_progress');
    expect(statusButton().getAttribute('aria-label')).toBe('Estado: En progreso');
  });

  it('ofrece los tres estados de siempre, sin «En revisión»', () => {
    setup();
    fireEvent.click(statusButton());
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Por hacer', 'En progreso', 'Completado']);
  });

  it('elegir «En progreso» llama a onUpdateStatus (el mismo camino que las flechas y el arrastre) sin confeti', () => {
    const { onUpdateStatus } = setup();
    fireEvent.click(statusButton());
    fireEvent.click(screen.getByRole('option', { name: 'En progreso' }));
    expect(onUpdateStatus).toHaveBeenCalledExactlyOnceWith('k-1', 'in_progress');
    expect(triggerConfetti).not.toHaveBeenCalled();
  });

  it('elegir «Completado» lanza el confeti una sola vez', () => {
    const { onUpdateStatus } = setup({ status: 'in_progress' }, 'in_progress');
    fireEvent.click(statusButton());
    fireEvent.click(screen.getByRole('option', { name: 'Completado' }));
    expect(onUpdateStatus).toHaveBeenCalledExactlyOnceWith('k-1', 'done');
    expect(triggerConfetti).toHaveBeenCalledTimes(1);
  });

  it('elegir el estado actual no cambia nada ni lanza confeti', () => {
    const { onUpdateStatus } = setup({ status: 'done' }, 'done');
    fireEvent.click(statusButton());
    fireEvent.click(screen.getByRole('option', { name: 'Completado' }));
    expect(onUpdateStatus).not.toHaveBeenCalled();
    expect(triggerConfetti).not.toHaveBeenCalled();
  });

  it('conserva los botones de siempre: «Empezar» y la flecha atrás', () => {
    const { onUpdateStatus } = setup({ status: 'in_progress' }, 'in_progress');
    fireEvent.click(screen.getByRole('button', { name: 'Mover a Por hacer' }));
    expect(onUpdateStatus).toHaveBeenLastCalledWith('k-1', 'todo');
    cleanup();
    setup();
    expect(screen.getByRole('button', { name: 'Empezar' })).toBeTruthy();
  });
});

describe('KanbanCard: no se arrastra con un desplegable abierto (spec 016, C6)', () => {
  it('es arrastrable en reposo y deja de serlo mientras un desplegable o el menú están abiertos', () => {
    const { article } = setup();
    expect(article.getAttribute('draggable')).toBe('true');

    fireEvent.click(priorityButton());
    expect(article.getAttribute('draggable')).toBe('false');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(article.getAttribute('draggable')).toBe('true');

    fireEvent.click(statusButton());
    expect(article.getAttribute('draggable')).toBe('false');
    fireEvent.click(screen.getByRole('option', { name: 'En progreso' }));
    expect(article.getAttribute('draggable')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: /^Acciones de la tarea/ }));
    expect(article.getAttribute('draggable')).toBe('false');
    fireEvent.pointerDown(document.body);
    expect(article.getAttribute('draggable')).toBe('true');
  });

  it('con un desplegable abierto la tarjeta sube de capa para no quedar tapada por la de abajo', () => {
    const { article } = setup();
    expect(article.className).not.toContain('z-20');
    fireEvent.click(priorityButton());
    expect(article.className).toContain('z-20');
  });

  it('elegir una opción no modifica el estado por accidente (solo lo pedido)', () => {
    const { onUpdateStatus, onUpdateItem } = setup();
    fireEvent.click(priorityButton());
    fireEvent.click(screen.getByRole('option', { name: 'Baja' }));
    expect(onUpdateStatus).not.toHaveBeenCalled();
    expect(onUpdateItem).toHaveBeenCalledTimes(1);
  });
});

describe('KanbanCard: menú «⋯» (spec 016, C9)', () => {
  it('ya no hay un botón de borrar suelto en la tarjeta', () => {
    setup();
    expect(screen.queryByRole('button', { name: /^Eliminar tarea/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Acciones de la tarea: Entregar el informe' })).toBeTruthy();
  });

  it('«Eliminar» del menú elimina la tarea', () => {
    const { onDeleteItem } = setup();
    fireEvent.click(screen.getByRole('button', { name: /^Acciones de la tarea/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Eliminar tarea: Entregar el informe' }));
    expect(onDeleteItem).toHaveBeenCalledExactlyOnceWith('k-1');
  });
});

describe('KanbanCard: subtareas y asignados llegan a onUpdateItem (spec 016, C7 y C8)', () => {
  it('añadir una persona guarda la tarea con `assignees` y no toca la prioridad', () => {
    const { item, onUpdateItem } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Añadir persona' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Nombre de la persona' }), { target: { value: 'Chloe' } });
    fireEvent.click(screen.getByRole('button', { name: 'Añadir persona' }));
    expect(onUpdateItem).toHaveBeenCalledExactlyOnceWith({ ...item, assignees: ['Chloe'] });
  });

  it('quitar a la última persona deja la tarea sin la clave `assignees` con valor', () => {
    const { onUpdateItem } = setup({ assignees: ['Chloe'] });
    fireEvent.click(screen.getByRole('button', { name: 'Quitar a Chloe' }));
    expect(onUpdateItem.mock.calls[0][0].assignees).toBeUndefined();
  });

  it('marcar una subtarea guarda la lista nueva', () => {
    const checklist = [{ id: 's1', text: 'Redactar', done: false }];
    const { item, onUpdateItem } = setup({ checklist });
    fireEvent.click(screen.getByRole('button', { name: 'Subtareas: 0 de 1, 0%' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Redactar' }));
    expect(onUpdateItem).toHaveBeenCalledExactlyOnceWith({ ...item, checklist: [{ id: 's1', text: 'Redactar', done: true }] });
  });
});
