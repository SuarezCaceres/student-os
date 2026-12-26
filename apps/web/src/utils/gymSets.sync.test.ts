import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { gymAdapter } from '../sync/adapters/gym';
import { FakeServer, createDevice } from '../sync/__tests__/helpers';
import type { SyncAdapter } from '../sync/adapterTypes';
import type { AppState, DayOfWeek, GymRoutine } from '../types';
import { routineOn, saveDayLog, toggleSetOn, withLegacySets } from './gymSessions';
import { getWeekDateMapFor } from './gymAttendance';
import { addIsoDays } from './gymScheduleSync';
import { dayOfWeekOf } from './gymPlan';

/** Series por fecha con el motor de sync real y un servidor simulado que valida el contrato (spec 027, C16 a C18). */

const MONDAY = '2026-11-16';
const WEDNESDAY = '2026-11-18';
const DAYS: DayOfWeek[] = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

const routine = (day: DayOfWeek, exercises = 2, sets = 2): GymRoutine => ({
  id: `gym-${day.toLowerCase()}`, name: `Rutina ${day}`, dayOfWeek: day, tag: 'Fuerza',
  exercises: Array.from({ length: exercises }, (_, i) => ({
    id: `ex-${day}-${i}`, name: `Press inclinado con mancuernas ${i}`, sets, reps: '8', completedSets: Array<boolean>(sets).fill(false),
  })),
});

const withGym = (s: AppState): AppState => ({ ...s, gymProfile: undefined, gymRoutines: DAYS.map((d) => routine(d)), gymAttendanceLogs: [] });
const mark = (date: string, set = 0) => (s: AppState): AppState => ({
  ...s, gymAttendanceLogs: toggleSetOn(s, date, `ex-${dayOfWeekOf(date)}-0`, set, date),
});
const marks = (s: AppState, date: string) => routineOn(s, date, date)?.exercises[0].completedSets;

async function pair(adapterB: SyncAdapter = gymAdapter) {
  const server = new FakeServer();
  const clock = { t: Date.parse('2026-11-18T10:00:00Z') };
  const online = { a: { value: true }, b: { value: true } };
  const now = () => clock.t;
  const a = createDevice({ server, now, adapters: [gymAdapter], online: online.a });
  const b = createDevice({ server, now, adapters: [adapterB], online: online.b });
  await a.start();
  await b.start();
  clock.t += 1000;
  a.edit(withGym);
  await a.engine.syncNow();
  await b.engine.syncNow();
  return { server, clock, online, a, b };
}

describe('dos dispositivos sin conexión (C16)', () => {
  it('cada uno marca en una fecha y al sincronizar los dos ven las dos', async () => {
    const { clock, online, a, b } = await pair();
    online.a.value = online.b.value = false;
    clock.t += 1000;
    a.edit(mark(MONDAY));
    clock.t += 1000;
    b.edit(mark(WEDNESDAY, 1));
    online.a.value = online.b.value = true;
    await a.engine.syncNow();
    await b.engine.syncNow();
    await a.engine.syncNow();
    for (const device of [a, b]) {
      expect(marks(device.holder.current, MONDAY)).toEqual([true, false]);
      expect(marks(device.holder.current, WEDNESDAY)).toEqual([false, true]);
    }
  });

  it('en la misma fecha gana la última edición y los dos acaban igual, con un solo registro', async () => {
    const { server, clock, online, a, b } = await pair();
    online.a.value = online.b.value = false;
    clock.t += 1000;
    a.edit(mark(MONDAY, 0));
    clock.t += 1000;
    b.edit(mark(MONDAY, 1));
    online.a.value = online.b.value = true;
    await a.engine.syncNow();
    await b.engine.syncNow();
    await a.engine.syncNow();
    for (const device of [a, b]) expect(marks(device.holder.current, MONDAY)).toEqual([false, true]);
    expect(server.live('gym').filter((r) => r.id.startsWith('att-')).map((r) => r.id)).toEqual([`att-${MONDAY}`]);
  });
});

