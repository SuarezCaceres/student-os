// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useStartTab, type UseStartTabInput } from './useStartTab';

afterEach(() => cleanup());

const LOADED: UseStartTabInput = { ready: true, pendingCount: 3, hard: false };

function setup(initial: UseStartTabInput) {
  const onStart = vi.fn();
  const view = renderHook((props: UseStartTabInput) => useStartTab(props, onStart), { initialProps: initial });
  return { ...view, onStart };
}

describe('useStartTab (spec 015, C12)', () => {
  it('abre «Quehaceres» cuando cargaron y hay pendientes', () => {
    const { onStart } = setup(LOADED);
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('no abre nada si no hay pendientes (todo resuelto o sin quehaceres hoy)', () => {
    const { onStart } = setup({ ...LOADED, pendingCount: 0 });
    expect(onStart).not.toHaveBeenCalled();
  });

  it('espera a que carguen los quehaceres y entonces decide', () => {
    const { rerender, onStart } = setup({ ready: false, pendingCount: 0, hard: false });
    expect(onStart).not.toHaveBeenCalled();
    // Aun sin cargar, aunque lleguen datos parciales, no se decide.
    rerender({ ready: false, pendingCount: 4, hard: false });
    expect(onStart).not.toHaveBeenCalled();
    rerender({ ready: true, pendingCount: 4, hard: false });
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('decide una sola vez aunque los datos cambien despues', () => {
    const { rerender, onStart } = setup({ ...LOADED, pendingCount: 0 });
    rerender({ ...LOADED, pendingCount: 5 });
    rerender({ ...LOADED, pendingCount: 2 });
    expect(onStart).not.toHaveBeenCalled();

    const abierto = setup(LOADED);
    abierto.rerender({ ...LOADED, pendingCount: 0 });
    abierto.rerender({ ...LOADED, pendingCount: 6 });
    expect(abierto.onStart).toHaveBeenCalledTimes(1);
  });

  it('no pisa la pestaña si la persona ya navego', () => {
    const { result, rerender, onStart } = setup({ ready: false, pendingCount: 0, hard: false });
    result.current.markNavigated();
    rerender(LOADED);
    expect(onStart).not.toHaveBeenCalled();
  });

  it('no pisa la pestaña si navego antes de que carguen los quehaceres, ni cuando llegan los datos despues', () => {
    const { result, rerender, onStart } = setup({ ready: false, pendingCount: 0, hard: false });
    result.current.markNavigated();
    rerender({ ready: true, pendingCount: 0, hard: false });
    rerender({ ready: true, pendingCount: 3, hard: false });
    expect(onStart).not.toHaveBeenCalled();
  });

  it('navegar despues de decidir no cambia nada (y no vuelve a abrir)', () => {
    const { result, rerender, onStart } = setup(LOADED);
    result.current.markNavigated();
    rerender({ ...LOADED, pendingCount: 1 });
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('en un dia dificil no abre «Quehaceres»', () => {
    const { rerender, onStart } = setup({ ...LOADED, hard: true });
    rerender({ ...LOADED, hard: false });
    expect(onStart).not.toHaveBeenCalled();
  });

  it('markNavigated mantiene la misma identidad entre renders', () => {
    const { result, rerender } = setup(LOADED);
    const first = result.current.markNavigated;
    rerender({ ...LOADED, pendingCount: 1 });
    expect(result.current.markNavigated).toBe(first);
  });
});
