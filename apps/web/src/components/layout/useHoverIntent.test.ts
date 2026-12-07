// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HOVER_CLOSE_GRACE_MS, HOVER_OPEN_DELAY_MS, useHoverIntent } from './useHoverIntent';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const setup = (enabled = true) => renderHook(({ on }) => useHoverIntent<string>(on), { initialProps: { on: enabled } });

describe('useHoverIntent (spec 019, C6 a C9)', () => {
  it('no abre antes de 250 ms y abre al cumplirse', () => {
    const { result } = setup();
    act(() => result.current.enter('kanban'));
    act(() => vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS - 1));
    expect(result.current.openId).toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(result.current.openId).toBe('kanban');
  });

  it('una pasada rápida por encima no abre nada', () => {
    const { result } = setup();
    act(() => result.current.enter('kanban'));
    act(() => vi.advanceTimersByTime(100));
    act(() => result.current.leave());
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.openId).toBeNull();
  });

  it('con el panel abierto, pasar a otra pestaña cambia el contenido al instante sin cerrarlo', () => {
    const { result } = setup();
    act(() => result.current.enter('kanban'));
    act(() => vi.advanceTimersByTime(HOVER_OPEN_DELAY_MS));
    act(() => result.current.leave());
    act(() => result.current.enter('gym'));
    expect(result.current.openId).toBe('gym');
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.openId).toBe('gym');
  });

  it('cruzar de la pestaña al panel no lo cierra; salir del panel lo cierra tras el margen de gracia', () => {
    const { result } = setup();
    act(() => result.current.openNow('kanban'));
    act(() => result.current.leave());
    act(() => vi.advanceTimersByTime(HOVER_CLOSE_GRACE_MS - 10));
    act(() => result.current.hold());
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.openId).toBe('kanban');
    act(() => result.current.leave());
    act(() => vi.advanceTimersByTime(HOVER_CLOSE_GRACE_MS));
    expect(result.current.openId).toBeNull();
  });

  it('Escape cierra el panel', () => {
    const { result } = setup();
    act(() => result.current.openNow('kanban'));
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(result.current.openId).toBeNull();
  });

  it('desactivado (táctil o bajo 1024 px) no abre nunca, y al desactivarse cierra lo abierto', () => {
    const { result, rerender } = setup(false);
    act(() => result.current.enter('kanban'));
    act(() => result.current.openNow('kanban'));
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.openId).toBeNull();

    rerender({ on: true });
    act(() => result.current.openNow('kanban'));
    expect(result.current.openId).toBe('kanban');
    rerender({ on: false });
    expect(result.current.openId).toBeNull();
  });
});
