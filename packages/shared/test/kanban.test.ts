import { describe, expect, it } from 'vitest';
import { AppStateSchema, KanbanItemSchema, PrioritySchema, validateRecordData } from '../src';

/**
 * Spec 016: `urgente` en la prioridad y `assignees` en la tarea son aditivos. Las tareas guardadas antes
 * (sin asignados, con baja/media/alta) tienen que seguir siendo válidas y no ganar claves nuevas (C1).
 */
const oldItem = {
  id: 'k-1',
  title: 'Entregar el informe',
  status: 'todo',
  category: 'universidad',
  priority: 'alta',
  createdAt: '2026-11-01',
  checklist: [{ id: 's1', text: 'Redactar', done: true }],
};

describe('KanbanItem: prioridad urgente y asignados (spec 016)', () => {
  it.each(['baja', 'media', 'alta', 'urgente'])('acepta la prioridad «%s»', (priority) => {
    expect(PrioritySchema.safeParse(priority).success).toBe(true);
  });

  it('rechaza una prioridad fuera del contrato', () => {
    expect(PrioritySchema.safeParse('critica').success).toBe(false);
    expect(KanbanItemSchema.safeParse({ ...oldItem, priority: 'URGENTE' }).success).toBe(false);
  });

  it('una tarea guardada antes, sin asignados, sigue siendo válida y no gana la clave `assignees`', () => {
    const parsed = KanbanItemSchema.parse(oldItem);
    expect(parsed).toEqual(oldItem);
    expect('assignees' in parsed).toBe(false);
  });

  it('acepta asignados de texto, también una lista vacía', () => {
    expect(KanbanItemSchema.parse({ ...oldItem, priority: 'urgente', assignees: ['Chloe', 'Ana'] })).toMatchObject({
      priority: 'urgente',
      assignees: ['Chloe', 'Ana'],
    });
    expect(KanbanItemSchema.safeParse({ ...oldItem, assignees: [] }).success).toBe(true);
  });

  it('rechaza asignados que no son una lista de texto', () => {
    expect(KanbanItemSchema.safeParse({ ...oldItem, assignees: 'Chloe' }).success).toBe(false);
    expect(KanbanItemSchema.safeParse({ ...oldItem, assignees: [1] }).success).toBe(false);
  });

  it('viaja por la colección `kanban`: el servidor conserva lo nuevo y descarta lo no declarado', () => {
    const result = validateRecordData('kanban', { ...oldItem, priority: 'urgente', assignees: ['Chloe'], extra: 1 });
    expect(result.success).toBe(true);
    expect(result.success && result.data).toMatchObject({ priority: 'urgente', assignees: ['Chloe'] });
    expect(result.success && result.data).not.toHaveProperty('extra');
  });

  it('la lista de tareas del AppState admite tareas nuevas y antiguas a la vez', () => {
    const shape = AppStateSchema.shape.kanbanItems;
    expect(shape.safeParse([oldItem, { ...oldItem, id: 'k-2', priority: 'urgente', assignees: ['Chloe'] }]).success).toBe(true);
  });
});
