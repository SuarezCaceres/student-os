import { useCallback, useMemo, type RefObject } from 'react';
import type {
  CalendarBlock,
  DayOfWeek,
  GymAttendanceLog,
  GymRoutine,
  GymScheduleOverride,
  GymScheduleOverrideDay,
  GymScheduleSlot,
  GymSessionDurationMinutes,
  UserGymProfile,
} from '../types';
import type { AppState } from '../types';
import type { GoogleCalendarEvent } from '../services/googleCalendar';
import {
  publishHabitualSchedule,
  syncOverridesToGoogle,
  type GymEventDetails,
} from '../services/gymScheduleGoogle';
import { GOOGLE_REAUTH_MESSAGES } from '../services/googleReauthMessages';
import { buildGymCalendarBlockPayload } from '../utils/calendarSlotFinder';
import { getLocalIsoDate } from '../utils/gymAttendance';
import {
  completeHabitualSlots,
  copyRoutineToDay,
  currentOverride,
  daysWithoutHabitualSlot,
  endOverridesBefore,
  formatLongSpanishDate,
  getScheduleStart,
  gymEventTitle,
  isWeekChange,
  needsGoogleSync,
  pruneOverrides,
  readHabitualSlots,
  resolveGymBlocks,
  resolveGymWeek,
  type GymScheduleScope,
} from '../utils/gymPlan';
import { releaseMovedSessions } from '../utils/gymReschedule';
import { isStudentOsGymGoogleEvent } from '../utils/gymScheduleFilter';
import { addIsoDays } from '../utils/gymScheduleSync';
import { getWeekChangeNeeds } from '../utils/gymWeekChange';
import { getGymDisplayName } from '../utils/routineGenerator';

export interface GymScheduleSavePayload {
  scope: GymScheduleScope;
  /** Último día de la vigencia. Sin uso con `always`. */
  endDate?: string;
  days: GymScheduleOverrideDay[];
  defaultSessionMinutes?: GymSessionDurationMinutes;
}

/** Cómo se cuenta el resultado de publicar, y lo que acaba de cambiar y todavía no está en `state`. */
export interface PushOverridesOptions {
  done: string;
  doneTone?: 'ok' | 'warn';
  failed: string;
  attendanceLogs?: GymAttendanceLog[];
  /** Avisos elegidos para la sesión de un día de un cambio de semana. */
  remindersByDay?: Partial<Record<DayOfWeek, number[]>>;
}

export interface GymScheduleBanner {
  tone: 'warn' | 'error' | 'ok';
  text: string;
  showSyncButton?: boolean;
}

interface UseGymScheduleParams {
  state: AppState;
  /** Asistencia con las series de cada fecha (`useGymLogs`). */
  attendanceLogs: GymAttendanceLog[];
  setState: (update: (prev: AppState) => AppState) => void;
  weekDates: Record<DayOfWeek, string>;
  googleEvents: GoogleCalendarEvent[];
  calendarBlocksRef: RefObject<CalendarBlock[]>;
  googleEventsRef: RefObject<GoogleCalendarEvent[]>;
  /** ¿La cuenta tiene Google Calendar vinculado, aunque ahora no responda? */
  hasGoogleLink: () => boolean;
  getGoogleToken: () => Promise<string | null>;
  refreshCalendar: (token: string) => Promise<void>;
  setBanner: (banner: GymScheduleBanner | null) => void;
  setIsSyncing: (isSyncing: boolean) => void;
  /** Las sesiones que faltaban en el calendario dejan de ser un aviso al cambiar el horario. */
  onScheduleChanged: () => void;
}

const eventDetails = (profile: UserGymProfile, routines: GymRoutine[]): GymEventDetails => ({
  titleFor: (day) => gymEventTitle(routines.find((r) => r.dayOfWeek === day)?.name ?? `Entrenamiento ${day}`),
  location: getGymDisplayName(profile.gymType, profile.customGymName),
  reminderMinutes: profile.reminderMinutesBefore ?? [30],
});

/** Marca como pendientes de publicar los horarios que rigen o que aún no han empezado. */
const markStale = (
  overrides: GymScheduleOverride[],
  todayIso: string,
  isStale: (override: GymScheduleOverride) => boolean = () => true
): GymScheduleOverride[] =>
  overrides.map((o) =>
    o.startDate <= o.endDate && o.endDate >= todayIso && isStale(o)
      ? { ...o, google: { ...(o.google ?? { events: [], exceptions: [] }), synced: false } }
      : o
  );

