import React, { useEffect, useRef } from 'react';
import { CalendarCheck } from 'lucide-react';

interface WeekBarProps {
  weeks: number[];
  selected: number;
  current: number;
  /** `true` si esa semana ya tiene nota o fuentes. */
  hasNotes: (week: number) => boolean;
  onSelect: (week: number) => void;
}

/** Línea de tiempo del semestre en UNA fila con desplazamiento horizontal (spec 019). */
export const WeekBar: React.FC<WeekBarProps> = ({ weeks, selected, current, hasNotes, onSelect }) => {
  const listRef = useRef<HTMLDivElement | null>(null);
  const selectedRef = useRef<HTMLButtonElement | null>(null);

  // Mantiene la semana elegida a la vista (en una fila, la 17 queda fuera de pantalla). Solo mueve la fila en
  // horizontal: `scrollIntoView` movería también la página en vertical.
  useEffect(() => {
    const list = listRef.current;
    const tab = selectedRef.current;
    if (!list || !tab) return;
    list.scrollLeft = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
  }, [selected]);

  return (
    <div className="space-y-2">
      <div
        ref={listRef}
        role="tablist"
        aria-label={`Seleccionar semana académica (1 a ${weeks.length})`}
        className="relative flex gap-1.5 overflow-x-auto no-scrollbar snap-x py-1 -mx-1 px-1"
      >
        {weeks.map((w) => {
          const isSelected = selected === w;
          const isCurrent = current === w;
          const label = w === 8 ? 'Parcial' : w === 16 ? 'Final' : isCurrent ? 'Hoy' : '';
          return (
            <button
              key={w}
              ref={isSelected ? selectedRef : undefined}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-label={`Semana ${w}${label ? `, ${label}` : ''}${hasNotes(w) ? ', con apuntes' : ''}`}
              onClick={() => onSelect(w)}
              className={`snap-center shrink-0 min-w-[48px] min-h-[48px] px-2 rounded-xl flex flex-col items-center justify-center border cursor-pointer select-none transition-colors focus-visible:outline-2 focus-visible:outline-[var(--action)] ${
                isSelected
                  ? 'bg-[var(--action)] text-[var(--action-ink)] border-[var(--action)] shadow-sm'
                  : isCurrent
                    ? 'bg-[var(--surface-2)] text-[var(--ink)] border-[var(--action)]'
                    : 'bg-[var(--surface)] text-[var(--muted)] border-[var(--line)] hover:text-[var(--ink)] hover:border-[var(--line-strong)]'
              }`}
            >
              <span className="flex items-center gap-1">
                <span className="t-num text-sm font-semibold">{w}</span>
                {hasNotes(w) && (
                  <span
                    aria-hidden="true"
                    className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-[var(--action-ink)]' : 'bg-[var(--action)]'}`}
                  />
                )}
              </span>
              <span className="text-[10px] font-mono leading-none h-2.5 mt-0.5 opacity-80">{label}</span>
            </button>
          );
        })}
      </div>

      {selected !== current && (
        <button
          type="button"
          onClick={() => onSelect(current)}
          className="t-btn t-btn-ghost min-h-[44px] px-3 text-xs font-medium cursor-pointer"
        >
          <CalendarCheck className="w-4 h-4" aria-hidden="true" />
          <span>Ir a la semana actual ({current})</span>
        </button>
      )}
    </div>
  );
};
