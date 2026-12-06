import React, { useEffect, useId, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { usePopover } from '../../hooks/usePopover';

export interface FieldOption<T extends string> {
  id: T;
  label: string;
}

export interface KanbanFieldSelectProps<T extends string> {
  /** Nombre de la fila y del control, p. ej. «Prioridad». */
  label: string;
  icon?: React.ReactNode;
  value: T;
  options: ReadonlyArray<FieldOption<T>>;
  onChange: (next: T) => void;
  /** Cómo se pinta el valor actual en el botón (p. ej. la insignia de prioridad). Por defecto, su texto. */
  renderValue?: (value: T) => React.ReactNode;
  /** Cómo se pinta cada opción de la lista. Por defecto, su texto. */
  renderOption?: (option: FieldOption<T>) => React.ReactNode;
  onOpenChange?: (open: boolean) => void;
}

/**
 * Fila «Etiqueta ......... [valor ▾]» con un desplegable (patrón listbox). Una sola implementación para «Prioridad» y «Estado».
 * Teclado: Enter, Espacio o ↓ abren; ↑ ↓ Inicio y Fin recorren; Enter o Espacio eligen; Escape cierra y devuelve el foco.
 */
export function KanbanFieldSelect<T extends string>({
  label,
  icon,
  value,
  options,
  onChange,
  renderValue,
  renderOption,
  onOpenChange,
}: KanbanFieldSelectProps<T>) {
  const { open, setOpen, close, triggerRef, panelRef } = usePopover(onOpenChange);
  const [active, setActive] = useState(0);
  const uid = useId();
  const listId = `${uid}-list`;
  const optionId = (i: number) => `${uid}-opt-${i}`;
  const current = options.find((o) => o.id === value);

  const openList = () => {
    setActive(Math.max(0, options.findIndex((o) => o.id === value)));
    setOpen(true);
  };

  // Al abrir, el foco pasa a la lista para que las flechas funcionen; al cerrar con Escape lo devuelve el hook.
  useEffect(() => {
    if (open) panelRef.current?.focus();
  }, [open, panelRef]);

  const choose = (index: number) => {
    const option = options[index];
    close(true);
    if (option && option.id !== value) onChange(option.id);
  };

  const onTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) openList();
    }
  };

  const onListKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const last = options.length - 1;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActive((i) => Math.min(last, i + 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActive((i) => Math.max(0, i - 1));
        break;
      case 'Home':
        e.preventDefault();
        setActive(0);
        break;
      case 'End':
        e.preventDefault();
        setActive(last);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        choose(active);
        break;
      case 'Tab':
        // Sin preventDefault: el foco vuelve al botón y el Tab sigue desde ahí.
        close(true);
        break;
    }
  };

  return (
    <div className="relative flex flex-wrap items-center justify-between gap-x-3 min-h-[44px]">
      <span className="inline-flex shrink-0 items-center gap-2 text-[14px] text-[var(--muted)]">
        {icon}
        <span>{label}</span>
      </span>

      <button
        ref={triggerRef}
        type="button"
        onClick={() => (open ? close(true) : openList())}
        onKeyDown={onTriggerKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`${label}: ${current?.label ?? value}`}
        className="inline-flex items-center gap-1.5 min-h-[44px] min-w-[44px] max-w-full ml-auto rounded-[var(--r-btn)] px-2 text-[14px] font-medium text-[var(--ink)] hover:bg-[var(--surface-2)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--action)]"
      >
        <span className="min-w-0 truncate">{renderValue ? renderValue(value) : (current?.label ?? value)}</span>
        <ChevronDown className="w-4 h-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
      </button>

      {open && (
        <div
          ref={panelRef}
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-label={label}
          aria-activedescendant={optionId(active)}
          onKeyDown={onListKeyDown}
          className="absolute right-0 top-full z-30 mt-1 w-max min-w-[180px] max-w-[calc(100vw-2rem)] rounded-[14px] border border-[var(--line-strong)] bg-[var(--surface)] p-1.5 shadow-[0_16px_32px_-12px_rgba(0,0,0,0.4)] outline-none"
        >
          {options.map((option, i) => {
            const selected = option.id === value;
            return (
              <div
                key={option.id}
                id={optionId(i)}
                role="option"
                aria-selected={selected}
                onClick={() => choose(i)}
                onPointerMove={() => setActive(i)}
                className={`flex items-center justify-between gap-3 min-h-[44px] rounded-[10px] px-2.5 text-[14px] text-[var(--ink)] cursor-pointer ${
                  i === active ? 'bg-[var(--surface-2)] outline-2 outline-[var(--action)] -outline-offset-2' : ''
                }`}
              >
                <span className="min-w-0">{renderOption ? renderOption(option) : option.label}</span>
                {selected && <Check className="w-4 h-4 shrink-0 text-[var(--action)]" aria-hidden="true" />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
