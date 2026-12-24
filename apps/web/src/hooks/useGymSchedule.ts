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
  needsGoogleSync,
  pruneOverrides,
  readHabitualSlots,
  resolveGymBlocks,
  resolveGymWeek,
  type GymScheduleScope,
} from '../utils/gymPlan';
import { isStudentOsGymGoogleEvent } from '../utils/gymScheduleFilter';
import { getGymDisplayName } from '../utils/routineGenerator';

export interface GymScheduleSavePayload {
  scope: GymScheduleScope;
  /** Último día de la vigencia. Sin uso con `always`. */
  endDate?: string;
  days: GymScheduleOverrideDay[];
  defaultSessionMinutes?: GymSessionDurationMinutes;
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
    (overrides: GymScheduleOverride[]) => {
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
            }
          : prev
      );
    },
    [setState]
  );

  const pushOverrides = useCallback(
    async (
      profile: UserGymProfile,
      overrides: GymScheduleOverride[],
      messages: { done: string; failed: string }
    ): Promise<void> => {
      if (!hasGoogleLink()) {
        setBanner({ tone: 'ok', text: messages.done });
        return;
      }
      setIsSyncing(true);
      try {
        const token = await getGoogleToken();
        if (!token) {
          setBanner({ tone: 'warn', text: GOOGLE_REAUTH_MESSAGES.gymScheduleNotSaved, showSyncButton: true });
          return;
        }
        // Las horas habituales que falten se leen antes de quitar esas sesiones de Google: después ya no se verían.
        if (daysWithoutHabitualSlot(profile).length > 0) {
          await refreshCalendar(token);
          const events = googleEventsRef.current;
          setState((prev) =>
            prev.gymProfile
              ? {
                  ...prev,
                  gymProfile: {
                    ...prev.gymProfile,
                    habitualSlots: completeHabitualSlots(prev.gymProfile, weekDates, events),
                  },
                }
              : prev
          );
        }
        const result = await syncOverridesToGoogle(token, overrides, eventDetails(profile, gymRoutines), getLocalIsoDate());
        storeGoogleResult(result.overrides);
        await refreshCalendar(token);
        if (result.status === 'ok') {
          setBanner({ tone: 'ok', text: messages.done });
          return;
        }
        const days = result.failedDays.length > 0 ? ` No se guardó: ${result.failedDays.join(', ')}.` : '';
        setBanner({ tone: 'warn', text: `${messages.failed}${days} Puedes reintentarlo desde Gym.` });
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
      storeGoogleResult,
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
        await refreshCalendar(token);

        if (result.failedSlots.length > 0) {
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
          doneMessage: activeOverride
            ? `Horario habitual guardado. Empieza cuando termine el temporal, el ${formatLongSpanishDate(activeOverride.endDate, today)}.`
            : 'Horario habitual guardado.',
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
      setState((prev) =>
        prev.gymProfile
          ? {
              ...prev,
              gymProfile: { ...prev.gymProfile, ...changes },
              dismissedGymScheduleAlerts: keepPastAlerts(prev.dismissedGymScheduleAlerts),
            }
          : prev
      );
      const endLabel = formatLongSpanishDate(payload.endDate, today);
      await pushOverrides({ ...gymProfile, ...changes }, overrides, {
        done: `Horario temporal guardado hasta el ${endLabel}.`,
        failed: `Tu horario temporal está guardado en la app hasta el ${endLabel}, pero falta publicarlo en Google Calendar.`,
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
    const overrides = pruneOverrides(endOverridesBefore(gymProfile.scheduleOverrides, start), today);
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
      const stale = (gymProfile.scheduleOverrides ?? []).map((o) =>
        o.id === activeOverride.id ? { ...o, google: { ...(o.google ?? { events: [], exceptions: [] }), synced: false } } : o
      );
      const result = await syncOverridesToGoogle(token, stale, eventDetails(gymProfile, gymRoutines), getLocalIsoDate());
      storeGoogleResult(result.overrides);
      if (result.status !== 'ok') throw new Error(result.message ?? 'No se pudo publicar tu horario temporal.');
    },
    [activeOverride, gymProfile, gymRoutines, storeGoogleResult]
  );

  return {
    week,
    visibleBlocks,
    habitualSlots,
    activeOverride,
    isGooglePending,
    save,
    revert,
    retry,
    publishHabitual,
    reapplyOverrides,
  };
}
