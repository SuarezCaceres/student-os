import { useEffect, useState, useSyncExternalStore } from 'react';
import { DAY_LENGTH, DAY_MOMENTS } from './dayScript';

export interface DayLoopState {
  /** Momento actual, de 0 a 4. */
  step: number;
  /** Vueltas completas al día: sirve de clave para repetir las animaciones de entrada. */
  cycle: number;
}

/** Con «reducir movimiento» el teléfono se queda en el último momento, que resume todo el día (C6). */
export const STATIC_STEP = DAY_LENGTH - 1;

/**
 * Bucle del teléfono (spec 022, C4 y C5). Avanza un momento cada `durationMs` mientras `running` sea cierto; al pausarse
 * conserva el momento y, al reanudar, vuelve a contar su duración completa.
 */
export function useDayLoop({ reduce, running }: { reduce: boolean; running: boolean }): DayLoopState {
  const [state, setState] = useState<DayLoopState>({ step: 0, cycle: 0 });

  useEffect(() => {
    if (reduce || !running) return;
    const t = window.setTimeout(() => {
      setState((s) => (s.step >= DAY_LENGTH - 1 ? { step: 0, cycle: s.cycle + 1 } : { ...s, step: s.step + 1 }));
    }, DAY_MOMENTS[state.step].durationMs);
    return () => window.clearTimeout(t);
  }, [state.step, state.cycle, reduce, running]);

  return reduce ? { step: STATIC_STEP, cycle: 0 } : state;
}

function subscribeVisibility(onChange: () => void): () => void {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
}

/** Si la pestaña está a la vista: con la pestaña oculta el bucle se detiene (C5). */
export function usePageVisible(): boolean {
  return useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState !== 'hidden',
    () => true,
  );
}
