import React, { useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, CalendarClock, Check, Clock } from 'lucide-react';
import type { DayOfWeek } from '../../../types';
import { formatSpanishDay } from '../../../utils/gymPlan';
import {
  formatWeekRange,
  PAST_DAY_STATUS_LABEL,
  type PastDayStatus,
  type PastGymWeek,
} from '../../../utils/gymWeekView';
import { EmptyHint } from '../../common/EmptyHint';
import { GymPastDayPanel } from './GymPastDayPanel';

export interface GymPastWeekProps {
  week: PastGymWeek;
  todayIso: string;
  /** Día que se abre primero: el que se estaba viendo en la semana actual. */
  initialDay: DayOfWeek;
}

const ICON_CLASS = 'w-3.5 h-3.5 shrink-0';
const STATUS_ICON: Record<PastDayStatus, React.ReactNode> = {
  completed: <Check className={`${ICON_CLASS} text-[var(--ok)]`} aria-hidden="true" />,
  open: <Clock className={`${ICON_CLASS} text-[var(--action)]`} aria-hidden="true" />,
  unfinished: <Clock className={`${ICON_CLASS} text-[var(--warn)]`} aria-hidden="true" />,
  missed: <AlertCircle className={`${ICON_CLASS} text-[var(--warn)]`} aria-hidden="true" />,
  rescheduled: <CalendarClock className={`${ICON_CLASS} text-[var(--muted)]`} aria-hidden="true" />,
  no_record: <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-[var(--muted)]" aria-hidden="true" />,
  rest: null,
};

/**
 * Consulta de una semana pasada (spec 027, C2). Al montarse lleva el foco a su título, para que se anuncie el cambio de
 * semana; quien la cierra debe devolverlo al botón que la abrió.
 */
export const GymPastWeek: React.FC<GymPastWeekProps> = ({ week, todayIso, initialDay }) => {
  const idPrefix = useId();
  const [selectedDay, setSelectedDay] = useState(initialDay);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const { days, isBeforeGym } = week;
  const selectedIndex = Math.max(0, days.findIndex((d) => d.day === selectedDay));
  const selected = days[selectedIndex];
  const tabId = (index: number) => `${idPrefix}-tab-${index}`;
  const panelId = `${idPrefix}-panel`;

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  // En un móvil no caben los siete días: que el abierto se vea entero sin mover la página. Enfocarlo no basta si asoma.
  useEffect(() => {
    const list = listRef.current;
    const tab = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (list && tab) list.scrollLeft = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
  }, [selectedIndex]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const last = days.length - 1;
    const targets: Partial<Record<string, number>> = {
      ArrowRight: selectedIndex === last ? 0 : selectedIndex + 1,
      ArrowLeft: selectedIndex === 0 ? last : selectedIndex - 1,
      Home: 0,
      End: last,
    };
    const target = targets[e.key];
    if (target === undefined) return;
    e.preventDefault();
    setSelectedDay(days[target].day);
    document.getElementById(tabId(target))?.focus();
  };

  return (
    <section aria-labelledby={`${idPrefix}-title`} className="space-y-4 min-w-0">
      <h2
        id={`${idPrefix}-title`}
        ref={titleRef}
        tabIndex={-1}
        className="px-1 text-[18px] font-semibold tracking-[-0.02em] text-[var(--ink)] rounded-[8px] focus:outline-2 focus:outline-offset-2 focus:outline-[var(--action)]"
      >
        {formatWeekRange(days[0].dateIso, days[days.length - 1].dateIso, todayIso)}
      </h2>

      {isBeforeGym ? (
        <EmptyHint title="Nada registrado esa semana">
          Es anterior a tu plan de gym actual. Lo que entrenes esta semana podrás consultarlo aquí a partir del lunes.
        </EmptyHint>
      ) : (
        <>
          <div
            ref={listRef}
            role="tablist"
            aria-label="Días de la semana anterior"
            onKeyDown={handleKeyDown}
            className="relative w-full max-w-full min-w-0 flex md:grid md:grid-cols-7 items-center gap-1.5 p-1.5 rounded-[16px] bg-[var(--surface-2)] border border-[var(--line)] overflow-x-auto no-scrollbar"
          >
            {days.map(({ day, dateIso, status }, index) => {
              const isSelected = index === selectedIndex;
              return (
                <button
                  key={day}
                  id={tabId(index)}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={panelId}
                  aria-label={`${day} ${formatSpanishDay(dateIso)}: ${PAST_DAY_STATUS_LABEL[status].toLowerCase()}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => setSelectedDay(day)}
                  className={`min-h-[46px] min-w-[86px] md:min-w-0 px-3 py-2 rounded-[12px] text-[14px] font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer select-none transition-all focus-visible:outline-2 focus-visible:outline-[var(--action)] ${
                    isSelected
                      ? 'bg-[var(--surface)] text-[var(--ink)] border border-[var(--line-strong)] shadow-2xs'
                      : 'border border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {STATUS_ICON[status]}
                  <span>{day}</span>
                </button>
              );
            })}
          </div>

          {/* El panel no tiene controles: recibe el foco para poder leerlo y desplazarlo con el teclado. */}
          <div
            id={panelId}
            role="tabpanel"
            aria-labelledby={tabId(selectedIndex)}
            tabIndex={0}
            className="rounded-[20px] min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--action)]"
          >
            <GymPastDayPanel day={selected} todayIso={todayIso} />
          </div>
        </>
      )}
    </section>
  );
};
