import { describe, expect, it } from 'vitest';
import { dismissedAlertRecordId } from '@student-os/shared';
import { gymAdapter } from '../sync/adapters/gym';
import type { AppState, DayOfWeek, GymAttendanceLog, GymRoutine, GymScheduleOverride, UserGymProfile } from '../types';
import { applyRoutineReschedule, findPendingMissedDays, getCurrentWeekDateMap, type RescheduleMode } from './gymAttendance';
import {
  dismissRecovery,
  findEmptiedTrainingDays,
  findRecoverableRoutines,
  restoreRoutine,
  type GymRecoveryState,
} from './gymRecovery';
import { findMissingScheduledGymDays } from './gymScheduleSync';
import { ORDERED_DAYS } from './routineGenerator';

const TODAY = '2026-11-25'; // miércoles
const WEEK_BEFORE = getCurrentWeekDateMap(new Date(2026, 10, 16)); // semana del lunes 16 de noviembre
const TWO_WEEKS_BEFORE = getCurrentWeekDateMap(new Date(2026, 10, 9));
const THIS_WEEK = getCurrentWeekDateMap(new Date(2026, 10, 25));

const PUSH_EXERCISES: GymRoutine['exercises'] = [
  {
    id: 'ex-banca', name: 'Press banca', sets: 4, reps: '8', weightKg: 60, personalRecordKg: 65, restSeconds: 120,
    notes: 'Pausa abajo', completedSets: [false, false, false, false],
    history: [{ date: '2026-11-02', weightKg: 57.5, reps: '8' }, { date: '2026-11-09', weightKg: 60, reps: '8' }],
  },
  { id: 'ex-fondos', name: 'Fondos', sets: 3, reps: '10', completedSets: [false, false, false] },
];

const training = (day: DayOfWeek, name: string, exercises = [{ id: `ex-${day}`, name: 'Remo', sets: 1, reps: '8', completedSets: [false] }]): GymRoutine => ({
  id: `rutina-${day}`, name, dayOfWeek: day, tag: `${name} · 8-12`, exercises,
});
const rest = (day: DayOfWeek): GymRoutine => ({
  id: `rutina-${day}`, name: 'Día de Descanso Activo', dayOfWeek: day, tag: 'Descanso', exercises: [],
});
const profile = (selectedDays: DayOfWeek[], extra: Partial<UserGymProfile> = {}): UserGymProfile => ({
  gymType: 'smart_fit', trainingDaysCount: selectedDays.length, selectedDays, goal: 'fuerza', experience: 'intermedio',
  heightCm: 175, weightKg: 70, bmi: 22.9, bmiCategory: 'normal', configuredAt: '2026-01-01', ...extra,
});

/** Semana sana: lunes, miércoles y viernes de entreno. */
const HEALTHY: GymRecoveryState = {
  gymProfile: profile(['Lunes', 'Miércoles', 'Viernes']),
  gymRoutines: ORDERED_DAYS.map((day) =>
    day === 'Lunes' ? training(day, 'Empuje', PUSH_EXERCISES)
    : day === 'Miércoles' ? training(day, 'Tirón')
    : day === 'Viernes' ? training(day, 'Pierna')
    : rest(day),
  ),
  gymAttendanceLogs: [],
};

/** «Mover solo esta semana» de la versión anterior a la 027, copiado aquí: el código original se elimina en la fase 4. */
function legacyMoveRoutines(routines: GymRoutine[], fromDay: DayOfWeek, toDay: DayOfWeek): GymRoutine[] {
  const source = routines.find((r) => r.dayOfWeek === fromDay)!;
  return routines.map((r) => {
    if (r.dayOfWeek === fromDay) {
      return { id: r.id, name: `Sesión reprogramada al ${toDay}`, dayOfWeek: fromDay, tag: 'Reprogramado', exercises: [] };
    }
    if (r.dayOfWeek !== toDay) return r;
    const tag = source.tag.includes('Reprogramado') ? source.tag : `${source.tag} · Reprogramado`;
    return { ...source, id: r.id, dayOfWeek: toDay, tag };
  });
}

