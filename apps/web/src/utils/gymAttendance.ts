import type {
  DayOfWeek,
  FitnessGoal,
  GymAttendanceLog,
  GymRoutine,
  GymType,
  MissReasonId,
  UserGymProfile,
} from '../types';
import { isDayDone } from './gymSets';
import { getGymDisplayName, ORDERED_DAYS } from './routineGenerator';

const JS_DAYS_MAP: DayOfWeek[] = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

export const TARGET_WORKOUT_MINUTES = 120; // ~2 horas por sesión

export interface MissReasonOption {
  id: MissReasonId;
  label: string;
  description: string;
}

export const MISS_REASON_OPTIONS: MissReasonOption[] = [
  {
    id: 'estudios_examenes',
    label: 'Parciales o carga académica',
    description: 'Priorizaste entregas, laboratorios o exámenes de la universidad.',
  },
  {
    id: 'cansancio_sueno',
    label: 'Cansancio o falta de sueño',
    description: 'El cuerpo necesitaba descanso real para rendir sin lesionarse.',
  },
  {
    id: 'trabajo_horarios',
    label: 'Cruce con trabajo o prácticas',
    description: 'Se extendió la jornada o surgió un compromiso laboral.',
  },
  {
    id: 'salud_lesion',
    label: 'Malestar físico o salud',
    description: 'Resfrío, dolor articular o recuperación preventiva.',
  },
  {
    id: 'tiempo_transporte',
    label: 'Falta de tiempo o tráfico',
    description: 'El día se complicó en traslados o imprevistos.',
  },
  {
    id: 'otro',
    label: 'Otro motivo personal',
    description: 'Una situación puntual que te impidió ir esta vez.',
  },
];

export interface EncouragementFeedback {
  headline: string;
  body: string;
  tip: string;
}

export interface PendingMissedDay {
  dayOfWeek: DayOfWeek;
  date: string;
  routine: GymRoutine;
}

export type RescheduleMode = 'move_to_rest' | 'shift_schedule';

export interface RescheduleOption {
  targetDay: DayOfWeek;
  targetDate: string;
  mode: RescheduleMode;
  badge: string;
  title: string;
  subtitle: string;
  recommended: boolean;
  /** Al correr la semana, todos los cambios: «Lunes → Miércoles». */
  shiftSummary?: string[];
  /** Hora que recibe si no se elige otra (spec 027). Con un horario temporal no hay: se busca un hueco libre. */
  slot?: { startTime: string; endTime: string };
  /** Días llenos: la sesión que les toca conserva su hora aunque se cruce con otra cosa. */
  clashDays?: DayOfWeek[];
}

function padTwo(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Formats a Date into a location-agnostic local calendar string YYYY-MM-DD
 * without UTC offset drift (prevents late-evening west-of-UTC off-by-one days).
 */
export function getLocalIsoDate(referenceDate?: Date): string {
  if (!referenceDate) {
    const maybeTemporal = (
      globalThis as {
        Temporal?: { Now?: { plainDateISO?: () => { toString: () => string } } };
      }
    ).Temporal;
    const plainToday = maybeTemporal?.Now?.plainDateISO?.();
    if (plainToday) {
      return plainToday.toString();
    }
  }
  const d = referenceDate ?? new Date();
  return `${d.getFullYear()}-${padTwo(d.getMonth() + 1)}-${padTwo(d.getDate())}`;
}

/**
 * Converts an ISO timestamp or YYYY-MM-DD string to local YYYY-MM-DD.
 */
export function getLocalIsoDateFromTimestamp(value?: string): string | undefined {
  if (!value) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return getLocalIsoDate(parsed);
}

/** ¿La sesión habitual de `day` cuenta en `dateIso`? No, si el día se añadió cuando el de esa semana ya había pasado. */
export function habitualDayCounts(profile: UserGymProfile, day: DayOfWeek, dateIso: string): boolean {
  const since = profile.dayStartDates?.[day];
  return profile.selectedDays.includes(day) && (!since || dateIso >= since);
}

/**
 * Returns today's DayOfWeek in Spanish using the user's local clock.
 */
export function getTodayDayOfWeek(referenceDate = new Date()): DayOfWeek {
  return JS_DAYS_MAP[referenceDate.getDay()];
}

/**
 * Maps Lunes..Domingo of the current Mon-Sun week to local YYYY-MM-DD dates.
 */
export function getCurrentWeekDateMap(referenceDate = new Date()): Record<DayOfWeek, string> {
  const anchor = new Date(referenceDate);
  anchor.setHours(0, 0, 0, 0);
  const jsDay = anchor.getDay(); // 0=Sun, 1=Mon...
  const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + mondayOffset);

  const map = {} as Record<DayOfWeek, string>;
  ORDERED_DAYS.forEach((dayName, idx) => {
    const dayDate = new Date(monday);
    dayDate.setDate(monday.getDate() + idx);
    map[dayName] = getLocalIsoDate(dayDate);
  });

  return map;
}

