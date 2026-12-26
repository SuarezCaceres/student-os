// @vitest-environment jsdom
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GymRoutine } from '../../../types';
import type { EmptiedTrainingDay, RecoverableRoutine } from '../../../utils/gymRecovery';
import { GymRecoveryNotice } from './GymRecoveryNotice';

const TODAY = '2026-11-25';
const holder: GymRoutine = {
  id: 'r-jue', name: 'Empuje', dayOfWeek: 'Jueves', tag: 'Empuje · Reprogramado',
  exercises: [
    { id: 'a', name: 'Press banca', sets: 4, reps: '8', weightKg: 60, personalRecordKg: 65, completedSets: [] },
    { id: 'b', name: 'Fondos', sets: 3, reps: '10', completedSets: [] },
  ],
};
const OFFER: RecoverableRoutine = {
  key: '2026-11-16#rutina', movedOn: '2026-11-16', originDay: 'Lunes', holderDay: 'Jueves',
  before: { origin: { id: 'r-lun', name: 'Sesión reprogramada al Jueves', dayOfWeek: 'Lunes', tag: 'Reprogramado', exercises: [] }, holder },
  after: {
    origin: { ...holder, id: 'r-lun', dayOfWeek: 'Lunes', tag: 'Empuje' },
    holder: { id: 'r-jue', name: 'Día de Descanso Activo', dayOfWeek: 'Jueves', tag: 'Descanso', exercises: [] },
  },
};
const OTHER: RecoverableRoutine = { ...OFFER, key: '2026-11-20#rutina', movedOn: '2026-11-20', originDay: 'Viernes', holderDay: 'Sábado' };
const EMPTIED: EmptiedTrainingDay = { key: '2026-11-16#vacio', movedOn: '2026-11-16', day: 'Miércoles' };

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Como la conectará Gym: al responder, el aviso desaparece de las props. */
function setup({ offers = [] as RecoverableRoutine[], emptiedDay = undefined as EmptiedTrainingDay | undefined, isRestored = true } = {}) {
  const handlers = { onRestore: vi.fn(() => isRestored), onDismiss: vi.fn(), onAddExercises: vi.fn() };
  const Host = () => {
    const [left, setLeft] = useState(offers);
    const [emptied, setEmptied] = useState(emptiedDay);
    return (
      <GymRecoveryNotice
        offer={left[0]} emptiedDay={emptied} todayIso={TODAY}
        onRestore={(offer) => {
          setLeft((prev) => prev.slice(1));
          return (handlers.onRestore as (o: RecoverableRoutine) => boolean)(offer);
        }}
        onDismiss={(key) => {
          handlers.onDismiss(key);
          setLeft((prev) => prev.filter((o) => o.key !== key));
          setEmptied((prev) => (prev?.key === key ? undefined : prev));
        }}
        onAddExercises={handlers.onAddExercises}
      />
    );
  };
  render(<Host />);
  return handlers;
}
const button = (name: string, scope: HTMLElement = document.body) => within(scope).getByRole<HTMLButtonElement>('button', { name });
const dialog = () => screen.getByRole('dialog', { name: 'Devolver la rutina al lunes' });
const openPreview = () => {
  const opener = button('Ver cómo quedaría');
  opener.focus();
  fireEvent.click(opener);
  act(() => void vi.runAllTimers());
  return opener;
};

