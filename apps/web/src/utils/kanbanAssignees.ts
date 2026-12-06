/**
 * Reglas de los asignados de una tarea de Kanban (spec 016): nombres de texto libre, sin cuentas.
 * Los límites viven aquí (la interfaz) y no en el esquema del contrato: ver el plan de la spec 016, «Enfoque» 1.
 */
export const MAX_ASSIGNEES = 10;
export const MAX_ASSIGNEE_LENGTH = 30;

export type AddAssigneeResult =
  | { ok: true; assignees: string[] }
  | { ok: false; reason: 'empty' | 'duplicate' | 'limit' };

/** Quita los espacios de los bordes, junta los repetidos y corta a `MAX_ASSIGNEE_LENGTH` caracteres. */
export function normalizeAssignee(raw: string): string {
  const compact = raw.trim().replace(/\s+/g, ' ');
  return Array.from(compact).slice(0, MAX_ASSIGNEE_LENGTH).join('').trim();
}

const key = (name: string) => name.toLocaleLowerCase('es');

/** Añade un nombre al final. No admite vacío, repetidos (sin distinguir mayúsculas) ni pasar del máximo. */
export function addAssignee(current: readonly string[] | undefined, raw: string): AddAssigneeResult {
  const list = current ?? [];
  const name = normalizeAssignee(raw);
  if (!name) return { ok: false, reason: 'empty' };
  if (list.some((existing) => key(existing) === key(name))) return { ok: false, reason: 'duplicate' };
  if (list.length >= MAX_ASSIGNEES) return { ok: false, reason: 'limit' };
  return { ok: true, assignees: [...list, name] };
}

/** Quita un nombre. Si queda vacía devuelve `undefined`: la tarea vuelve a no tener la clave, como las anteriores a la spec 016. */
export function removeAssignee(current: readonly string[] | undefined, name: string): string[] | undefined {
  const next = (current ?? []).filter((existing) => existing !== name);
  return next.length > 0 ? next : undefined;
}
