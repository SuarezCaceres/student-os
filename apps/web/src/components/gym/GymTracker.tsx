import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { EmptyHint } from '../common/EmptyHint';
import {
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Dumbbell,
  Plus,
  RefreshCw,
  Settings2,
  Timer,
  Trophy,
} from 'lucide-react';
import type {
  CalendarBlock,
  DayOfWeek,
  ExerciseHistoryEntry,
  GymAttendanceLog,
  GymExercise,
  GymRoutine,
  GymSessionDurationMinutes,
  MissReasonId,
  UserGymProfile,
  WeightHistoryEntry,
} from '../../types';
import { addIsoDays, type MissingScheduledGymDay } from '../../utils/gymScheduleSync';
import { GymScheduleMismatchBanner } from './GymScheduleMismatchBanner';
import type { BusyInterval } from '../../utils/calendarSlotFinder';
import type {
  DeleteGoogleGymEventsResult,
  GoogleCalendarEvent,
} from '../../services/googleCalendar';
import { triggerBigCelebration, triggerConfetti } from '../../utils/confetti';
import {
  buildSessionAttendanceLog,
  findPendingMissedDays,
  formatElapsedSeconds,
  formatShortSpanishDate,
  getWeekDateMapFor,
  type RescheduleMode,
  type RescheduleOption,
  isSessionOpen,
} from '../../utils/gymAttendance';
import { formatLongSpanishDate, isWeekChange } from '../../utils/gymPlan';
import { routineOn } from '../../utils/gymSessions';
import { addHistoryEntry } from '../../utils/gymSets';
import { buildPastGymWeek } from '../../utils/gymWeekView';
import { getGymDisplayName, getRecommendedRestSeconds } from '../../utils/routineGenerator';
import { SectionHeader } from '../common/SectionHeader';
import { ModalShell } from '../common/ModalShell';
import { RestTimerFloating } from './RestTimerFloating';
import { ExerciseProgressModal } from './ExerciseProgressModal';
import { ExerciseVideoModal } from './ExerciseVideoModal';
import { QuickWeightModal } from './QuickWeightModal';
import { ExerciseCard } from './ExerciseCard';
import { GymOnboardingModal, type GymOnboardingCompletePayload } from './GymOnboardingModal';
import { GymProfileCard } from './GymProfileCard';
import { WeightCheckInModal } from './WeightCheckInModal';
import { GymRestDayBanner } from './GymRestDayBanner';
import { GymStartGateCard } from './GymStartGateCard';
import { GymMissFlowCard } from './GymMissFlowCard';
import { GymMissedSummaryCard } from './GymMissedSummaryCard';
import { GymActiveScheduleBanner } from './GymActiveScheduleBanner';
import { GymScheduleModal } from './schedule/GymScheduleModal';
import type { useGymSchedule } from '../../hooks/useGymSchedule';
import { useOpenGymSession } from '../../hooks/useOpenGymSession';
import { useToday } from '../../hooks/useToday';
import { getDayOfWeekForDate } from '../../utils/chores';
import { GymDayTabs } from './week/GymDayTabs';
import { GymOpenSessionNotice } from './week/GymOpenSessionNotice';
import { GymPastWeek } from './week/GymPastWeek';
import { GymRecoveryNotice, type GymRecoveryNoticeProps } from './recovery/GymRecoveryNotice';
import { GymWeekHeader } from './week/GymWeekHeader';

export interface GymTrackerProps {
  /** Rutinas y perfil guardados (horario habitual). Lo que rige esta semana viene en `schedule`. */
  routines: GymRoutine[];
  gymProfile?: UserGymProfile;
  schedule?: ReturnType<typeof useGymSchedule>;
  weightHistory?: WeightHistoryEntry[];
  attendanceLogs?: GymAttendanceLog[];
  calendarBlocks?: CalendarBlock[];
  externalBusyByDate?: Record<string, BusyInterval[]>;
  googleEvents?: GoogleCalendarEvent[];
  isGoogleConnected?: boolean;
  isGoogleSyncing?: boolean;
  isSyncingGymToGoogle?: boolean;
  autoOpenOnboarding?: boolean;
  onOnboardingOpenChange?: (isOpen: boolean) => void;
  onOpenGoogleSync?: () => void;
  /** Spec 011: «No voy al gimnasio». Oculta todo el modulo; los datos se conservan. */
  onDisableGym?: () => void;
  onSyncGymWeekToGoogle?: () => Promise<void> | void;
  onSaveGymPlan?: (payload: GymOnboardingCompletePayload) => void;
  onClearPreviousGymBlocks?: () => Promise<DeleteGoogleGymEventsResult | void> | void;
  onLogBodyWeight?: (newWeightKg: number) => void;
  onStartSession?: (payload: {
    dayOfWeek: DayOfWeek;
    date: string;
    routineId: string;
    routineName: string;
  }) => void;
  onLogMissedWorkout?: (payload: {
    dayOfWeek: DayOfWeek;
    dateIso: string;
    routineId: string;
    routineName: string;
    reason: MissReasonId;
    note?: string;
    encouragementMessage: string;
  }) => void;
  /** Días de esta semana a los que se puede pasar la sesión de un día (spec 027). */
  getMoveOptions?: (fromDay: DayOfWeek) => RescheduleOption[];
  /** Devuelve si se aceptó. */
  onRescheduleWorkout?: (payload: {
    fromDay: DayOfWeek;
    fromDate: string;
    toDay: DayOfWeek;
    mode: RescheduleMode;
    reminderMinutes?: number[];
    selectedSlot?: {
      dateIso: string;
      startTime: string;
      endTime: string;
    };
  }) => boolean;
  onToggleSet: (dateIso: string, exerciseId: string, setIndex: number) => void;
  onAddExercise: (dateIso: string, exercise: GymExercise) => void;
  onDeleteExercise: (routineId: string, exerciseId: string) => void;
  onFinishWorkout: (payload?: {
    dayOfWeek: DayOfWeek;
    date: string;
    routineId: string;
    routineName: string;
    durationMinutes?: number;
  }) => void;
  onUpdateExercise: (dateIso: string, updated: GymExercise) => void;
  missingScheduledDays?: MissingScheduledGymDay[];
  /** Rutinas vaciadas por una reprogramación antigua (spec 027, C15). */
  recovery?: Pick<GymRecoveryNoticeProps, 'offer' | 'emptiedDay' | 'onRestore' | 'onDismiss'>;
  onDismissMissingGymDay?: (dateIso: string, dayOfWeek: DayOfWeek) => void;
  onSwapFixedGymDay?: (payload: {
    fromDay: DayOfWeek;
    fromDate: string;
    toDay: DayOfWeek;
    slot: {
      startTime: string;
      endTime: string;
      durationMinutes: GymSessionDurationMinutes;
    };
  }) => Promise<void> | void;
  onRemoveFixedGymDay?: (payload: {
    dayOfWeek: DayOfWeek;
    dateIso: string;
  }) => Promise<void> | void;
}