/** Fechas de lunes a domingo de la semana que contiene `dateIso` (`AAAA-MM-DD`). */
export function getWeekDateMapFor(dateIso: string): Record<DayOfWeek, string> {
  const [year, month, day] = dateIso.split('-').map(Number);
  return getCurrentWeekDateMap(new Date(year, month - 1, day));
}

/**
 * Formats an integer YYYY-MM-DD into a concise Spanish readable date like "Lun 12 nov".
 */
export function formatShortSpanishDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map((part) => Number(part));
  if (!y || !m || !d) return isoDate;
  const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  return `${d} ${months[m - 1] ?? ''}`.trim();
}

/**
 * Formats elapsed seconds as HH:MM:SS for the live 2-hour workout timer.
 */
export function formatElapsedSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return `${padTwo(hours)}:${padTwo(minutes)}:${padTwo(seconds)}`;
}

/**
 * Builds an in_progress or completed attendance log entry outside component render scope.
 */
export function buildSessionAttendanceLog(params: {
  date: string;
  dayOfWeek: DayOfWeek;
  routineId: string;
  routineName: string;
  status: 'in_progress' | 'completed';
  durationMinutes?: number;
}): { nowMs: number; log: GymAttendanceLog } {
  const now = new Date();
  const nowIso = now.toISOString();
  return {
    nowMs: now.getTime(),
    log: {
      id: `att-${params.date}-${params.routineId}`,
      date: params.date,
      dayOfWeek: params.dayOfWeek,
      routineId: params.routineId,
      routineName: params.routineName,
      status: params.status,
      startedAt: params.status === 'in_progress' ? nowIso : undefined,
      finishedAt: params.status === 'completed' ? nowIso : undefined,
      durationMinutes: params.durationMinutes,
      streakProtected: params.status === 'completed' ? true : undefined,
    },
  };
}

/**
 * Computes empathetic motivation aligned with the missed reason and fitness goal.
 */
export function getEncouragementFeedback(
  reason: MissReasonId,
  goal?: FitnessGoal,
  gymType?: GymType,
  customGymName?: string,
  dayLabel?: DayOfWeek
): EncouragementFeedback {
  const gymLabel = gymType ? getGymDisplayName(gymType, customGymName) : 'el gimnasio';
  const dayContext = dayLabel ? `del ${dayLabel}` : 'de hoy';

  const goalClosing: Record<FitnessGoal, string> = {
    hipertrofia:
      'La masa muscular responde al volumen acumulado del mes y del ciclo, nunca a una sola sesión aislada.',
    fuerza:
      'Llegar fresco al próximo entreno te va a permitir mover tus cargas clave con mejor técnica que forzando hoy.',
    perdida_grasa:
      'Mantener el rumbo en tu alimentación y mover la sesión a otro día libre protege tu déficit semanal sin desgaste extra.',
    salud:
      'El objetivo es construir un hábito sostenible junto a la universidad, no exigirte perfección todos los días.',
  };

  const byReason: Record<MissReasonId, Omit<EncouragementFeedback, 'tip'>> = {
    estudios_examenes: {
      headline: 'Primero tus parciales, luego vuelves con todo a la barra.',
      body: `Darle prioridad a tu carrera cuando toca entrega o examen habla bien de tu disciplina. Tu progreso ${dayContext} en ${gymLabel} no se borra por reprogramar una sesión.`,
    },
    cansancio_sueno: {
      headline: 'Descansar también es parte del entrenamiento inteligente.',
      body: `Forzar 2 horas de entreno con el tanque vacío solo dispara fatiga y riesgo de lesión. Recuperar el sueño hoy hará que tu vuelta a ${gymLabel} rinda el doble.`,
    },
    trabajo_horarios: {
      headline: 'Estudiar, trabajar y entrenar ya es un mérito enorme.',
      body: `No todos los días cuadra el reloj entre chamba y clases. Lo importante es no soltar el hábito ${dayContext} sino reubicar tu espacio de 2 horas esta misma semana.`,
    },
    salud_lesion: {
      headline: 'Escuchar a tu cuerpo hoy te ahorra semanas parado después.',
      body: `Cuidar tu salud o una molestia a tiempo es la decisión más inteligente. Recupérate tranquilo y retomamos ${gymLabel} cuando te sientas al 100%.`,
    },
    tiempo_transporte: {
      headline: 'Un mal día de tráfico o tiempos no define tu semana.',
      body: `Que el reloj haya jugado en contra ${dayContext} pasa seguido. Tienes días por delante para rescatar esta rutina y proteger tu constancia.`,
    },
    otro: {
      headline: 'No pasa nada: la constancia gana a la perfección.',
      body: `Faltar un día no arruina meses de esfuerzo. Reubica este bloque ${dayContext} en tu semana o sigue con el siguiente día con cero culpa.`,
    },
  };

  return {
    ...byReason[reason],
    tip: goal ? goalClosing[goal] : goalClosing.hipertrofia,
  };
}

