// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GymExercise } from '../../types';
import { QuickWeightModal } from './QuickWeightModal';

afterEach(cleanup);

const exercise = (extra: Partial<GymExercise> = {}): GymExercise => ({
  id: 'ex-1',
  name: 'Press de banca',
  sets: 4,
  reps: '6-8 reps',
  weightKg: 70,
  completedSets: [],
  ...extra,
});

const modal = (current: GymExercise | null, isOpen = true) => (
  <QuickWeightModal exercise={current} isOpen={isOpen} onClose={vi.fn()} onSaveWeight={vi.fn()} />
);
const weight = () => (screen.getByRole('spinbutton', { name: 'Peso para la sesión de hoy' }) as HTMLInputElement).value;
const reps = () => (screen.getByRole('textbox', { name: 'Rango de Repeticiones' }) as HTMLInputElement).value;
const editWeight = (value: string) =>
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Peso para la sesión de hoy' }), { target: { value } });

describe('QuickWeightModal: valores de partida', () => {
  it('se abre con el peso y las repeticiones del ejercicio, o con los valores por defecto si faltan', () => {
    const { unmount } = render(modal(exercise()));
    expect([weight(), reps()]).toEqual(['70', '6-8 reps']);
    unmount();
    render(modal(exercise({ weightKg: undefined, reps: '' })));
    expect([weight(), reps()]).toEqual(['60', '8-10 reps']);
  });

  it('descarta lo editado sin guardar al cerrar y volver a abrir', () => {
    const current = exercise();
    const { rerender } = render(modal(current));
    editWeight('95');
    rerender(modal(current, false));
    rerender(modal(current));
    expect(weight()).toBe('70');
  });

  it('carga los valores del nuevo ejercicio si cambia con el modal abierto', () => {
    const { rerender } = render(modal(exercise()));
    editWeight('95');
    rerender(modal(exercise({ id: 'ex-2', name: 'Sentadilla', weightKg: 100, reps: '5 reps' })));
    expect([weight(), reps()]).toEqual(['100', '5 reps']);
  });

  it('conserva lo que se está editando si el padre se vuelve a pintar con el mismo ejercicio', () => {
    const current = exercise();
    const { rerender } = render(modal(current));
    editWeight('95');
    rerender(modal(current));
    expect(weight()).toBe('95');
  });
});