const DAYS_LIST: DayOfWeek[] = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
];

export const GymTracker: React.FC<GymTrackerProps> = ({
  routines: habitualRoutines,
  gymProfile: habitualProfile,
  schedule,
  weightHistory,
  attendanceLogs,
  calendarBlocks: savedBlocks = [],
  externalBusyByDate,
  googleEvents,
  isGoogleConnected = false,
  isGoogleSyncing = false,
  isSyncingGymToGoogle = false,
  autoOpenOnboarding,
  onOnboardingOpenChange,
  onOpenGoogleSync,
  onDisableGym,
  onSyncGymWeekToGoogle,
  onSaveGymPlan,
  onClearPreviousGymBlocks,
  onLogBodyWeight,
  onStartSession,
  onLogMissedWorkout,
  getMoveOptions,
  onRescheduleWorkout,
  onToggleSet,
  onAddExercise,
  onDeleteExercise,
  onFinishWorkout,
  onUpdateExercise,
  missingScheduledDays = [],
  recovery,
  onDismissMissingGymDay,
  onSwapFixedGymDay,
  onRemoveFixedGymDay,
}) => {
  const formId = useId();
  // Lo que rige esta semana: igual que lo guardado, salvo que haya un horario temporal (spec 026).
  const routines = schedule?.week.routines ?? habitualRoutines;
  const gymProfile = schedule?.week.profile ?? habitualProfile;
  const calendarBlocks = schedule?.visibleBlocks ?? savedBlocks;
  const temporaryDays = DAYS_LIST.filter((day) => schedule?.week.overrideByDay[day]);
  const hasWeekChange = temporaryDays.some((day) => {
    const override = schedule?.week.overrideByDay[day];
    return override && isWeekChange(override);
  });
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  // Mientras Google procesa un cambio no se abre otro: se perderían los ids de las sesiones que se están creando.
  const openSchedule = () => {
    if (!isSyncingGymToGoogle) setIsScheduleOpen(true);
  };

  const todayIso = useToday();
  const todayDay = getDayOfWeekForDate(todayIso);
  const weekDates = useMemo(() => getWeekDateMapFor(todayIso), [todayIso]);
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(todayDay);
  const [onboardingInitialStep, setOnboardingInitialStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [internalOnboardingOpen, setInternalOnboardingOpen] = useState<boolean>(
    () => autoOpenOnboarding ?? !gymProfile
  );
  const isOnboardingOpen =
    autoOpenOnboarding !== undefined ? autoOpenOnboarding : internalOnboardingOpen;
  const setIsOnboardingOpen = (nextOpen: boolean) => {
    setInternalOnboardingOpen(nextOpen);
    onOnboardingOpenChange?.(nextOpen);
  };
  const openOnboardingAtStep = (targetStep: 1 | 2 | 3 | 4 | 5) => {
    setOnboardingInitialStep(targetStep);
    setIsOnboardingOpen(true);
  };
  const [isWeightCheckInOpen, setIsWeightCheckInOpen] = useState<boolean>(false);
  const [fallbackLogs, setFallbackLogs] = useState<GymAttendanceLog[]>([]);
  const effectiveLogs = attendanceLogs ?? fallbackLogs;
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  // La sesión que empezó ayer y sigue abierta se muestra sola, hasta que se elige otro día (spec 027, C6).
  const openSession = useOpenGymSession(effectiveLogs, todayIso);
  const overnightSession = openSession && openSession.date < todayIso ? openSession : undefined;
  const [leftSessionDate, setLeftSessionDate] = useState<string | null>(null);
  /** Día pasado sin entrenar, o con la falta registrada, en el que se eligió «Sí entrené» (spec 027, C5). */
  const [markingDate, setMarkingDate] = useState<string | null>(null);
  const [isPastWeekOpen, setIsPastWeekOpen] = useState(false);
  // El botón pulsado desaparece al mostrar la rutina: el foco pasa a su título en vez de perderse.
  const routineHeadingRef = useRef<HTMLHeadingElement>(null);
  const [routineFocusRequest, setRoutineFocusRequest] = useState(0);
  useEffect(() => {
    if (routineFocusRequest > 0) routineHeadingRef.current?.focus();
  }, [routineFocusRequest]);
  const [statusAnnouncement, setStatusAnnouncement] = useState<string>('');
  const [pinnedMissDay, setPinnedMissDay] = useState<{
    dayOfWeek: DayOfWeek;
    dateIso: string;
    routine: GymRoutine;
    isRetroactive: boolean;
    initialStage: 'reason' | 'encouragement_reschedule';
    existingReason?: MissReasonId;
  } | null>(null);

  // Al cambiar el día, quien miraba «hoy» sigue en «hoy»; quien miraba otro día se queda en él (spec 027).
  const [shownToday, setShownToday] = useState(todayIso);
  if (shownToday !== todayIso) {
    setShownToday(todayIso);
    if (selectedDay === getDayOfWeekForDate(shownToday)) setSelectedDay(todayDay);
    else if (overnightSession) setLeftSessionDate(overnightSession.date);
    // Una falta de la semana anterior ya no se puede reprogramar en esta.
    if (getWeekDateMapFor(shownToday).Lunes !== weekDates.Lunes) {
      setPinnedMissDay(null);
      setIsPastWeekOpen(false);
    }
  }

  const isShowingOvernight = overnightSession !== undefined && leftSessionDate !== overnightSession.date;
  const selectedDateIso = isShowingOvernight ? overnightSession.date : weekDates[selectedDay];
  const shownDay = getDayOfWeekForDate(selectedDateIso);
  const isShowingToday = selectedDateIso === todayIso;
  /** Pestaña marcada: ninguna si la sesión abierta es de la semana anterior. */
  const selectedTab = weekDates[shownDay] === selectedDateIso ? shownDay : undefined;

  const selectDay = (day: DayOfWeek) => {
    setIsPastWeekOpen(false);
    setPinnedMissDay(null);
    setMarkingDate(null);
    setLeftSessionDate(overnightSession?.date ?? null);
    setSelectedDay(day);
  };

  const pastWeek = useMemo(
    () =>
      isPastWeekOpen
        ? buildPastGymWeek({
            profile: habitualProfile,
            routines: habitualRoutines,
            logs: effectiveLogs,
            weekDates: getWeekDateMapFor(addIsoDays(todayIso, -7)),
            openDate: openSession?.date,
          })
        : null,
    [isPastWeekOpen, habitualProfile, habitualRoutines, effectiveLogs, openSession?.date, todayIso]
  );

  // Rest Timer state
  const [isTimerOpen, setIsTimerOpen] = useState(false);
  const [autoTimerEnabled, setAutoTimerEnabled] = useState(true);
  const [timerAutoStart, setTimerAutoStart] = useState(false);
  const [timerKey, setTimerKey] = useState(0);

  // Exercise Progress Modal
  const [selectedExerciseIdForModal, setSelectedExerciseIdForModal] = useState<string | null>(null);
  const [selectedExerciseIdForVideoModal, setSelectedExerciseIdForVideoModal] = useState<string | null>(null);
  const [selectedExerciseIdForWeightModal, setSelectedExerciseIdForWeightModal] = useState<string | null>(null);

  // Add Exercise Modal state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newExName, setNewExName] = useState('');
  const [newExSets, setNewExSets] = useState<number>(4);
  const [newExReps, setNewExReps] = useState('8-10 reps');
  const [newExWeight, setNewExWeight] = useState<number | ''>(20);
  const [newExNotes, setNewExNotes] = useState('');

  const shownRoutine = selectedTab
    ? routines.find((r) => r.dayOfWeek === selectedTab)
    : routineOn(
        { gymProfile: habitualProfile, gymRoutines: habitualRoutines, gymAttendanceLogs: effectiveLogs },
        selectedDateIso,
        todayIso
      );
  const currentRoutine: GymRoutine = shownRoutine ?? {
    id: `gym-${shownDay}`,
    name: `Rutina de ${shownDay}`,
    dayOfWeek: shownDay,
    tag: 'Entrenamiento',
    exercises: [],
  };
  /** Un peso se registra en la fecha de la sesión que se ve, nunca en una futura. */
  const recordDateIso = selectedDateIso < todayIso ? selectedDateIso : todayIso;

  const selectedExerciseForModal =
    selectedExerciseIdForModal
      ? currentRoutine.exercises.find((ex) => ex.id === selectedExerciseIdForModal) || null
      : null;

  const selectedExerciseForVideoModal =
    selectedExerciseIdForVideoModal
      ? currentRoutine.exercises.find((ex) => ex.id === selectedExerciseIdForVideoModal) || null
      : null;

  const selectedExerciseForWeightModal =
    selectedExerciseIdForWeightModal
      ? currentRoutine.exercises.find((ex) => ex.id === selectedExerciseIdForWeightModal) || null
      : null;

  const handleSaveQuickWeight = (newWeight: number, reps: string) => {
    if (!selectedExerciseForWeightModal) return;

    const currentPR =
      selectedExerciseForWeightModal.personalRecordKg ||
      (selectedExerciseForWeightModal.weightKg
        ? Math.round(selectedExerciseForWeightModal.weightKg * 1.1)
        : 80);
    const isNewPR = newWeight > currentPR;

    const newHistoryEntry: ExerciseHistoryEntry = {
      date: recordDateIso,
      weightKg: newWeight,
      reps: reps.trim(),
    };

    const updated: GymExercise = {
      ...selectedExerciseForWeightModal,
      weightKg: newWeight,
      reps: reps.trim(),
      personalRecordKg: isNewPR ? newWeight : currentPR,
      history: addHistoryEntry(selectedExerciseForWeightModal.history, newHistoryEntry),
    };

    handleUpdateExerciseFromModal(updated);
  };

  // Calculate day progress
  let totalSets = 0;
  let completedSets = 0;
  currentRoutine.exercises.forEach((ex) => {
    totalSets += ex.sets;
    completedSets += ex.completedSets.filter(Boolean).length;
  });

  const progressPercent = totalSets > 0 ? Math.round((completedSets / totalSets) * 100) : 0;

  const handleToggleSetWithTimer = (
    exerciseId: string,
    setIndex: number,
    currentlyDone: boolean
  ) => {
    onToggleSet(selectedDateIso, exerciseId, setIndex);

    // Trigger celebration & auto rest timer when completing a set
    if (!currentlyDone) {
      triggerConfetti();
      if (autoTimerEnabled) {
        setTimerAutoStart(true);
        setIsTimerOpen(true);
        setTimerKey((k) => k + 1);
      }
    }
  };

  const handleUpdateExerciseFromModal = (updated: GymExercise) => {
    onUpdateExercise(selectedDateIso, updated);
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExName.trim()) return;

    const setsCount = Math.max(1, Math.min(12, Number(newExSets) || 3));
    const parsedWeight = newExWeight !== '' && Number(newExWeight) > 0 ? Number(newExWeight) : undefined;

    const exercise: GymExercise = {
      id: `ex-${Date.now()}`,
      name: newExName.trim(),
      sets: setsCount,
      reps: newExReps.trim() || '10 reps',
      weightKg: parsedWeight,
      completedSets: Array(setsCount).fill(false),
      personalRecordKg: parsedWeight,
      notes: newExNotes.trim() || undefined,
    };

    onAddExercise(selectedDateIso, exercise);
    setNewExName('');
    setNewExNotes('');
    setShowAddForm(false);
    triggerConfetti();
  };

  const selectedDayLog = effectiveLogs.find((l) => l.date === selectedDateIso);
  const isSessionInProgress = selectedDayLog !== undefined && isSessionOpen(selectedDayLog, todayIso, nowMs);

  useEffect(() => {
    if (!isSessionInProgress) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [isSessionInProgress]);

  const startedMs = selectedDayLog?.startedAt
    ? new Date(selectedDayLog.startedAt).getTime()
    : Number.NaN;
  const elapsedSeconds =
    isSessionInProgress && Number.isFinite(startedMs)
      ? Math.max(0, Math.floor((nowMs - startedMs) / 1000))
      : 0;

  const pendingMissedDays = findPendingMissedDays(
    gymProfile,
    routines,
    effectiveLogs,
    weekDates,
    todayIso
  );

  const autoPendingMiss = isShowingToday
    ? pendingMissedDays[0]
    : pendingMissedDays.find((p) => p.date === selectedDateIso && p.date !== markingDate);

  const activeMissFlow =
    pinnedMissDay ??
    (autoPendingMiss
      ? {
          dayOfWeek: autoPendingMiss.dayOfWeek,
          dateIso: autoPendingMiss.date,
          routine: autoPendingMiss.routine,
          isRetroactive: true,
          initialStage: 'reason' as const,
          existingReason: undefined,
        }
      : null);

  const hasAnyCompletedSet = currentRoutine.exercises.some((ex) =>
    ex.completedSets.some(Boolean)
  );

  const gymDisplayName = gymProfile
    ? getGymDisplayName(gymProfile.gymType, gymProfile.customGymName)
    : undefined;

  const upsertFallbackLog = (nextLog: GymAttendanceLog) => {
    setFallbackLogs((prev) => [...prev.filter((l) => l.date !== nextLog.date), nextLog]);
  };

  const handleStartTodaySession = () => {
    const { nowMs: startNow, log } = buildSessionAttendanceLog({
      date: todayIso,
      dayOfWeek: todayDay,
      routineId: currentRoutine.id,
      routineName: currentRoutine.name,
      status: 'in_progress',
    });
    setNowMs(startNow);
    setStatusAnnouncement(`Sesión de ${todayDay} iniciada. Cronómetro de 2 horas en marcha.`);
    const payload = {
      dayOfWeek: todayDay,
      date: todayIso,
      routineId: currentRoutine.id,
      routineName: currentRoutine.name,
    };
    if (onStartSession) {
      onStartSession(payload);
    } else {
      upsertFallbackLog(log);
    }
  };

  const handleCompleteTodayWorkout = () => {
    const durationMinutes =
      elapsedSeconds > 0 ? Math.max(1, Math.round(elapsedSeconds / 60)) : undefined;
    triggerBigCelebration();
    setStatusAnnouncement(`Entrenamiento del ${shownDay} registrado como completado.`);
    const payload = {
      dayOfWeek: shownDay,
      date: selectedDateIso,
      routineId: currentRoutine.id,
      routineName: currentRoutine.name,
      durationMinutes,
    };
    if (!onStartSession) {
      const { log } = buildSessionAttendanceLog({
        date: selectedDateIso,
        dayOfWeek: shownDay,
        routineId: currentRoutine.id,
        routineName: currentRoutine.name,
        status: 'completed',
        durationMinutes,
      });
      upsertFallbackLog(log);
    }
    onFinishWorkout(payload);
  };

  const recommendedRestDuration = gymProfile
    ? getRecommendedRestSeconds(gymProfile.goal)
    : 90;

  const isConfiguredRestDay =
    Boolean(gymProfile) &&
    !gymProfile?.selectedDays.includes(shownDay) &&
    currentRoutine.exercises.length === 0;

  const isTemporaryRestDay = isConfiguredRestDay && temporaryDays.includes(shownDay);

  const nextTrainingDay: DayOfWeek | undefined = (() => {
    if (!gymProfile || gymProfile.selectedDays.length === 0) return undefined;
    const currentIndex = DAYS_LIST.indexOf(shownDay);
    for (let offset = 1; offset <= 7; offset++) {
      const candidate = DAYS_LIST[(currentIndex + offset) % 7];
      if (gymProfile.selectedDays.includes(candidate)) {
        return candidate;
      }
    }
    return gymProfile.selectedDays[0];
  })();

  const shouldShowTodayStartGate =
    isShowingToday &&
    currentRoutine.exercises.length > 0 &&
    selectedDayLog?.status !== 'in_progress' &&
    selectedDayLog?.status !== 'completed' &&
    !hasAnyCompletedSet;

  const selectedMissRescheduleOptions =
    selectedDayLog?.status === 'missed'
      ? getMoveOptions?.(shownDay) ?? []
      : [];

  // Derived weekly adherence telemetry (avoid duplicating in state)
  const weeklyPlannedCount = DAYS_LIST.reduce((acc, day) => {
    const dayRoutine = routines.find((r) => r.dayOfWeek === day);
    const hasExercises = Boolean(dayRoutine && dayRoutine.exercises.length > 0);
    const isScheduled = gymProfile ? gymProfile.selectedDays.includes(day) : hasExercises;
    // Una sesión que se fue a otro día de entreno de esta semana ya cuenta allí.
    const target = effectiveLogs.find((l) => l.date === weekDates[day] && l.status === 'rescheduled')?.rescheduledToDay;
    const countsElsewhere = target !== undefined && gymProfile?.selectedDays.includes(target);
    return acc + (isScheduled && !countsElsewhere ? 1 : 0);
  }, 0);

  const weeklyCompletedCount = DAYS_LIST.reduce((acc, day) => {
    const dayLog = effectiveLogs.find((l) => l.date === weekDates[day]);
    return acc + (dayLog?.status === 'completed' ? 1 : 0);
  }, 0);

  // Destinos distintos: una sesión movida dos veces deja dos registros que apuntan al mismo día.
  const weeklyRescheduledCount = new Set(
    effectiveLogs
      .filter((l) => l.status === 'rescheduled' && l.date >= weekDates.Lunes && l.date <= weekDates.Domingo)
      .map((l) => l.rescheduledToDate ?? l.date)
  ).size;

  return (
    <div className="space-y-6 min-w-0 w-full">
      <p role="status" aria-atomic="true" className="sr-only">
        {statusAnnouncement}
      </p>
      {/* Header */}
      <SectionHeader
        title="Entrenamiento y gimnasio"
        subtitle="Marca tus series en un toque, controla tus descansos y supera tus marcas."
        actions={
          <>
            <button
              type="button"
              onClick={() => openOnboardingAtStep(1)}
              className="t-btn t-btn-secondary"
            >
              <Settings2 className="w-4 h-4" aria-hidden="true" />
              <span>{gymProfile ? 'Mi perfil gym' : 'Configurar gym'}</span>
            </button>

            {!gymProfile && onDisableGym && (
              <button type="button" onClick={onDisableGym} className="t-btn t-btn-ghost">
                <span>No voy al gimnasio</span>
              </button>
            )}

            {onSyncGymWeekToGoogle && (
              <button
                type="button"
                onClick={isGoogleConnected ? onSyncGymWeekToGoogle : onOpenGoogleSync}
                disabled={isSyncingGymToGoogle}
                className="t-btn t-btn-secondary"
                title="Publicar tus sesiones de entrenamiento de esta semana en Google Calendar con avisos previos"
              >
                {isSyncingGymToGoogle ? (
                  <RefreshCw className="w-4 h-4 animate-spin text-[var(--action)] shrink-0" aria-hidden="true" />
                ) : (
                  <CalendarCheck2 className="w-4 h-4 text-[var(--ok)] shrink-0" aria-hidden="true" />
                )}
                <span>
                  {isSyncingGymToGoogle
                    ? 'Sincronizando gym...'
                    : isGoogleConnected
                      ? 'Sincronizar Gym con Google'
                      : 'Ver estado de Google'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setTimerAutoStart(false);
                setIsTimerOpen((prev) => !prev);
              }}
              aria-pressed={isTimerOpen}
              className={`t-btn t-btn-secondary ${
                isTimerOpen ? '!border-[var(--action)] !text-[var(--action)]' : ''
              }`}
            >
              <Timer className="w-4 h-4" aria-hidden="true" />
              <span>Cronómetro</span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={autoTimerEnabled}
              onClick={() => setAutoTimerEnabled((prev) => !prev)}
              className={`min-h-[44px] px-3.5 rounded-[12px] border text-[14px] font-medium inline-flex items-center gap-2.5 cursor-pointer select-none transition-colors focus-visible:outline-2 focus-visible:outline-[var(--action)] focus-visible:outline-offset-2 ${
                autoTimerEnabled
                  ? 'bg-[color-mix(in_oklab,var(--action)_12%,var(--surface))] border-[color-mix(in_oklab,var(--action)_32%,transparent)] text-[var(--ink)]'
                  : 'bg-[var(--surface)] border-[var(--line-strong)] text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
              title="Abrir el cronómetro automáticamente al completar una serie"
            >
              <span
                aria-hidden="true"
                className={`w-2.5 h-2.5 rounded-full transition-colors ${
                  autoTimerEnabled ? 'bg-[var(--ok)]' : 'bg-[var(--muted)] opacity-45'
                }`}
              />
              <span>Descanso automático</span>
            </button>

            {!isTemporaryRestDay && !isPastWeekOpen && (
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="t-btn t-btn-primary"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Agregar ejercicio</span>
              </button>
            )}
          </>
        }
      />

      {/* Automatic Calendar vs Gym Plan Mismatch Recovery Banner (Above-the-fold priority) */}
      {!isGoogleSyncing && !isSyncingGymToGoogle && missingScheduledDays.length > 0 && (
        <GymScheduleMismatchBanner
          missingDays={missingScheduledDays}
          selectedDay={selectedTab ?? todayDay}
          gymProfile={gymProfile}
          getMoveOptions={getMoveOptions}
          calendarBlocks={calendarBlocks}
          externalBusyByDate={externalBusyByDate}
          googleEvents={googleEvents}
          weekDates={weekDates}
          todayIso={todayIso}
          isGoogleConnected={isGoogleConnected}
          isSyncingAction={isGoogleSyncing || isSyncingGymToGoogle}
          onSelectCalendarDay={selectDay}
          onOpenFullScheduleEditor={() => (schedule ? openSchedule() : openOnboardingAtStep(5))}
          temporaryDays={hasWeekChange ? DAYS_LIST : temporaryDays}
          onOpenGoogleSync={onOpenGoogleSync}
          onMoveThisWeek={(payload) => {
            const isAccepted = onRescheduleWorkout?.({
              ...payload,
              reminderMinutes: gymProfile?.reminderMinutesBefore,
            });
            if (!isAccepted) return;
            selectDay(payload.toDay);
            setStatusAnnouncement(
              `Sesión del ${payload.fromDay} reprogramada al ${payload.toDay} para esta semana.`
            );
          }}
          onSwapFixedDay={async (payload) => {
            await onSwapFixedGymDay?.(payload);
            selectDay(payload.toDay);
            setStatusAnnouncement(
              `Día fijo actualizado: ${payload.fromDay} cambiado a ${payload.toDay}.`
            );
          }}
          onRemoveFixedDay={async (payload) => {
            await onRemoveFixedGymDay?.(payload);
            setPinnedMissDay(null);
            setStatusAnnouncement(`${payload.dayOfWeek} eliminado de tu plan fijo semanal.`);
          }}
          onDismissDay={(dateIso, dayOfWeek) => {
            onDismissMissingGymDay?.(dateIso, dayOfWeek);
            setStatusAnnouncement(`Aviso del ${dayOfWeek} ignorado por esta semana.`);
          }}
        />
      )}

      {schedule && (
        <GymActiveScheduleBanner
          override={schedule.activeOverride}
          routines={habitualRoutines}
          todayIso={todayIso}
          isGooglePending={schedule.isGooglePending}
          isBusy={isSyncingGymToGoogle}
          onEdit={openSchedule}
          onRevert={() => void schedule.revert()}
          onRetry={() => void schedule.retry()}
        />
      )}

      {recovery && (
        <GymRecoveryNotice
          {...recovery}
          // Con una sesión abierta no se mueven rutinas: podría ser la que se está entrenando.
          offer={openSession ? undefined : recovery.offer}
          todayIso={todayIso}
          onAddExercises={(day) => {
            selectDay(day);
            setShowAddForm(true);
          }}
        />
      )}

      {/* Profile Summary & BMI Card (or first-time setup prompt) */}
      {habitualProfile ? (
        <GymProfileCard
          profile={habitualProfile}
          onOpenOnboarding={() => openOnboardingAtStep(1)}
          onOpenWeightCheckIn={() => setIsWeightCheckInOpen(true)}
          onOpenSchedule={schedule ? openSchedule : undefined}
          isScheduleBusy={isSyncingGymToGoogle}
          hasTemporarySchedule={Boolean(schedule?.activeOverride && !isWeekChange(schedule.activeOverride))}
        />
      ) : (
        <div className="t-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[15px] font-medium text-[var(--ink)]">
              Personaliza tu gimnasio, frecuencia semanal, objetivo e IMC
            </p>
            <p className="text-[14px] text-[var(--muted)] mt-0.5">
              Configúralo una sola vez para generar rutinas adaptadas a tus días y sede.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openOnboardingAtStep(1)}
            className="t-btn t-btn-primary shrink-0"
          >
            <Settings2 className="w-4 h-4" aria-hidden="true" />
            <span>Configurar mi plan</span>
          </button>
        </div>
      )}

      {/* Weekly Adherence Telemetry Strip + Tactile Day Selector */}
      <div className="space-y-2.5">
        <GymWeekHeader
          completedCount={weeklyCompletedCount}
          plannedCount={weeklyPlannedCount}
          rescheduledCount={weeklyRescheduledCount}
          pendingDay={pendingMissedDays[0]?.dayOfWeek}
          selectedDay={selectedTab}
          onSelectDay={selectDay}
          isPastWeek={isPastWeekOpen}
          onTogglePastWeek={() => setIsPastWeekOpen((prev) => !prev)}
        />
        {pastWeek ? (
          <GymPastWeek week={pastWeek} todayIso={todayIso} initialDay={shownDay} />
        ) : (
          <GymDayTabs
            weekDates={weekDates}
            todayIso={todayIso}
            selectedDay={selectedTab}
            routines={routines}
            gymProfile={gymProfile}
            attendanceLogs={effectiveLogs}
            pendingDays={pendingMissedDays.map((p) => p.dayOfWeek)}
            missingFromCalendarDays={missingScheduledDays.map((m) => m.dayOfWeek)}
            onSelectDay={selectDay}
          />
        )}
      </div>

      {overnightSession && (isPastWeekOpen || selectedDateIso !== overnightSession.date) && (
        <GymOpenSessionNotice
          startedOn={formatLongSpanishDate(overnightSession.date, todayIso)}
          onReturn={() => {
            setPinnedMissDay(null);
            setMarkingDate(null);
            setLeftSessionDate(null);
            // Al terminarla se vuelve a hoy, no al día que se estaba mirando.
            setIsPastWeekOpen(false);
            setSelectedDay(todayDay);
            setRoutineFocusRequest((n) => n + 1);
          }}
        />
      )}

      {/* Main Routine Gate / Missed Flow / Rest Day / Active Exercise Routine */}
      {isPastWeekOpen ? null : activeMissFlow ? (
        <GymMissFlowCard
          key={activeMissFlow.dateIso}
          dayOfWeek={activeMissFlow.dayOfWeek}
          dateIso={activeMissFlow.dateIso}
          routine={activeMissFlow.routine}
          isRetroactive={activeMissFlow.isRetroactive}
          pendingCount={pendingMissedDays.length}
          initialStage={activeMissFlow.initialStage}
          existingReason={activeMissFlow.existingReason}
          goal={gymProfile?.goal}
          gymType={gymProfile?.gymType}
          customGymName={gymProfile?.customGymName}
          defaultReminderMinutes={gymProfile?.reminderMinutesBefore}
          defaultSessionMinutes={gymProfile?.defaultSessionMinutes}
          rescheduleOptions={getMoveOptions?.(activeMissFlow.dayOfWeek) ?? []}
          calendarBlocks={calendarBlocks}
          externalBusyByDate={externalBusyByDate}
          googleEvents={googleEvents}
          isGoogleConnected={isGoogleConnected}
          isBusy={isSyncingGymToGoogle}
          onOpenGoogleSync={onOpenGoogleSync}
          weekDates={weekDates}
          todayIso={todayIso}
          onCancel={() => setPinnedMissDay(null)}
          // Una sesión ya movida se marca en su día nuevo.
          onMarkSets={
            effectiveLogs.find((log) => log.date === activeMissFlow.dateIso)?.status === 'rescheduled'
              ? undefined
              : () => {
                  selectDay(activeMissFlow.dayOfWeek);
                  setMarkingDate(activeMissFlow.dateIso);
                  setStatusAnnouncement(`Marca las series que hiciste el ${activeMissFlow.dayOfWeek.toLowerCase()}.`);
                  setRoutineFocusRequest((n) => n + 1);
                }
          }
          onSubmitMissReason={(payload) => {
            setStatusAnnouncement(
              `Inasistencia del ${payload.dayOfWeek} registrada. Elige cómo reprogramar tu semana.`
            );
            setPinnedMissDay({
              ...activeMissFlow,
              initialStage: 'encouragement_reschedule',
              existingReason: payload.reason,
            });
            if (onLogMissedWorkout) {
              onLogMissedWorkout({
                dayOfWeek: payload.dayOfWeek,
                dateIso: payload.dateIso,
                routineId: payload.routine.id,
                routineName: payload.routine.name,
                reason: payload.reason,
                note: payload.note,
                encouragementMessage: payload.encouragementMessage,
              });
            } else {
              upsertFallbackLog({
                id: `att-${payload.dateIso}-${payload.routine.id}`,
                date: payload.dateIso,
                dayOfWeek: payload.dayOfWeek,
                routineId: payload.routine.id,
                routineName: payload.routine.name,
                status: 'missed',
                missReason: payload.reason,
                missNote: payload.note,
                encouragementMessage: payload.encouragementMessage,
                streakProtected: true,
              });
            }
          }}
          onReschedule={(payload) => {
            if (!onRescheduleWorkout?.(payload)) return;
            setStatusAnnouncement(
              payload.selectedSlot
                ? `Rutina reprogramada del ${payload.fromDay} al ${payload.toDay} (${payload.selectedSlot.startTime} – ${payload.selectedSlot.endTime}).`
                : `Rutina reprogramada del ${payload.fromDay} al ${payload.toDay}.`
            );
            setPinnedMissDay(null);
            triggerConfetti();
          }}
          onFinishWithoutReschedule={() => setPinnedMissDay(null)}
        />
      ) : (selectedDayLog?.status === 'missed' && markingDate !== selectedDateIso) || selectedDayLog?.status === 'rescheduled' ? (
        <GymMissedSummaryCard
          log={selectedDayLog}
          isToday={isShowingToday}
          canReschedule={selectedMissRescheduleOptions.length > 0}
          onGoToDay={selectDay}
          onOpenReschedule={() =>
            setPinnedMissDay({
              dayOfWeek: shownDay,
              dateIso: selectedDateIso,
              routine: currentRoutine,
              isRetroactive: !isShowingToday,
              initialStage: 'encouragement_reschedule',
              existingReason: selectedDayLog.missReason,
            })
          }
          onOverrideStartToday={
            isShowingToday && currentRoutine.exercises.length > 0
              ? handleStartTodaySession
              : undefined
          }
        />
      ) : isConfiguredRestDay ? (
        <GymRestDayBanner
          selectedDay={shownDay}
          nextTrainingDay={nextTrainingDay}
          goal={gymProfile?.goal}
          onSelectDay={selectDay}
          onAddExtraExercise={isTemporaryRestDay ? undefined : () => setShowAddForm(true)}
        />
      ) : shouldShowTodayStartGate ? (
        <GymStartGateCard
          routine={currentRoutine}
          dayOfWeek={shownDay}
          dateIso={selectedDateIso}
          gymDisplayName={gymDisplayName}
          restSeconds={recommendedRestDuration}
          onStartSession={handleStartTodaySession}
          onReportMissed={() =>
            setPinnedMissDay({
              dayOfWeek: todayDay,
              dateIso: todayIso,
              routine: currentRoutine,
              isRetroactive: false,
              initialStage: 'reason',
            })
          }
        />
      ) : (
      <section className="t-card p-6">
        {/* Routine Header, Session Status & Progress */}
        <div className="pb-5 border-b border-[var(--line)]">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="t-badge t-badge-gym">{currentRoutine.tag}</span>
                <span className="text-[13px] text-[var(--muted)]">
                  · {shownDay} ({formatShortSpanishDate(selectedDateIso)})
                </span>
                {isSessionInProgress && (
                  <span className="t-badge t-badge-accent !whitespace-normal">
                    <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Sesión en curso
                      {isShowingToday ? '' : ` · empezó el ${formatLongSpanishDate(selectedDateIso, todayIso)}`}
                    </span>
                  </span>
                )}
                {selectedDayLog?.status === 'completed' && (
                  <span className="t-badge t-badge-ok t-num">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    Completado
                    {selectedDayLog.durationMinutes ? ` · ${selectedDayLog.durationMinutes} min` : ''}
                  </span>
                )}
                {selectedDateIso > todayIso && currentRoutine.exercises.length > 0 && (
                  <span className="t-badge">Próxima sesión · ~2h</span>
                )}
              </div>
              <h3
                ref={routineHeadingRef}
                tabIndex={-1}
                className="text-xl sm:text-2xl font-medium tracking-[-0.025em] text-[var(--ink)] leading-snug text-balance outline-none"
              >
                {currentRoutine.name}
              </h3>
            </div>

            <div className="w-full md:w-72 shrink-0">
              <div className="flex items-center justify-between gap-2 text-[13px] mb-2">
                <span className="text-[var(--muted)]">Progreso del día</span>
                <span className="t-num font-medium text-[var(--ink)]">
                  {completedSets}/{totalSets} series · {progressPercent}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[var(--surface-2)] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    progressPercent === 100 ? 'bg-[var(--ok)]' : 'bg-[var(--action)]'
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          {isSessionInProgress && (
            <div className="mt-4 pt-3.5 border-t border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-[13px] text-[var(--muted)]">
                <Clock className="w-4 h-4 text-[var(--action)] shrink-0" aria-hidden="true" />
                <span>Cronómetro de sesión (~2h objetivo)</span>
                <span className="t-num font-semibold text-[var(--ink)]">
                  {formatElapsedSeconds(elapsedSeconds)} / 02:00:00
                </span>
              </div>
              <div
                className="w-full sm:w-56 h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full bg-[var(--action)] transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.round((elapsedSeconds / 7200) * 100))}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Exercises List (clean .t-row separation, zero triple nesting) */}
        <div className="pt-4">
          {routines.length === 0 && (
            <EmptyHint className="mb-4">Aún no tienes rutina. Configura tu gimnasio y agrega tu primer ejercicio.</EmptyHint>
          )}
          {currentRoutine.exercises.length === 0 ? (
            <div className="py-12 text-center">
              <Dumbbell className="w-8 h-8 mx-auto text-[var(--muted)] mb-3" />
              <p className="text-[16px] font-medium text-[var(--ink)]">
                No hay ejercicios programados para el {shownDay}
              </p>
              <p className="text-[14px] text-[var(--muted)] mt-1">
                Agrega un ejercicio para registrar tus series y cargas.
              </p>
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="t-btn t-btn-secondary mt-4"
              >
                <Plus className="w-4 h-4" />
                <span>Agregar ejercicio</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {currentRoutine.exercises.map((exercise) => (
                <ExerciseCard
                  key={exercise.id}
                  exercise={exercise}
                  routineId={currentRoutine.id}
                  onToggleSet={(_routineId, exerciseId, setIdx, currentlyDone) =>
                    handleToggleSetWithTimer(exerciseId, setIdx, currentlyDone)
                  }
                  onOpenVideo={(ex) => setSelectedExerciseIdForVideoModal(ex.id)}
                  onOpenWeightLog={(ex) => setSelectedExerciseIdForWeightModal(ex.id)}
                  onOpenProgressModal={(id) => setSelectedExerciseIdForModal(id)}
                  onDelete={(routineId, exerciseId) => onDeleteExercise(routineId, exerciseId)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Routine Footer CTA */}
        {currentRoutine.exercises.length > 0 && (
          <div className="mt-6 pt-5 border-t border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[14px] text-[var(--muted)]">
              {selectedDayLog?.status === 'completed'
                ? 'Entrenamiento registrado en tu historial de esta semana.'
                : progressPercent === 100
                ? 'Completaste todas las series programadas para este día.'
                : 'Registra tu entrenamiento al terminar para sumar un día más a tu racha.'}
            </p>
            <button
              type="button"
              onClick={handleCompleteTodayWorkout}
              className="t-btn t-btn-primary w-full sm:w-auto"
            >
              <Trophy className="w-4 h-4" />
              <span>
                {selectedDayLog?.status === 'completed'
                  ? 'Sesión completada'
                  : isShowingToday
                  ? 'Terminar rutina de hoy'
                  : `Terminar rutina del ${shownDay.toLowerCase()}`}
              </span>
            </button>
          </div>
        )}
      </section>
      )}

      {/* Add Exercise Modal */}
      <ModalShell
        isOpen={showAddForm}
        onClose={() => setShowAddForm(false)}
        badge={shownDay}
        title="Agregar ejercicio a la rutina"
        subtitle={`Se añadirá a "${currentRoutine.name}"`}
        icon={<Dumbbell className="w-5 h-5" />}
        maxWidth="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="t-btn t-btn-ghost"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form={`${formId}-add-exercise`}
              className="t-btn t-btn-primary"
            >
              <Plus className="w-4 h-4" />
              <span>Guardar ejercicio</span>
            </button>
          </>
        }
      >
        <form
          id={`${formId}-add-exercise`}
          onSubmit={handleQuickAdd}
          className="space-y-4"
        >
          <div>
            <label htmlFor={`${formId}-name`} className="t-label">
              Nombre del ejercicio
            </label>
            <input
              id={`${formId}-name`}
              type="text"
              required
              placeholder="Ej. Press inclinado con mancuernas"
              value={newExName}
              onChange={(e) => setNewExName(e.target.value)}
              className="t-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor={`${formId}-sets`} className="t-label">
                Series
              </label>
              <input
                id={`${formId}-sets`}
                type="number"
                min={1}
                max={12}
                required
                value={newExSets}
                onChange={(e) => setNewExSets(Number(e.target.value))}
                className="t-input t-num"
              />
            </div>

            <div>
              <label htmlFor={`${formId}-reps`} className="t-label">
                Repeticiones
              </label>
              <input
                id={`${formId}-reps`}
                type="text"
                required
                placeholder="Ej. 8-10 reps"
                value={newExReps}
                onChange={(e) => setNewExReps(e.target.value)}
                className="t-input t-num"
              />
            </div>

            <div>
              <label htmlFor={`${formId}-weight`} className="t-label">
                Peso en kg (opcional)
              </label>
              <input
                id={`${formId}-weight`}
                type="number"
                min={0}
                step={0.5}
                placeholder="Ej. 30"
                value={newExWeight}
                onChange={(e) =>
                  setNewExWeight(e.target.value === '' ? '' : Number(e.target.value))
                }
                className="t-input t-num"
              />
            </div>
          </div>

          <div>
            <label htmlFor={`${formId}-notes`} className="t-label">
              Nota técnica (opcional)
            </label>
            <input
              id={`${formId}-notes`}
              type="text"
              placeholder="Ej. Controlar la bajada durante 2 segundos"
              value={newExNotes}
              onChange={(e) => setNewExNotes(e.target.value)}
              className="t-input"
            />
          </div>
        </form>
      </ModalShell>

      {/* Floating Rest Timer */}
      <RestTimerFloating
        key={`${timerKey}-${recommendedRestDuration}`}
        isOpen={isTimerOpen}
        onClose={() => setIsTimerOpen(false)}
        defaultDuration={recommendedRestDuration}
        autoStart={timerAutoStart}
      />

      {/* Gym Onboarding & Profile Setup Wizard */}
      {schedule && habitualProfile && isScheduleOpen && (
        <GymScheduleModal
          profile={habitualProfile}
          routines={habitualRoutines}
          attendanceLogs={attendanceLogs}
          habitualSlots={schedule.habitualSlots}
          activeOverride={schedule.activeOverride}
          calendarBlocks={savedBlocks}
          externalBusyByDate={externalBusyByDate}
          googleEvents={googleEvents}
          weekDates={weekDates}
          todayIso={todayIso}
          isGoogleConnected={isGoogleConnected}
          isGoogleSyncing={isGoogleSyncing || isSyncingGymToGoogle}
          onClose={() => setIsScheduleOpen(false)}
          onSave={(payload) => {
            setIsScheduleOpen(false);
            setPinnedMissDay(null);
            void schedule.save(payload);
          }}
        />
      )}

      <GymOnboardingModal
        isOpen={isOnboardingOpen}
        onClose={() => {
          setIsOnboardingOpen(false);
          setOnboardingInitialStep(1);
        }}
        initialProfile={habitualProfile}
        initialStep={onboardingInitialStep}
        hasExistingRoutines={habitualRoutines.some((r) => r.exercises.length > 0)}
        calendarBlocks={savedBlocks}
        externalBusyByDate={externalBusyByDate}
        googleEvents={googleEvents}
        weekDates={weekDates}
        isGoogleConnected={isGoogleConnected}
        isGoogleSyncing={isGoogleSyncing || isSyncingGymToGoogle}
        onClearPreviousGymBlocks={onClearPreviousGymBlocks}
        onOpenGoogleSync={onOpenGoogleSync}
        onDisableGym={onDisableGym}
        onComplete={(payload) => {
          onSaveGymPlan?.(payload);
          setPinnedMissDay(null);
          setIsOnboardingOpen(false);
          setOnboardingInitialStep(1);
          triggerConfetti();
          if (
            payload.profile.selectedDays.length > 0 &&
            !payload.profile.selectedDays.includes(selectedDay)
          ) {
            setSelectedDay(payload.profile.selectedDays[0]);
          }
        }}
      />

      {/* Body Weight Check-in & BMI History Modal */}
      <WeightCheckInModal
        isOpen={isWeightCheckInOpen}
        onClose={() => setIsWeightCheckInOpen(false)}
        currentWeightKg={gymProfile?.weightKg ?? 72}
        heightCm={gymProfile?.heightCm ?? 174}
        targetWeightKg={gymProfile?.targetWeightKg}
        weightHistory={weightHistory}
        onSaveWeight={(newWeight) => {
          onLogBodyWeight?.(newWeight);
          triggerConfetti();
        }}
      />

      {/* Exercise Progress & 1RM Modal */}
      <ExerciseProgressModal
        key={selectedExerciseForModal?.id ?? 'closed'}
        exercise={selectedExerciseForModal}
        isOpen={Boolean(selectedExerciseForModal)}
        dateIso={recordDateIso}
        onClose={() => setSelectedExerciseIdForModal(null)}
        onUpdateExercise={handleUpdateExerciseFromModal}
      />

      {/* Exercise Video & Technique Modal */}
      <ExerciseVideoModal
        key={selectedExerciseForVideoModal?.id ?? 'video-closed'}
        exercise={selectedExerciseForVideoModal}
        isOpen={Boolean(selectedExerciseForVideoModal)}
        onClose={() => setSelectedExerciseIdForVideoModal(null)}
        onOpenWeightLog={() => {
          setSelectedExerciseIdForWeightModal(selectedExerciseIdForVideoModal);
        }}
      />

      {/* Quick Weight Progress Logging Modal */}
      <QuickWeightModal
        key={selectedExerciseForWeightModal?.id ?? 'weight-closed'}
        exercise={selectedExerciseForWeightModal}
        isOpen={Boolean(selectedExerciseForWeightModal)}
        onClose={() => setSelectedExerciseIdForWeightModal(null)}
        onSaveWeight={handleSaveQuickWeight}
      />
    </div>
  );
};
