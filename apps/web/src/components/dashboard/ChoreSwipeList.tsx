import React, { useEffect, useRef } from 'react';
import type { ChoreDayItem } from '../../utils/chores';
import { ChoreSwipeCard } from './ChoreSwipeCard';
import type { ChoreSwipeListProps, ResolveTarget } from './choreListTypes';

/** Foco que hay que mover cuando el quehacer `resolvedId` salga de la lista; `targetId` es la tarjeta que ocupara su lugar. */
interface PendingFocus {
  resolvedId: string;
  targetId: string | null;
}

const findCard = (list: HTMLUListElement | null, choreId: string): Element | undefined =>
  Array.from(list?.children ?? []).find((element) => element.getAttribute('data-chore-id') === choreId);

/**
 * Lista de quehaceres PENDIENTES de hoy como tarjetas deslizables (spec 015). No guarda ni anuncia nada: avisa con
 * `onResolve` y la vista saca la tarjeta de la lista. Si no hay pendientes no pinta nada (la vista muestra el estado vacio).
 *
 * Foco (C10): al resolver con teclado o boton, el elemento enfocado se desmonta con su tarjeta y el foco caeria en
 * `body`. Antes de avisar se calcula a donde debe ir (la casilla de la tarjeta que ocupa su lugar: la siguiente, o la
 * anterior si era la ultima; el encabezado si no queda ninguna) y se enfoca cuando `items` ya no la contiene. Un gesto de
 * raton o dedo no mueve el foco (la tarjeta avisa con `source: 'gesture'`).
 */
export const ChoreSwipeList: React.FC<ChoreSwipeListProps> = ({ items, colorOf, onResolve, listId, headingId }) => {
  const listRef = useRef<HTMLUListElement>(null);
  const pendingFocus = useRef<PendingFocus | null>(null);

  const resolve = (item: ChoreDayItem, next: ResolveTarget, source?: 'gesture') => {
    pendingFocus.current = null;
    const card = findCard(listRef.current, item.chore.id);
    if (source !== 'gesture' && card?.contains(document.activeElement)) {
      const index = items.findIndex((candidate) => candidate.chore.id === item.chore.id);
      const neighbour = items[index + 1] ?? items[index - 1];
      pendingFocus.current = { resolvedId: item.chore.id, targetId: neighbour?.chore.id ?? null };
    }
    onResolve(item, next);
  };

  useEffect(() => {
    const pending = pendingFocus.current;
    if (!pending || items.some((item) => item.chore.id === pending.resolvedId)) return; // aun no salio de la lista
    pendingFocus.current = null;
    const checkbox = pending.targetId ? findCard(listRef.current, pending.targetId)?.querySelector<HTMLInputElement>('input[type="checkbox"]') : null;
    if (checkbox) checkbox.focus();
    else document.getElementById(headingId)?.focus();
  }, [items, headingId]);

  if (items.length === 0) return null;

  return (
    <ul ref={listRef} id={listId} aria-label="Quehaceres de hoy" className="mt-3 grid grid-cols-1 lg:grid-cols-2 gap-2.5">
      {items.map((item) => (
        <ChoreSwipeCard key={item.chore.id} item={item} color={colorOf(item.chore.id)} onResolve={(next, source) => resolve(item, next, source)} />
      ))}
    </ul>
  );
};
