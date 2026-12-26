import { useCallback, useRef, type RefObject } from 'react';
import type { AppState, CalendarBlock, DayOfWeek, GymAttendanceLog } from '../types';
import { upsertGoogleGymEvent, type GoogleCalendarEvent } from '../services/googleCalendar';
import { GOOGLE_REAUTH_MESSAGES } from '../services/googleReauthMessages';
import type { BusyInterval } from '../utils/calendarSlotFinder';
import type { RescheduleMode, RescheduleOption } from '../utils/gymAttendance';
import { formatLongSpanishDate, gymEventTitle } from '../utils/gymPlan';
import { applyTemporaryMove, applyWeekChange, type TemporaryMove } from '../utils/gymReschedule';
import { addIsoDays } from '../utils/gymScheduleSync';
import { isDayDone } from '../utils/gymSets';
import { getMoveOptions, moveSessions, type MoveResult, type WeekMoveContext } from '../utils/gymWeekChange';
import { getGymDisplayName, ORDERED_DAYS } from '../utils/routineGenerator';
import type { GymScheduleBanner, useGymSchedule } from './useGymSchedule';

export interface GymReschedulePayload {
  fromDay: DayOfWeek;
  fromDate: string;
  toDay: DayOfWeek;
  mode: RescheduleMode;
  reminderMinutes?: number[];
  selectedSlot?: { dateIso: string; startTime: string; endTime: string };
}

interface UseGymRescheduleParams {
  state: AppState;
  /** Asistencia con las series de cada fecha (`useGymLogs`). */
  attendanceLogs: GymAttendanceLog[];
  setState: (update: (prev: AppState) => AppState) => void;
  weekDates: Record<DayOfWeek, string>;
  todayIso: string;
  schedule: Pick<ReturnType<typeof useGymSchedule>, 'week' | 'habitualSlots' | 'pushOverrides'>;
  externalBusyByDate: Record<string, BusyInterval[]>;
  googleEvents: GoogleCalendarEvent[];
  calendarBlocksRef: RefObject<CalendarBlock[]>;
  hasGoogleLink: () => boolean;
  getGoogleToken: () => Promise<string | null>;
  refreshCalendar: (token: string) => Promise<void>;
  setBanner: (banner: GymScheduleBanner | null) => void;
  /** Google está procesando otro cambio del gym. */
  isSyncing: boolean;
  setIsSyncing: (isSyncing: boolean) => void;
  /** Esas fechas dejan de ser un aviso de sesión borrada del calendario. */
  onDatesChanged: (dates: string[]) => void;
}

/**
 * «Mover solo esta semana» y «Correr semana» (spec 027): qué se ofrece y cómo se guarda. La app guarda siempre primero;
 * Google se actualiza después y lo que falte queda pendiente de reintentar.
 */
