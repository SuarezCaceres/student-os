// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { AppState } from '../types';
import { emptyAppState } from '../data/emptyState';
import { useSemesterWeek } from './useSemesterWeek';

afterEach(() => cleanup());

function setup(start: string | undefined, todayRef: { value: string }, initialWeek = 1) {
  return renderHook(
    ({ start }: { start: string | undefined }) => {
      const [state, setState] = useState<AppState>({ ...emptyAppState, currentAcademicWeek: initialWeek });
      useSemesterWeek(start, state.currentAcademicWeek, setState, () => todayRef.value);
      return { state, setState };
    },
    { initialProps: { start } }
  );
}

describe('useSemesterWeek (spec 020, C1 y C3)', () => {
  it('C1 · calcula la semana al montar a partir de la fecha de inicio', () => {
    const { result } = setup('2026-08-17', { value: '2026-12-07' });
    expect(result.current.state.currentAcademicWeek).toBe(17);
  });

  it('sin fecha no toca la semana guardada (C5)', () => {
    const { result } = setup(undefined, { value: '2026-12-07' }, 5);
    expect(result.current.state.currentAcademicWeek).toBe(5);
  });

  it('una fecha invalida tampoco la toca', () => {
    const { result } = setup('2026-02-31', { value: '2026-12-07' }, 5);
    expect(result.current.state.currentAcademicWeek).toBe(5);
  });

  it('C4 · al cambiar la fecha se recalcula', () => {
    const today = { value: '2026-12-07' };
    const { result, rerender } = setup('2026-08-17', today);
    expect(result.current.state.currentAcademicWeek).toBe(17);
    rerender({ start: '2026-11-30' });
    expect(result.current.state.currentAcademicWeek).toBe(2);
  });

  it('C3 · al volver a la pestana otro dia, avanza la semana sin recargar', () => {
    const today = { value: '2026-12-06' };
    const { result } = setup('2026-08-24', today); // 104 días -> semana 15
    expect(result.current.state.currentAcademicWeek).toBe(15);
    today.value = '2026-12-07'; // 105 días -> semana 16
    act(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(result.current.state.currentAcademicWeek).toBe(16);
  });

  it('no actualiza el estado si la semana no cambia (misma referencia)', () => {
    const today = { value: '2026-12-07' };
    const { result } = setup('2026-08-17', today);
    const before = result.current.state;
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(result.current.state).toBe(before);
  });

  it('si otro dispositivo deja una semana distinta de la calculada, se corrige sola', () => {
    const { result } = setup('2026-08-17', { value: '2026-12-07' });
    expect(result.current.state.currentAcademicWeek).toBe(17);
    // Un dispositivo sin actualizar sube su perfil con la semana 1 y sin fecha: `apply` pisa solo la semana.
    act(() => result.current.setState((prev) => ({ ...prev, currentAcademicWeek: 1 })));
    expect(result.current.state.currentAcademicWeek).toBe(17);
  });
});
