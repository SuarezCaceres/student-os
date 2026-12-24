// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { initialData } from '../../test/fixtures/initialData';
import type { AppState, KanbanItem } from '../../types';
import { OverviewBento } from './OverviewBento';

afterEach(() => cleanup());

const noop = () => undefined;
const bento = (state: AppState) => ({
  state,
  savedState: state,
  todayDateIso: '2026-11-17',
  onNavigateTab: noop,
  onToggleGymSet: noop,
  onUpdateUniStatus: noop,
  onUpdateKanbanStatus: noop,
  onOpenQuickAdd: noop,
  onHabitsChange: noop,
  onRestoreState: noop,
});

const task = (id: string, priority: KanbanItem['priority'], status: KanbanItem['status']): KanbanItem => ({
  id,
  title: `Tarea ${id}`,
  status,
  category: 'personal',
  priority,
  createdAt: '2026-11-01',
});
const titles = () =>
  screen
    .getAllByRole('heading', { level: 4 })
    .map((h) => h.textContent ?? '')
    .filter((t) => t.startsWith('Tarea '));

/** Spec 016, C10: en el Resumen las urgentes salen primero y con su insignia. */
describe('OverviewBento: prioridad urgente (spec 016)', () => {
  it('ordena las tareas en progreso con «Urgente» antes que «Alta», «Media» y «Baja»', () => {
    const kanbanItems = [task('baja', 'baja', 'in_progress'), task('alta', 'alta', 'in_progress'), task('urgente', 'urgente', 'in_progress'), task('media', 'media', 'in_progress')];
    render(<OverviewBento {...bento({ ...initialData, kanbanItems })} />);
    expect(titles()).toEqual(['Tarea urgente', 'Tarea alta', 'Tarea media', 'Tarea baja']);
  });

  it('la insignia «Urgente» tiene su propio estilo, distinto del de «Alta»', () => {
    const kanbanItems = [task('u', 'urgente', 'in_progress'), task('a', 'alta', 'in_progress')];
    render(<OverviewBento {...bento({ ...initialData, kanbanItems })} />);
    const urgent = screen.getByText('Urgente');
    const high = screen.getByText('Alta');
    expect(urgent.className).toContain('t-badge-urgent');
    expect(high.className).not.toContain('t-badge-urgent');
  });

  it('sin nada en progreso, las sugeridas desde «Por hacer» también ponen la urgente primero', () => {
    const kanbanItems = [task('media', 'media', 'todo'), task('urgente', 'urgente', 'todo'), task('alta', 'alta', 'todo')];
    render(<OverviewBento {...bento({ ...initialData, kanbanItems })} />);
    expect(titles()[0]).toBe('Tarea urgente');
  });
});
