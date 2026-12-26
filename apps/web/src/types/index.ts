import type {
  Chore,
  ChoreDay,
  ChoreSettings,
  GymScheduleOverride,
  GymScheduleSlot,
  KanbanItem,
} from '@student-os/shared';

export type DayOfWeek = 'Lunes' | 'Martes' | 'Miércoles' | 'Jueves' | 'Viernes' | 'Sábado' | 'Domingo';

export type Category = 'universidad' | 'trabajo' | 'gym' | 'personal';

// Contrato de Kanban: viene de @student-os/shared para no duplicarlo (docs/rules/frontend.md).
export type { Priority, KanbanStatus, KanbanChecklistItem, KanbanItem } from '@student-os/shared';

// Horarios temporales del gym (spec 026).
export type {
  GymMovedSession,
  GymOverrideGoogle,
  GymScheduleOverride,
  GymScheduleOverrideDay,
  GymScheduleSlot,
} from '@student-os/shared';

export interface ExerciseHistoryEntry {
  date: string;
  weightKg: number;
  reps: string;
}

export interface ExerciseTechniqueGuide {
  videoUrl?: string;
  posterUrl?: string;
  muscleGroups: string[];
  setupCues: string[];
  executionCues: string[];
  breathingCues: string;
  commonMistakes: string[];
}

export interface GymExercise {
  id: string;
  name: string;
  sets: number;
  reps: string;
  weightKg?: number;
  completedSets: boolean[];
  notes?: string;
  personalRecordKg?: number;
  restSeconds?: number;
  history?: ExerciseHistoryEntry[];
  technique?: ExerciseTechniqueGuide;
  thumbnailUrl?: string;
}

export interface GymRoutine {
  id: string;
  name: string;
  dayOfWeek: DayOfWeek;
  tag: string;
  exercises: GymExercise[];
}

export interface CalendarBlock {
  id: string;
  day: DayOfWeek;
  startTime: string;
  endTime: string;
  title: string;
  category: Category;
  location?: string;
  googleEventId?: string;
  googleHtmlLink?: string;
  reminderMinutes?: number[];
  syncWithGoogle?: boolean;
  isRecurringWorkShift?: boolean;
}

export interface WorkShiftConfig {
  enabled: boolean;
  title: string;
  startTime: string; // HH:mm
  endTime: string; // HH:mm (<= startTime indicates overnight shift ending next day)
  restDay: DayOfWeek | null; // Night the user does NOT start a shift (e.g. Jueves 22:00 -> Viernes 06:00)
  location?: string;
  reminderMinutes?: number[];
  syncWithGoogle?: boolean;
}

export type AssignmentType = 'tarea' | 'proyecto' | 'examen' | 'laboratorio';
export type AssignmentStatus = 'pendiente' | 'en_progreso' | 'entregado';

export interface RubricCriterion {
  id: string;
  label: string;
  done: boolean;
}

export interface UniversityAssignment {
  id: string;
  title: string;
  course: string;
  week: number;
  dueDate: string;
  status: AssignmentStatus;
  type: AssignmentType;
  weightPercentage?: number;
  notes?: string;
  gradeObtained?: number;
  maxGrade?: number;
  submissionUrl?: string;
  rubricCriteria?: RubricCriterion[];
}

export interface DailyHabits {
  waterMl: number;
  targetWaterMl: number;
  sleepHours: number;
  targetSleepHours: number;
  pomodorosDone: number;
  targetPomodoros: number;
  lastUpdatedDate?: string;
}

// Quehaceres diarios (spec 012). Los tipos viven en el contrato compartido para que web y API no diverjan.
export type {
  Chore,
  ChoreCompletion,
  ChoreDay,
  ChoreHardReason,
  ChoreIcon,
  ChoreLevel,
  ChoreSettings,
  ChoreSkipped,
} from '@student-os/shared';

export type ResourceType = 'youtube' | 'tiktok' | 'instagram' | 'articulo' | 'documentacion' | 'libro' | 'texto';

export type ResourceCategory =
  | 'ia_claude'
  | 'ia_gemini'
  | 'skills'
  | 'video_gen'
  | 'cursos'
  | 'conferencias'
  | 'reels_instagram'
  | 'general';

export interface LearningResource {
  id: string;
  title: string;
  url?: string;
  type: ResourceType;
  category?: ResourceCategory;
  notes?: string;
}

export type ReflectionMood = 'increible' | 'productivo' | 'cansado' | 'despejado';

