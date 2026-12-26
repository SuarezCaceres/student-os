// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useToday } from './useToday';

const SUNDAY_NIGHT = new Date(2026, 10, 22, 23, 59, 30);

function setVisibility(value: DocumentVisibilityState): void {
  Object.defineProperty(document, 'visibilityState', { value, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  vi.stubGlobal('Temporal', undefined);
  vi.useFakeTimers({ now: SUNDAY_NIGHT });
});
afterEach(() => {
  cleanup();
  Reflect.deleteProperty(document, 'visibilityState');
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useToday (spec 027, C7)', () => {
  it('cambia sola a medianoche y se reprograma para las siguientes', () => {
    const { result } = renderHook(() => useToday());
    expect(result.current).toBe('2026-11-22');

    act(() => void vi.advanceTimersByTime(29_000));
    expect(result.current).toBe('2026-11-22');
    act(() => void vi.advanceTimersByTime(2_000));
    expect(result.current).toBe('2026-11-23');
    act(() => void vi.advanceTimersByTime(24 * 60 * 60 * 1000));
    expect(result.current).toBe('2026-11-24');
  });

  it.each([
    ['la ventana recupera el foco', () => window.dispatchEvent(new Event('focus'))],
    ['la pestaña vuelve a verse', () => setVisibility('visible')],
  ])('se pone al día cuando %s, aunque el equipo haya estado suspendido', (_when, comeBack) => {
    const { result } = renderHook(() => useToday());
    // Cambia la hora sin que corra ningún temporizador, como al suspender el equipo.
    vi.setSystemTime(new Date(2026, 10, 23, 9, 0));
    expect(result.current).toBe('2026-11-22');

    act(() => void comeBack());
    expect(result.current).toBe('2026-11-23');

    // Y el temporizador apunta ya a la medianoche siguiente.
    act(() => void vi.advanceTimersByTime(15 * 60 * 60 * 1000 + 1_000));
    expect(result.current).toBe('2026-11-24');
  });

  it('no se actualiza mientras la pestaña se oculta', () => {
    const { result } = renderHook(() => useToday());
    vi.setSystemTime(new Date(2026, 10, 23, 9, 0));
    act(() => setVisibility('hidden'));
    expect(result.current).toBe('2026-11-22');
  });

  it('no vuelve a pintar si el día no ha cambiado', () => {
    const onRender = vi.fn();
    renderHook(() => onRender(useToday()));
    act(() => void window.dispatchEvent(new Event('focus')));
    expect(onRender).toHaveBeenCalledTimes(1);
  });

  it('al desmontar quita el temporizador y los avisos del navegador', () => {
    const removeFromWindow = vi.spyOn(window, 'removeEventListener');
    const removeFromDocument = vi.spyOn(document, 'removeEventListener');
    const { unmount } = renderHook(() => useToday());
    expect(vi.getTimerCount()).toBe(1);

    unmount();
    expect(vi.getTimerCount()).toBe(0);
    expect(removeFromWindow).toHaveBeenCalledWith('focus', expect.any(Function));
    expect(removeFromDocument).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
  });
});
