import { useCallback, useEffect, useMemo } from 'react';
import type { AppState, GymAttendanceLog } from '../types';
import { saveDayLog, toggleSetOn, withLegacySets, type DayLogChanges } from '../utils/gymSessions';

/**
 * Asistencia del gym con las series de cada fecha (spec 027). Las marcas de versiones anteriores se ven al instante, pero
 * se guardan después de la primera sincronización: antes podrían pisar series más nuevas de otro dispositivo.
 */
export function useGymLogs(
  state: AppState,
  setState: (update: (prev: AppState) => AppState) => void,
  { todayIso, syncReady }: { todayIso: string; syncReady: boolean }
) {
  const { gymProfile, gymRoutines, gymAttendanceLogs } = state;

  const logs = useMemo(
    () => withLegacySets({ gymProfile, gymRoutines, gymAttendanceLogs }, todayIso),
    [gymProfile, gymRoutines, gymAttendanceLogs, todayIso]
  );
  const isConversionPending = syncReady && gymAttendanceLogs !== undefined && logs !== gymAttendanceLogs;

  useEffect(() => {
    if (!isConversionPending) return;
    setState((prev) => ({ ...prev, gymAttendanceLogs: withLegacySets(prev, todayIso) }));
  }, [isConversionPending, setState, todayIso]);

  const saveDay = useCallback(
    (dateIso: string, change: (previous: GymAttendanceLog | undefined) => DayLogChanges) =>
      setState((prev) => ({ ...prev, gymAttendanceLogs: saveDayLog(prev, dateIso, todayIso, change) })),
    [setState, todayIso]
  );

  const toggleSet = useCallback(
    (dateIso: string, exerciseId: string, setIndex: number) =>
      setState((prev) => {
        const next = toggleSetOn(prev, dateIso, exerciseId, setIndex, todayIso);
        return next === prev.gymAttendanceLogs ? prev : { ...prev, gymAttendanceLogs: next };
      }),
    [setState, todayIso]
  );

  return { logs, saveDay, toggleSet };
}
