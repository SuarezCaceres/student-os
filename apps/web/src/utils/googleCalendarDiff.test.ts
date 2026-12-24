// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import type { GoogleCalendarEvent } from '../services/googleCalendar';
import {
  GOOGLE_SNAPSHOT_STORAGE_KEY,
  clearGoogleEventsSnapshot,
  diffGoogleEvents,
  loadGoogleEventsSnapshot,
  saveGoogleEventsSnapshot,
} from './googleCalendarDiff';

const LAST_WEEK = '2026-11-16';
const THIS_WEEK = '2026-11-23';

/** Sesión de los lunes a las 18:00; `weekStart` es ese lunes. */
const session = (weekStart: string): GoogleCalendarEvent => ({
  id: `gym_${weekStart}`,
  title: 'Gym: Pecho',
  day: 'Lunes',
  dateIso: weekStart,
  startTime: '18:00',
  endTime: '19:00',
});

beforeEach(() => localStorage.clear());

describe('instantánea de Google con su semana (spec 027, C7)', () => {
  it('guarda la semana y se recupera dentro de ella', () => {
    saveGoogleEventsSnapshot([session(THIS_WEEK)], THIS_WEEK);
    expect(loadGoogleEventsSnapshot(THIS_WEEK)).toEqual([session(THIS_WEEK)]);
    expect(JSON.parse(localStorage.getItem(GOOGLE_SNAPSHOT_STORAGE_KEY)!)).toMatchObject({ weekStart: THIS_WEEK });
  });

  it('descarta la de otra semana, que daría por borradas y añadidas todas las sesiones', () => {
    // Lo que se anunciaba antes de descartarla.
    expect(diffGoogleEvents([session(LAST_WEEK)], [session(THIS_WEEK)]).map((c) => c.kind).sort()).toEqual(['added', 'deleted']);

    saveGoogleEventsSnapshot([session(LAST_WEEK)], LAST_WEEK);
    expect(loadGoogleEventsSnapshot(THIS_WEEK)).toBeNull();
  });

  it('distingue una semana sin eventos de no tener instantánea', () => {
    expect(loadGoogleEventsSnapshot(THIS_WEEK)).toBeNull();
    saveGoogleEventsSnapshot([], THIS_WEEK);
    expect(loadGoogleEventsSnapshot(THIS_WEEK)).toEqual([]);
  });

  it.each([
    ['el formato antiguo, sin semana', JSON.stringify({ savedAt: '2026-11-22T10:00:00.000Z', events: [session(LAST_WEEK)] })],
    ['un JSON roto', '{'],
    ['un valor nulo', 'null'],
    ['una instantánea sin eventos', JSON.stringify({ weekStart: THIS_WEEK })],
  ])('descarta %s sin fallar, y la siguiente se guarda bien', (_what, stored) => {
    localStorage.setItem(GOOGLE_SNAPSHOT_STORAGE_KEY, stored);
    expect(loadGoogleEventsSnapshot(THIS_WEEK)).toBeNull();

    saveGoogleEventsSnapshot([session(THIS_WEEK)], THIS_WEEK);
    expect(loadGoogleEventsSnapshot(THIS_WEEK)).toEqual([session(THIS_WEEK)]);
  });

  it('se borra al cerrar sesión', () => {
    saveGoogleEventsSnapshot([session(THIS_WEEK)], THIS_WEEK);
    clearGoogleEventsSnapshot();
    expect(loadGoogleEventsSnapshot(THIS_WEEK)).toBeNull();
  });

  it('dentro de la misma semana sigue avisando de los cambios reales', () => {
    saveGoogleEventsSnapshot([session(THIS_WEEK)], THIS_WEEK);
    const moved = { ...session(THIS_WEEK), startTime: '20:00', endTime: '21:00' };
    expect(diffGoogleEvents(loadGoogleEventsSnapshot(THIS_WEEK)!, [moved])).toMatchObject([
      { kind: 'moved', previousStartTime: '18:00', startTime: '20:00' },
    ]);
  });
});