/** Mueve la rutina y guarda la asistencia como lo hacía `App.tsx`, que reescribe el destino de los registros encadenados. */
function move(state: GymRecoveryState, fromDay: DayOfWeek, toDay: DayOfWeek, { week = WEEK_BEFORE } = {}): GymRecoveryState {
  const logs = state.gymAttendanceLogs ?? [];
  const previous = logs.find((l) => l.date === week[fromDay]);
  const target = { rescheduledToDay: toDay, rescheduledToDate: week[toDay] };
  const log: GymAttendanceLog = {
    id: previous?.id ?? `att-${week[fromDay]}-${fromDay}`, date: week[fromDay], dayOfWeek: fromDay,
    routineId: previous?.routineId ?? `gym-${fromDay.toLowerCase()}`,
    routineName: previous?.routineName ?? on(state, fromDay).name, status: 'rescheduled', streakProtected: true, ...target,
  };
  return {
    ...state,
    gymRoutines: legacyMoveRoutines(state.gymRoutines, fromDay, toDay),
    gymAttendanceLogs: [
      ...logs.filter((l) => l.date !== week[fromDay])
        .map((l) => (l.status === 'rescheduled' && l.rescheduledToDate === week[fromDay] ? { ...l, ...target } : l)),
      log,
    ],
  };
}

/** Lunes movido al jueves la semana anterior. */
const DAMAGED: GymRecoveryState = {
  gymProfile: profile(['Lunes', 'Miércoles', 'Viernes']),
  gymRoutines: [
    { id: 'rutina-Lunes', name: 'Sesión reprogramada al Jueves', dayOfWeek: 'Lunes', tag: 'Reprogramado', exercises: [] },
    rest('Martes'),
    training('Miércoles', 'Tirón'),
    { id: 'rutina-Jueves', name: 'Empuje', dayOfWeek: 'Jueves', tag: 'Empuje · 8-12 · Reprogramado', exercises: PUSH_EXERCISES },
    training('Viernes', 'Pierna'),
    rest('Sábado'),
    rest('Domingo'),
  ],
  gymAttendanceLogs: [
    {
      id: 'att-2026-11-16-Lunes', date: '2026-11-16', dayOfWeek: 'Lunes', routineId: 'gym-lunes', routineName: 'Empuje',
      status: 'rescheduled', rescheduledToDay: 'Jueves', rescheduledToDate: '2026-11-19', streakProtected: true,
    },
  ],
};

/** «Correr semana» del lunes al miércoles: el miércoles pasa al jueves y el viernes se queda. */
const SHIFTED: GymRecoveryState = {
  gymProfile: profile(['Lunes', 'Miércoles', 'Viernes']),
  gymRoutines: [
    { id: 'rutina-Lunes', name: 'Sesión reprogramada al Miércoles', dayOfWeek: 'Lunes', tag: 'Reprogramado', exercises: [] },
    rest('Martes'),
    { ...training('Miércoles', 'Empuje', PUSH_EXERCISES), tag: 'Empuje · 8-12 · Reprogramado' },
    { ...training('Miércoles', 'Tirón'), id: 'rutina-Jueves', dayOfWeek: 'Jueves' },
    training('Viernes', 'Pierna'),
    rest('Sábado'),
    rest('Domingo'),
  ],
  gymAttendanceLogs: [
    {
      id: 'att-2026-11-16-Lunes', date: '2026-11-16', dayOfWeek: 'Lunes', routineId: 'gym-lunes', routineName: 'Empuje',
      status: 'rescheduled', rescheduledToDay: 'Miércoles', rescheduledToDate: '2026-11-18', streakProtected: true,
    },
  ],
};

const editRoutine = (state: GymRecoveryState, day: DayOfWeek, changes: Partial<GymRoutine>): GymRecoveryState => ({
  ...state,
  gymRoutines: state.gymRoutines.map((r) => (r.dayOfWeek === day ? { ...r, ...changes } : r)),
});
const withProfile = (state: GymRecoveryState, changes: Partial<UserGymProfile>): GymRecoveryState => ({
  ...state,
  gymProfile: { ...state.gymProfile!, ...changes },
});
const override = (startDate: string, endDate: string, id = 'horario-1'): GymScheduleOverride => ({
  id, scope: 'week', startDate, endDate, days: [{ day: 'Lunes', startTime: '18:00', endTime: '19:00', sourceDay: 'Viernes' }],
});
const offers = (state: GymRecoveryState, today = TODAY) =>
  findRecoverableRoutines(state, today).map((o) => `${o.originDay}<${o.holderDay}`);
