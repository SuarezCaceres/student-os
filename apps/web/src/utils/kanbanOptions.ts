import type { KanbanStatus, Priority } from '../types';

/**
 * Opciones de Kanban en un solo sitio (spec 016): las usan el tablero (columnas y filtro), la tarjeta
 * (desplegables) y «Añadir rápido». Del más urgente al menos, que es el orden en que se muestran.
 */
export const PRIORITY_OPTIONS: ReadonlyArray<{ id: Priority; label: string }> = [
  { id: 'urgente', label: 'Urgente' },
  { id: 'alta', label: 'Alta' },
  { id: 'media', label: 'Media' },
  { id: 'baja', label: 'Baja' },
];

export interface StatusOption {
  id: KanbanStatus;
  label: string;
  shortLabel: string;
  dotColor: string;
}

/** Los tres estados del tablero, en el orden de las columnas. */
export const STATUS_OPTIONS: ReadonlyArray<StatusOption> = [
  { id: 'todo', label: 'Por hacer', shortLabel: 'Por hacer', dotColor: 'var(--warn)' },
  { id: 'in_progress', label: 'En progreso', shortLabel: 'En curso', dotColor: 'var(--action)' },
  { id: 'done', label: 'Completado', shortLabel: 'Listo', dotColor: 'var(--ok)' },
];

export function priorityLabel(priority: Priority): string {
  return PRIORITY_OPTIONS.find((o) => o.id === priority)?.label ?? priority;
}

export function statusLabel(status: KanbanStatus): string {
  return STATUS_OPTIONS.find((o) => o.id === status)?.label ?? status;
}

export function statusColor(status: KanbanStatus): string {
  return STATUS_OPTIONS.find((o) => o.id === status)?.dotColor ?? 'var(--action)';
}

/** Estado anterior o siguiente en el tablero; `null` en los extremos (spec 021, C5 y C6). */
export function adjacentStatus(status: KanbanStatus, step: 1 | -1): KanbanStatus | null {
  return STATUS_OPTIONS[STATUS_OPTIONS.findIndex((o) => o.id === status) + step]?.id ?? null;
}
