import type { DayOfWeek, GymScheduleOverride, GymScheduleSlot } from '../types';
import { firstDateOnOrAfter, needsGoogleSync } from '../utils/gymPlan';
import { addIsoDays } from '../utils/gymScheduleSync';
import {
  buildExceptionLines,
  buildWeeklyRecurrenceRule,
  buildWeeklyRecurrenceUntil,
  deleteGoogleGymEvent,
  deleteStudentOsGymEventsFromMonday,
  endGoogleSeriesBefore,
  listGymSessionsBetween,
  updateSeriesExceptions,
  upsertGoogleGymEvent,
  type DeleteGoogleGymEventsResult,
} from './googleCalendar';

/**
 * Lleva los horarios de gym a Google Calendar (spec 026). Un horario temporal NO corta las series habituales: les quita
 * las fechas del periodo (`EXDATE`) y crea series propias que terminan en la fecha límite. Así, si algo falla a medias,
 * el horario habitual sigue entero. Lo hecho se anota en cada horario, de modo que reintentar no duplica nada.
 */

export interface GymEventDetails {
  titleFor: (sourceDay: DayOfWeek) => string;
  location?: string;
  reminderMinutes: number[];
}

export interface SyncOverridesResult {
  status: 'ok' | 'partial' | 'error';
  overrides: GymScheduleOverride[];
  failedDays: DayOfWeek[];
  message?: string;
}

const compact = (dateIso: string): string => dateIso.replaceAll('-', '');

const errorText = (err: unknown): string =>
  err instanceof Error ? err.message : 'No se pudo actualizar Google Calendar.';

const isLive = (override: GymScheduleOverride, todayIso: string): boolean =>
  override.startDate <= override.endDate && override.endDate >= todayIso;

/** Deja Google Calendar como indican los horarios temporales: publica el vigente y deshace los anulados o recortados. */
export async function syncOverridesToGoogle(
  token: string,
  source: GymScheduleOverride[],
  details: GymEventDetails,
  todayIso: string
): Promise<SyncOverridesResult> {
  const overrides = structuredClone(source);
  // Un reintento días después no crea sesiones ni excluye las habituales en fechas que ya pasaron (C10).
  const fromToday = (o: GymScheduleOverride): string => (o.startDate > todayIso ? o.startDate : todayIso);
  const live = overrides.find((o) => isLive(o, todayIso));
  if (live) live.google ??= { synced: false, events: [], exceptions: [] };
  const pending = overrides.filter((o) => needsGoogleSync(o, todayIso));
  const failedDays: DayOfWeek[] = [];
  let message: string | undefined;

  const inLive = (compactDate: string): boolean =>
    Boolean(live && compact(live.startDate) <= compactDate && compactDate <= compact(live.endDate));

  // 1) Crear las sesiones temporales antes de tocar nada de lo que ya hay.
  if (live?.google && pending.includes(live)) {
    let created = 0;
    for (const slot of live.days) {
      const dateIso = firstDateOnOrAfter(slot.day, fromToday(live));
      if (dateIso > live.endDate || live.google.events.some((e) => e.day === slot.day)) continue;
      try {
        const { eventId } = await upsertGoogleGymEvent(token, {
          title: details.titleFor(slot.sourceDay),
          dateIso,
          startTime: slot.startTime,
          endTime: slot.endTime,
          location: details.location,
          description: `Horario temporal de gym hasta el ${live.endDate}, configurado en StudentOS.`,
          reminderMinutes: details.reminderMinutes,
          studentOsCategory: 'gym',
          recurrence: buildWeeklyRecurrenceUntil(slot.day, live.endDate),
        });
        live.google.events.push({ day: slot.day, eventId });
        created += 1;
      } catch (err) {
        failedDays.push(slot.day);
        message = errorText(err);
      }
    }
    // Nada se pudo crear: Google no responde. Se deja todo como estaba y se podrá reintentar.
    if (failedDays.length > 0 && created === 0) {
      return { status: 'error', overrides, failedDays, message };
    }
  }

  try {
    const ownIds = new Set(overrides.flatMap((o) => o.google?.events.map((e) => e.eventId) ?? []));
    const changes = new Map<string, { add: string[]; remove: string[] }>();
    const changeOf = (seriesId: string) => {
      const change = changes.get(seriesId) ?? { add: [], remove: [] };
      changes.set(seriesId, change);
      return change;
    };
    const recordException = (seriesId: string, key: string): void => {
      if (!live?.google) return;
      const entry = live.google.exceptions.find((e) => e.seriesId === seriesId);
      if (!entry) live.google.exceptions.push({ seriesId, keys: [key] });
      else if (!entry.keys.includes(key)) entry.keys.push(key);
    };

    // 2) Terminar las sesiones de los horarios anulados o recortados y recuperar las habituales que tapaban.
    const finishers: Array<() => void> = [];
    for (const old of pending) {
      if (!old.google) continue;
      // El vigente recién creado ya termina en su fecha límite; solo hay que cortarlo si se recortó después.
      if (old === live && !old.google.events.length) continue;
      const { google } = old;
      const cancelled = old.endDate < old.startDate;
      const dayAfter = cancelled ? old.startDate : addIsoDays(old.endDate, 1);
      for (const event of google.events) await endGoogleSeriesBefore(token, event.eventId, dayAfter);

      const limit = compact(old.endDate);
      for (const { seriesId, keys } of google.exceptions) {
        for (const key of keys) {
          if (key.slice(0, 8) <= limit) continue;
          // Si el horario nuevo también cubre esa fecha, la excepción pasa a ser suya.
          if (inLive(key.slice(0, 8))) recordException(seriesId, key);
          else changeOf(seriesId).remove.push(key);
        }
      }
      for (const session of google.moved ?? []) {
        if (session.dateIso <= old.endDate) continue;
        if (live?.google && inLive(compact(session.dateIso))) {
          live.google.moved = [...(live.google.moved ?? []), session];
        } else {
          await upsertGoogleGymEvent(token, {
            ...session,
            description: 'Sesión de gym recuperada por StudentOS.',
            reminderMinutes: details.reminderMinutes,
            studentOsCategory: 'gym',
          });
        }
        // Se quita en cuanto está hecha: un reintento no la recrea dos veces.
        google.moved = google.moved?.filter((m) => m !== session);
      }
      finishers.push(() => {
        google.exceptions = google.exceptions
          .map((e) => ({ ...e, keys: e.keys.filter((key) => key.slice(0, 8) <= limit) }))
          .filter((e) => e.keys.length > 0);
        if (cancelled) google.events = [];
        google.synced = true;
      });
    }

    // 3) Quitar del periodo las sesiones habituales. Las sueltas (p. ej. reprogramadas) son decisión de la persona.
    if (live?.google && pending.includes(live)) {
      for (const session of await listGymSessionsBetween(token, fromToday(live), live.endDate)) {
        if (!session.seriesId || ownIds.has(session.seriesId) || ownIds.has(session.id)) continue;
        if (session.isMoved) {
          await deleteGoogleGymEvent(token, session.id);
          const { title, location, dateIso, startTime, endTime } = session;
          live.google.moved = [
            ...(live.google.moved ?? []),
            { title, location, dateIso, startTime, endTime },
          ];
        } else {
          changeOf(session.seriesId).add.push(session.originalKey);
          recordException(session.seriesId, session.originalKey);
        }
      }
    }

    for (const [seriesId, change] of changes) await updateSeriesExceptions(token, seriesId, change);
    for (const finish of finishers) finish();
    if (live?.google) live.google.synced = failedDays.length === 0;
  } catch (err) {
    return { status: 'partial', overrides, failedDays, message: errorText(err) };
  }

  return { status: failedDays.length > 0 ? 'partial' : 'ok', overrides, failedDays, message };
}

