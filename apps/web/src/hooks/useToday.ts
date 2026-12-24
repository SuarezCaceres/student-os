import { useSyncExternalStore } from 'react';
import { msUntilNextLocalMidnight } from '../utils/chores';
import { getLocalIsoDate } from '../utils/gymAttendance';

const readToday = (): string => getLocalIsoDate();

function subscribe(onChange: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const check = () => {
    clearTimeout(timer);
    // +50 ms para caer siempre después de la medianoche, no justo antes.
    timer = setTimeout(check, msUntilNextLocalMidnight() + 50);
    onChange();
  };
  // Con el equipo suspendido el temporizador no corre: al volver a la pestaña se comprueba otra vez.
  const onVisible = () => {
    if (document.visibilityState === 'visible') check();
  };
  timer = setTimeout(check, msUntilNextLocalMidnight() + 50);
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('focus', check);
  return () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('focus', check);
  };
}

/**
 * Fecha local de hoy, `AAAA-MM-DD`, que cambia sola a medianoche y al volver a la pestaña (spec 027, C7).
 * Solo provoca un render cuando cambia el día.
 */
export function useToday(): string {
  return useSyncExternalStore(subscribe, readToday);
}
