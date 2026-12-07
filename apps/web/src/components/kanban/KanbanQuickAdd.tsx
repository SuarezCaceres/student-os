import React, { useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import type { KanbanStatus } from '../../types';
import { statusColor, statusLabel } from '../../utils/kanbanOptions';

/** Alta rápida de una columna: campo y botón grande con el color del estado (spec 021, C12). */
export const KanbanQuickAdd: React.FC<{
  status: KanbanStatus;
  onAdd: (status: KanbanStatus, title: string) => void;
  /** Vista «Compacta»: campo y botón en una sola línea. */
  dense?: boolean;
}> = ({ status, onAdd, dense = false }) => {
  const [title, setTitle] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const label = statusLabel(status);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) {
          input.current?.focus();
          return;
        }
        onAdd(status, title.trim());
        setTitle('');
      }}
      className={dense ? 'flex gap-2 mb-2' : 'flex flex-col gap-2 mb-4'}
    >
      <input
        ref={input}
        type="text"
        placeholder="Escribe una tarea y pulsa Enter..."
        aria-label={`Agregar tarea en ${label}`}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="t-input"
        style={{ minHeight: '44px' }}
      />
      <button
        type="submit"
        aria-label={`Guardar tarea en ${label}`}
        className={`inline-flex ${dense ? 'w-12 min-h-[44px] shrink-0' : 'w-full min-h-[48px]'} items-center justify-center gap-2 rounded-full text-[15px] font-semibold text-[var(--status-ink)] cursor-pointer transition-[filter,transform] hover:brightness-110 active:scale-[0.98] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]`}
        style={{ backgroundColor: statusColor(status) }}
      >
        <Plus className="w-4 h-4" aria-hidden="true" />
        {!dense && 'Añadir tarea'}
      </button>
    </form>
  );
};
