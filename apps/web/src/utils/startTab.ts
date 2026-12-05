/**
 * Pestana que se abre al iniciar sesion (spec 015, C12): «Quehaceres» si hoy queda algo pendiente y «Resumen» si no.
 * Es una funcion pura: quien la llama (`useStartTab`) decide una sola vez por sesion y nunca pisa lo que la persona ya eligio.
 *
 *  - `wait`: los quehaceres aun no cargaron; no se decide todavia (sin conexion se queda en «Resumen» sin esperar).
 *  - `chores`: hay pendientes: abrir la pestana de quehaceres.
 *  - `stay`: ya se puede decidir y no hay que cambiar nada (todo resuelto, sin quehaceres hoy, dia dificil o la persona ya navego).
 */
export type StartTabDecision = 'wait' | 'chores' | 'stay';

export interface StartTabInput {
  /** Los quehaceres terminaron de cargar (`useChores().ready`). */
  ready: boolean;
  /** Quehaceres de hoy sin resolver (`summary.pendingCount`). */
  pendingCount: number;
  /** Hoy es un dia dificil: no se empuja a nadie a sus quehaceres. */
  hard: boolean;
  /** La persona ya cambio de pestana por su cuenta. */
  navigated: boolean;
}

export function chooseStartTab({ ready, pendingCount, hard, navigated }: StartTabInput): StartTabDecision {
  if (!ready) return 'wait';
  if (navigated || hard || pendingCount <= 0) return 'stay';
  return 'chores';
}