describe('GymRecoveryNotice (spec 027, C15)', () => {
  it('explica qué pasó sin abrir ninguna ventana', () => {
    setup({ offers: [OFFER] });
    const notice = screen.getByRole('region', { name: 'Rutina por recuperar' });
    expect(within(notice).getByRole('heading', { name: 'Tu rutina del lunes se quedó en el jueves' })).toBeTruthy();
    expect(notice.textContent).toContain(
      'Moviste la sesión del lunes 16 de noviembre y el lunes quedó sin ejercicios. Puedes devolverle «Empuje» con sus pesos, récords e historial.'
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(document.body);
  });

  it('sin nada que avisar no pinta nada', () => {
    setup();
    expect(document.body.textContent).toBe('');
  });

  it('«Ver cómo quedaría» muestra el antes, el después y los ejercicios con sus pesos', () => {
    const { onRestore } = setup({ offers: [OFFER] });
    openPreview();
    const text = (name: string) => within(within(dialog()).getByRole('region', { name })).getAllByRole('definition').map((d) => d.textContent);
    expect(text('Antes')).toEqual(['Sin ejercicios', 'Empuje · 2 ejercicios']);
    expect(text('Después')).toEqual(['Empuje · 2 ejercicios', 'Descanso']);
    expect(within(dialog()).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Press banca4 × 8 · 60 kg · PR 65 kg',
      'Fondos3 × 10',
    ]);
    expect(onRestore).not.toHaveBeenCalled();
  });

  it('el foco entra en la ventana y Escape lo devuelve al botón, sin rechazar', () => {
    const { onRestore, onDismiss } = setup({ offers: [OFFER] });
    const opener = openPreview();
    expect(dialog().contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
    expect(onRestore).not.toHaveBeenCalled();
    expect(onDismiss).not.toHaveBeenCalled();
    expect(screen.getByRole('region', { name: 'Rutina por recuperar' })).toBeTruthy();
  });

  it('«Devolver al lunes» acepta lo que se enseñó y lleva el foco a la confirmación', () => {
    const { onRestore } = setup({ offers: [OFFER] });
    openPreview();
    fireEvent.click(button('Devolver al lunes'));
    expect(onRestore).toHaveBeenCalledExactlyOnceWith(OFFER);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('region')).toBeNull();
    expect(document.activeElement?.textContent).toBe('Listo: «Empuje» volvió al lunes.');
  });

  it('si el estado cambió entre medias, lo dice', () => {
    setup({ offers: [OFFER], isRestored: false });
    openPreview();
    fireEvent.click(button('Devolver al lunes'));
    expect(document.activeElement?.textContent).toBe('Tu rutina cambió entre medias, así que no se movió nada.');
  });

  it.each([
    ['el aviso', () => button('Dejarlo como está')],
    ['la ventana', () => { openPreview(); return button('Dejarlo como está', dialog()); }],
  ])('«Dejarlo como está» se puede pulsar desde %s', (_, find) => {
    const { onDismiss, onRestore } = setup({ offers: [OFFER] });
    fireEvent.click(find());
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith(OFFER.key);
    expect(onRestore).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement?.textContent).toBe('Queda como está. No te lo volveremos a preguntar.');
  });

  it('al responder a una rutina aparece la siguiente, con la ventana cerrada', () => {
    setup({ offers: [OFFER, OTHER], emptiedDay: EMPTIED });
    openPreview();
    fireEvent.click(button('Devolver al lunes'));
    expect(screen.getByRole('heading', { name: 'Tu rutina del viernes se quedó en el sábado' })).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(button('Dejarlo como está'));
    expect(screen.getByRole('heading', { name: 'El miércoles quedó sin ejercicios' })).toBeTruthy();
  });

  it('si llega otra oferta con la ventana abierta, no se confirma sin verla', () => {
    const props = { todayIso: TODAY, onRestore: vi.fn(() => true), onDismiss: vi.fn(), onAddExercises: vi.fn() };
    const { rerender } = render(<GymRecoveryNotice offer={OFFER} {...props} />);
    openPreview();
    rerender(<GymRecoveryNotice offer={OTHER} {...props} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('se puede completar solo con teclado: todo son botones con nombre y en orden', () => {
    setup({ offers: [OFFER] });
    openPreview();
    const controls = within(dialog()).getAllByRole<HTMLButtonElement>('button');
    expect(controls.map((b) => b.getAttribute('aria-label') ?? b.textContent)).toEqual([
      'Cerrar ventana', 'Dejarlo como está', 'Devolver al lunes',
    ]);
    expect(controls.every((b) => b.tabIndex === 0 && b.type === 'button')).toBe(true);
    expect(document.activeElement).toBe(controls[0]);
    // Sin esto, en un móvil con teclado no se podría desplazar una lista larga de ejercicios.
    expect(within(dialog()).getByRole('group', { name: 'Cómo quedaría tu semana' }).tabIndex).toBe(0);
  });
});

describe('GymRecoveryNotice: «Correr semana» solo informa', () => {
  it('dice qué día quedó vacío y lleva a agregar ejercicios sin darlo por visto', () => {
    const { onAddExercises, onDismiss } = setup({ emptiedDay: EMPTIED });
    const notice = screen.getByRole('region', { name: 'Día de entreno sin ejercicios' });
    expect(within(notice).getByRole('heading', { name: 'El miércoles quedó sin ejercicios' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Devolver|Ver cómo/ })).toBeNull();
    fireEvent.click(button('Agregar ejercicios al miércoles'));
    expect(onAddExercises).toHaveBeenCalledExactlyOnceWith('Miércoles');
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('«Entendido» lo quita y deja el foco en la confirmación', () => {
    const { onDismiss } = setup({ emptiedDay: EMPTIED });
    fireEvent.click(button('Entendido'));
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith(EMPTIED.key);
    expect(screen.queryByRole('region')).toBeNull();
    expect(document.activeElement?.textContent).toBe('Entendido. No volveremos a mostrar este aviso.');
  });
});
