// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { initialData } from '../test/fixtures/initialData';
import type { AppState, GymAttendanceLog } from '../types';
import { useGymLogs } from './useGymLogs';

const TODAY = '2026-11-18'; // miércoles
const MONDAY = '2026-11-16';

afterEach(cleanup);

const log = (patch: Partial<GymAttendanceLog> = {}): GymAttendanceLog => ({
  id: `att-${MONDAY}-gym-lunes`, date: MONDAY, dayOfWeek: 'Lunes', routineId: 'gym-lunes', routineName: 'Lunes', status: 'completed', ...patch,
});
const STATE: AppState = {
  ...initialData,
  gymProfile: undefined,
  gymAttendanceLogs: [log()],
  gymRoutines: [
    {
      id: 'gym-lunes', name: 'Lunes', dayOfWeek: 'Lunes', tag: 'Fuerza',
      exercises: [{ id: 'press', name: 'Press', sets: 2, reps: '8', weightKg: 50, personalRecordKg: 60, history: [{ date: '2026-11-09', weightKg: 50, reps: '8' }], completedSets: [true, false] }],
    },
  ],
};
const MARKS = [{ exerciseId: 'press', name: 'Press', done: [true, false] }];

const setup = (initial: AppState = STATE) =>
  renderHook(
    ({ syncReady }) => {
      const [state, setState] = useState(initial);
      return { state, setState, gym: useGymLogs(state, setState, { todayIso: TODAY, syncReady }) };
    },
    { initialProps: { syncReady: false } },
  );
type Hook = ReturnType<typeof setup>;
const finishFirstSync = ({ rerender }: Hook) => rerender({ syncReady: true });

describe('useGymLogs: marcas anteriores a la spec 027 (C13)', () => {
  it('se ven al instante, pero no se guardan hasta la primera sincronización', () => {
    const hook = setup();
    const { result } = hook;
    expect(result.current.gym.logs[0].sets).toEqual(MARKS);
    expect(result.current.state).toBe(STATE);
    finishFirstSync(hook);
    expect(result.current.state.gymAttendanceLogs).toEqual([log({ sets: MARKS })]);
    // Nada más cambia: ni rutinas (pesos, récords, historial), ni racha.
    expect({ ...result.current.state, gymAttendanceLogs: null }).toEqual({ ...STATE, gymAttendanceLogs: null });
    expect(result.current.state.gymRoutines).toBe(STATE.gymRoutines);
  });

  it('si la sincronización trae series más nuevas de otro dispositivo, ganan esas', () => {
    const hook = setup();
    const { result } = hook;
    const remote = [log({ sets: [{ exerciseId: 'press', name: 'Press', done: [true, true] }] })];
    act(() => result.current.setState((prev) => ({ ...prev, gymAttendanceLogs: remote })));
    finishFirstSync(hook);
    expect(result.current.state.gymAttendanceLogs).toBe(remote);
  });

  it('sin asistencia guardada no escribe nada', () => {
    const empty = { ...STATE, gymAttendanceLogs: undefined };
    const hook = setup(empty);
    const { result } = hook;
    finishFirstSync(hook);
    expect(result.current.state).toBe(empty);
  });
});

describe('useGymLogs: guardar', () => {
  it('terminar la sesión conserva las series marcadas y el id del registro', () => {
    const { result } = setup({ ...STATE, gymAttendanceLogs: [] });
    act(() => result.current.gym.toggleSet(MONDAY, 'press', 1));
    act(() => result.current.gym.saveDay(MONDAY, () => ({ dayOfWeek: 'Lunes', routineId: 'gym-lunes', routineName: 'Lunes', status: 'completed' })));
    expect(result.current.state.gymAttendanceLogs).toEqual([
      { id: `att-${MONDAY}`, date: MONDAY, dayOfWeek: 'Lunes', routineId: 'gym-lunes', routineName: 'Lunes', status: 'completed', sets: [{ exerciseId: 'press', name: 'Press', done: [false, true] }] },
    ]);
    expect(result.current.state.gymRoutines).toBe(STATE.gymRoutines);
  });
});