export interface PublishHabitualResult {
  savedIds: string[];
  failedSlots: GymScheduleSlot[];
  /** Horarios temporales con las excepciones de las series nuevas. */
  overrides: GymScheduleOverride[];
  cleanup: DeleteGoogleGymEventsResult | null;
  message?: string;
}

/**
 * Publica un horario habitual nuevo desde `fromIso` y corta el anterior en esa misma fecha: lo ya pasado no se toca.
 * Si hay un horario temporal vigente, las series nuevas nacen sin las fechas de ese periodo.
 */
export async function publishHabitualSchedule(
  token: string,
  params: {
    slots: GymScheduleSlot[];
    fromIso: string;
    todayIso: string;
    overrides: GymScheduleOverride[];
    details: GymEventDetails;
    weekDates: Record<DayOfWeek, string>;
    replacePrevious: boolean;
    linkedIds?: string[];
  }
): Promise<PublishHabitualResult> {
  const { slots, fromIso, todayIso, details, weekDates, replacePrevious, linkedIds = [] } = params;
  const overrides = structuredClone(params.overrides);
  const live = overrides.find((o) => isLive(o, todayIso));
  const savedIds: string[] = [];
  const failedSlots: GymScheduleSlot[] = [];
  const newExceptions: Array<{ seriesId: string; keys: string[] }> = [];
  let message: string | undefined;

  for (const slot of slots) {
    const first = firstDateOnOrAfter(slot.day, fromIso);
    const keys: string[] = [];
    for (let date = first; live && date <= live.endDate; date = addIsoDays(date, 7)) {
      if (date >= live.startDate) keys.push(`${compact(date)}T${slot.startTime.replace(':', '')}00`);
    }
    try {
      const { eventId } = await upsertGoogleGymEvent(token, {
        title: details.titleFor(slot.day),
        dateIso: first,
        startTime: slot.startTime,
        endTime: slot.endTime,
        location: details.location,
        description: `Sesión semanal recurrente de gym configurada en StudentOS (${slot.day}).`,
        reminderMinutes: details.reminderMinutes,
        studentOsCategory: 'gym',
        recurrence: [...buildWeeklyRecurrenceRule([slot.day]), ...buildExceptionLines(keys)],
      });
      savedIds.push(eventId);
      if (keys.length > 0) newExceptions.push({ seriesId: eventId, keys });
    } catch (err) {
      failedSlots.push(slot);
      message = errorText(err);
    }
  }

  let cleanup: DeleteGoogleGymEventsResult | null = null;
  if (replacePrevious && (savedIds.length > 0 || slots.length === 0)) {
    const temporaryIds = overrides.flatMap((o) => o.google?.events.map((e) => e.eventId) ?? []);
    cleanup = await deleteStudentOsGymEventsFromMonday(
      token,
      weekDates,
      linkedIds.filter((id) => !temporaryIds.includes(id)),
      [...savedIds, ...temporaryIds],
      undefined,
      fromIso
    );
  }
  if (live?.google) {
    const kept = cleanup?.status === 'ok' ? [] : live.google.exceptions;
    live.google.exceptions = [...kept, ...newExceptions];
  }
  return { savedIds, failedSlots, overrides, cleanup, message };
}
