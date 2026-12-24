import type { DayOfWeek, GymAttendanceLog, GymRoutine, GymSetMark, UserGymProfile } from '../types';
import { getLocalIsoDateFromTimestamp, habitualDayCounts, MISS_REASON_OPTIONS } from './gymAttendance';
import { formatSpanishDay, resolveGymWeek } from './gymPlan';
import { isDayDone } from './gymSets';
import { ORDERED_DAYS } from './routineGenerator';

/**
 * Semana pasada de gym, solo para consultar (spec 027, C2). Todo sale del registro de cada fecha; el plan solo dice si
 * tocaba entrenar en los días sin registro, así que cambiar una rutina después no altera lo que se hizo.
 */

export type PastDayStatus = 'completed' | 'open' | 'unfinished' | 'missed' | 'rescheduled' | 'no_record' | 'rest';

export interface PastGymDay {
  day: DayOfWeek;
  dateIso: string;
  status: PastDayStatus;
  /** Nombre que tenía la sesión ese día. Ausente si no quedó registro. */
  sessionName?: string;
  durationMinutes?: number;
  missReason?: string;
  missNote?: string;
  /** Día al que se movió. */
  movedTo?: { day: DayOfWeek; dateIso?: string };
  /** Series de ese día, con el nombre que tenía cada ejercicio. Ausente si el registro no las tiene. */
  sets?: GymSetMark[];
  /** Se entrenó con una versión que aún no guardaba las series por fecha: no se sabe cuáles se hicieron. */
  isBeforeDatedSets: boolean;
  /** Sin registro y anterior al plan actual: no se sabe si tocaba entrenar. */
  isBeforePlan: boolean;
}

export interface PastGymWeek {
  /** De lunes a domingo. */
  days: PastGymDay[];
  /** Nada registrado y anterior al plan actual: no hay nada que enseñar. */
  isBeforeGym: boolean;
}

export const PAST_DAY_STATUS_LABEL: Record<PastDayStatus, string> = {
  completed: 'Completada',
  open: 'En curso',
  unfinished: 'Sin terminar',
  missed: 'Falta registrada',
  rescheduled: 'Reprogramada',
  no_record: 'Sin registro',
  rest: 'Descanso',
};

const hasDoneSet = (log: GymAttendanceLog): boolean => Boolean(log.sets?.some((mark) => mark.done.some(Boolean)));

/**
 * Estado que cuenta el registro. Con todas las series hechas el día cuenta como entrenado aunque no se terminara la sesión,
 * igual que para las faltas. `idle` son series marcadas sin iniciarla: sin ninguna hecha, no dice nada.
 */
function statusOf(log: GymAttendanceLog | undefined, openDate: string | undefined): PastDayStatus | undefined {
  if (!log) return undefined;
  if (log.status === 'in_progress' && log.date === openDate) return 'open';
  if (log.status !== 'idle' && log.status !== 'in_progress') return log.status;
  if (isDayDone(undefined, log)) return 'completed';
  return log.status === 'in_progress' || hasDoneSet(log) ? 'unfinished' : undefined;
}

export interface PastGymWeekInput {
  profile: UserGymProfile | undefined;
  /** Rutinas guardadas. Solo se usan para resolver el horario; sus nombres y ejercicios no se muestran. */
  routines: GymRoutine[];
  logs: GymAttendanceLog[];
  weekDates: Record<DayOfWeek, string>;
  /** Fecha de la sesión que sigue abierta: la de anoche puede ser de la semana anterior. */
  openDate?: string;
}

export function buildPastGymWeek({ profile, routines, logs, weekDates, openDate }: PastGymWeekInput): PastGymWeek {
  const plan = resolveGymWeek(profile, routines, weekDates, logs);
  const planStart = getLocalIsoDateFromTimestamp(profile?.configuredAt);

  const days = ORDERED_DAYS.map((day): PastGymDay => {
    const dateIso = weekDates[day];
    const log = logs.find((l) => l.date === dateIso);
    const status = statusOf(log, openDate);

    if (log && status) {
      const wasTrained = status === 'completed' || status === 'open' || status === 'unfinished';
      return {
        day,
        dateIso,
        status,
        sessionName: log.routineName,
        durationMinutes: log.durationMinutes,
        missReason: MISS_REASON_OPTIONS.find((option) => option.id === log.missReason)?.label,
        missNote: log.missNote,
        movedTo:
          status === 'rescheduled' && log.rescheduledToDay
            ? { day: log.rescheduledToDay, dateIso: log.rescheduledToDate }
            : undefined,
        sets: log.sets,
        isBeforeDatedSets: wasTrained && log.sets === undefined,
        isBeforePlan: false,
      };
    }

    const movedHere = logs.find((l) => l.status === 'rescheduled' && l.rescheduledToDate === dateIso);
    const isBeforePlan = !movedHere && (!planStart || dateIso < planStart);
    const isPlanned = plan.overrideByDay[day]
      ? Boolean(plan.profile?.selectedDays.includes(day))
      : Boolean(profile && habitualDayCounts(profile, day, dateIso));
    return {
      day,
      dateIso,
      status: movedHere || isPlanned || isBeforePlan ? 'no_record' : 'rest',
      sessionName: movedHere?.routineName,
      isBeforeDatedSets: false,
      isBeforePlan,
    };
  });

  return { days, isBeforeGym: days.every((d) => d.isBeforePlan) };
}

/** «Semana del 9 al 15 de noviembre»; repite el mes y el año solo cuando cambian, o si el año no es el de hoy. */
export function formatWeekRange(startIso: string, endIso: string, todayIso: string): string {
  const [startYear, startMonth] = startIso.split('-');
  const [endYear, endMonth] = endIso.split('-');
  const isSameYear = startYear === endYear;
  const start =
    isSameYear && startMonth === endMonth
      ? String(Number(startIso.slice(8)))
      : `${formatSpanishDay(startIso)}${isSameYear ? '' : ` de ${startYear}`}`;
  const hasYear = !isSameYear || endYear !== todayIso.slice(0, 4);
  return `Semana del ${start} al ${formatSpanishDay(endIso)}${hasYear ? ` de ${endYear}` : ''}`;
}
