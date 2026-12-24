// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DayOfWeek, GymAttendanceLog, GymScheduleOverride, UserGymProfile } from '../types';
import { endOverridesBefore, needsGoogleSync, pruneOverrides } from '../utils/gymPlan';
import { getCurrentWeekDateMap } from '../utils/gymAttendance';
import { addIsoDays } from '../utils/gymScheduleSync';
import { getMoveOptions, getWeekChangeNeeds, moveSessions } from '../utils/gymWeekChange';
import { buildExceptionLines, buildWeeklyRecurrenceRule, updateSeriesExceptions, upsertGoogleGymEvent } from './googleCalendar';
import { publishHabitualSchedule, syncOverridesToGoogle } from './gymScheduleGoogle';

/**
 * Google Calendar en memoria: expande series semanales con `UNTIL` y `EXDATE` igual que el real. Las pruebas miran qué
 * sesiones ve la persona en su calendario, no qué peticiones se hicieron.
 */
interface StoredEvent {
  id: string;
  summary: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  recurrence?: string[];
  recurringEventId?: string;
  originalStartTime?: { dateTime: string; timeZone: string };
  extendedProperties?: unknown;
}

const store = new Map<string, StoredEvent>();
let nextId = 0;
let failWhen: (method: string, body: string) => boolean = () => false;

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hour = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const wall = (d: Date) => `${iso(d).replaceAll('-', '')}T${hour(d).replace(':', '')}00`;
const CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

function expand(event: StoredEvent, untilIso: string): StoredEvent[] {
  if (!event.recurrence) return [event];
  const rule = event.recurrence.find((line) => line.startsWith('RRULE:')) ?? '';
  const days = /BYDAY=([A-Z,]+)/.exec(rule)?.[1].split(',') ?? [];
  const u = /UNTIL=(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z/.exec(rule);
  const until = u ? Date.UTC(+u[1], +u[2] - 1, +u[3], +u[4], +u[5], +u[6]) : Infinity;
  const excluded = event.recurrence.filter((l) => l.startsWith('EXDATE')).flatMap((l) => l.split(':')[1].split(','));
  const first = new Date(event.start.dateTime);
  const length = Date.parse(event.end.dateTime) - first.getTime();
  const out: StoredEvent[] = [];
  for (const d = new Date(first); iso(d) <= untilIso; d.setDate(d.getDate() + 1)) {
    if (d.getTime() > until || !days.includes(CODES[d.getDay()]) || excluded.includes(wall(d))) continue;
    const id = `${event.id}_${wall(d)}`;
    if ([...store.values()].some((e) => e.recurringEventId === event.id && e.id === id)) continue;
    const start = { dateTime: d.toISOString(), timeZone: event.start.timeZone };
    const end = { dateTime: new Date(d.getTime() + length).toISOString(), timeZone: event.start.timeZone };
    out.push({ ...event, id, recurrence: undefined, recurringEventId: event.id, originalStartTime: start, start, end });
  }
  return out;
}

const json = (body: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), { status });

vi.mock('./googleCloud', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./googleCloud')>()),
  googleCloudFetch: async (path: string, init: { method?: string; body?: string } = {}) => {
    const method = init.method ?? 'GET';
    if (failWhen(method, init.body ?? '')) return json({ error: { message: 'sin servicio' } }, 503);
    const url = new URL(path, 'http://google.test/');
    const id = decodeURIComponent(url.pathname.split('/events')[1]?.slice(1) ?? '');
    if (method === 'GET' && !id) {
      const min = Date.parse(url.searchParams.get('timeMin') ?? '');
      const max = Date.parse(url.searchParams.get('timeMax') ?? '');
      const items = [...store.values()]
        .flatMap((e) => expand(e, iso(new Date(max))))
        .filter((e) => Date.parse(e.start.dateTime) >= min && Date.parse(e.start.dateTime) < max);
      return json({ items });
    }
    if (method === 'POST') {
      const event = { ...JSON.parse(init.body ?? '{}'), id: `ev${++nextId}` } as StoredEvent;
      store.set(event.id, event);
      return json(event);
    }
    const event = store.get(id);
    if (!event) return json({}, 404);
    if (method === 'DELETE') store.delete(id);
    if (method === 'PATCH') store.set(id, { ...event, ...JSON.parse(init.body ?? '{}') });
    return method === 'DELETE' ? json({}, 204) : json(store.get(id));
  },
}));

