import React, { useEffect, useId, useState } from 'react';
import { MoreHorizontal, Trash2 } from 'lucide-react';
import { usePopover } from '../../hooks/usePopover';

export interface KanbanCardMenuProps {
  /** Nombre accesible del botón «⋯», p. ej. «Acciones de la tarea: Entregar informe». */
  label: string;
  /** Nombre accesible de «Eliminar» (por defecto, su texto). Debe contener «Eliminar». */
  deleteLabel?: string;
  onDelete: () => void;
  onOpenChange?: (open: boolean) => void;
}

/** Menú «⋯» de la tarjeta (spec 016). Hoy solo tiene «Eliminar», pero se recorre con flechas como cualquier menú. */
export const KanbanCardMenu: React.FC<KanbanCardMenuProps> = ({ label, deleteLabel, onDelete, onOpenChange }) => {
  const { open, setOpen, close, triggerRef, panelRef } = usePopover(onOpenChange);
  const [active, setActive] = useState(0);
  const menuId = useId();
  const itemRefs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const items = [{ key: 'delete', text: 'Eliminar', ariaLabel: deleteLabel, icon: Trash2, onSelect: onDelete }];

  useEffect(() => {
    if (open) itemRefs.current[active]?.focus();
  }, [open, active]);

  const onMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const last = items.length - 1;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i >= last ? 0 : i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i <= 0 ? last : i - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActive(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActive(last);
    } else if (e.key === 'Tab') {
      close(true);
    }
  };

  return (
    <div className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          if (open) {
            close(true);
          } else {
            setActive(0);
            setOpen(true);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault();
            setActive(0);
            setOpen(true);
          }
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={label}
        className="t-btn t-btn-ghost t-btn-icon -mr-1.5 -mt-1.5 text-[var(--muted)] hover:text-[var(--ink)]"
      >
        <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          ref={panelRef}
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKeyDown}
          className="absolute right-0 top-full z-30 mt-1 w-max min-w-[160px] rounded-[14px] border border-[var(--line-strong)] bg-[var(--surface)] p-1.5 shadow-[0_16px_32px_-12px_rgba(0,0,0,0.4)]"
        >
          {items.map((item, i) => (
            <button
              key={item.key}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              type="button"
              role="menuitem"
              tabIndex={i === active ? 0 : -1}
              aria-label={item.ariaLabel}
              onClick={() => {
                close(false);
                item.onSelect();
              }}
              className="flex w-full items-center gap-2.5 min-h-[44px] rounded-[10px] px-2.5 text-left text-[14px] font-medium text-[var(--danger)] hover:bg-[color-mix(in_oklab,var(--danger)_10%,transparent)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--danger)] -outline-offset-2"
            >
              <item.icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{item.text}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
