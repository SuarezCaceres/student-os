import { useState } from 'react';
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
} from '../../../types';
import type { GymScheduleSavePayload } from '../../../hooks/useGymSchedule';
import type { GoogleCalendarEvent } from '../../../services/googleCalendar';
import { timeStringToMinutes, type BusyInterval } from '../../../utils/calendarSlotFinder';
import {
  firstDateOnOrAfter,
  formatSpanishDay,
  getScheduleStart,
  getScopeMaxEnd,
  isWeekChange,
  suggestSourceDay,
  validateEndDate,
  type GymScheduleScope,
} from '../../../utils/gymPlan';
import { stripMatchingGymSources } from '../../../utils/gymScheduleFilter';
import {
  buildWeeklySlotDrafts,
  clampGymStart,
  getManualStartOptionsForDuration,
  normalizeGymDurationMinutes,
  type GymSlotChoice,
  type PreferredTrainingPeriod,
} from '../../../utils/gymSchedulePlanner';
import { ORDERED_DAYS } from '../../../utils/routineGenerator';

export interface GymScheduleDraftInput {
  profile: UserGymProfile;
  /** Rutinas guardadas, no las que se ven esta semana. */
  routines: GymRoutine[];
  attendanceLogs?: GymAttendanceLog[];
  habitualSlots: GymScheduleSlot[];
  activeOverride?: GymScheduleOverride;
  calendarBlocks: CalendarBlock[];
  externalBusyByDate?: Record<string, BusyInterval[]>;
  googleEvents?: GoogleCalendarEvent[];
  weekDates: Record<DayOfWeek, string>;
  todayIso: string;
}

interface DaysDraft {
  days: DayOfWeek[];
  choices: Partial<Record<DayOfWeek, GymSlotChoice>>;
  sources: Partial<Record<DayOfWeek, DayOfWeek>>;
}

export interface ScheduleError {
  field: 'endDate' | 'days' | DayOfWeek;
  message: string;
}

function toChoice({ startTime, endTime }: GymScheduleSlot): GymSlotChoice {
  const durationMinutes = normalizeGymDurationMinutes(timeStringToMinutes(endTime) - timeStringToMinutes(startTime));
  // Una hora fuera de las opciones (p. ej. 18:10, puesta a mano en Google) no se puede mostrar: se propone otra.
  const isSelectable = getManualStartOptionsForDuration(durationMinutes).includes(startTime);
  return { startTime: isSelectable ? startTime : undefined, durationMinutes, source: 'custom' };
}

const toDraft = (days: DayOfWeek[], slots: Array<GymScheduleSlot & { sourceDay?: DayOfWeek }>): DaysDraft => ({
  days,
  choices: Object.fromEntries(slots.map((slot) => [slot.day, toChoice(slot)])),
  sources: Object.fromEntries(slots.flatMap((slot) => (slot.sourceDay ? [[slot.day, slot.sourceDay]] : []))),
});