const TODAY = '2026-12-17'; // jueves
const WEEK = getCurrentWeekDateMap(new Date(2026, 11, 17));
const DETAILS = { titleFor: (day: DayOfWeek) => `Gym: ${day}`, reminderMinutes: [60] };
const TOKEN = 'marcador';

/** «fecha hora título» de lo que se ve entre dos fechas. */
function seen(from: string, to: string): string[] {
  return [...store.values()]
    .flatMap((e) => expand(e, to))
    .map((e) => `${iso(new Date(e.start.dateTime))} ${hour(new Date(e.start.dateTime))} ${e.summary}`)
    .filter((line) => line.slice(0, 10) >= from && line.slice(0, 10) <= to)
    .sort();
}

const addSeries = async (day: DayOfWeek, firstDate: string) =>
  (await upsertGoogleGymEvent(TOKEN, {
    title: `Gym: ${day}`, dateIso: firstDate, startTime: '18:00', endTime: '19:00', studentOsCategory: 'gym',
    recurrence: buildWeeklyRecurrenceRule([day]),
  })).eventId;

const temporary = (patch: Partial<GymScheduleOverride> = {}): GymScheduleOverride => ({
  id: 'o1', scope: 'week', startDate: TODAY, endDate: '2026-12-20',
  days: [{ day: 'Sábado', startTime: '09:00', endTime: '10:00', sourceDay: 'Lunes' }], ...patch,
});

beforeEach(async () => {
  store.clear();
  nextId = 0;
  failWhen = () => false;
  await addSeries('Lunes', '2026-11-02');
  await addSeries('Viernes', '2026-11-06');
});

const sync = (overrides: GymScheduleOverride[], today = TODAY) => syncOverridesToGoogle(TOKEN, overrides, DETAILS, today);

describe('publicar un horario temporal (C8)', () => {
  it('cambia solo las fechas del periodo: antes y después sigue el habitual', async () => {
    const before = seen('2026-11-02', '2026-12-16');
    const result = await sync([temporary()]);
    expect(result.status).toBe('ok');
    expect(seen('2026-11-02', '2026-12-16')).toEqual(before);
    expect(seen(TODAY, '2026-12-28')).toEqual([
      '2026-12-19 09:00 Gym: Lunes',
      '2026-12-21 18:00 Gym: Lunes',
      '2026-12-25 18:00 Gym: Viernes',
      '2026-12-28 18:00 Gym: Lunes',
    ]);
    expect(result.overrides[0].google).toMatchObject({ synced: true, events: [{ day: 'Sábado' }] });
  });

  it('en cuatro semanas repite los días elegidos hasta la fecha límite y no más', async () => {
    await sync([temporary({ scope: 'month', endDate: '2027-01-13' })]);
    expect(seen(TODAY, '2027-01-18')).toEqual([
      '2026-12-19 09:00 Gym: Lunes',
      '2026-12-26 09:00 Gym: Lunes',
      '2027-01-02 09:00 Gym: Lunes',
      '2027-01-09 09:00 Gym: Lunes',
      '2027-01-15 18:00 Gym: Viernes',
      '2027-01-18 18:00 Gym: Lunes',
    ]);
  });

  it('sin días, el periodo queda libre', async () => {
    await sync([temporary({ days: [] })]);
    expect(seen(TODAY, '2026-12-20')).toEqual([]);
    expect(seen('2026-12-21', '2026-12-21')).toHaveLength(1);
  });

  it('respeta una sesión suelta que la persona reprogramó', async () => {
    await upsertGoogleGymEvent(TOKEN, { title: 'Gym: suelta', dateIso: '2026-12-20', startTime: '11:00', endTime: '12:00', studentOsCategory: 'gym' });
    await sync([temporary({ days: [] })]);
    expect(seen(TODAY, '2026-12-20')).toEqual(['2026-12-20 11:00 Gym: suelta']);
  });
});

