// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppState, CalendarBlock, DayOfWeek, GymAttendanceLog, GymRoutine, GymScheduleOverride, UserGymProfile } from '../types';
import { emptyAppState } from '../data/emptyState';
import { upsertGoogleGymEvent } from '../services/googleCalendar';
import { publishHabitualSchedule, syncOverridesToGoogle } from '../services/gymScheduleGoogle';
import { getCurrentWeekDateMap } from '../utils/gymAttendance';
import { useGymReschedule, type GymReschedulePayload } from './useGymReschedule';
import { useGymSchedule } from './useGymSchedule';

vi.mock('../services/gymScheduleGoogle', () => ({ syncOverridesToGoogle: vi.fn(), publishHabitualSchedule: vi.fn() }));
vi.mock('../services/googleCalendar', async (orig) => ({
  ...(await orig<typeof import('../services/googleCalendar')>()),
  upsertGoogleGymEvent: vi.fn(),
}));

const syncOverrides = vi.mocked(syncOverridesToGoogle);
const publishSeries = vi.mocked(publishHabitualSchedule);
const upsertEvent = vi.mocked(upsertGoogleGymEvent);

// Semana del lunes 16 al domingo 22 de noviembre de 2026; hoy es miércoles a las 08:00.
const TODAY = '2026-11-18';
const WEEK = getCurrentWeekDateMap(new Date(2026, 10, 18));
const DAYS: DayOfWeek[] = ['Lunes', 'Miércoles', 'Viernes'];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 10, 18, 8) });
  // `getLocalIsoDate` prefiere `Temporal`, que las fechas simuladas no cubren.
  vi.stubGlobal('Temporal', undefined);
  syncOverrides.mockReset().mockImplementation(async (_token, overrides) => ({
    status: 'ok', failedDays: [], removedEventIds: [],
    overrides: overrides.map((o) => ({ ...o, google: { synced: true, events: [], exceptions: [] } })),
  }));
  publishSeries.mockReset().mockImplementation(async (_token, { overrides }) => ({ savedIds: [], failedSlots: [], overrides, cleanup: null }));
  upsertEvent.mockReset().mockResolvedValue({ eventId: 'suelto' } as never);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const routine = (day: DayOfWeek): GymRoutine => ({
  id: `gym-${day}`, name: `Rutina ${day}`, dayOfWeek: day, tag: 'Fuerza',
  exercises: [{ id: `ex-${day}`, name: 'Press', sets: 2, reps: '8', weightKg: 50, personalRecordKg: 60, completedSets: [false, false] }],
});
const PROFILE: UserGymProfile = {
  gymType: 'smart_fit', trainingDaysCount: 3, selectedDays: DAYS, goal: 'fuerza', experience: 'intermedio',
  heightCm: 175, weightKg: 70, bmi: 22.9, bmiCategory: 'normal', configuredAt: '2026-01-01',
  habitualSlots: DAYS.map((day) => ({ day, startTime: '18:00', endTime: '19:00' })),
};
const log = (day: DayOfWeek, status: GymAttendanceLog['status'], patch: Partial<GymAttendanceLog> = {}): GymAttendanceLog => ({
  id: `att-${WEEK[day]}`, date: WEEK[day], dayOfWeek: day, routineId: `gym-${day}`, routineName: `Rutina ${day}`, status, sets: [], ...patch,
});
const MISSED = log('Lunes', 'missed', { missReason: 'cansancio_sueno', missNote: 'Parcial' });
const TEMPORARY: GymScheduleOverride = {
  id: 'temporal', scope: 'month', startDate: '2026-11-10', endDate: '2026-12-07',
  days: [{ day: 'Viernes', startTime: '09:00', endTime: '10:00', sourceDay: 'Lunes' }],
};

