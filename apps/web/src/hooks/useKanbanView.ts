import { useState } from 'react';

export type KanbanView = 'status' | 'list' | 'compact';

export const KANBAN_VIEW_KEY = 'studentos.kanban.view';

function readView(): KanbanView {
  try {
    const stored = window.localStorage.getItem(KANBAN_VIEW_KEY);
    return stored === 'list' || stored === 'compact' ? stored : 'status';
  } catch {
    return 'status';
  }
}

/** Vista elegida del tablero (spec 021, C2). Es una preferencia del dispositivo: no forma parte del sync. */
export function useKanbanView(): [KanbanView, (view: KanbanView) => void] {
  const [view, setView] = useState<KanbanView>(readView);
  const choose = (next: KanbanView) => {
    setView(next);
    try {
      window.localStorage.setItem(KANBAN_VIEW_KEY, next);
    } catch {
      // Sin almacenamiento (modo privado): la vista dura lo que dure la pagina.
    }
  };
  return [view, choose];
}