const emptied = (state: GymRecoveryState, today = TODAY) => findEmptiedTrainingDays(state, today).map((e) => e.day);
const on = (state: GymRecoveryState, day: DayOfWeek) => state.gymRoutines.find((r) => r.dayOfWeek === day)!;
const accept = (state: GymRecoveryState) => restoreRoutine(state, findRecoverableRoutines(state, TODAY)[0], TODAY);

// Único bloque que usa el código antiguo: al eliminar `applyRoutineReschedule` (027, fase 4) se quita entero.
describe('los datos dañados de estas pruebas son los que deja la función antigua', () => {
  const real = (state: GymRecoveryState, fromDay: DayOfWeek, toDay: DayOfWeek, mode: RescheduleMode = 'move_to_rest') =>
    applyRoutineReschedule({
      fromDay, toDay, mode, routines: state.gymRoutines, gymProfile: state.gymProfile, weekDates: WEEK_BEFORE,
    }).updatedRoutines;

  it('«Mover solo esta semana»: simple, encadenado y sobre un día ya ocupado', () => {
    expect(real(HEALTHY, 'Lunes', 'Jueves')).toEqual(DAMAGED.gymRoutines);
    const first = move(HEALTHY, 'Lunes', 'Martes');
    expect(real(first, 'Martes', 'Jueves')).toEqual(move(first, 'Martes', 'Jueves').gymRoutines);
    expect(real(DAMAGED, 'Miércoles', 'Jueves')).toEqual(move(DAMAGED, 'Miércoles', 'Jueves').gymRoutines);
  });

  it('«Correr semana»', () => {
    expect(real(HEALTHY, 'Lunes', 'Miércoles', 'shift_schedule')).toEqual(SHIFTED.gymRoutines);
  });
});