describe('volver al habitual y sustituir (C5, C9)', () => {
  const end = (overrides: GymScheduleOverride[], today: string) => pruneOverrides(endOverridesBefore(overrides, today), today);

  it('anularlo el mismo día deja Google como al principio', async () => {
    const before = seen('2026-11-02', '2027-01-31');
    const { overrides } = await sync([temporary()]);
    const undone = await sync(end(overrides, TODAY));
    expect(undone.status).toBe('ok');
    expect(seen('2026-11-02', '2027-01-31')).toEqual(before);
    expect(pruneOverrides(undone.overrides, TODAY)).toEqual([]);
  });

  it('a mitad de las cuatro semanas conserva lo entrenado y recupera el resto', async () => {
    const { overrides } = await sync([temporary({ scope: 'month', endDate: '2027-01-13' })]);
    await sync(end(overrides, '2026-12-28'), '2026-12-28');
    expect(seen(TODAY, '2027-01-04')).toEqual([
      '2026-12-19 09:00 Gym: Lunes',
      '2026-12-26 09:00 Gym: Lunes',
      '2026-12-28 18:00 Gym: Lunes',
      '2027-01-01 18:00 Gym: Viernes',
      '2027-01-04 18:00 Gym: Lunes',
    ]);
  });

  it('recupera una sesión habitual que la persona había movido a mano', async () => {
    const viernes = [...store.values()].find((e) => e.summary === 'Gym: Viernes')!;
    const original = expand(viernes, '2026-12-18').at(-1)!;
    const at = (h: number) => ({ dateTime: new Date(2026, 11, 18, h).toISOString(), timeZone: original.start.timeZone });
    store.set(original.id, { ...original, start: at(7), end: at(8) });
    expect(seen('2026-12-18', '2026-12-18')).toEqual(['2026-12-18 07:00 Gym: Viernes']);

    const { overrides } = await sync([temporary()]);
    expect(seen('2026-12-18', '2026-12-18').filter((l) => l.includes('07:00'))).toEqual([]);
    await sync(end(overrides, TODAY));
    expect(seen('2026-12-18', '2026-12-18')).toContain('2026-12-18 07:00 Gym: Viernes');
  });

  it('volver al habitual cuando ya no quedan sesiones habituales que recuperar quita igual las temporales', async () => {
    const { overrides } = await sync([temporary({ days: [{ day: 'Sábado', startTime: '09:00', endTime: '10:00', sourceDay: 'Lunes' }, { day: 'Domingo', startTime: '09:00', endTime: '10:00', sourceDay: 'Viernes' }] })]);
    const saturday = '2026-12-19';
    const ended = end(overrides, saturday);
    expect(ended.some((o) => needsGoogleSync(o, saturday))).toBe(true);
    const undone = await sync(ended, saturday);
    expect(undone.status).toBe('ok');
    expect(seen(TODAY, '2026-12-21')).toEqual(['2026-12-21 18:00 Gym: Lunes']);
    expect(undone.overrides.some((o) => needsGoogleSync(o, saturday))).toBe(false);
  });

  it('cambiar un temporal por otro no deja restos del primero', async () => {
    const { overrides } = await sync([temporary()]);
    const next = temporary({ id: 'o2', days: [{ day: 'Domingo', startTime: '08:00', endTime: '09:00', sourceDay: 'Viernes' }] });
    const replaced = await sync([...end(overrides, TODAY), next]);
    expect(seen(TODAY, '2026-12-21')).toEqual(['2026-12-20 08:00 Gym: Viernes', '2026-12-21 18:00 Gym: Lunes']);
    // Y volver al habitual recupera lo que había quitado el primero.
    await sync(end(pruneOverrides(replaced.overrides, TODAY), TODAY));
    expect(seen(TODAY, '2026-12-21')).toEqual(['2026-12-18 18:00 Gym: Viernes', '2026-12-21 18:00 Gym: Lunes']);
  });
});