export interface WeeklyReflection {
  week: number;
  learnings: string;
  keyConcepts: string[];
  resources: LearningResource[];
  gymReflection?: string;
  mood?: ReflectionMood;
  updatedAt: string;
}

export type GymType = 'smart_fit' | 'utp' | 'barrio' | 'casa' | 'otro';
export type FitnessGoal = 'hipertrofia' | 'fuerza' | 'perdida_grasa' | 'salud';
export type FitnessExperience = 'principiante' | 'intermedio' | 'avanzado';
export type BmiCategory = 'bajo_peso' | 'normal' | 'sobrepeso' | 'obesidad';

export interface WeightHistoryEntry {
  date: string; // YYYY-MM-DD
  weightKg: number;
  bmi: number;
}

export type MissReasonId =
  | 'estudios_examenes'
  | 'cansancio_sueno'
  | 'trabajo_horarios'
  | 'salud_lesion'
  | 'tiempo_transporte'
  | 'otro';

export type GymSessionStatus =
  | 'idle'
  | 'in_progress'
  | 'completed'
  | 'missed'
  | 'rescheduled';

/** Series de un ejercicio hechas en una fecha (spec 027). */
export interface GymSetMark {
  exerciseId: string;
  /** Nombre que tenía el ejercicio ese día. */
  name: string;
  /** Una por serie prevista ese día. */
  done: boolean[];
}

export interface GymAttendanceLog {
  id: string;
  date: string; // Local wall-clock YYYY-MM-DD
  dayOfWeek: DayOfWeek;
  routineId: string;
  routineName: string;
  status: GymSessionStatus;
  startedAt?: string;
  finishedAt?: string;
  durationMinutes?: number;
  missReason?: MissReasonId;
  missNote?: string;
  encouragementMessage?: string;
  rescheduledToDay?: DayOfWeek;
  rescheduledToDate?: string;
  rescheduledSlotStart?: string;
  rescheduledSlotEnd?: string;
  rescheduledCalendarBlockId?: string;
  googleEventId?: string;
  reminderMinutes?: number[];
  streakProtected?: boolean;
  /** Series de esa fecha. Ausente = registro de una versión anterior; `[]` = ninguna marcada. */
  sets?: GymSetMark[];
}

export interface UserGymProfile {
  gymType: GymType;
  customGymName?: string;
  trainingDaysCount: number; // 2 | 3 | 4 | 5 | 6
  selectedDays: DayOfWeek[];
  goal: FitnessGoal;
  experience: FitnessExperience;
  heightCm: number;
  weightKg: number;
  targetWeightKg?: number;
  bmi: number;
  bmiCategory: BmiCategory;
  reminderMinutesBefore?: number[];
  defaultSessionMinutes?: GymSessionDurationMinutes;
  configuredAt: string;
  /** Desde qué fecha cuenta un día añadido cuando el de esa semana ya había pasado. */
  dayStartDates?: Partial<Record<DayOfWeek, string>>;
  /** Horas del horario habitual (spec 026). */
  habitualSlots?: GymScheduleSlot[];
  /** Horarios temporales (spec 026), sin solaparse. */
  scheduleOverrides?: GymScheduleOverride[];
}

export type GymSessionDurationMinutes = 60 | 90 | 120;

export interface AppState {
  studentName: string;
  career: string;
  currentAcademicWeek: number;
  /** Inicio del semestre `AAAA-MM-DD` (spec 020). Si existe, manda sobre `currentAcademicWeek`. */
  semesterStartDate?: string;
  streak: number;
  theme: 'dark' | 'light';
  dailyHabits?: DailyHabits;
  workShift?: WorkShiftConfig;
  gymProfile?: UserGymProfile;
  weightHistory?: WeightHistoryEntry[];
  gymAttendanceLogs?: GymAttendanceLog[];
  dismissedGymScheduleAlerts?: string[];
  /** `true` = el usuario no va al gimnasio y el modulo esta oculto (spec 011). Ausente o `false` = gym activo. */
  gymDisabled?: boolean;
  /** Quehaceres diarios (spec 012): lista del usuario, historial por dia y ajustes de motivacion. */
  chores?: Chore[];
  choreDays?: ChoreDay[];
  choreSettings?: ChoreSettings;
  weeklyReflections?: { [week: number]: WeeklyReflection };
  kanbanItems: KanbanItem[];
  gymRoutines: GymRoutine[];
  calendarBlocks: CalendarBlock[];
  universityAssignments: UniversityAssignment[];
}