describe('findRecoverableRoutines (spec 027, C15)', () => {
  it('el ayudante de estas pruebas reproduce el daño escrito a mano', () => {
    expect(move(HEALTHY, 'Lunes', 'Jueves')).toEqual(DAMAGED);
  });

  it('ofrece devolver una rutina movida a un día libre', () => {
    const [offer, ...others] = findRecoverableRoutines(DAMAGED, TODAY);
    expect(others).toEqual([]);
    expect(offer).toMatchObject({ key: '2026-11-16#rutina', movedOn: '2026-11-16', originDay: 'Lunes', holderDay: 'Jueves' });
    expect(offer.before).toEqual({ origin: on(DAMAGED, 'Lunes'), holder: on(DAMAGED, 'Jueves') });
    expect(offer.after).toEqual({ origin: on(HEALTHY, 'Lunes'), holder: on(HEALTHY, 'Jueves') });
  });

  it('sin daño no ofrece nada', () => {
    expect(offers(HEALTHY)).toEqual([]);
  });

  it('ofrece cada rutina movida, en el orden de la semana', () => {
    expect(offers(move(move(HEALTHY, 'Viernes', 'Sábado'), 'Lunes', 'Jueves'))).toEqual(['Lunes<Jueves', 'Viernes<Sábado']);
  });

  it('sigue los movimientos encadenados en la misma semana', () => {
    const chained = move(move(HEALTHY, 'Lunes', 'Martes'), 'Martes', 'Jueves');
    expect(chained.gymAttendanceLogs?.[0].rescheduledToDay).toBe('Jueves');
    expect(offers(chained)).toEqual(['Lunes<Jueves']);
  });

  it('sigue los movimientos encadenados en semanas distintas', () => {
    const chained = move(move(HEALTHY, 'Lunes', 'Martes', { week: TWO_WEEKS_BEFORE }), 'Martes', 'Jueves');
    expect(findRecoverableRoutines(chained, TODAY)).toMatchObject([
      { originDay: 'Lunes', holderDay: 'Jueves', key: '2026-11-09#rutina' },
    ]);
  });

  describe('basta con que falte una condición', () => {
    const cases: Array<[string, GymRecoveryState]> = [
      ['el día de origen ya no es de entreno', withProfile(DAMAGED, { selectedDays: ['Miércoles', 'Viernes'] })],
      ['el día vaciado ya tiene otros ejercicios', editRoutine(DAMAGED, 'Lunes', { exercises: on(HEALTHY, 'Viernes').exercises })],
      ['el día vaciado ya no conserva el nombre de la reprogramación', editRoutine(DAMAGED, 'Lunes', { name: 'Rutina de Lunes' })],
      ['la rutina de destino ya no tiene ejercicios', editRoutine(DAMAGED, 'Jueves', { exercises: [] })],
      ['no queda registro del movimiento', { ...DAMAGED, gymAttendanceLogs: [] }],
      ['el destino es día de entreno', withProfile(DAMAGED, { selectedDays: ['Lunes', 'Miércoles', 'Jueves', 'Viernes'] })],
      ['no hay perfil de gym', { ...DAMAGED, gymProfile: undefined }],
      ['el gym está desactivado', { ...DAMAGED, gymDisabled: true }],
      ['hay un horario temporal vigente', withProfile(DAMAGED, { scheduleOverrides: [override('2026-11-20', TODAY)] })],
      ['hay un cambio de semana vigente', withProfile(DAMAGED, { scheduleOverrides: [override(TODAY, '2026-11-29', 'cambio-semana-1')] })],
      ['hay un cambio de semana que empieza mañana', withProfile(DAMAGED, { scheduleOverrides: [override('2026-11-26', '2026-11-29', 'cambio-semana-1')] })],
      ['el destino guarda ahora otra rutina con otro nombre', editRoutine(DAMAGED, 'Jueves', { name: 'Pierna' })],
      ['el destino guarda una copia hecha con «Siempre», sin la etiqueta del movimiento', editRoutine(DAMAGED, 'Jueves', { tag: 'Empuje · 8-12' })],
    ];
    it.each(cases)('%s', (_, state) => {
      expect(offers(state)).toEqual([]);
    });

    it('el último registro apunta a otro día', () => {
      const [log] = DAMAGED.gymAttendanceLogs!;
      const later: GymAttendanceLog = { ...log, id: 'b', date: '2026-11-09', rescheduledToDay: 'Sábado' };
      expect(offers({ ...DAMAGED, gymAttendanceLogs: [log, later] })).toEqual(['Lunes<Jueves']); // el otro es más antiguo
      const newer = { ...DAMAGED.gymAttendanceLogs![0], date: '2026-11-09' };
      expect(offers({ ...DAMAGED, gymAttendanceLogs: [{ ...later, date: '2026-11-16' }, newer] })).toEqual([]);
    });

    it('otro día terminó en el mismo destino y lo sobrescribió', () => {
      const overwritten = move(move(HEALTHY, 'Lunes', 'Jueves'), 'Miércoles', 'Jueves');
      expect(on(overwritten, 'Jueves').name).toBe('Tirón');
      expect(offers(overwritten)).toEqual([]);
    });

    it('la cadena se rompió: el día de paso recibió otros ejercicios', () => {
      const chained = move(move(HEALTHY, 'Lunes', 'Martes'), 'Martes', 'Jueves');
      expect(offers(editRoutine(chained, 'Martes', { exercises: on(HEALTHY, 'Viernes').exercises }))).toEqual([]);
      expect(offers(editRoutine(chained, 'Martes', { name: 'Día de Descanso Activo' }))).toEqual([]);
    });

    it('la cadena da vueltas sin llegar a ninguna rutina', () => {
      expect(offers(editRoutine(DAMAGED, 'Jueves', { name: 'Sesión reprogramada al Lunes', exercises: [] }))).toEqual([]);
    });
  });

  it('un movimiento de esta semana espera al lunes siguiente', () => {
    const recent = move(HEALTHY, 'Lunes', 'Jueves', { week: THIS_WEEK });
    expect(offers(recent, '2026-11-29')).toEqual([]);
    expect(offers(recent, '2026-11-30')).toEqual(['Lunes<Jueves']);
  });

  it('una cadena con un movimiento de esta semana también espera', () => {
    const chained = move(move(HEALTHY, 'Lunes', 'Martes'), 'Martes', 'Jueves', { week: THIS_WEEK });
    expect(offers(chained)).toEqual([]);
    expect(offers(chained, '2026-11-30')).toEqual(['Lunes<Jueves']);
  });

  it('se ofrece al terminar el horario temporal, y uno anulado no estorba', () => {
    const waiting = withProfile(DAMAGED, { scheduleOverrides: [override('2026-11-20', TODAY), override('2026-12-02', '2026-12-01', 'anulado')] });
    expect(offers(waiting)).toEqual([]);
    expect(offers(waiting, '2026-11-26')).toEqual(['Lunes<Jueves']);
  });

  it('«Correr semana» no se ofrece', () => {
    expect(offers(SHIFTED)).toEqual([]);
  });
});