interface SetupOptions {
  profile?: UserGymProfile;
  logs?: GymAttendanceLog[];
  calendarBlocks?: CalendarBlock[];
  linked?: boolean;
  token?: string | null;
}
function setup({ profile = PROFILE, logs = [MISSED], calendarBlocks = [], linked = false, token = 'tok' }: SetupOptions = {}) {
  const banners: Array<{ tone: string; text: string } | null> = [];
  const changedDates: string[][] = [];
  const { result } = renderHook(() => {
    const [state, setState] = useState<AppState>({
      ...emptyAppState,
      gymProfile: profile, gymRoutines: DAYS.map(routine), gymAttendanceLogs: logs, calendarBlocks,
      dismissedGymScheduleAlerts: [WEEK.Lunes, WEEK.Viernes],
    });
    const [isSyncing, setIsSyncing] = useState(false);
    const calendarBlocksRef = useRef(state.calendarBlocks);
    const shared = {
      state, attendanceLogs: state.gymAttendanceLogs ?? [], setState, weekDates: WEEK, googleEvents: [], calendarBlocksRef,
      hasGoogleLink: () => linked, getGoogleToken: async () => token, refreshCalendar: async () => undefined,
      setBanner: (banner: (typeof banners)[number]) => void banners.push(banner), setIsSyncing,
    };
    const schedule = useGymSchedule({ ...shared, googleEventsRef: useRef([]), onScheduleChanged: () => undefined });
    const move = useGymReschedule({
      ...shared, todayIso: TODAY, schedule, externalBusyByDate: {}, isSyncing, onDatesChanged: (dates) => changedDates.push(dates),
    });
    return { state, schedule, move, isSyncing };
  });
  /** Mueve como la pantalla: con la opción que se ofrece. */
  const move = async (fromDay: DayOfWeek, toDay: DayOfWeek, patch: Partial<GymReschedulePayload> = {}) => {
    const mode = result.current.move.getOptions(fromDay).find((o) => o.targetDay === toDay)?.mode ?? 'move_to_rest';
    let isAccepted = false;
    await act(async () => {
      isAccepted = result.current.move.reschedule({ fromDay, fromDate: WEEK[fromDay], toDay, mode, ...patch });
    });
    return isAccepted;
  };
  /** Sesiones desde hoy: un día pasado conserva la suya, con su registro de «reprogramada». */
  const shown = () =>
    result.current.schedule.week.routines.filter((r) => WEEK[r.dayOfWeek] >= TODAY && r.exercises.length > 0 && result.current.schedule.week.profile?.selectedDays.includes(r.dayOfWeek))
      .map((r) => `${r.dayOfWeek}: ${r.name}`);
  const logOn = (day: DayOfWeek) => result.current.state.gymAttendanceLogs?.find((l) => l.date === WEEK[day]);
  return { result, banners, changedDates, move, shown, logOn };
}

