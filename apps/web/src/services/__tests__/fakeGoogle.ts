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

export const google = {
  store: new Map<string, StoredEvent>(),
  nextId: 0,
  failWhen: (_method: string, _body: string): boolean => false,
  reset(): void {
    this.store.clear();
    this.nextId = 0;
    this.failWhen = () => false;
  },
};

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hour = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const wall = (d: Date) => `${iso(d).replaceAll('-', '')}T${hour(d).replace(':', '')}00`;
const CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

export function expand(event: StoredEvent, untilIso: string): StoredEvent[] {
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
    if ([...google.store.values()].some((e) => e.recurringEventId === event.id && e.id === id)) continue;
    const start = { dateTime: d.toISOString(), timeZone: event.start.timeZone };
    const end = { dateTime: new Date(d.getTime() + length).toISOString(), timeZone: event.start.timeZone };
    out.push({ ...event, id, recurrence: undefined, recurringEventId: event.id, originalStartTime: start, start, end });
  }
  return out;
}

const json = (body: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), { status });

/** Sustituye a `googleCloudFetch`. */
export const fakeGoogleFetch = async (path: string, init: { method?: string; body?: string } = {}) => {
  const method = init.method ?? 'GET';
  if (google.failWhen(method, init.body ?? '')) return json({ error: { message: 'sin servicio' } }, 503);
  const url = new URL(path, 'http://google.test/');
  const id = decodeURIComponent(url.pathname.split('/events')[1]?.slice(1) ?? '');
  if (method === 'GET' && !id) {
    const min = Date.parse(url.searchParams.get('timeMin') ?? '');
    const max = Date.parse(url.searchParams.get('timeMax') ?? '');
    const items = [...google.store.values()]
      .flatMap((e) => expand(e, iso(new Date(max))))
      .filter((e) => Date.parse(e.start.dateTime) >= min && Date.parse(e.start.dateTime) < max);
    return json({ items });
  }
  if (method === 'POST') {
    const event = { ...JSON.parse(init.body ?? '{}'), id: `ev${++google.nextId}` } as StoredEvent;
    google.store.set(event.id, event);
    return json(event);
  }
  const event = google.store.get(id);
  if (!event) return json({}, 404);
  if (method === 'DELETE') google.store.delete(id);
  if (method === 'PATCH') google.store.set(id, { ...event, ...JSON.parse(init.body ?? '{}') });
  return method === 'DELETE' ? json({}, 204) : json(google.store.get(id));
};

/** «fecha hora título» de lo que se ve entre dos fechas. */
export function seen(from: string, to: string): string[] {
  return [...google.store.values()]
    .flatMap((e) => expand(e, to))
    .map((e) => `${iso(new Date(e.start.dateTime))} ${hour(new Date(e.start.dateTime))} ${e.summary}`)
    .filter((line) => line.slice(0, 10) >= from && line.slice(0, 10) <= to)
    .sort();
}