describe('mover y correr la semana (spec 027, C12)', () => {
  // Semana del lunes 14 al domingo 20; hoy es jueves 17. Series habituales: lunes, viernes y domingo a las 18:00.
  const HABITUAL_DAYS: DayOfWeek[] = ['Lunes', 'Viernes', 'Domingo'];
  const PROFILE = {
    selectedDays: HABITUAL_DAYS,
    habitualSlots: HABITUAL_DAYS.map((day) => ({ day, startTime: '18:00', endTime: '19:00' })),
  } as UserGymProfile;
  const NEXT_WEEKS = ['2026-12-21 18:00 Gym: Lunes', '2026-12-25 18:00 Gym: Viernes', '2026-12-27 18:00 Gym: Domingo'];
  let now = 0;

  interface Saved { overrides: GymScheduleOverride[]; logs: GymAttendanceLog[] }
  const EMPTY: Saved = { overrides: [], logs: [] };

  /** Mueve como la app: guarda el cambio y la asistencia, sin publicar. */
  const move = (saved: Saved, fromDay: DayOfWeek, toDay: DayOfWeek, today = TODAY, withRoutine = HABITUAL_DAYS): Saved => {
    const context = {
      profile: { ...PROFILE, scheduleOverrides: saved.overrides },
      routines: withRoutine.map((day) => ({ id: day, name: day, dayOfWeek: day, tag: '', exercises: [{ id: day, name: day, sets: 1, reps: '8', completedSets: [false] }] })),
      logs: saved.logs, weekDates: WEEK, todayIso: today, occupancy: { calendarBlocks: [] },
    };
    const mode = getMoveOptions(context, fromDay).find((o) => o.targetDay === toDay)!.mode;
    const result = moveSessions(context, { fromDay, toDay, mode, nowMs: ++now, hasGoogleLink: true });
    if (result.kind !== 'week-change') throw new Error('No se pudo mover');
    const changed = result.attendance.map((a): GymAttendanceLog => ({
      id: a.date, date: a.date, dayOfWeek: a.day, routineId: a.day, routineName: a.day, status: a.status,
      ...(a.status === 'rescheduled' ? { rescheduledToDay: a.toDay, rescheduledToDate: a.toDate } : {}),
    }));
    return { overrides: result.scheduleOverrides, logs: [...saved.logs.filter((l) => !changed.some((c) => c.date === l.date)), ...changed] };
  };
  const publish = async (saved: Saved, today = TODAY) => {
    const needs = Object.fromEntries(saved.overrides.map((o) => [o.id, getWeekChangeNeeds(PROFILE, o, saved.logs)]));
    const result = await syncOverridesToGoogle(TOKEN, saved.overrides, DETAILS, today, needs);
    return { result, saved: { ...saved, overrides: result.overrides } };
  };
  const week = () => seen('2026-12-14', '2026-12-20');
  const habitualSeries = () => ['ev1', 'ev2', 'ev3'].map((id) => store.get(id)?.recurrence?.join() ?? '');

  beforeEach(async () => {
    await addSeries('Domingo', '2026-11-08');
  });
  afterEach(() => {
    // Pase lo que pase, la serie habitual no se corta y las demás semanas no cambian.
    expect(habitualSeries().every((rule) => rule.includes('RRULE') && !rule.includes('UNTIL'))).toBe(true);
    expect(seen('2026-12-07', '2026-12-13')).toEqual(['2026-12-07 18:00 Gym: Lunes', '2026-12-11 18:00 Gym: Viernes', '2026-12-13 18:00 Gym: Domingo']);
    expect(seen('2026-12-21', '2026-12-27')).toEqual(NEXT_WEEKS);
  });

  it('mueve la sesión sin duplicarla y no toca las que siguen en su sitio', async () => {
    const { result } = await publish(move(EMPTY, 'Viernes', 'Sábado'));
    expect(result.status).toBe('ok');
    expect(week()).toEqual(['2026-12-14 18:00 Gym: Lunes', '2026-12-19 18:00 Gym: Viernes', '2026-12-20 18:00 Gym: Domingo']);
    expect(store.size).toBe(4);
    expect(habitualSeries()[2]).not.toContain('EXDATE');
  });

  it('al correr la semana salen todas en su fecha nueva', async () => {
    await publish(move(EMPTY, 'Lunes', 'Viernes'));
    expect(week()).toEqual(['2026-12-18 18:00 Gym: Lunes', '2026-12-19 18:00 Gym: Viernes', '2026-12-20 18:00 Gym: Domingo']);
  });

  it('quita el original de un día que ya pasó, y solo ese (decisión 3)', async () => {
    const { saved } = await publish(move(EMPTY, 'Lunes', 'Sábado'));
    expect(week()).toEqual(['2026-12-18 18:00 Gym: Viernes', '2026-12-19 18:00 Gym: Lunes', '2026-12-20 18:00 Gym: Domingo']);
    // Al moverla otra vez el lunes sigue sin volver.
    await publish(move(saved, 'Sábado', 'Jueves'));
    expect(week()).toEqual(['2026-12-17 18:00 Gym: Lunes', '2026-12-18 18:00 Gym: Viernes', '2026-12-20 18:00 Gym: Domingo']);
  });

  it('mover dos veces no deja restos, tampoco del día que ya pasó', async () => {
    const first = await publish(move(EMPTY, 'Lunes', 'Jueves'));
    await publish(move(first.saved, 'Jueves', 'Sábado', '2026-12-18'), '2026-12-18');
    expect(week()).toEqual(['2026-12-18 18:00 Gym: Viernes', '2026-12-19 18:00 Gym: Lunes', '2026-12-20 18:00 Gym: Domingo']);
  });

  it('devolver una sesión a su día recupera la habitual', async () => {
    const before = week();
    const first = await publish(move(EMPTY, 'Viernes', 'Sábado'));
    const { result } = await publish(move(first.saved, 'Sábado', 'Viernes'));
    expect(week()).toEqual(before);
    expect(habitualSeries().join()).not.toContain('EXDATE');
    expect(store.size).toBe(3);
    expect(result.overrides.some((o) => needsGoogleSync(o, TODAY))).toBe(false);
  });

  it('un segundo movimiento después de entrenar hoy publica el cambio nuevo', async () => {
    const first = await publish(move(EMPTY, 'Lunes', 'Jueves'));
    const trained: GymAttendanceLog = { id: 'hoy', date: TODAY, dayOfWeek: 'Jueves', routineId: 'Lunes', routineName: 'Lunes', status: 'completed' };
    const second = move({ ...first.saved, logs: [...first.saved.logs, trained] }, 'Viernes', 'Sábado');
    expect(second.overrides.map((o) => [o.startDate, o.endDate])).toEqual([[TODAY, TODAY], ['2026-12-18', '2026-12-20']]);
    await publish(second);
    expect(week()).toEqual(['2026-12-17 18:00 Gym: Lunes', '2026-12-19 18:00 Gym: Viernes', '2026-12-20 18:00 Gym: Domingo']);
  });

  it.each(['POST', 'PATCH', 'DELETE'])('si falla %s, el reintento lo termina sin duplicar', async (failing) => {
    const first = await publish(move(EMPTY, 'Lunes', 'Jueves'));
    const second = move(first.saved, 'Jueves', 'Viernes');
    failWhen = (method) => method === failing;
    const broken = await publish(second);
    expect(broken.result.status).not.toBe('ok');
    expect(broken.saved.overrides.some((o) => needsGoogleSync(o, TODAY))).toBe(true);
    failWhen = () => false;
    expect((await publish(broken.saved)).result.status).toBe('ok');
    expect(week()).toEqual(['2026-12-18 18:00 Gym: Lunes', '2026-12-19 18:00 Gym: Viernes', '2026-12-20 18:00 Gym: Domingo']);
  });

  it('un cambio hecho sin conexión y publicado días después quita también el original que pasó', async () => {
    const offline = move(EMPTY, 'Viernes', 'Sábado');
    await publish(offline, '2026-12-19');
    expect(week()).toEqual(['2026-12-14 18:00 Gym: Lunes', '2026-12-19 18:00 Gym: Viernes', '2026-12-20 18:00 Gym: Domingo']);
  });

  it('sustituye el evento suelto de una reprogramación anterior a la spec 027', async () => {
    // La versión anterior dejaba la rutina del lunes guardada en el sábado.
    const { eventId } = await upsertGoogleGymEvent(TOKEN, { title: 'Gym: Lunes', dateIso: '2026-12-19', startTime: '11:00', endTime: '12:00', studentOsCategory: 'gym' });
    const old: GymAttendanceLog = {
      id: 'l', date: '2026-12-14', dayOfWeek: 'Lunes', routineId: 'Lunes', routineName: 'Lunes', status: 'rescheduled',
      rescheduledToDay: 'Sábado', rescheduledToDate: '2026-12-19', rescheduledSlotStart: '11:00', rescheduledSlotEnd: '12:00', googleEventId: eventId,
    };
    const { result } = await publish(move({ overrides: [], logs: [old] }, 'Viernes', 'Jueves', TODAY, ['Sábado', 'Viernes', 'Domingo']));
    expect(result.removedEventIds).toEqual([eventId]);
    expect(week()).toEqual(['2026-12-17 18:00 Gym: Viernes', '2026-12-19 11:00 Gym: Sábado', '2026-12-20 18:00 Gym: Domingo']);
  });

  it('volver al habitual desde un temporal posterior recupera la semana', async () => {
    const { saved } = await publish(move(EMPTY, 'Viernes', 'Sábado'));
    const next = temporary({ days: [] });
    const replaced = await publish({ ...saved, overrides: [...endOverridesBefore(saved.overrides, TODAY), next] });
    expect(week()).toEqual(['2026-12-14 18:00 Gym: Lunes']);
    await publish({ ...saved, overrides: endOverridesBefore(replaced.saved.overrides, TODAY) });
    expect(week()).toEqual(['2026-12-14 18:00 Gym: Lunes', '2026-12-18 18:00 Gym: Viernes', '2026-12-20 18:00 Gym: Domingo']);
  });
});

