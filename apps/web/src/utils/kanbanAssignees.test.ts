import { describe, expect, it } from 'vitest';
import { MAX_ASSIGNEES, MAX_ASSIGNEE_LENGTH, addAssignee, normalizeAssignee, removeAssignee } from './kanbanAssignees';
import { PRIORITY_OPTIONS, STATUS_OPTIONS, priorityLabel, statusLabel } from './kanbanOptions';

describe('normalizeAssignee', () => {
  it('recorta los bordes y junta los espacios repetidos', () => {
    expect(normalizeAssignee('  Chloe   Ruiz  ')).toBe('Chloe Ruiz');
  });

  it('corta a 30 caracteres sin partir un carácter y sin dejar un espacio al final', () => {
    expect(normalizeAssignee('a'.repeat(50))).toHaveLength(MAX_ASSIGNEE_LENGTH);
    expect(normalizeAssignee('😀'.repeat(40))).toBe('😀'.repeat(MAX_ASSIGNEE_LENGTH));
    expect(normalizeAssignee(`${'a'.repeat(29)} bbbb`)).toBe('a'.repeat(29));
  });

  it('un texto solo de espacios queda vacío', () => {
    expect(normalizeAssignee('   \t ')).toBe('');
  });
});

describe('addAssignee', () => {
  it('añade al final, sobre una tarea sin asignados incluida', () => {
    expect(addAssignee(undefined, ' Chloe ')).toEqual({ ok: true, assignees: ['Chloe'] });
    expect(addAssignee(['Chloe'], 'Ana')).toEqual({ ok: true, assignees: ['Chloe', 'Ana'] });
  });

  it('no modifica la lista de entrada', () => {
    const current = Object.freeze(['Chloe']);
    expect(addAssignee(current, 'Ana')).toEqual({ ok: true, assignees: ['Chloe', 'Ana'] });
    expect(current).toEqual(['Chloe']);
  });

  it('rechaza el nombre vacío', () => {
    expect(addAssignee(['Chloe'], '   ')).toEqual({ ok: false, reason: 'empty' });
  });

  it('rechaza un repetido sin distinguir mayúsculas ni acentos de mayúscula', () => {
    expect(addAssignee(['Chloe'], 'CHLOE')).toEqual({ ok: false, reason: 'duplicate' });
    expect(addAssignee(['Ángel'], 'ángel')).toEqual({ ok: false, reason: 'duplicate' });
  });

  it('un nombre largo se corta y se compara ya cortado', () => {
    const long = 'x'.repeat(40);
    const first = addAssignee([], long);
    expect(first).toEqual({ ok: true, assignees: ['x'.repeat(MAX_ASSIGNEE_LENGTH)] });
    expect(addAssignee(['x'.repeat(MAX_ASSIGNEE_LENGTH)], long)).toEqual({ ok: false, reason: 'duplicate' });
  });

  it('admite exactamente el máximo y rechaza uno más', () => {
    const nine = Array.from({ length: MAX_ASSIGNEES - 1 }, (_, i) => `Persona ${i}`);
    const ten = addAssignee(nine, 'Última');
    expect(ten.ok && ten.assignees).toHaveLength(MAX_ASSIGNEES);
    expect(addAssignee(ten.ok ? ten.assignees : [], 'Una más')).toEqual({ ok: false, reason: 'limit' });
  });
});

describe('removeAssignee', () => {
  it('quita el nombre indicado', () => {
    expect(removeAssignee(['Chloe', 'Ana'], 'Chloe')).toEqual(['Ana']);
  });

  it('al quitar el último devuelve undefined (la tarea vuelve a no tener la clave)', () => {
    expect(removeAssignee(['Chloe'], 'Chloe')).toBeUndefined();
    expect(removeAssignee(undefined, 'Chloe')).toBeUndefined();
  });

  it('un nombre que no está no cambia nada', () => {
    expect(removeAssignee(['Chloe'], 'Ana')).toEqual(['Chloe']);
  });
});

describe('kanbanOptions', () => {
  it('la prioridad va de la más urgente a la menos', () => {
    expect(PRIORITY_OPTIONS.map((o) => o.id)).toEqual(['urgente', 'alta', 'media', 'baja']);
    expect(priorityLabel('urgente')).toBe('Urgente');
  });

  it('los estados son los tres de siempre, sin «En revisión»', () => {
    expect(STATUS_OPTIONS.map((o) => o.id)).toEqual(['todo', 'in_progress', 'done']);
    expect(statusLabel('done')).toBe('Completado');
    expect(statusLabel('in_progress')).toBe('En progreso');
  });
});
