// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useMediaQuery } from './useMediaQuery';
import { NAV_INSTANT, NAV_SPRING, useNavMotion } from '../components/layout/navMotion';

const original = window.matchMedia;
afterEach(() => {
  window.matchMedia = original;
});

/** matchMedia falso cuyo resultado se puede cambiar y que avisa a quien escucha. */
function fakeMatchMedia(initial: boolean) {
  let matches = initial;
  const listeners = new Set<() => void>();
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    get matches() {
      return matches;
    },
    media: query,
    addEventListener: (_: string, cb: () => void) => listeners.add(cb),
    removeEventListener: (_: string, cb: () => void) => listeners.delete(cb),
  })) as unknown as typeof window.matchMedia;
  return {
    set(next: boolean) {
      matches = next;
      listeners.forEach((cb) => cb());
    },
  };
}

describe('useMediaQuery (spec 019)', () => {
  it('devuelve el estado de la consulta y se actualiza cuando cambia', () => {
    const mq = fakeMatchMedia(false);
    const { result } = renderHook(() => useMediaQuery('(min-width: 1024px)'));
    expect(result.current).toBe(false);
    act(() => mq.set(true));
    expect(result.current).toBe(true);
  });

  it('sin matchMedia devuelve false', () => {
    // @ts-expect-error: se simula un entorno sin matchMedia
    window.matchMedia = undefined;
    const { result } = renderHook(() => useMediaQuery('(hover: hover)'));
    expect(result.current).toBe(false);
  });
});

describe('useNavMotion (spec 019, C11)', () => {
  it('con movimiento reducido la transición es instantánea, y vuelve al resorte si cambia la preferencia con la app abierta', () => {
    const mq = fakeMatchMedia(true);
    const { result } = renderHook(() => useNavMotion());
    expect(result.current).toEqual({ reduce: true, spring: NAV_INSTANT });
    act(() => mq.set(false));
    expect(result.current).toEqual({ reduce: false, spring: NAV_SPRING });
  });
});