/** Estado y reglas de «Configurar horario» (spec 026). La vista solo pinta lo que devuelve este hook. */
export function useGymScheduleDraft(input: GymScheduleDraftInput) {
  const { profile, routines, attendanceLogs = [], habitualSlots, activeOverride, weekDates, todayIso } = input;
  const { calendarBlocks, googleEvents, externalBusyByDate } = input;

  const startDate = getScheduleStart(todayIso, attendanceLogs);
  const weekEnd = getScopeMaxEnd('week', todayIso);
  const monthEnd = getScopeMaxEnd('month', todayIso);
  const isWeekAvailable = startDate <= weekEnd;

  const [scope, setScope] = useState<GymScheduleScope>(
    activeOverride && (activeOverride.scope !== 'week' || isWeekAvailable)
      ? activeOverride.scope
      : isWeekAvailable
        ? 'week'
        : 'month'
  );
  const [monthEndDate, setMonthEndDate] = useState(
    activeOverride?.scope === 'month' ? activeOverride.endDate : monthEnd
  );
  const [preferredPeriod, setPreferredPeriod] = useState<PreferredTrainingPeriod>('auto');
  const [defaultDuration, setDefaultDuration] = useState<GymSessionDurationMinutes>(() =>
    normalizeGymDurationMinutes(profile.defaultSessionMinutes)
  );
  const [habitualDraft, setHabitualDraft] = useState<DaysDraft>(() => toDraft(profile.selectedDays, habitualSlots));
  const [temporaryDraft, setTemporaryDraft] = useState<DaysDraft | null>(() =>
    activeOverride ? toDraft(activeOverride.days.map((d) => d.day), activeOverride.days) : null
  );

  // Con un temporal activo, «Siempre» edita el habitual y las otras opciones el temporal. Sin él, hay un solo borrador
  // para que cambiar de vigencia no pierda lo elegido.
  // Un cambio de semana (spec 027) solo es el punto de partida de esta semana, no de todo un mes.
  const isEditingTemporary =
    temporaryDraft !== null &&
    scope !== 'always' &&
    (scope === 'week' || !activeOverride || !isWeekChange(activeOverride));
  const draft = isEditingTemporary ? temporaryDraft : habitualDraft;
  const updateDraft = (change: (draft: DaysDraft) => DaysDraft) => {
    if (isEditingTemporary) setTemporaryDraft((prev) => prev && change(prev));
    else setHabitualDraft(change);
  };

  const endDateError = scope === 'month' ? validateEndDate(monthEndDate, startDate, monthEnd, todayIso) : null;
  const endDate = scope === 'week' ? weekEnd : scope === 'month' ? monthEndDate : undefined;

  const planDates = Object.fromEntries(
    ORDERED_DAYS.map((day) => [day, firstDateOnOrAfter(day, startDate)])
  ) as Record<DayOfWeek, string>;
  const unavailableDays = ORDERED_DAYS.filter((day) => endDate && !endDateError && planDates[day] > endDate);
  const days = draft.days.filter((day) => !unavailableDays.includes(day));

  // Las sesiones de gym actuales se van a sustituir: no cuentan como cruce. Google solo está cargado esta semana.
  const { filteredGoogleEvents, filteredBusyByDate } = stripMatchingGymSources({
    gymBlocks: calendarBlocks.filter((b) => b.category === 'gym'),
    googleEvents,
    externalBusyByDate,
    weekDates,
    includeOrphanGoogleGymEvents: true,
  });
  const plannedDates = new Set(Object.values(planDates));
  const planning = {
    calendarBlocks: calendarBlocks.filter((b) => b.category !== 'gym'),
    googleEvents: filteredGoogleEvents.filter((ev) => plannedDates.has(ev.dateIso)),
    externalBusyByDate: filteredBusyByDate,
  };

  const slotDrafts = buildWeeklySlotDrafts({
    selectedDays: days,
    choices: draft.choices,
    preferredPeriod,
    defaultDurationMinutes: defaultDuration,
    weekDates: planDates,
    ...planning,
  });

  // --- Rutina de cada día ---
  const trainableDays = ORDERED_DAYS.filter((day) => routines.some((r) => r.dayOfWeek === day && r.exercises.length > 0));
  const isHabitualDay = (day: DayOfWeek) => profile.selectedDays.includes(day) && trainableDays.includes(day);
  const suggestions: Partial<Record<DayOfWeek, DayOfWeek>> = {};
  for (const day of days) {
    if (isHabitualDay(day)) continue;
    const used = Object.values(suggestions);
    suggestions[day] = suggestSourceDay(routines, attendanceLogs, used);
  }
  const sourceDayOf = (day: DayOfWeek): DayOfWeek => {
    const chosen = draft.sources[day];
    if (chosen && trainableDays.includes(chosen)) return chosen;
    return isHabitualDay(day) ? day : suggestions[day] ?? day;
  };

  const errors: ScheduleError[] = [
    ...(endDateError ? [{ field: 'endDate' as const, message: endDateError }] : []),
    ...(scope === 'always' && days.length === 0
      ? [{ field: 'days' as const, message: 'Tu horario habitual necesita al menos un día. Para descansar unos días, elige «Solo esta semana» o «Un mes».' }]
      : []),
    ...slotDrafts
      .filter((slot) => slot.hasConflict)
      .map((slot) => ({ field: slot.day, message: `${slot.day}: se cruza con «${slot.conflictTitle}». Cambia la hora.` })),
  ];

  const mapChoices = (change: (choice: GymSlotChoice) => GymSlotChoice) =>
    updateDraft((prev) => ({
      ...prev,
      choices: Object.fromEntries(Object.entries(prev.choices).map(([day, choice]) => [day, change(choice)])),
    }));
  const changeChoice = (day: DayOfWeek, change: (choice: GymSlotChoice) => GymSlotChoice) =>
    updateDraft((prev) => ({
      ...prev,
      choices: { ...prev.choices, [day]: change(prev.choices[day] ?? { source: 'recommended' }) },
    }));
  const withDuration = (choice: GymSlotChoice, durationMinutes: GymSessionDurationMinutes): GymSlotChoice => ({
    ...choice,
    durationMinutes,
    startTime: choice.startTime && clampGymStart(choice.startTime, durationMinutes),
  });
  const recommendAll = () => mapChoices((choice) => ({ durationMinutes: choice.durationMinutes, source: 'recommended' }));

  const payloadDays: GymScheduleOverrideDay[] = slotDrafts.map(({ day, startTime, endTime }) => ({
    day,
    startTime,
    endTime,
    sourceDay: sourceDayOf(day),
  }));
  const payload: GymScheduleSavePayload = {
    scope,
    endDate,
    days: payloadDays,
    ...(scope === 'always' ? { defaultSessionMinutes: defaultDuration } : {}),
  };
  const submitLabel =
    scope === 'week'
      ? 'Guardar solo para esta semana'
      : scope === 'always'
        ? 'Guardar como horario habitual'
        : endDateError
          ? 'Guardar por un mes'
          : `Guardar hasta el ${formatSpanishDay(monthEndDate)}`;

  return {
    scope,
    setScope,
    startDate,
    endDate,
    weekEnd,
    monthEnd,
    monthEndDate,
    setMonthEndDate,
    endDateError,
    isWeekAvailable,
    days,
    unavailableDays,
    toggleDay: (day: DayOfWeek) =>
      updateDraft((prev) => ({
        ...prev,
        days: ORDERED_DAYS.filter((d) => (d === day ? !prev.days.includes(d) : prev.days.includes(d))),
      })),
    planDates,
    planning,
    slotDrafts,
    preferredPeriod,
    changePreferredPeriod: (period: PreferredTrainingPeriod) => {
      setPreferredPeriod(period);
      recommendAll();
    },
    defaultDuration,
    changeDefaultDuration: (duration: GymSessionDurationMinutes) => {
      setDefaultDuration(duration);
      mapChoices((choice) => withDuration(choice, duration));
    },
    recommendAll,
    selectStart: (day: DayOfWeek, startTime: string, source: 'recommended' | 'custom') =>
      changeChoice(day, (choice) => ({ ...choice, startTime, source })),
    selectDuration: (day: DayOfWeek, duration: GymSessionDurationMinutes) =>
      changeChoice(day, (choice) => withDuration(choice, duration)),
    trainableDays,
    isHabitualDay,
    suggestedDayOf: (day: DayOfWeek) => suggestions[day],
    sourceDayOf,
    selectSource: (day: DayOfWeek, sourceDay: DayOfWeek) =>
      updateDraft((prev) => ({ ...prev, sources: { ...prev.sources, [day]: sourceDay } })),
    errors,
    payload,
    submitLabel,
  };
}

export type GymScheduleDraft = ReturnType<typeof useGymScheduleDraft>;
