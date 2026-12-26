import type { DayOfWeek, GymScheduleOverride, GymScheduleSlot } from '../types';
import { firstDateOnOrAfter, isWeekChange, needsGoogleSync } from '../utils/gymPlan';
import { addIsoDays } from '../utils/gymScheduleSync';
import type { WeekChangeNeeds } from '../utils/gymWeekChange';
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
  /** Eventos sueltos que ya no existen: la asistencia que los citaba debe olvidarlos. */
  removedEventIds?: string[];
  message?: string;
}

type GoogleSyncState = NonNullable<GymScheduleOverride['google']>;

const compact = (dateIso: string): string => dateIso.replaceAll('-', '');

const errorText = (err: unknown): string =>
  err instanceof Error ? err.message : 'No se pudo actualizar Google Calendar.';

const isLive = (override: GymScheduleOverride, todayIso: string): boolean =>
  override.startDate <= override.endDate && override.endDate >= todayIso;

const NO_NEEDS: WeekChangeNeeds = { keepDays: [], leftDates: [], looseEventIds: [], remindersByDay: {} };

/**
 * Deja Google Calendar como indican los horarios temporales y los cambios de semana (spec 027): publica los vigentes y
 * deshace los anulados o recortados. Puede haber dos vigentes: el que termina hoy porque ya se entrenó y el siguiente.
 * `weekChanges` trae, por id, lo que cada cambio de semana necesita además (`getWeekChangeNeeds`).
 */