describe('cambio de semana y horario habitual nuevo (spec 027)', () => {
  it('la semana sigue como se movió y el habitual nuevo empieza el lunes', async () => {
    const change: GymScheduleOverride = {
      id: 'cambio-semana-1', scope: 'week', startDate: TODAY, endDate: '2026-12-20',
      days: [{ day: 'Viernes', startTime: '18:00', endTime: '19:00', sourceDay: 'Viernes' }, { day: 'Sábado', startTime: '09:00', endTime: '10:00', sourceDay: 'Lunes' }],
      google: { synced: false, events: [], exceptions: [] },
    };
    const kept = { keepDays: ['Viernes' as const], leftDates: [], looseEventIds: [], remindersByDay: {} };
    const first = await syncOverridesToGoogle(TOKEN, [change], DETAILS, TODAY, { [change.id]: kept });
    const published = await publishHabitualSchedule(TOKEN, {
      slots: [{ day: 'Martes', startTime: '07:00', endTime: '08:00' }, { day: 'Viernes', startTime: '20:00', endTime: '21:00' }],
      fromIso: TODAY, todayIso: TODAY, overrides: first.overrides, details: DETAILS, weekDates: WEEK, replacePrevious: true,
    });
    // El viernes ya no coincide con el habitual: el cambio publica el suyo.
    const stale = published.overrides.map((o) => ({ ...o, google: { ...o.google!, synced: false } }));
    await syncOverridesToGoogle(TOKEN, stale, DETAILS, TODAY, { [change.id]: { ...kept, keepDays: [] } });
    expect(seen(TODAY, '2026-12-25')).toEqual([
      '2026-12-18 18:00 Gym: Viernes', '2026-12-19 09:00 Gym: Lunes', '2026-12-22 07:00 Gym: Martes', '2026-12-25 20:00 Gym: Viernes',
    ]);
  });

  it('si un día coincide con el habitual nuevo, se ve la sesión habitual una sola vez', async () => {
    const change: GymScheduleOverride = {
      id: 'cambio-semana-1', scope: 'week', startDate: TODAY, endDate: '2026-12-20',
      days: [{ day: 'Viernes', startTime: '18:00', endTime: '19:00', sourceDay: 'Viernes' }],
      google: { synced: true, events: [], exceptions: [] },
    };
    const needs = { [change.id]: { keepDays: ['Viernes' as const], leftDates: [], looseEventIds: [], remindersByDay: {} } };
    const published = await publishHabitualSchedule(TOKEN, {
      slots: [{ day: 'Viernes', startTime: '18:00', endTime: '19:00' }],
      fromIso: TODAY, todayIso: TODAY, overrides: [change], details: DETAILS, weekDates: WEEK, replacePrevious: true,
    });
    const stale = published.overrides.map((o) => ({ ...o, google: { ...o.google!, synced: false } }));
    await syncOverridesToGoogle(TOKEN, stale, DETAILS, TODAY, needs);
    expect(seen(TODAY, '2026-12-25')).toEqual(['2026-12-18 18:00 Gym: Viernes', '2026-12-25 18:00 Gym: Viernes']);
  });
});

