import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, UserPlus, X } from 'lucide-react';
import { MAX_ASSIGNEES, MAX_ASSIGNEE_LENGTH, addAssignee, removeAssignee } from '../../utils/kanbanAssignees';

export interface KanbanAssigneesProps {
  assignees: readonly string[] | undefined;
  /** `undefined` cuando ya no queda nadie: la tarea vuelve a no tener la clave. */
  onChange: (next: string[] | undefined) => void;
}

const MESSAGES = {
  duplicate: 'Esa persona ya está en la lista.',
  limit: `Máximo ${MAX_ASSIGNEES} personas por tarea.`,
} as const;

/** Personas con quienes se hace la tarea (spec 016): chips de texto libre, con campo para añadir y botón para quitar. */
export const KanbanAssignees: React.FC<KanbanAssigneesProps> = ({ assignees, onChange }) => {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const messageId = useId();
  const list = assignees ?? [];
  const full = list.length >= MAX_ASSIGNEES;

  // El botón «Añadir persona» no existe mientras el campo está abierto: el foco se devuelve tras el render, no antes.
  useEffect(() => {
    if (!adding && restoreFocus.current) {
      restoreFocus.current = false;
      addButtonRef.current?.focus();
    }
  }, [adding]);

  const close = () => {
    restoreFocus.current = true;
    setAdding(false);
    setName('');
    setMessage(null);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = addAssignee(list, name);
    if (result.ok) {
      onChange(result.assignees);
      setName('');
      setMessage(null);
    } else if (result.reason !== 'empty') {
      setMessage(MESSAGES[result.reason]);
    }
  };

  return (
    <div className="mt-2">
      {list.length > 0 && (
        <ul className="flex flex-wrap items-center gap-2 mb-1" aria-label="Personas asignadas">
          {list.map((person) => (
            <li
              key={person}
              className="inline-flex items-center gap-1.5 max-w-full min-h-[32px] rounded-full border border-[var(--line-strong)] pl-1 pr-1 text-[13px] text-[var(--ink)]"
            >
              <span
                className="w-6 h-6 rounded-full bg-[var(--surface-2)] text-[12px] font-semibold flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                {Array.from(person)[0]?.toLocaleUpperCase('es')}
              </span>
              <span className="min-w-0 truncate" title={person}>
                {person}
              </span>
              <button
                type="button"
                onClick={() => onChange(removeAssignee(list, person))}
                aria-label={`Quitar a ${person}`}
                title={`Quitar a ${person}`}
                className="inline-flex items-center justify-center shrink-0 min-w-[44px] min-h-[44px] -my-[6px] -mr-[10px] text-[var(--muted)] hover:text-[var(--danger)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--action)] rounded-full"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {adding ? (
        <form
          onSubmit={submit}
          className="flex items-center gap-2"
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            e.stopPropagation();
            close();
          }}
        >
          <input
            type="text"
            autoFocus
            value={name}
            maxLength={MAX_ASSIGNEE_LENGTH}
            onChange={(e) => {
              setName(e.target.value);
              setMessage(null);
            }}
            placeholder="Nombre de la persona"
            aria-label="Nombre de la persona"
            aria-describedby={message ? messageId : undefined}
            disabled={full}
            className="t-input min-h-[44px] py-2 text-sm"
          />
          <button type="submit" disabled={!name.trim() || full} className="t-btn t-btn-secondary t-btn-icon shrink-0" aria-label="Añadir persona" title="Añadir persona">
            <Check className="w-4 h-4" aria-hidden="true" />
          </button>
          <button type="button" onClick={close} className="t-btn t-btn-ghost t-btn-icon shrink-0" aria-label="Cerrar" title="Cerrar">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      ) : (
        <button
          ref={addButtonRef}
          type="button"
          onClick={() => setAdding(true)}
          disabled={full}
          className="inline-flex items-center gap-1.5 min-h-[44px] text-[13px] font-medium text-[var(--muted)] hover:text-[var(--action)] disabled:opacity-60 disabled:hover:text-[var(--muted)] transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          <UserPlus className="w-4 h-4" aria-hidden="true" />
          <span>{full ? MESSAGES.limit : 'Añadir persona'}</span>
        </button>
      )}

      <p id={messageId} role="status" className={message || (adding && full) ? 'mt-1 text-[13px] text-[var(--danger)]' : 'sr-only'}>
        {message ?? (adding && full ? MESSAGES.limit : '')}
      </p>
    </div>
  );
};