export async function syncOverridesToGoogle(
  token: string,
  source: GymScheduleOverride[],
  details: GymEventDetails,
  todayIso: string,
  weekChanges: Record<string, WeekChangeNeeds> = {}
): Promise<SyncOverridesResult> {
  const overrides = structuredClone(source);
  // Un reintento días después no crea sesiones ni excluye las habituales en fechas que ya pasaron (C10).
  const fromToday = (o: GymScheduleOverride): string => (o.startDate > todayIso ? o.startDate : todayIso);
  const needsOf = (o: GymScheduleOverride): WeekChangeNeeds => weekChanges[o.id] ?? NO_NEEDS;
  const live = overrides.filter((o) => isLive(o, todayIso)).map((o) => ({
    override: o,
    google: (o.google ??= { synced: false, events: [], exceptions: [] }),
    // Si ya publicó una sesión propia ese día, esa es la que vale.
    keptDates: new Set(
      needsOf(o)
        .keepDays.filter((day) => !o.google?.events.some((e) => e.day === day))
        .map((day) => compact(firstDateOnOrAfter(day, o.startDate)))
    ),
  }));
  const pending = overrides.filter((o) => needsGoogleSync(o, todayIso));
  const pendingLive = live.filter((l) => pending.includes(l.override));
  const failed: Array<{ id: string; day: DayOfWeek }> = [];
  const failedDays = (): DayOfWeek[] => failed.map((f) => f.day);
  const removedEventIds: string[] = [];
  let message: string | undefined;

  /** Horario vigente que decide qué hay en esa fecha; ninguno si se queda la sesión habitual. */
  const ownerOf = (compactDate: string) =>
    live.find(
      ({ override, keptDates }) =>
        compact(override.startDate) <= compactDate &&
        compactDate <= compact(override.endDate) &&
        !keptDates.has(compactDate)
    );

  // 1) Crear las sesiones nuevas antes de tocar nada de lo que ya hay.
  let created = 0;
  for (const { override, google, keptDates } of pendingLive) {
    for (const slot of override.days) {
      const dateIso = firstDateOnOrAfter(slot.day, fromToday(override));
      if (dateIso > override.endDate || google.events.some((e) => e.day === slot.day)) continue;
      if (keptDates.has(compact(dateIso))) continue;
      try {
        const { eventId } = await upsertGoogleGymEvent(token, {
          title: details.titleFor(slot.sourceDay),
          dateIso,
          startTime: slot.startTime,
          endTime: slot.endTime,
          location: details.location,
          description: isWeekChange(override)
            ? 'Sesión de gym cambiada solo esta semana desde StudentOS.'
            : `Horario temporal de gym hasta el ${override.endDate}, configurado en StudentOS.`,
          reminderMinutes: needsOf(override).remindersByDay[slot.day] ?? details.reminderMinutes,
          studentOsCategory: 'gym',
          recurrence: buildWeeklyRecurrenceUntil(slot.day, override.endDate),
        });
        google.events.push({ day: slot.day, eventId });
        created += 1;
      } catch (err) {
        failed.push({ id: override.id, day: slot.day });
        message = errorText(err);
      }
    }
  }
  // Nada se pudo crear: Google no responde. Se deja todo como estaba y se podrá reintentar.
  if (failed.length > 0 && created === 0) {
    return { status: 'error', overrides, failedDays: failedDays(), removedEventIds, message };
  }

  try {
    const ownIds = new Set(overrides.flatMap((o) => o.google?.events.map((e) => e.eventId) ?? []));
    const changes = new Map<string, { add: string[]; remove: string[] }>();
    const changeOf = (seriesId: string) => {
      const change = changes.get(seriesId) ?? { add: [], remove: [] };
      changes.set(seriesId, change);
      return change;
    };
    const recordException = (google: GoogleSyncState, seriesId: string, key: string): void => {
      const entry = google.exceptions.find((e) => e.seriesId === seriesId);
      if (!entry) google.exceptions.push({ seriesId, keys: [key] });
      else if (!entry.keys.includes(key)) entry.keys.push(key);
    };

    // 2) Terminar las sesiones de los horarios anulados o recortados y recuperar las habituales que tapaban.
    const finishers: Array<() => void> = [];
    for (const old of pending) {
      if (!old.google) continue;
      const { google } = old;
      const cancelled = old.endDate < old.startDate;
      const dayAfter = cancelled ? old.startDate : addIsoDays(old.endDate, 1);
      for (const event of google.events) await endGoogleSeriesBefore(token, event.eventId, dayAfter);

      const limit = compact(old.endDate);
      const keptDates = live.find((l) => l.override === old)?.keptDates;
      /** Deja de ser suya: queda fuera de sus fechas, o ese día vuelve la sesión habitual. */
      const isReleased = (key: string): boolean => key.slice(0, 8) > limit || Boolean(keptDates?.has(key.slice(0, 8)));
      for (const { seriesId, keys } of google.exceptions) {
        for (const key of keys.filter(isReleased)) {
          // Si otro horario vigente también cubre esa fecha, la excepción pasa a ser suya.
          const owner = ownerOf(key.slice(0, 8));
          if (owner) recordException(owner.google, seriesId, key);
          else changeOf(seriesId).remove.push(key);
        }
      }
      for (const session of google.moved ?? []) {
        if (session.dateIso <= old.endDate) continue;
        const owner = ownerOf(compact(session.dateIso));
        if (owner) {
          owner.google.moved = [...(owner.google.moved ?? []), session];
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
          .map((e) => ({ ...e, keys: e.keys.filter((key) => !isReleased(key)) }))
          .filter((e) => e.keys.length > 0);
        if (cancelled) google.events = [];
        google.synced = !failed.some((f) => f.id === old.id);
      });
    }

    for (const { override, google, keptDates } of pendingLive) {
      // 3) Quitar del periodo las sesiones habituales. Las sueltas (p. ej. reprogramadas) son decisión de la persona.
      for (const session of await listGymSessionsBetween(token, fromToday(override), override.endDate)) {
        if (!session.seriesId || ownIds.has(session.seriesId) || ownIds.has(session.id)) continue;
        if (keptDates.has(compact(session.dateIso)) || keptDates.has(session.originalKey.slice(0, 8))) continue;
        if (session.isMoved) {
          await deleteGoogleGymEvent(token, session.id);
          const { title, location, dateIso, startTime, endTime } = session;
          google.moved = [...(google.moved ?? []), { title, location, dateIso, startTime, endTime }];
        } else {
          changeOf(session.seriesId).add.push(session.originalKey);
          recordException(google, session.seriesId, session.originalKey);
        }
      }

      // 4) Quitar el original de las sesiones que salieron de un día ya pasado (decisión 3 de la spec 027).
      for (const dateIso of needsOf(override).leftDates.filter((date) => date < fromToday(override))) {
        for (const session of await listGymSessionsBetween(token, dateIso, dateIso)) {
          const own = overrides.find((o) => o.google?.events.some((e) => e.eventId === (session.seriesId ?? session.id)));
          if (own && !isWeekChange(own)) continue;
          if (own?.google) {
            // La puso un cambio anterior de esta misma semana: solo existe ese día.
            const eventId = session.seriesId ?? session.id;
            await deleteGoogleGymEvent(token, eventId);
            own.google.events = own.google.events.filter((e) => e.eventId !== eventId);
          } else if (session.seriesId && !session.isMoved) {
            changeOf(session.seriesId).add.push(session.originalKey);
            recordException(google, session.seriesId, session.originalKey);
          } else {
            await deleteGoogleGymEvent(token, session.id);
          }
        }
      }

      // 5) Sustituidos por los que acaba de crear el cambio de semana.
      if (failed.length > 0) continue;
      for (const eventId of needsOf(override).looseEventIds) {
        await deleteGoogleGymEvent(token, eventId);
        removedEventIds.push(eventId);
      }
    }

    for (const [seriesId, change] of changes) await updateSeriesExceptions(token, seriesId, change);
    for (const finish of finishers) finish();
  } catch (err) {
    return { status: 'partial', overrides, failedDays: failedDays(), removedEventIds, message: errorText(err) };
  }

  return { status: failed.length > 0 ? 'partial' : 'ok', overrides, failedDays: failedDays(), removedEventIds, message };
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
  const live = overrides.filter((o) => isLive(o, todayIso));
  const savedIds: string[] = [];
  const failedSlots: GymScheduleSlot[] = [];
  const newExceptions: Array<{ owner: GymScheduleOverride; seriesId: string; keys: string[] }> = [];
  let message: string | undefined;

  for (const slot of slots) {
    const first = firstDateOnOrAfter(slot.day, fromIso);
    const exceptions = live.map((owner) => {
      const keys: string[] = [];
      for (let date = first; date <= owner.endDate; date = addIsoDays(date, 7)) {
        if (date >= owner.startDate) keys.push(`${compact(date)}T${slot.startTime.replace(':', '')}00`);
      }
      return { owner, keys };
    });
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
        recurrence: [...buildWeeklyRecurrenceRule([slot.day]), ...buildExceptionLines(exceptions.flatMap((e) => e.keys))],
      });
      savedIds.push(eventId);
      newExceptions.push(...exceptions.filter((e) => e.keys.length > 0).map((e) => ({ ...e, seriesId: eventId })));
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
  for (const owner of live) {
    if (!owner.google) continue;
    const kept = cleanup?.status === 'ok' ? [] : owner.google.exceptions;
    const added = newExceptions.filter((e) => e.owner === owner).map(({ seriesId, keys }) => ({ seriesId, keys }));
    owner.google.exceptions = [...kept, ...added];
  }
  return { savedIds, failedSlots, overrides, cleanup, message };
}
