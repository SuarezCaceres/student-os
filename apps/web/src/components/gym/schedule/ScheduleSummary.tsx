import React from 'react';
import { CalendarCheck2 } from 'lucide-react';
import type { DayOfWeek, GymScheduleOverride } from '../../../types';
import { formatLongSpanishDate, isWeekChange, type GymScheduleScope } from '../../../utils/gymPlan';
import { addIsoDays } from '../../../utils/gymScheduleSync';

export interface ScheduleSummaryProps {
  scope: GymScheduleScope;
  days: DayOfWeek[];
  habitualDays: DayOfWeek[];
  unavailableDays: DayOfWeek[];
  startDate: string;
  endDate?: string;
  todayIso: string;
  activeOverride?: GymScheduleOverride;
}

const list = (days: DayOfWeek[]): string =>
  days.length === 0 ? 'ninguno' : new Intl.ListFormat('es').format(days.map((day) => day.toLowerCase()));

/** Qué cambia, desde cuándo, hasta cuándo y qué pasa después. */
export const ScheduleSummary: React.FC<ScheduleSummaryProps> = ({
  scope,
  days,
  habitualDays,
  unavailableDays,
  startDate,
  endDate,
  todayIso,
  activeOverride,
}) => {
  const write = (dateIso: string) => formatLongSpanishDate(dateIso, todayIso);
  const added = days.filter((day) => !habitualDays.includes(day));
  const removed = habitualDays.filter((day) => !days.includes(day) && !unavailableDays.includes(day));

  const changes = [
    ...(added.length > 0 ? [`Añades ${list(added)}`] : []),
    ...(removed.length > 0 ? [`Descansas ${list(removed)}`] : []),
  ];
  const rows: Array<[string, string]> = [
    ['Entrenas', days.length === 0 ? 'Ningún día' : list(days)],
    ['Cambia', changes.length === 0 ? 'Los mismos días que tu horario habitual' : changes.join('. ')],
    [
      'Empieza',
      scope === 'always' && activeOverride
        ? write(addIsoDays(activeOverride.endDate, 1))
        : startDate === todayIso
          ? `Hoy, ${write(startDate)}`
          : `Mañana, ${write(startDate)}: lo de hoy no se toca`,
    ],
    ['Termina', endDate ? write(endDate) : 'Sin límite'],
    [
      'Después',
      endDate
        ? `El ${write(addIsoDays(endDate, 1))} vuelve solo tu horario habitual (${list(habitualDays)})`
        : activeOverride
          ? `${isWeekChange(activeOverride) ? 'Los cambios de esta semana siguen' : 'Tu horario temporal sigue'} hasta el ${write(activeOverride.endDate)}; este empieza al terminar`
          : 'Este será tu horario habitual',
    ],
  ];

  return (
    <section
      aria-label={scope === 'always' ? 'Resumen del horario habitual' : 'Resumen del horario temporal'}
      className="rounded-[14px] border border-[var(--line-strong)] bg-[var(--surface-2)] p-4 space-y-3"
    >
      <h3 className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ink)]">
        <CalendarCheck2 className="w-4 h-4 text-[var(--action)] shrink-0" aria-hidden="true" />
        Antes de guardar
      </h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[14px]">
        {rows.map(([term, detail]) => (
          <React.Fragment key={term}>
            <dt className="text-[var(--muted)]">{term}</dt>
            <dd className="text-[var(--ink)] min-w-0">{detail}</dd>
          </React.Fragment>
        ))}
      </dl>
    </section>
  );
};
