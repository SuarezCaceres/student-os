import type { ExerciseHistoryEntry, GymAttendanceLog, GymExercise, GymRoutine, GymSetMark } from '../types';

/**
 * Series marcadas por fecha (spec 027). Viven en `sets` de la asistencia de cada fecha, no en la rutina: así cada semana
 * empieza a cero. `completedSets` de una rutina guardada es de versiones anteriores: ni se lee ni se vacía.
 */

/** Ajusta las marcas al número de series del ejercicio, que pudo cambiar después. */
const fitMarks = (done: boolean[] | undefined, sets: number): boolean[] =>
  Array.from({ length: Math.max(0, sets) }, (_, i) => Boolean(done?.[i]));

/** La rutina con las series de esa fecha en `completedSets`. Solo para mostrar: nunca se guarda. */
export function withDateSets(routine: GymRoutine, log: GymAttendanceLog | undefined): GymRoutine {
  const marks = new Map(log?.sets?.map((mark) => [mark.exerciseId, mark.done]));
  return {
    ...routine,
    exercises: routine.exercises.map((ex) => ({ ...ex, completedSets: fitMarks(marks.get(ex.id), ex.sets) })),
  };
}

/** Copia de lo que muestra la rutina, para guardarla en la asistencia de su fecha. */
export const copySets = (routine: GymRoutine): GymSetMark[] =>
  routine.exercises.map((ex) => ({ exerciseId: ex.id, name: ex.name, done: fitMarks(ex.completedSets, ex.sets) }));

/**
 * Marca o desmarca una serie. Copia todos los ejercicios de la rutina de ese día, para que cambiarla después no altere lo
 * hecho; los que ya no están en la rutina se conservan si tenían alguna serie marcada.
 */
export function toggleSet(
  sets: GymSetMark[] | undefined,
  routine: GymRoutine,
  exerciseId: string,
  setIndex: number,
): GymSetMark[] {
  const saved = new Map(sets?.map((mark) => [mark.exerciseId, mark]));
  const current = routine.exercises.map((ex): GymSetMark => {
    const previous = saved.get(ex.id);
    const done = fitMarks(previous?.done, ex.sets);
    if (ex.id === exerciseId && setIndex >= 0 && setIndex < done.length) done[setIndex] = !done[setIndex];
    return { exerciseId: ex.id, name: previous?.done.some(Boolean) ? previous.name : ex.name, done };
  });
  const inRoutine = new Set(routine.exercises.map((ex) => ex.id));
  const removed = (sets ?? []).filter((mark) => !inRoutine.has(mark.exerciseId) && mark.done.some(Boolean));
  return [...current, ...removed];
}

const isComplete = (marks: boolean[]): boolean => marks.length > 0 && marks.every(Boolean);

/**
 * ¿Se hicieron todas las series de ese día? Vale la rutina que se ve completa o la copia de ese día completa: añadir un
 * ejercicio el miércoles no convierte en falta un lunes ya hecho. `routine` lleva las series de su fecha.
 */
export function isDayDone(routine: GymRoutine | undefined, log?: GymAttendanceLog): boolean {
  const isDone = (exercises: Pick<GymExercise, 'completedSets'>[]): boolean =>
    exercises.length > 0 && exercises.every((ex) => isComplete(ex.completedSets));
  return isDone(routine?.exercises ?? []) || isDone((log?.sets ?? []).map(({ done }) => ({ completedSets: done })));
}

/** Añade un peso registrado en su sitio: el de una sesión de otro día no pasa por ser el último. */
export const addHistoryEntry = (
  history: ExerciseHistoryEntry[] | undefined,
  entry: ExerciseHistoryEntry,
): ExerciseHistoryEntry[] => [...(history ?? []), entry].sort((a, b) => a.date.localeCompare(b.date));