describe('mover solo esta semana', () => {
  it('guarda el cambio y la asistencia, y no toca rutinas ni días habituales (C8)', async () => {
    const { result, banners, changedDates, move, logOn } = setup();
    const before = structuredClone(result.current.state);
    expect(await move('Lunes', 'Jueves', { reminderMinutes: [15] })).toBe(true);

    const { state } = result.current;
    expect(state.gymRoutines).toEqual(before.gymRoutines);
    expect(state.gymProfile).toMatchObject({ selectedDays: DAYS, habitualSlots: PROFILE.habitualSlots });
    expect(state.gymProfile?.scheduleOverrides).toMatchObject([{ scope: 'week', startDate: TODAY, endDate: WEEK.Domingo }]);
    // La falta conserva su motivo.
    expect(logOn('Lunes')).toMatchObject({
      status: 'rescheduled', missReason: 'cansancio_sueno', missNote: 'Parcial', rescheduledToDay: 'Jueves', rescheduledToDate: WEEK.Jueves,
      rescheduledSlotStart: '18:00', reminderMinutes: [15], streakProtected: true,
    });
    expect(state.dismissedGymScheduleAlerts).toEqual([WEEK.Viernes]);
    expect(changedDates).toEqual([[WEEK.Lunes, WEEK.Jueves]]);
    expect(banners.at(-1)).toEqual({
      tone: 'ok', text: 'Sesión del lunes movida al jueves. El lunes 23 de noviembre vuelve tu horario habitual.',
    });
    expect(syncOverrides).not.toHaveBeenCalled();
  });

  it('conserva las series que ya tenía cada fecha', async () => {
    const sets = [{ exerciseId: 'ex-Lunes', name: 'Press', done: [true, false] }];
    const { move, logOn } = setup({ logs: [{ ...MISSED, sets }] });
    await move('Lunes', 'Sábado');
    expect(logOn('Lunes')?.sets).toEqual(sets);
  });

  it('quita el bloque de una reprogramación anterior a la spec 027', async () => {
    const block = { id: 'cal-gym-viejo', day: 'Sábado', startTime: '09:00', endTime: '10:00', title: 'Gym', category: 'gym' } as CalendarBlock;
    const other = { ...block, id: 'clase', category: 'universidad', day: 'Martes' } as CalendarBlock;
    const { result, move } = setup({
      logs: [log('Lunes', 'rescheduled', { rescheduledToDay: 'Sábado', rescheduledToDate: WEEK.Sábado, rescheduledCalendarBlockId: block.id })],
      calendarBlocks: [block, other],
    });
    await move('Viernes', 'Jueves');
    expect(result.current.state.calendarBlocks).toEqual([other]);
    expect(result.current.state.gymAttendanceLogs?.some((l) => l.rescheduledCalendarBlockId)).toBe(false);
  });
});

describe('correr la semana (C9)', () => {
  it('enumera los cambios y cada sesión sale en su fecha nueva', async () => {
    const { banners, move, shown, logOn } = setup();
    await move('Lunes', 'Miércoles');
    expect(shown()).toEqual(['Miércoles: Rutina Lunes', 'Jueves: Rutina Miércoles', 'Viernes: Rutina Viernes']);
    expect(logOn('Lunes')).toMatchObject({ status: 'rescheduled', rescheduledToDay: 'Miércoles' });
    expect(logOn('Miércoles')).toBeUndefined();
    expect(banners.at(-1)?.text).toContain('Semana corrida: Lunes → Miércoles · Miércoles → Jueves.');
  });

  it('un segundo movimiento parte de la semana ya cambiada, y deja de ser una falta el día que recibe la sesión', async () => {
    const { move, shown, logOn } = setup();
    await move('Lunes', 'Miércoles');
    await move('Miércoles', 'Sábado');
    expect(shown()).toEqual(['Jueves: Rutina Miércoles', 'Viernes: Rutina Viernes', 'Sábado: Rutina Lunes']);
    expect(logOn('Lunes')).toMatchObject({ status: 'rescheduled', rescheduledToDay: 'Sábado' });

    await move('Sábado', 'Miércoles');
    expect(logOn('Miércoles')).toMatchObject({ status: 'idle', routineId: expect.stringContaining('gym-Lunes') });
    expect(logOn('Miércoles')).not.toHaveProperty('rescheduledToDay');
  });
});

