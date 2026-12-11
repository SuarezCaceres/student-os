import React, { useId, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import type { KanbanChecklistItem } from '../../types';

export interface KanbanSubtasksProps {
  checklist: readonly KanbanChecklistItem[];
  onChange: (next: KanbanChecklistItem[]) => void;
}

/**
 * Subtareas de una tarjeta (spec 016): píldora «N de M · P%» que despliega el árbol de subtareas.
 * Sin subtareas, solo ofrece «Agregar subtareas». Plegadas por defecto para que la tarjeta no crezca.
 */
export const KanbanSubtasks: React.FC<KanbanSubtasksProps> = ({ checklist, onChange }) => {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const treeId = useId();

  const total = checklist.length;
  const done = checklist.filter((s) => s.done).length;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  const toggle = (id: string) => onChange(checklist.map((s) => (s.id === id ? { ...s, done: !s.done } : s)));
  const remove = (id: string) => onChange(checklist.filter((s) => s.id !== id));
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    onChange([...checklist, { id: `sub-${Date.now()}`, text: trimmed, done: false }]);
    setText('');
    setOpen(true);
  };

  return (
    <div className="mt-3">
      {total > 0 ? (
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-controls={open ? treeId : undefined}
          aria-label={`Subtareas: ${done} de ${total}, ${percent}%`}
          className="w-full min-h-[44px] flex items-center gap-2.5 rounded-full border border-[var(--line-strong)] px-3 text-[13px] font-medium text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--muted)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--action)]"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="t-num text-[var(--ink)] whitespace-nowrap">
            {done} de {total}
          </span>{' '}
          <span className="flex-1 min-w-[24px] h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden" aria-hidden="true">
            <span
              className="block h-full rounded-full transition-[width] duration-200"
              style={{ width: `${percent}%`, backgroundColor: percent === 100 ? 'var(--ok)' : 'var(--action)' }}
            />
          </span>{' '}
          <span className="t-num">{percent}%</span>
          {open ? <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" /> : <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-controls={open ? treeId : undefined}
          className="inline-flex items-center gap-1.5 min-h-[44px] text-[13px] font-medium text-[var(--muted)] hover:text-[var(--action)] transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{open ? 'Ocultar subtareas' : 'Agregar subtareas'}</span>
        </button>
      )}

      {open && (
        <div id={treeId} className="pt-2">
          {total > 0 && (
            <ul className="k-tree">
              {checklist.map((sub) => (
                <li key={sub.id} className="k-tree-item flex items-center justify-between gap-2 min-h-[44px]">
                  <label className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer py-1 text-[14px]">
                    <input type="checkbox" checked={sub.done} onChange={() => toggle(sub.id)} className="m-check" />
                    <span className={sub.done ? 'line-through text-[var(--muted)] break-words min-w-0' : 'text-[var(--ink)] break-words min-w-0'}>
                      {sub.text}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => remove(sub.id)}
                    className="t-btn t-btn-ghost t-btn-icon text-[var(--muted)] hover:text-[var(--danger)] shrink-0"
                    aria-label={`Eliminar subtarea: ${sub.text}`}
                    title="Eliminar subtarea"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={add} className="flex items-center gap-2 pt-1">
            <input
              type="text"
              placeholder="Escribe una subtarea..."
              aria-label="Nueva subtarea"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="t-input min-h-[44px] py-2 text-sm"
            />
            <button
              type="submit"
              disabled={!text.trim()}
              className="t-btn t-btn-secondary t-btn-icon shrink-0"
              aria-label="Sumar subtarea"
              title="Sumar subtarea"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
