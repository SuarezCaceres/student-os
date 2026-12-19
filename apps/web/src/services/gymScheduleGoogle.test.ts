// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DayOfWeek, GymScheduleOverride } from '../types';
import { endOverridesBefore, needsGoogleSync, pruneOverrides } from '../utils/gymPlan';
import { getCurrentWeekDateMap } from '../utils/gymAttendance';
import { addIsoDays } from '../utils/gymScheduleSync';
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