describe('lo que no se acepta', () => {
  it('otro cambio mientras Google procesa el anterior', async () => {
    let finish = () => {};
    syncOverrides.mockImplementationOnce(
      (_t, overrides) => new Promise((resolve) => { finish = () => resolve({ status: 'ok', failedDays: [], removedEventIds: [], overrides }); }),
    );
    const { result, banners, move } = setup({ linked: true });
    expect(await move('Lunes', 'Jueves')).toBe(true);
    expect(result.current.isSyncing).toBe(true);
    const during = result.current.state;
    expect(await move('Viernes', 'Sábado')).toBe(false);
    expect(result.current.state).toBe(during);
    expect(banners.at(-1)).toMatchObject({ tone: 'warn', text: expect.stringContaining('Espera unos segundos') });

    await act(async () => finish());
    expect(await move('Viernes', 'Sábado')).toBe(true);
  });

  it('dos toques seguidos aplican uno solo', async () => {
    const { result } = setup({ linked: true });
    const accepted: boolean[] = [];
    await act(async () => {
      for (const toDay of ['Jueves', 'Sábado'] as const) {
        accepted.push(result.current.move.reschedule({ fromDay: 'Lunes', fromDate: WEEK.Lunes, toDay, mode: 'move_to_rest' }));
      }
    });
    expect(accepted).toEqual([true, false]);
    expect(result.current.state.gymProfile?.scheduleOverrides).toHaveLength(1);
  });

  it('una opción que ya no corresponde no cambia nada y lo avisa', async () => {
    const { result, banners, move } = setup();
    const before = result.current.state;
    expect(await move('Lunes', 'Martes')).toBe(false); // ya pasó
    expect(await move('Lunes', 'Miércoles', { mode: 'move_to_rest' })).toBe(false); // tiene sesión: habría que correr
    expect(result.current.state).toBe(before);
    expect(banners.at(-1)?.tone).toBe('warn');
  });
});

describe('Google Calendar (C12)', () => {
  it('publica con lo que necesita el cambio y los avisos elegidos', async () => {
    const { move } = setup({ linked: true });
    await move('Lunes', 'Miércoles', { reminderMinutes: [5] });
    const [token, overrides, , today, needs] = syncOverrides.mock.calls[0];
    expect([token, today]).toEqual(['tok', TODAY]);
    expect(needs).toEqual({
      [overrides[0].id]: { keepDays: ['Viernes'], leftDates: [WEEK.Lunes], looseEventIds: [], remindersByDay: { Miércoles: [5] } },
    });
  });

  it('si falla, queda en la app y «Reintentar» envía lo mismo', async () => {
    const { result, banners, move } = setup({ linked: true });
    syncOverrides.mockImplementationOnce(async (_t, overrides) => ({ status: 'partial', failedDays: ['Jueves'], removedEventIds: [], overrides }));
    await move('Lunes', 'Jueves', { reminderMinutes: [15] });
    expect(result.current.schedule.isGooglePending).toBe(true);
    expect(banners.at(-1)).toMatchObject({ tone: 'warn', text: expect.stringContaining('No se guardó: Jueves') });

    await act(() => result.current.schedule.retry());
    expect(syncOverrides.mock.calls[1][4]).toEqual(syncOverrides.mock.calls[0][4]);
    expect(result.current.schedule.isGooglePending).toBe(false);
  });

  it('olvida el evento suelto que el cambio sustituyó', async () => {
    syncOverrides.mockImplementationOnce(async (_t, overrides) => ({ status: 'ok', failedDays: [], removedEventIds: ['viejo'], overrides }));
    const old = log('Lunes', 'rescheduled', { rescheduledToDay: 'Sábado', rescheduledToDate: WEEK.Sábado, googleEventId: 'viejo' });
    const { move, logOn } = setup({ linked: true, logs: [old] });
    await move('Viernes', 'Jueves');
    expect(logOn('Lunes')?.googleEventId).toBeUndefined();
  });
});

