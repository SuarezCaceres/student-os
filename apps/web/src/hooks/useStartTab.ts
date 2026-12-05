import { useCallback, useEffect, useRef } from 'react';
import { chooseStartTab } from '../utils/startTab';

export interface UseStartTabInput {
  /** Los quehaceres terminaron de cargar (`useChores().ready`). */
  ready: boolean;
  /** Quehaceres de hoy sin resolver (`summary.pendingCount`). */
  pendingCount: number;
  /** Hoy es un dia dificil: no se salta a «Quehaceres». */
  hard: boolean;
}

/**
 * Pestaña inicial al iniciar sesion (spec 015, C12). Decide UNA sola vez por sesion, cuando los quehaceres ya cargaron:
 * si queda algun pendiente llama a `onStart` (abrir «Quehaceres»); si no, no hace nada. Nunca pisa una pestaña que la persona
 * ya eligio: quien navega debe llamar a `markNavigated()` (incluso antes de que carguen los quehaceres).
 */
export function useStartTab(
  { ready, pendingCount, hard }: UseStartTabInput,
  onStart: () => void,
): { markNavigated: () => void } {
  const decided = useRef(false);
  const navigated = useRef(false);
  // `onStart` suele ser una funcion nueva en cada render: se lee la ultima sin reevaluar la decision.
  const onStartRef = useRef(onStart);
  useEffect(() => {
    onStartRef.current = onStart;
  });

  useEffect(() => {
    if (decided.current) return;
    const decision = chooseStartTab({ ready, pendingCount, hard, navigated: navigated.current });
    if (decision === 'wait') return;
    decided.current = true;
    if (decision === 'chores') onStartRef.current();
  }, [ready, pendingCount, hard]);

  const markNavigated = useCallback(() => {
    navigated.current = true;
  }, []);

  return { markNavigated };
}
