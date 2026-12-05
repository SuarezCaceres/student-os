import React, { useState } from 'react';
import type { UseChoresResult } from '../../hooks/useChores';
import type { ChoreDayItem, ChoreItemState } from '../../utils/chores';
import { choreColorAt } from '../../utils/choreVisuals';
import { ChoreSwipeCard } from './ChoreSwipeCard';

export interface ChoreSwipeListProps {
  chores: UseChoresResult;
  id: string;
  /** Se llama con cada accion de la persona (para que la lista no se pliegue sola mientras marca). */
  onInteract: () => void;
}

const ANNOUNCEMENT: Record<ChoreItemState, (name: string) => string> = {
  done: (name) => `${name}: cumplido`,
  skipped: (name) => `${name}: no cumplido`,
  pending: (name) => `${name}: de nuevo pendiente`,
};

/**
 * Lista de quehaceres de hoy como tarjetas deslizables (spec 014). Traduce el estado pedido por cada tarjeta a las
 * acciones de `useChores` y anuncia el cambio en una region `aria-live` (los gestos no se anuncian solos).
 */
export const ChoreSwipeList: React.FC<ChoreSwipeListProps> = ({ chores, id, onInteract }) => {
  const [announcement, setAnnouncement] = useState('');
  // El color sale de la posicion en la lista COMPLETA, no en la de hoy: no cambia de un dia a otro.
  const position = new Map(chores.chores.map((chore, index) => [chore.id, index]));

  const change = (item: ChoreDayItem, next: ChoreItemState) => {
    if (next === item.state) return;
    onInteract();
    const { id: choreId } = item.chore;
    if (next === 'done') chores.setDone(choreId, true);
    else if (next === 'skipped') chores.setSkipped(choreId, true);
    else if (item.state === 'done') chores.setDone(choreId, false);
    else chores.setSkipped(choreId, false);
    setAnnouncement(ANNOUNCEMENT[next](item.chore.name));
  };

  return (
    <>
      <ul id={id} aria-label="Quehaceres de hoy" className="mt-3 grid grid-cols-1 lg:grid-cols-2 gap-2.5">
        {chores.summary.items.map((item) => (
          <ChoreSwipeCard
            key={item.chore.id}
            item={item}
            color={choreColorAt(position.get(item.chore.id) ?? 0)}
            onChange={(next) => change(item, next)}
            onReason={(reason) => chores.setSkipReason(item.chore.id, reason)}
          />
        ))}
      </ul>
      <div aria-live="polite" className="sr-only" data-testid="chores-announcement">
        {announcement}
      </div>
    </>
  );
};