describe('si Google falla (C9)', () => {
  it('sin poder crear nada, no toca el horario habitual y queda pendiente', async () => {
    const before = seen(TODAY, '2026-12-31');
    failWhen = (method) => method === 'POST';
    const result = await sync([temporary()]);
    expect(result).toMatchObject({ status: 'error', failedDays: ['Sábado'] });
    expect(result.overrides[0].google?.synced).toBe(false);
    expect(seen(TODAY, '2026-12-31')).toEqual(before);
  });

  it('a medias, reintentar termina el trabajo sin duplicar sesiones', async () => {
    failWhen = (method) => method === 'PATCH';
    const first = await sync([temporary()]);
    expect(first.status).toBe('partial');
    failWhen = () => false;
    const second = await sync(first.overrides);
    expect(second.status).toBe('ok');
    expect(seen(TODAY, '2026-12-20')).toEqual(['2026-12-19 09:00 Gym: Lunes']);
  });

  it('si falla un solo día, crea los demás y el reintento añade el que falta', async () => {
    const days = [
      { day: 'Sábado' as const, startTime: '09:00', endTime: '10:00', sourceDay: 'Lunes' as const },
      { day: 'Domingo' as const, startTime: '08:00', endTime: '09:00', sourceDay: 'Viernes' as const },
    ];
    failWhen = (method, body) => method === 'POST' && body.includes('Gym: Viernes');
    const first = await sync([temporary({ days })]);
    expect(first).toMatchObject({ status: 'partial', failedDays: ['Domingo'] });
    failWhen = () => false;
    await sync(first.overrides);
    expect(seen(TODAY, '2026-12-20')).toEqual(['2026-12-19 09:00 Gym: Lunes', '2026-12-20 08:00 Gym: Viernes']);
  });
});