describe('restoreRoutine', () => {
  it('deja la semana como estaba: nombre, etiqueta, ids, pesos, récords e historial', () => {
    const restored = accept(DAMAGED);
    expect(restored.gymRoutines).toEqual(HEALTHY.gymRoutines);
    expect(on(restored, 'Lunes').exercises).toBe(on(DAMAGED, 'Jueves').exercises);
    expect(restored.gymAttendanceLogs).toBe(DAMAGED.gymAttendanceLogs);
    expect(offers(restored)).toEqual([]);
  });

  it('si el día de esta semana ya pasó, no sale como falta; el de la siguiente sí cuenta', () => {
    const state = withProfile(DAMAGED, { dayStartDates: { Viernes: '2026-11-20' } });
    const restored = accept(state);
    expect(restored.gymProfile).toEqual({ ...state.gymProfile, dayStartDates: { Viernes: '2026-11-20', Lunes: TODAY } });
    const pending = (week: Record<DayOfWeek, string>, today: string) =>
      findPendingMissedDays(restored.gymProfile, restored.gymRoutines, restored.gymAttendanceLogs, week, today).map((p) => p.dayOfWeek);
    expect(pending(THIS_WEEK, TODAY)).toEqual([]);
    expect(pending(getCurrentWeekDateMap(new Date(2026, 11, 1)), '2026-12-01')).toEqual(['Lunes']);
  });

  it.each(['2026-11-23', '2026-11-30'])('si es hoy (%s), cuenta desde ya y el perfil no cambia', (monday) => {
    const restored = restoreRoutine(DAMAGED, findRecoverableRoutines(DAMAGED, monday)[0], monday);
    expect(restored).toEqual({ ...DAMAGED, gymRoutines: HEALTHY.gymRoutines });
  });

  it('si aún no ha llegado, tampoco cambia el perfil', () => {
    const friday = move(HEALTHY, 'Viernes', 'Sábado');
    expect(accept(friday).gymProfile).toBe(friday.gymProfile);
  });

  it('conserva lo registrado al entrenar en el día de destino', () => {
    const exercises = PUSH_EXERCISES.map((ex) => ({ ...ex, weightKg: 62.5, personalRecordKg: 70 }));
    expect(on(accept(editRoutine(DAMAGED, 'Jueves', { exercises })), 'Lunes').exercises).toEqual(exercises);
  });

  it('en una cadena, el día de paso vuelve a descanso', () => {
    expect(accept(move(move(HEALTHY, 'Lunes', 'Martes'), 'Martes', 'Jueves')).gymRoutines).toEqual(HEALTHY.gymRoutines);
  });

  it('no devuelve un nombre provisional: si viajó uno, usa el del día', () => {
    const damaged = move(HEALTHY, 'Lunes', 'Jueves', { week: TWO_WEEKS_BEFORE });
    const again = move(editRoutine(damaged, 'Lunes', { exercises: PUSH_EXERCISES }), 'Lunes', 'Sábado');
    expect(on(again, 'Sábado').name).toBe('Sesión reprogramada al Jueves');
    expect(on(accept(again), 'Lunes')).toMatchObject({
      id: 'rutina-Lunes', name: 'Rutina de Lunes', tag: 'Entrenamiento', exercises: PUSH_EXERCISES,
    });
  });

  it('no cambia nada si el estado cambió entre medias', () => {
    const [offer] = findRecoverableRoutines(DAMAGED, TODAY);
    const changed = [
      editRoutine(DAMAGED, 'Lunes', { name: 'Nueva', exercises: on(HEALTHY, 'Viernes').exercises }),
      editRoutine(DAMAGED, 'Jueves', { exercises: [] }),
      withProfile(DAMAGED, { scheduleOverrides: [override(TODAY, '2026-11-29')] }),
      { ...DAMAGED, gymDisabled: true },
      dismissRecovery(DAMAGED, offer.key),
      move(DAMAGED, 'Jueves', 'Sábado'), // sigue siendo recuperable, pero no es lo que se enseñó
      accept(DAMAGED),
    ];
    for (const state of changed) expect(restoreRoutine(state, offer, TODAY)).toBe(state);
  });
});

