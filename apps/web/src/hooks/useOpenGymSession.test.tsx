// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GymAttendanceLog } from '../types';
import { useOpenGymSession } from './useOpenGymSession';

const SUNDAY = '2026-11-22';
const MONDAY = '2026-11-23';
const STARTED = new Date(2026, 10, 22, 23, 30);
const minutesAfterStart = (minutes: number) => new Date(STARTED.getTime() + minutes * 60_000);

const session = (patch: Partial<GymAttendanceLog> = {}): GymAttendanceLog => ({
  id: `att-${SUNDAY}`, date: SUNDAY, dayOfWeek: 'Domingo', routineId: 'gym-domingo', routineName: 'x', status: 'in_progress',
  startedAt: STARTED.toISOString(), sets: [], ...patch,
});
const open = (logs: GymAttendanceLog[], today: string) => renderHook(({ day }) => useOpenGymSession(logs, day), { initialProps: { day: today } });

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('useOpenGymSession (C6)', () => {
  it('pasa del domingo al lunes con la sesión abierta, y se cierra al cumplir seis horas', () => {
    vi.setSystemTime(STARTED);
    const { result, rerender } = open([session()], SUNDAY);
    expect(result.current?.date).toBe(SUNDAY);
    act(() => vi.advanceTimersByTime(40 * 60_000));
    rerender({ day: MONDAY });
    expect(result.current?.date).toBe(SUNDAY);
    act(() => vi.advanceTimersByTime((5 * 60 + 19) * 60_000)); // 5 h 59 min
    expect(result.current?.date).toBe(SUNDAY);
    act(() => vi.advanceTimersByTime(60_000));
    expect(result.current).toBeUndefined();
  });

  it('al recargar la app a las 00:10 la recupera; a la mañana siguiente, no', () => {
    vi.setSystemTime(minutesAfterStart(40));
    expect(open([session()], MONDAY).result.current?.date).toBe(SUNDAY);
    vi.setSystemTime(minutesAfterStart(9 * 60));
    expect(open([session()], MONDAY).result.current).toBeUndefined();
  });

  it('si el equipo estuvo suspendido, se revisa al volver a la pestaña', () => {
    vi.setSystemTime(minutesAfterStart(40));
    const { result } = open([session()], MONDAY);
    vi.setSystemTime(minutesAfterStart(7 * 60));
    act(() => void window.dispatchEvent(new Event('focus')));
    expect(result.current).toBeUndefined();
  });

  it('con dos abiertas, la que empezó más tarde', () => {
    vi.setSystemTime(minutesAfterStart(50));
    const today = session({ id: 'b', date: MONDAY, startedAt: minutesAfterStart(45).toISOString() });
    expect(open([today, session()], MONDAY).result.current).toBe(today);
  });
});