describe('con un horario temporal de la spec 026', () => {
  const profile = { ...PROFILE, scheduleOverrides: [TEMPORARY] };

  it('solo mueve la sesión dentro de sus fechas, sin cambio de semana', async () => {
    const { result, move, logOn } = setup({ profile, logs: [] });
    const slot = { dateIso: WEEK.Sábado, startTime: '11:00', endTime: '12:00' };
    expect(await move('Viernes', 'Sábado', { selectedSlot: slot })).toBe(true);
    expect(result.current.state.gymProfile?.scheduleOverrides).toEqual([TEMPORARY]);
    expect(logOn('Viernes')).toMatchObject({ status: 'rescheduled', rescheduledToDate: WEEK.Sábado, rescheduledSlotStart: '11:00' });
    expect(result.current.state.calendarBlocks).toMatchObject([{ day: 'Sábado', startTime: '11:00', category: 'gym' }]);
  });

  it('en Google crea un evento suelto y quita el bloque de la app; sin permiso, el bloque se queda', async () => {
    const slot = { dateIso: WEEK.Sábado, startTime: '11:00', endTime: '12:00' };
    const online = setup({ profile, logs: [], linked: true });
    await online.move('Viernes', 'Sábado', { selectedSlot: slot });
    expect(upsertEvent).toHaveBeenCalledWith('tok', expect.objectContaining({ dateIso: WEEK.Sábado, startTime: '11:00' }));
    expect(online.logOn('Viernes')?.googleEventId).toBe('suelto');
    expect(online.result.current.state.calendarBlocks).toEqual([]);
    expect(syncOverrides).not.toHaveBeenCalled();

    const expired = setup({ profile, logs: [], linked: true, token: null });
    await expired.move('Viernes', 'Sábado', { selectedSlot: slot });
    expect(expired.result.current.state.calendarBlocks).toHaveLength(1);
    expect(expired.banners.at(-1)?.tone).toBe('warn');
  });
});

describe('convivencia con «Configurar horario»', () => {
  const slot = (day: DayOfWeek, sourceDay: DayOfWeek = day) => ({ day, sourceDay, startTime: '07:00', endTime: '08:00' });

  it('«Siempre» se guarda para el lunes y esta semana sigue como se cambió', async () => {
    const { result, banners, move, shown } = setup();
    await move('Lunes', 'Miércoles');
    const week = shown();
    await act(() => result.current.schedule.save({ scope: 'always', days: [slot('Martes', 'Lunes'), slot('Viernes')] }));
    expect(result.current.state.gymProfile?.selectedDays).toEqual(['Martes', 'Viernes']);
    expect(shown()).toEqual(week);
    expect(banners.at(-1)?.text).toBe('Horario habitual guardado. Esta semana sigue como la cambiaste; empieza el lunes 23 de noviembre.');
  });

  it('«Siempre» vuelve a publicar el cambio de semana contra el habitual nuevo', async () => {
    const { result, move } = setup({ linked: true });
    await move('Lunes', 'Jueves');
    await act(() => result.current.schedule.save({ scope: 'always', days: [slot('Viernes')] }));
    expect(publishSeries).toHaveBeenCalledTimes(1);
    const [, overrides, , , needs] = syncOverrides.mock.calls.at(-1)!;
    expect(overrides[0].google?.synced).toBe(false);
    expect(needs?.[overrides[0].id].keepDays).toEqual([]);
    expect(result.current.schedule.isGooglePending).toBe(false);
  });

  it('un horario temporal sustituye al cambio, y la sesión que ya no llega vuelve a ser una falta', async () => {
    const { result, move, shown, logOn } = setup();
    await move('Lunes', 'Jueves');
    await act(() => result.current.schedule.save({ scope: 'week', endDate: WEEK.Domingo, days: [slot('Sábado', 'Viernes')] }));
    expect(shown()).toEqual(['Sábado: Rutina Viernes']);
    expect(logOn('Lunes')).toMatchObject({ status: 'missed', missReason: 'cansancio_sueno' });
    expect(logOn('Lunes')).not.toHaveProperty('rescheduledToDate');
  });

  it('si el temporal conserva la sesión movida, sigue reprogramada', async () => {
    const { result, move, logOn } = setup();
    await move('Lunes', 'Jueves');
    await act(() => result.current.schedule.save({ scope: 'week', endDate: WEEK.Domingo, days: [slot('Jueves', 'Lunes')] }));
    expect(logOn('Lunes')).toMatchObject({ status: 'rescheduled', rescheduledToDate: WEEK.Jueves });
  });
});
