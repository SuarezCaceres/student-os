// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { initialData } from '../../test/fixtures/initialData';
import type { KanbanItem } from '../../types';
import { QuickAddModal } from './QuickAddModal';

vi.mock('../../utils/confetti', () => ({ triggerConfetti: vi.fn() }));
afterEach(() => cleanup());

const noop = () => undefined;
function setup() {
  const onAddKanbanItem = vi.fn<(item: KanbanItem) => void>();
  render(
    <QuickAddModal
      isOpen
      onClose={noop}
      state={initialData}
      initialTab="kanban"
      onAddAssignment={noop}
      onAddGymExercise={noop}
      onAddKanbanItem={onAddKanbanItem}
      onAddCalendarBlock={noop}
    />,
  );
  return { onAddKanbanItem, priority: screen.getByLabelText('Prioridad') as HTMLSelectElement };
}

describe('QuickAddModal: prioridad de una tarea de Kanban (spec 016, C10)', () => {
  it('ofrece Urgente, Alta, Media y Baja, y sigue empezando en Alta', () => {
    const { priority } = setup();
    expect(Array.from(priority.options).map((o) => o.value)).toEqual(['urgente', 'alta', 'media', 'baja']);
    expect(Array.from(priority.options).map((o) => o.textContent)).toEqual(['Urgente', 'Alta', 'Media', 'Baja']);
    expect(priority.value).toBe('alta');
  });

  it('una tarea creada como Urgente se guarda con prioridad urgente', () => {
    const { onAddKanbanItem, priority } = setup();
    fireEvent.change(screen.getByLabelText('Qué necesitas hacer'), { target: { value: 'Entregar hoy' } });
    fireEvent.change(priority, { target: { value: 'urgente' } });
    fireEvent.submit(priority.closest('form') as HTMLFormElement);
    expect(onAddKanbanItem).toHaveBeenCalledTimes(1);
    expect(onAddKanbanItem.mock.calls[0][0]).toMatchObject({ title: 'Entregar hoy', priority: 'urgente', status: 'todo' });
  });
});
