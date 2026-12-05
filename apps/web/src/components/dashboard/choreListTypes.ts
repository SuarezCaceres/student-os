import type { ChoreHardReason } from '../../types';
import type { ChoreDayItem } from '../../utils/chores';

/**
 * Contratos entre las piezas de la pestana «Quehaceres» (spec 015). Los fija la fase 0 del plan para que la lista de
 * pendientes, las secciones de resueltos y la vista se desarrollen por separado y encajen despues.
 */

/** A donde puede ir un quehacer pendiente al resolverlo. «Pendiente» no es destino: se vuelve con «Deshacer». */
export type ResolveTarget = 'done' | 'skipped';

/** Lista de PENDIENTES con tarjetas deslizables. No guarda ni anuncia nada: avisa con `onResolve` y gestiona el foco. */
export interface ChoreSwipeListProps {
  /** Solo quehaceres con `state === 'pending'`, en el orden de `summary.items`. */
  items: ReadonlyArray<ChoreDayItem>;
  /** Color de fondo de la tarjeta de un quehacer (paleta sin verde, por su posicion en la lista completa). */
  colorOf: (choreId: string) => string;
  /** La persona resolvio un quehacer (gesto o boton). */
  onResolve: (item: ChoreDayItem, next: ResolveTarget) => void;
  /** Id del `<ul>` de la lista. */
  listId: string;
  /**
   * Id del encabezado «Pendientes» (`tabIndex={-1}`, lo pinta la vista). Al resolver el ultimo pendiente el foco pasa ahi,
   * porque el elemento que lo tenia desaparece.
   */
  headingId: string;
}

/** Secciones plegables «Cumplidos hoy (N)» y «No cumplidos (N)» que se muestran debajo de la lista de pendientes. */
export interface ChoreResolvedSectionsProps {
  done: ReadonlyArray<ChoreDayItem>;
  skipped: ReadonlyArray<ChoreDayItem>;
  /** La seccion «No cumplidos» esta desplegada (la controla la vista: se abre sola al marcar un no cumplido). */
  skippedOpen: boolean;
  onSkippedOpenChange: (open: boolean) => void;
  /** Devuelve un quehacer resuelto a la lista de pendientes. */
  onUndo: (item: ChoreDayItem) => void;
  /** Pone, cambia o quita (`undefined`) el motivo de un no cumplido. */
  onReason: (item: ChoreDayItem, reason: ChoreHardReason | undefined) => void;
}
