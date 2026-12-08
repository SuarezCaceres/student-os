// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DayInAppPhone } from './DayInAppPhone';
import { DAY_MOMENTS, DAY_PHONE_LABEL } from './dayScript';
import { FakeIntersectionObserver, stubIntersectionObserver, stubMatchMedia } from '../test/landingTestUtils';

// `motion` lee la preferencia de movimiento una sola vez por proceso: se controla el hook directamente.
const reduce = vi.hoisted(() => ({ value: false }));
vi.mock('motion/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('motion/react')>()),
  useReducedMotion: () => reduce.value,
}));

let visibility: DocumentVisibilityState = 'visible';

beforeEach(() => {
  vi.useFakeTimers();
  reduce.value = false;
  visibility = 'visible';
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
  stubMatchMedia();
  stubIntersectionObserver();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const root = () => document.querySelector('[data-step]') as HTMLElement;
const step = () => root().getAttribute('data-step');
// En jsdom `motion` no corre fotogramas: las salidas de AnimatePresence no terminan. Se lee el momento y el estado que
// cada capa declara; el cambio de texto visible lo comprueba el E2E 15 en un navegador real.
const toast = () => screen.getByTestId('day-toast').getAttribute('data-moment') ?? '';
const progress = () => screen.getByTestId('day-progress').getAttribute('data-status') ?? '';

/** Monta el teléfono y lo pone en pantalla (el bucle solo corre si se ve). */
function renderOnScreen() {
  const view = render(<DayInAppPhone />);
  FakeIntersectionObserver.emit(root(), true);
  return view;
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe('DayInAppPhone (spec 022)', () => {
  it('C4: recorre en orden los 5 momentos y vuelve a empezar; el aviso y la ficha cambian con cada uno', () => {
    renderOnScreen();
    const seen: string[] = [];
    const toasts = new Set<string>();
    const chips = new Set<string>();
    for (const m of DAY_MOMENTS) {
      seen.push(step()!);
      expect(toast()).toBe(m.id);
      toasts.add(toast());
      chips.add(progress());
      advance(m.durationMs);
    }
    expect(seen).toEqual(['entrega', 'kanban', 'quehacer', 'gym', 'horario']);
    expect(toasts.size).toBe(5);
    expect(chips.size).toBe(5);
    expect(step()).toBe('entrega'); // segunda vuelta
  });

  it('C5: tiene role="img" con la descripción del recorrido', () => {
    renderOnScreen();
    expect(screen.getByRole('img', { name: DAY_PHONE_LABEL })).toBeTruthy();
  });

  it('C5: «Pausar» detiene el bucle y «Reanudar» lo continúa desde el mismo momento', () => {
    renderOnScreen();
    advance(DAY_MOMENTS[0].durationMs);
    expect(step()).toBe('kanban');

    fireEvent.click(screen.getByRole('button', { name: /Pausar/ }));
    advance(20_000);
    expect(step()).toBe('kanban');
    expect(root().getAttribute('data-running')).toBe('false');

    fireEvent.click(screen.getByRole('button', { name: /Reanudar/ }));
    advance(DAY_MOMENTS[1].durationMs);
    expect(step()).toBe('quehacer');
  });

  it('C5: se detiene fuera de pantalla y sigue al volver a verse', () => {
    renderOnScreen();
    FakeIntersectionObserver.emit(root(), false);
    advance(20_000);
    expect(step()).toBe('entrega');

    FakeIntersectionObserver.emit(root(), true);
    advance(DAY_MOMENTS[0].durationMs);
    expect(step()).toBe('kanban');
  });

  it('C5: se detiene con la pestaña oculta', () => {
    renderOnScreen();
    visibility = 'hidden';
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    advance(20_000);
    expect(step()).toBe('entrega');

    visibility = 'visible';
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    advance(DAY_MOMENTS[0].durationMs);
    expect(step()).toBe('kanban');
  });

  it('C6: con movimiento reducido queda fijo en el último momento, sin botón de pausa', () => {
    reduce.value = true;
    renderOnScreen();
    expect(step()).toBe('horario');
    advance(30_000);
    expect(step()).toBe('horario');
    expect(screen.queryByRole('button', { name: /Pausar/ })).toBeNull();
    expect(screen.getByRole('img', { name: DAY_PHONE_LABEL })).toBeTruthy();
  });
});