describe('un dispositivo con la versión anterior (C17)', () => {
  // La versión anterior valida con el contrato sin `sets`: lo descarta al recibir y no lo sube.
  const withoutSets = <T extends { data: unknown }>(record: T): T => {
    const data = record.data as { kind?: string; value?: Record<string, unknown> } | null;
    if (data?.kind !== 'attendanceLog') return record;
    const value = { ...data.value };
    delete value.sets;
    return { ...record, data: { ...data, value } };
  };
  const oldAdapter: SyncAdapter = {
    ...gymAdapter,
    select: (state) => gymAdapter.select(state).map(withoutSets),
    apply: (state, records) => gymAdapter.apply(state, records.map(withoutSets)),
  };
  /** Así marcaba una serie: dentro de la rutina y sin fecha. */
  const oldMark = (s: AppState): AppState => ({
    ...s,
    gymRoutines: s.gymRoutines.map((r) =>
      r.dayOfWeek === 'Viernes' ? { ...r, exercises: r.exercises.map((ex) => ({ ...ex, completedSets: [true, true] })) } : r,
    ),
  });

  it('al marcar una serie no borra las de otras fechas, y su marca no aparece en ninguna semana', async () => {
    const { clock, a, b } = await pair(oldAdapter);
    clock.t += 1000;
    a.edit(mark(MONDAY));
    a.edit(mark(WEDNESDAY, 1));
    await a.engine.syncNow();
    await b.engine.syncNow();
    clock.t += 1000;
    b.edit(oldMark);
    await b.engine.syncNow();
    await a.engine.syncNow();

    const state = a.holder.current;
    expect(state.gymRoutines.find((r) => r.dayOfWeek === 'Viernes')?.exercises[0].completedSets).toEqual([true, true]);
    expect(marks(state, MONDAY)).toEqual([true, false]);
    expect(marks(state, WEDNESDAY)).toEqual([false, true]);
    expect(marks(state, '2026-11-20')).toEqual([false, false]);
    expect(marks(state, '2026-11-27')).toEqual([false, false]);
  });

  it.each([
    ['la primera semana', [MONDAY]],
    ['semanas después', ['2026-11-02', '2026-11-09', MONDAY]],
  ])('al actualizarse %s no sustituye las series de los demás por sus marcas viejas (C14)', async (_, dates) => {
    const { server, clock, a, b } = await pair(oldAdapter);
    clock.t += 1000;
    a.edit((s) => ({
      ...s,
      gymRoutines: s.gymRoutines.map((r) => ({ ...r, exercises: r.exercises.map((ex) => ({ ...ex, completedSets: [true, false] })) })),
    }));
    for (const date of dates) {
      clock.t += 1000;
      a.edit(mark(date, 0));
      a.edit(mark(date, 1));
      a.edit((s) => ({
        ...s,
        gymAttendanceLogs: saveDayLog(s, date, date, () => ({
          dayOfWeek: 'Lunes', routineId: 'gym-lunes', routineName: 'Rutina Lunes', status: 'completed',
        })),
      }));
      await a.engine.syncNow();
      await b.engine.syncNow();
    }
    expect(b.holder.current.gymAttendanceLogs?.every((log) => log.sets === undefined)).toBe(true);

    // Recarga con la versión nueva: mismos datos guardados; tras sincronizar, convierte lo que crea antiguo.
    clock.t += 60_000;
    const updated = createDevice({ server, now: () => clock.t, adapters: [gymAdapter], storage: b.storage, initial: b.holder.current });
    await updated.start();
    updated.edit((s) => ({ ...s, gymAttendanceLogs: withLegacySets(s, WEDNESDAY) }));
    await updated.engine.syncNow();
    await a.engine.syncNow();
    expect(marks(a.holder.current, MONDAY)).toEqual([true, true]);
  });
});

describe('un año de entrenos (C18)', () => {
  it('ningún registro se acerca a 64 KB y las series llegan enteras al otro dispositivo', async () => {
    const { server, clock, a, b } = await pair();
    const dates = Array.from({ length: 52 }, (_, week) => getWeekDateMapFor(addIsoDays('2025-11-17', week * 7))).flatMap((w) => DAYS.map((d) => w[d]));
    clock.t += 1000;
    a.edit((s) => {
      const gymRoutines = DAYS.map((d) => routine(d, 8, 5));
      const gymAttendanceLogs = dates.reduce(
        (logs, date) =>
          saveDayLog({ gymRoutines, gymAttendanceLogs: logs }, date, date, () => ({
            dayOfWeek: dayOfWeekOf(date), routineId: 'r', routineName: 'Rutina', status: 'completed',
            sets: gymRoutines[0].exercises.map((ex) => ({ exerciseId: ex.id, name: ex.name, done: [true, true, false, true, true] })),
          })),
        s.gymAttendanceLogs ?? [],
      );
      return { ...s, gymRoutines, gymAttendanceLogs };
    });
    await a.engine.syncNow();
    await b.engine.syncNow();

    const sizes = server.live('gym').map((r) => new TextEncoder().encode(JSON.stringify(r.data)).length);
    expect(Math.max(...sizes)).toBeLessThan(64 * 1024 / 4);
    expect(a.engine.getStatus().pending).toBe(0);
    expect(b.holder.current.gymAttendanceLogs).toHaveLength(312);
    expect(b.holder.current.gymAttendanceLogs).toEqual(a.holder.current.gymAttendanceLogs);
  });
});
