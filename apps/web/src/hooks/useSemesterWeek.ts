import { useEffect } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { AppState } from '../types';
import { isIsoDate, localIsoToday, weekFromStart } from '../utils/semesterWeek';

/**
 * Mantiene `currentAcademicWeek` al dia a partir de `semesterStartDate` (spec 019): al montar,
 * al cambiar la fecha, al volver a la pestana (si se dejo abierta de un dia para otro) y si algo
 * (p. ej. un dispositivo sin actualizar via sync) deja la semana distinta de la calculada.
 * Sin fecha valida no toca nada: la semana guardada manda. `today` se inyecta para las pruebas.
 */
const systemToday = (): string => localIsoToday();

export function useSemesterWeek(
  startDate: string | undefined,
  currentWeek: number,
  setState: Dispatch<SetStateAction<AppState>>,
  today: () => string = systemToday
): void {
  useEffect(() => {
    if (!isIsoDate(startDate)) return;
    const refresh = () => {
      const week = weekFromStart(startDate, today());
      setState((prev) => (prev.currentAcademicWeek === week ? prev : { ...prev, currentAcademicWeek: week }));
    };
    refresh();
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [startDate, currentWeek, setState, today]);
}