/** Una sesión que cruza la medianoche sigue abierta seis horas desde que empezó (spec 027, decisión D). */
export const OPEN_SESSION_MS = 6 * 60 * 60 * 1000;

/** ¿Sigue en curso? El límite de seis horas solo cuenta cuando ya cambió el día: la de hoy vale todo el día. */
export function isSessionOpen(log: GymAttendanceLog, todayIso: string, nowMs: number): boolean {
  if (log.status !== 'in_progress' || log.date > todayIso) return false;
  if (log.date === todayIso) return true;
  const startedMs = log.startedAt ? Date.parse(log.startedAt) : Number.NaN;
  return nowMs - startedMs < OPEN_SESSION_MS;
}

/** La sesión en curso. Si hay dos abiertas, manda la que empezó más tarde. */
export function findOpenSession(
  logs: GymAttendanceLog[] | undefined,
  todayIso: string,
  nowMs: number
): GymAttendanceLog | undefined {
  return logs
    ?.filter((log) => isSessionOpen(log, todayIso, nowMs))
    .reduce<GymAttendanceLog | undefined>(
      (last, log) => (!last || (log.startedAt ?? '') > (last.startedAt ?? '') ? log : last),
      undefined
    );
}

/**
 * Finds earlier scheduled days in the current week that were never started,
 * completed, or logged as missed/rescheduled (excluding days before gymProfile.configuredAt).
 * `routines` lleva las series de cada fecha; una sesión de anoche que sigue abierta no es una falta.
 */
export function findPendingMissedDays(
  gymProfile: UserGymProfile | undefined,
  routines: GymRoutine[],
  logs: GymAttendanceLog[] = [],
  weekDates: Record<DayOfWeek, string>,
  todayIso: string,
  nowMs: number = Date.now()
): PendingMissedDay[] {
  if (!gymProfile || gymProfile.selectedDays.length === 0) return [];

  const configuredDate = getLocalIsoDateFromTimestamp(gymProfile.configuredAt);
  const pending: PendingMissedDay[] = [];

  for (const day of ORDERED_DAYS) {
    const dayDate = weekDates[day];
    if (!dayDate || dayDate >= todayIso) continue;
    if (configuredDate && dayDate < configuredDate) continue;

    const isScheduledOrRescheduled =
      habitualDayCounts(gymProfile, day, dayDate) ||
      logs.some((l) => l.rescheduledToDate === dayDate);
    if (!isScheduledOrRescheduled) continue;

    const routine = routines.find((r) => r.dayOfWeek === day);
    if (!routine || routine.exercises.length === 0) continue;

    const existingLog = logs.find((l) => l.date === dayDate);
    if (
      existingLog &&
      (existingLog.status === 'completed' ||
        existingLog.status === 'missed' ||
        existingLog.status === 'rescheduled' ||
        isSessionOpen(existingLog, todayIso, nowMs))
    ) {
      continue;
    }

    if (isDayDone(routine, existingLog)) continue;

    pending.push({
      dayOfWeek: day,
      date: dayDate,
      routine,
    });
  }

  return pending;
}