/**
 * Horario de gym vigente y sus cambios (spec 026): guardar uno temporal o el habitual, reintentar Google y volver al
 * habitual. La app guarda siempre primero; Google se actualiza después y lo que falte queda pendiente de reintentar.
 */
export function useGymSchedule({
  state,
  attendanceLogs: gymAttendanceLogs,
  setState,
  weekDates,
  googleEvents,
  calendarBlocksRef,
  googleEventsRef,
  hasGoogleLink,
  getGoogleToken,
  refreshCalendar,
  setBanner,
  setIsSyncing,
  onScheduleChanged,
}: UseGymScheduleParams) {
  const { gymProfile, gymRoutines, calendarBlocks } = state;
  const todayIso = getLocalIsoDate();

  const week = useMemo(
    () => resolveGymWeek(gymProfile, gymRoutines, weekDates, gymAttendanceLogs),
    [gymProfile, gymRoutines, weekDates, gymAttendanceLogs]
  );
  const visibleBlocks = useMemo(
    () => resolveGymBlocks(calendarBlocks, week, gymAttendanceLogs),
    [calendarBlocks, week, gymAttendanceLogs]
  );
  const habitualSlots = useMemo(
    () => (gymProfile ? readHabitualSlots(gymProfile, weekDates, googleEvents, calendarBlocks) : []),
    [gymProfile, weekDates, googleEvents, calendarBlocks]
  );
  const activeOverride = currentOverride(gymProfile, todayIso);
  const isGooglePending = (gymProfile?.scheduleOverrides ?? []).some((o) => needsGoogleSync(o, todayIso));

  /** Guarda solo lo que cambió en Google: las series marcadas mientras tanto se conservan. */
  const storeGoogleResult = useCallback(
    (overrides: GymScheduleOverride[], removedEventIds: string[] = []) => {
      const byId = new Map(overrides.map((o) => [o.id, o.google]));
      setState((prev) =>
        prev.gymProfile
          ? {
              ...prev,
              gymProfile: {
                ...prev.gymProfile,
                scheduleOverrides: pruneOverrides(
                  (prev.gymProfile.scheduleOverrides ?? []).map((o) =>
                    byId.has(o.id) ? { ...o, google: byId.get(o.id) } : o
                  ),
                  getLocalIsoDate()
                ),
              },
              ...(removedEventIds.length > 0
                ? {
                    gymAttendanceLogs: prev.gymAttendanceLogs?.map((log) =>
                      log.googleEventId && removedEventIds.includes(log.googleEventId)
                        ? { ...log, googleEventId: undefined }
                        : log
                    ),
                  }
                : {}),
            }
          : prev
      );
    },
    [setState]
  );

  /** Lleva los horarios a Google y guarda lo que se hizo. Lo propio de un cambio de semana sale de lo guardado. */
  const syncOverrides = useCallback(
    async (
      token: string,
      profile: UserGymProfile,
      routines: GymRoutine[],
      overrides: GymScheduleOverride[],
      logs: GymAttendanceLog[] = gymAttendanceLogs,
      remindersByDay: PushOverridesOptions['remindersByDay'] = {}
    ) => {
      const weekChanges = overrides.filter(isWeekChange).map((change) => {
        const needs = getWeekChangeNeeds(profile, change, logs);
        return [change.id, { ...needs, remindersByDay: { ...needs.remindersByDay, ...remindersByDay } }] as const;
      });
      const result = await syncOverridesToGoogle(
        token,
        overrides,
        eventDetails(profile, routines),
        getLocalIsoDate(),
        Object.fromEntries(weekChanges)
      );
      storeGoogleResult(result.overrides, result.removedEventIds);
      return result;
    },
    [gymAttendanceLogs, storeGoogleResult]
  );

  const pushOverrides = useCallback(
    async (
      savedProfile: UserGymProfile,
      savedOverrides: GymScheduleOverride[],
      options: PushOverridesOptions
    ): Promise<void> => {
      const announceDone = () => setBanner({ tone: options.doneTone ?? 'ok', text: options.done });
      if (!hasGoogleLink()) {
        announceDone();
        return;
      }
      let profile = savedProfile;
      let overrides = savedOverrides;
      setIsSyncing(true);
      try {
        const token = await getGoogleToken();
        if (!token) {
          setBanner({ tone: 'warn', text: GOOGLE_REAUTH_MESSAGES.gymScheduleNotSaved, showSyncButton: true });
          return;
        }
        // Las horas habituales que falten se leen antes de quitar esas sesiones de Google: después ya no se verían.
        const unknownDays = daysWithoutHabitualSlot(profile);
        if (unknownDays.length > 0) {
          await refreshCalendar(token);
          const habitualSlots = completeHabitualSlots(profile, weekDates, googleEventsRef.current);
          // Un día que sigue como siempre tenía una hora provisional: la suya es la que se acaba de leer.
          const withKnownTimes = (o: GymScheduleOverride): GymScheduleOverride =>
            !isWeekChange(o)
              ? o
              : {
                  ...o,
                  days: o.days.map((d) => {
                    const slot = d.sourceDay === d.day && unknownDays.includes(d.day) && habitualSlots.find((s) => s.day === d.day);
                    return slot ? { ...d, startTime: slot.startTime, endTime: slot.endTime } : d;
                  }),
                };
          profile = { ...profile, habitualSlots };
          overrides = overrides.map(withKnownTimes);
          setState((prev) =>
            prev.gymProfile
              ? {
                  ...prev,
                  gymProfile: {
                    ...prev.gymProfile,
                    habitualSlots,
                    ...(prev.gymProfile.scheduleOverrides
                      ? { scheduleOverrides: prev.gymProfile.scheduleOverrides.map(withKnownTimes) }
                      : {}),
                  },
                }
              : prev
          );
        }
        const result = await syncOverrides(
          token,
          profile,
          gymRoutines,
          overrides,
          options.attendanceLogs,
          options.remindersByDay
        );
        await refreshCalendar(token);
        if (result.status === 'ok') {
          announceDone();
          return;
        }
        const days = result.failedDays.length > 0 ? ` No se guardó: ${result.failedDays.join(', ')}.` : '';
        setBanner({ tone: 'warn', text: `${options.failed}${days} Puedes reintentarlo desde Gym.` });
      } finally {
        setIsSyncing(false);
      }
    },
    [
      getGoogleToken,
      googleEventsRef,
      gymRoutines,
      hasGoogleLink,
      refreshCalendar,
      setBanner,
      setIsSyncing,
      setState,
      syncOverrides,
      weekDates,
    ]
  );

  /** Publica un horario habitual ya guardado en el perfil. Lo usan esta pantalla y el asistente de gym. */
  const publishHabitual = useCallback(
    async (params: {
      profile: UserGymProfile;
      routines: GymRoutine[];
      slots: GymScheduleSlot[];
      replacePrevious: boolean;
      doneMessage?: string;
    }): Promise<void> => {
      const { profile, routines, slots, replacePrevious, doneMessage } = params;
      const details = eventDetails(profile, routines);
      const isLinked = hasGoogleLink();

      const storeLocalBlocks = (toKeep: GymScheduleSlot[]) =>
        setState((prev) => {
          const base = replacePrevious ? prev.calendarBlocks.filter((b) => b.category !== 'gym') : prev.calendarBlocks;
          const added = toKeep.map(
            (slot): CalendarBlock => ({
              ...buildGymCalendarBlockPayload({
                ...slot,
                routineName: details.titleFor(slot.day),
                gymLocation: details.location,
              }),
              reminderMinutes: details.reminderMinutes,
              syncWithGoogle: false,
            })
          );
          const next = [...base, ...added];
          calendarBlocksRef.current = next;
          return { ...prev, calendarBlocks: next };
        });

      if (!isLinked) {
        storeLocalBlocks(slots);
        if (doneMessage) setBanner({ tone: 'ok', text: doneMessage });
        return;
      }
      if (slots.length === 0 && !replacePrevious) return;

      setIsSyncing(true);
      try {
        const token = await getGoogleToken();
        if (!token) {
          storeLocalBlocks(slots);
          setBanner({ tone: 'warn', text: GOOGLE_REAUTH_MESSAGES.gymScheduleNotSaved, showSyncButton: true });
          return;
        }

        const today = getLocalIsoDate();
        const linkedIds = [
          ...calendarBlocksRef.current.filter((b) => b.category === 'gym').flatMap((b) => b.googleEventId ?? []),
          ...googleEventsRef.current
            .filter((ev) => isStudentOsGymGoogleEvent(ev))
            .flatMap((ev) => (ev.recurringEventId ? [ev.recurringEventId, ev.id] : [ev.id])),
        ];
        const result = await publishHabitualSchedule(token, {
          slots,
          fromIso: getScheduleStart(today, gymAttendanceLogs),
          todayIso: today,
          overrides: profile.scheduleOverrides ?? [],
          details,
          weekDates,
          replacePrevious,
          linkedIds: [...new Set(linkedIds)],
        });

        // Google es la única copia de lo que sí se guardó allí; lo que falló queda en la app.
        storeLocalBlocks(result.failedSlots);
        storeGoogleResult(result.overrides);
        // Un cambio de semana se compara con el habitual: al cambiar este, cambia qué sesiones publica él (spec 027).
        const overrides = markStale(result.overrides, today, isWeekChange);
        const weekChange = overrides.some((o) => isWeekChange(o) && needsGoogleSync(o, today))
          ? await syncOverrides(token, profile, routines, overrides)
          : undefined;
        await refreshCalendar(token);

        if (weekChange && weekChange.status !== 'ok') {
          setBanner({
            tone: 'warn',
            text: 'Tu horario habitual está guardado, pero falta actualizar en Google Calendar los cambios de esta semana. Puedes reintentarlo desde Gym.',
          });
        } else if (result.failedSlots.length > 0) {
          setBanner({
            tone: 'error',
            text: `No se guardó en Google Calendar: ${result.failedSlots.map((s) => s.day).join(', ')}. ${result.message ?? ''}`.trim(),
            showSyncButton: true,
          });
        } else if (result.cleanup && result.cleanup.status !== 'ok') {
          setBanner({
            tone: result.cleanup.status === 'partial' ? 'warn' : 'error',
            text: result.cleanup.message,
            showSyncButton: true,
          });
        } else {
          setBanner(doneMessage ? { tone: 'ok', text: doneMessage } : null);
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [
      calendarBlocksRef,
      getGoogleToken,
      googleEventsRef,
      gymAttendanceLogs,
      hasGoogleLink,
      refreshCalendar,
      setBanner,
      setIsSyncing,
      setState,
      storeGoogleResult,
      syncOverrides,
      weekDates,
    ]
  );

  const save = useCallback(
    async (payload: GymScheduleSavePayload): Promise<void> => {
      if (!gymProfile) return;
      const today = getLocalIsoDate();
      const start = getScheduleStart(today, gymAttendanceLogs);
      const keepPastAlerts = (dates: string[] | undefined) => (dates ?? []).filter((d) => d < start);
      if (payload.scope !== 'always' && (!payload.endDate || payload.endDate < start)) {
        setBanner({ tone: 'warn', text: 'No se guardó: la fecha límite ya pasó. Elige otra.' });
        return;
      }
      onScheduleChanged();

      if (payload.scope === 'always') {
        const selectedDays = payload.days.map((d) => d.day);
        const slots = payload.days.map(({ day, startTime, endTime }) => ({ day, startTime, endTime }));
        const routines = payload.days.reduce(
          (acc, { day, sourceDay }) => copyRoutineToDay(acc, sourceDay, day, gymRoutines),
          gymRoutines
        );
        // Un día nuevo que ya pasó esta semana no debe aparecer como falta.
        const shownDays = week.profile?.selectedDays ?? [];
        const addedPastDays = selectedDays.filter(
          (day) => !gymProfile.selectedDays.includes(day) && !shownDays.includes(day) && weekDates[day] < start
        );
        const changes: Partial<UserGymProfile> = {
          selectedDays,
          trainingDaysCount: selectedDays.length,
          habitualSlots: slots,
          ...(payload.defaultSessionMinutes ? { defaultSessionMinutes: payload.defaultSessionMinutes } : {}),
          ...(addedPastDays.length > 0
            ? { dayStartDates: { ...gymProfile.dayStartDates, ...Object.fromEntries(addedPastDays.map((day) => [day, start])) } }
            : {}),
        };
        setState((prev) =>
          prev.gymProfile
            ? {
                ...prev,
                gymProfile: { ...prev.gymProfile, ...changes },
                gymRoutines: routines,
                dismissedGymScheduleAlerts: keepPastAlerts(prev.dismissedGymScheduleAlerts),
              }
            : prev
        );
        await publishHabitual({
          profile: { ...gymProfile, ...changes },
          routines,
          slots,
          replacePrevious: true,
          doneMessage: !activeOverride
            ? 'Horario habitual guardado.'
            : isWeekChange(activeOverride)
              ? `Horario habitual guardado. Esta semana sigue como la cambiaste; empieza el ${formatLongSpanishDate(addIsoDays(activeOverride.endDate, 1), today)}.`
              : `Horario habitual guardado. Empieza cuando termine el temporal, el ${formatLongSpanishDate(activeOverride.endDate, today)}.`,
        });
        return;
      }

      if (!payload.endDate) return;
      const override: GymScheduleOverride = {
        id: `horario-${Date.now()}`,
        scope: payload.scope,
        startDate: start,
        endDate: payload.endDate,
        days: payload.days,
        ...(activeOverride?.completedByDate ? { completedByDate: activeOverride.completedByDate } : {}),
        ...(hasGoogleLink() ? { google: { synced: false, events: [], exceptions: [] } } : {}),
      };
      const overrides = [
        ...pruneOverrides(endOverridesBefore(gymProfile.scheduleOverrides, start), today),
        override,
      ];
      const changes: Partial<UserGymProfile> = { scheduleOverrides: overrides, habitualSlots };
      const release = (logs: GymAttendanceLog[]) =>
        releaseMovedSessions(logs, gymProfile.scheduleOverrides, payload.days, start);
      setState((prev) =>
        prev.gymProfile
          ? {
              ...prev,
              gymProfile: { ...prev.gymProfile, ...changes },
              ...(prev.gymAttendanceLogs ? { gymAttendanceLogs: release(prev.gymAttendanceLogs) } : {}),
              dismissedGymScheduleAlerts: keepPastAlerts(prev.dismissedGymScheduleAlerts),
            }
          : prev
      );
      const endLabel = formatLongSpanishDate(payload.endDate, today);
      await pushOverrides({ ...gymProfile, ...changes }, overrides, {
        done: `Horario temporal guardado hasta el ${endLabel}.`,
        failed: `Tu horario temporal está guardado en la app hasta el ${endLabel}, pero falta publicarlo en Google Calendar.`,
        attendanceLogs: release(gymAttendanceLogs),
      });
    },
    [
      activeOverride,
      gymAttendanceLogs,
      gymProfile,
      gymRoutines,
      habitualSlots,
      hasGoogleLink,
      onScheduleChanged,
      publishHabitual,
      pushOverrides,
      setBanner,
      setState,
      week,
      weekDates,
    ]
  );

  const revert = useCallback(async (): Promise<void> => {
    if (!gymProfile) return;
    const today = getLocalIsoDate();
    const start = getScheduleStart(today, gymAttendanceLogs);
    // Un cambio de semana posterior al temporal no se anuncia aquí: sigue hasta el domingo.
    const overrides = pruneOverrides(
      (gymProfile.scheduleOverrides ?? []).flatMap((o) => (isWeekChange(o) ? [o] : endOverridesBefore([o], start))),
      today
    );
    onScheduleChanged();
    setState((prev) =>
      prev.gymProfile ? { ...prev, gymProfile: { ...prev.gymProfile, scheduleOverrides: overrides } } : prev
    );
    const when = start === today ? 'desde hoy' : `desde el ${formatLongSpanishDate(start, today)}`;
    await pushOverrides(gymProfile, overrides, {
      done: `Vuelves a tu horario habitual ${when}.`,
      failed: 'Ya volviste a tu horario habitual en la app, pero falta actualizar Google Calendar.',
    });
  }, [gymAttendanceLogs, gymProfile, onScheduleChanged, pushOverrides, setState]);

  const retry = useCallback(async (): Promise<void> => {
    if (!gymProfile) return;
    if (!hasGoogleLink()) {
      setBanner({ tone: 'warn', text: GOOGLE_REAUTH_MESSAGES.gymScheduleNotSaved, showSyncButton: true });
      return;
    }
    await pushOverrides(gymProfile, gymProfile.scheduleOverrides ?? [], {
      done: 'Google Calendar ya tiene tu horario de gym.',
      failed: 'Google Calendar sigue sin responder bien.',
    });
  }, [gymProfile, hasGoogleLink, pushOverrides, setBanner]);

  /** Vuelve a aplicar los horarios temporales después de que otra acción haya tocado las series habituales. */
  const reapplyOverrides = useCallback(
    async (token: string): Promise<void> => {
      if (!gymProfile || !activeOverride) return;
      const stale = markStale(gymProfile.scheduleOverrides ?? [], getLocalIsoDate());
      const result = await syncOverrides(token, gymProfile, gymRoutines, stale);
      if (result.status !== 'ok') throw new Error(result.message ?? 'No se pudo publicar tu horario de esta semana.');
    },
    [activeOverride, gymProfile, gymRoutines, syncOverrides]
  );

  return {
    week,
    visibleBlocks,
    habitualSlots,
    activeOverride,
    isGooglePending,
    pushOverrides,
    save,
    revert,
    retry,
    publishHabitual,
    reapplyOverrides,
  };
}