export function useGymReschedule(params: UseGymRescheduleParams) {
  const { state, attendanceLogs, setState, weekDates, todayIso, schedule, externalBusyByDate, googleEvents } = params;
  const { calendarBlocksRef, hasGoogleLink, getGoogleToken, refreshCalendar, setBanner, isSyncing, setIsSyncing } = params;
  const { onDatesChanged } = params;
  const { gymProfile, gymRoutines, calendarBlocks } = state;
  const { week, habitualSlots, pushOverrides } = schedule;
  /** Más inmediato que `isSyncing`: dos toques seguidos llegan antes de que React vuelva a pintar. */
  const isBusyRef = useRef(false);

  const getContext = useCallback((): WeekMoveContext => {
    const now = new Date();
    const today = ORDERED_DAYS.find((day) => weekDates[day] === todayIso);
    return {
      profile: gymProfile,
      routines: gymRoutines,
      logs: attendanceLogs,
      weekDates,
      todayIso,
      habitualSlots,
      doneDates: ORDERED_DAYS.filter((day) =>
        isDayDone(
          week.routines.find((r) => r.dayOfWeek === day),
          attendanceLogs.find((log) => log.date === weekDates[day])
        )
      ).map((day) => weekDates[day]),
      occupancy: {
        calendarBlocks,
        externalBusyByDate,
        googleEvents,
        ...(today ? { minStartMinutesByDay: { [today]: now.getHours() * 60 + now.getMinutes() } } : {}),
      },
    };
  }, [attendanceLogs, calendarBlocks, externalBusyByDate, googleEvents, gymProfile, gymRoutines, habitualSlots, todayIso, week, weekDates]);

  const getOptions = useCallback(
    (fromDay: DayOfWeek): RescheduleOption[] => getMoveOptions(getContext(), fromDay),
    [getContext]
  );

  const saveBlocks = useCallback(
    (next: AppState): AppState => {
      calendarBlocksRef.current = next.calendarBlocks;
      return next;
    },
    [calendarBlocksRef]
  );

  const saveWeekChange = useCallback(
    async (result: Extract<MoveResult, { kind: 'week-change' }>, reminderMinutes?: number[]): Promise<void> => {
      if (!gymProfile) return;
      const apply = <T extends Parameters<typeof applyWeekChange>[0]>(prev: T): T =>
        applyWeekChange(prev, result, { weekDates, todayIso, habitualSlots, reminderMinutes });
      const next = apply({ ...state, gymAttendanceLogs: attendanceLogs });
      setState((prev) => saveBlocks(apply(prev)));

      const [first] = result.moves;
      const clashes = result.moves.filter((move) => move.hasClash).map((move) => move.toDay.toLowerCase());
      const change =
        result.moves.length === 1
          ? `Sesión del ${first.fromDay.toLowerCase()} movida al ${first.toDay.toLowerCase()}.`
          : `Semana corrida: ${result.summary.join(' · ')}.`;
      const back = `El ${formatLongSpanishDate(addIsoDays(weekDates.Domingo, 1), todayIso)} vuelve tu horario habitual.`;
      const clash =
        clashes.length > 0 ? ` No quedaba hueco el ${clashes.join(' ni el ')}: la sesión se cruza con otra cosa.` : '';
      await pushOverrides(next.gymProfile ?? gymProfile, result.scheduleOverrides, {
        done: `${change} ${back}${clash}`,
        doneTone: clash ? 'warn' : 'ok',
        failed: `${change} Está guardado en la app, pero falta publicarlo en Google Calendar.`,
        attendanceLogs: next.gymAttendanceLogs,
        ...(reminderMinutes ? { remindersByDay: { [first.toDay]: reminderMinutes } } : {}),
      });
    },
    [attendanceLogs, gymProfile, habitualSlots, pushOverrides, saveBlocks, setState, state, todayIso, weekDates]
  );

  /** Spec 026: solo cambia la asistencia, y en Google se crea o se mueve un evento suelto. */
  const saveTemporaryMove = useCallback(
    async (payload: GymReschedulePayload): Promise<void> => {
      const slot = payload.selectedSlot;
      const previous = attendanceLogs.find((log) => log.date === payload.fromDate);
      const move: TemporaryMove = {
        fromDay: payload.fromDay,
        toDay: payload.toDay,
        slot,
        reminderMinutes: payload.reminderMinutes ?? gymProfile?.reminderMinutesBefore ?? [30],
        blockId: `cal-gym-${payload.toDay.toLowerCase()}-${(slot?.startTime ?? '').replace(':', '')}-${Date.now()}`,
        syncWithGoogle: hasGoogleLink(),
      };
      setState((prev) => saveBlocks(applyTemporaryMove(prev, move, { weekDates, todayIso })));
      if (!slot || !hasGoogleLink()) return;

      setIsSyncing(true);
      try {
        const token = await getGoogleToken();
        if (!token) {
          setBanner({ tone: 'warn', text: GOOGLE_REAUTH_MESSAGES.gymRescheduleSavedLocally, showSyncButton: true });
          return;
        }
        const routine = week.routines.find((r) => r.dayOfWeek === payload.fromDay);
        const { eventId } = await upsertGoogleGymEvent(token, {
          eventId: previous?.googleEventId,
          title: gymEventTitle(previous?.routineName ?? routine?.name ?? ''),
          dateIso: slot.dateIso,
          startTime: slot.startTime,
          endTime: slot.endTime,
          location: gymProfile && getGymDisplayName(gymProfile.gymType, gymProfile.customGymName),
          description: `Entrenamiento reprogramado (${payload.fromDay} → ${payload.toDay}) desde StudentOS.`,
          reminderMinutes: move.reminderMinutes,
          studentOsCategory: 'gym',
        });
        // Ya está en Google: el bloque de la app sobra.
        setState((prev) =>
          saveBlocks({
            ...prev,
            calendarBlocks: prev.calendarBlocks.filter((block) => block.id !== move.blockId),
            gymAttendanceLogs: prev.gymAttendanceLogs?.map((log) =>
              log.date === payload.fromDate
                ? { ...log, googleEventId: eventId, rescheduledCalendarBlockId: undefined }
                : log
            ),
          })
        );
        await refreshCalendar(token);
      } catch (err) {
        setBanner({
          tone: 'warn',
          text:
            err instanceof Error
              ? err.message
              : 'No se pudo actualizar la reprogramación en Google Calendar; quedó guardada localmente.',
          showSyncButton: true,
        });
      } finally {
        setIsSyncing(false);
      }
    },
    [attendanceLogs, getGoogleToken, gymProfile, hasGoogleLink, refreshCalendar, saveBlocks, setBanner, setIsSyncing, setState, todayIso, week, weekDates]
  );

  /** Mueve una sesión y devuelve si se aceptó. Google sigue después, sin hacer esperar a la pantalla. */
  const reschedule = useCallback(
    (payload: GymReschedulePayload): boolean => {
      if (isSyncing || isBusyRef.current) {
        setBanner({ tone: 'warn', text: 'Google Calendar está guardando el cambio anterior. Espera unos segundos y vuelve a intentarlo.' });
        return false;
      }
      const result = moveSessions(getContext(), {
        fromDay: payload.fromDay,
        toDay: payload.toDay,
        mode: payload.mode,
        slot: payload.selectedSlot,
        nowMs: Date.now(),
        hasGoogleLink: hasGoogleLink(),
      });
      if (result.kind === 'unavailable' || weekDates[payload.fromDay] !== payload.fromDate) {
        setBanner({ tone: 'warn', text: 'No se movió la sesión: tu semana cambió mientras elegías. Vuelve a elegir el día.' });
        return false;
      }
      onDatesChanged(
        result.kind === 'week-change'
          ? result.moves.flatMap((move) => [move.fromDate, move.toDate])
          : [payload.fromDate, weekDates[payload.toDay]]
      );
      isBusyRef.current = true;
      void (result.kind === 'week-change' ? saveWeekChange(result, payload.reminderMinutes) : saveTemporaryMove(payload)).finally(() => {
        isBusyRef.current = false;
      });
      return true;
    },
    [getContext, hasGoogleLink, isSyncing, onDatesChanged, saveTemporaryMove, saveWeekChange, setBanner, weekDates]
  );

  return { getOptions, reschedule };
}