describe('cambiar el horario habitual (C10, C11)', () => {
  const publish = (overrides: GymScheduleOverride[] = []) =>
    publishHabitualSchedule(TOKEN, {
      slots: [{ day: 'Martes', startTime: '07:00', endTime: '08:00' }, { day: 'Sábado', startTime: '07:00', endTime: '08:00' }],
      fromIso: TODAY, todayIso: TODAY, overrides, details: DETAILS, weekDates: WEEK, replacePrevious: true,
    });

  it('no borra ni recrea los días ya pasados de esta semana', async () => {
    const past = seen('2026-11-02', '2026-12-16');
    expect(past.at(-1)).toBe('2026-12-14 18:00 Gym: Lunes');
    await publish();
    expect(seen('2026-11-02', '2026-12-16')).toEqual(past);
    expect(seen(TODAY, '2026-12-29')).toEqual([
      '2026-12-19 07:00 Gym: Sábado',
      '2026-12-22 07:00 Gym: Martes',
      '2026-12-26 07:00 Gym: Sábado',
      '2026-12-29 07:00 Gym: Martes',
    ]);
  });

  it('con un temporal vigente, este sigue mandando hasta su fecha límite', async () => {
    const { overrides } = await sync([temporary()]);
    const result = await publish(overrides);
    expect(seen(TODAY, '2026-12-22')).toEqual(['2026-12-19 09:00 Gym: Lunes', '2026-12-22 07:00 Gym: Martes']);
    // Volver al habitual muestra ya el nuevo.
    await sync(endOverridesBefore(result.overrides, TODAY));
    expect(seen(TODAY, '2026-12-22')).toEqual(['2026-12-19 07:00 Gym: Sábado', '2026-12-22 07:00 Gym: Martes']);
  });
});

describe('líneas EXDATE', () => {
  it('reparte las fechas en líneas que la API acepta (500 caracteres, 25 líneas con la regla)', () => {
    const keys = Array.from({ length: 630 }, (_, i) => `${addIsoDays('2026-01-01', i).replaceAll('-', '')}T180000`);
    const lines = buildExceptionLines(keys, 'America/Argentina/Buenos_Aires');
    expect(lines).toHaveLength(24);
    expect(Math.max(...lines.map((l) => l.length))).toBeLessThanOrEqual(500);
    expect(lines.at(-1)).toContain(keys.at(-1));
  });

  it('cinco años de sesiones quitadas no se recortan', () => {
    const keys = Array.from({ length: 260 }, (_, i) => `${addIsoDays('2026-01-05', i * 7).replaceAll('-', '')}T180000`);
    expect(buildExceptionLines(keys, 'UTC').flatMap((l) => l.split(':')[1].split(','))).toEqual(keys);
  });

  it('conserva las excepciones que la persona ya tenía', async () => {
    const [id] = store.keys();
    const series = store.get(id)!;
    store.set(id, { ...series, recurrence: [...series.recurrence!, ...buildExceptionLines(['20261221T180000'])] });
    await updateSeriesExceptions(TOKEN, id, { add: ['20261228T180000'] });
    await updateSeriesExceptions(TOKEN, id, { remove: ['20261228T180000'] });
    expect(seen('2026-12-21', '2026-12-28').filter((l) => l.endsWith('Lunes'))).toEqual(['2026-12-28 18:00 Gym: Lunes']);
  });
});