describe('dismissRecovery', () => {
  it('no vuelve a preguntar por ese movimiento y no toca las rutinas', () => {
    const state = { ...DAMAGED, dismissedGymScheduleAlerts: ['2026-11-13'] };
    const dismissed = dismissRecovery(state, findRecoverableRoutines(state, TODAY)[0].key);
    expect(dismissed).toEqual({ ...state, dismissedGymScheduleAlerts: ['2026-11-13', '2026-11-16#rutina'] });
    expect(offers(dismissed)).toEqual([]);
    expect(offers(dismissed, '2027-03-01')).toEqual([]);
    expect(dismissRecovery(dismissed, '2026-11-16#rutina')).toBe(dismissed);
  });

  it('un movimiento posterior sí se pregunta', () => {
    const dismissed = dismissRecovery(DAMAGED, '2026-11-16#rutina');
    const again = move(editRoutine(dismissed, 'Lunes', on(HEALTHY, 'Lunes')), 'Lunes', 'Sábado', { week: THIS_WEEK });
    expect(offers(again, '2026-11-30')).toEqual(['Lunes<Sábado']);
  });

  it('la clave no silencia el aviso de calendario de esa fecha, ni al revés', () => {
    const missing = (dismissedDates: string[]) =>
      findMissingScheduledGymDays({
        gymProfile: HEALTHY.gymProfile, routines: HEALTHY.gymRoutines, calendarBlocks: [], googleEvents: [],
        snapshotGoogleEvents: null, isGoogleConnected: false, hasGoogleWeekReady: true, weekDates: WEEK_BEFORE, todayIso: '2026-11-16', dismissedDates,
      }).map((d) => d.dateIso);
    expect(missing([])).toContain('2026-11-16');
    expect(missing(['2026-11-16#rutina', '2026-11-16#vacio'])).toEqual(missing([]));
    expect(offers({ ...DAMAGED, dismissedGymScheduleAlerts: ['2026-11-16'] })).toEqual(['Lunes<Jueves']);
  });

  it.each(['2026-11-16#rutina', '2026-11-16#vacio'])('la clave %s viaja a otro dispositivo sin perderse', (key) => {
    const source = dismissRecovery(DAMAGED, key) as AppState;
    const record = gymAdapter.select(source).find((r) => r.id === dismissedAlertRecordId(key));
    expect(record?.data).toEqual({ kind: 'dismissedAlert', value: key });
    const other = gymAdapter.apply({ ...DAMAGED, dismissedGymScheduleAlerts: ['2026-11-16'] } as AppState, [
      { ...record!, collection: 'gym', updatedAt: '2026-11-25T12:00:00.000Z', deletedAt: null, rev: 1 },
    ]);
    expect(other.dismissedGymScheduleAlerts).toEqual(['2026-11-16', key]);
  });
});

describe('findEmptiedTrainingDays: «Correr semana» solo informa', () => {
  it('dice qué día quedó vacío', () => {
    expect(findEmptiedTrainingDays(SHIFTED, TODAY)).toEqual([{ key: '2026-11-16#vacio', movedOn: '2026-11-16', day: 'Lunes' }]);
  });

  it('no informa de lo que se puede devolver, ni después de rechazarlo', () => {
    expect(emptied(DAMAGED)).toEqual([]);
    const kept = dismissRecovery(DAMAGED, '2026-11-16#rutina');
    expect(emptied(kept)).toEqual([]);
    expect(emptied(withProfile(kept, { selectedDays: ['Lunes', 'Jueves'] }))).toEqual([]);
  });

  it('deja de informar al llenar el día o al responder «Entendido»', () => {
    expect(emptied(editRoutine(SHIFTED, 'Lunes', { exercises: PUSH_EXERCISES }))).toEqual([]);
    expect(emptied(dismissRecovery(SHIFTED, '2026-11-16#vacio'))).toEqual([]);
  });

  it('aplica las mismas exclusiones', () => {
    expect(emptied({ ...SHIFTED, gymDisabled: true })).toEqual([]);
    expect(emptied(withProfile(SHIFTED, { scheduleOverrides: [override(TODAY, '2026-11-29', 'cambio-semana-1')] }))).toEqual([]);
    expect(emptied(SHIFTED, '2026-11-22')).toEqual([]); // misma semana
    expect(emptied(SHIFTED, '2026-11-23')).toEqual(['Lunes']);
    expect(emptied({ ...SHIFTED, gymAttendanceLogs: [] })).toEqual([]);
  });
});
