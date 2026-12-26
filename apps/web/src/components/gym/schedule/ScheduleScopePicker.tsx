import React from 'react';
import { AlertCircle, CalendarDays, CalendarRange, Repeat } from 'lucide-react';
import { formatLongSpanishDate, type GymScheduleScope } from '../../../utils/gymPlan';

export interface ScheduleScopePickerProps {
  idPrefix: string;
  scope: GymScheduleScope;
  onChangeScope: (scope: GymScheduleScope) => void;
  isWeekAvailable: boolean;
  todayIso: string;
  startDate: string;
  weekEnd: string;
  monthEnd: string;
  endDate: string;
  onChangeEndDate: (endDate: string) => void;
  endDateError: string | null;
}

/** Hasta cuándo vale el horario: tres opciones con sus fechas a la vista y, en «Un mes», la fecha límite editable. */
export const ScheduleScopePicker: React.FC<ScheduleScopePickerProps> = ({
  idPrefix,
  scope,
  onChangeScope,
  isWeekAvailable,
  todayIso,
  startDate,
  weekEnd,
  monthEnd,
  endDate,
  onChangeEndDate,
  endDateError,
}) => {
  const from = startDate === todayIso ? 'Desde hoy' : 'Desde mañana';
  const write = (dateIso: string) => formatLongSpanishDate(dateIso, todayIso);
  const weekText = !isWeekAvailable
    ? 'Hoy ya entrenaste y la semana termina hoy.'
    : weekEnd === todayIso
      ? 'Solo hoy: la semana termina hoy.'
      : `${from} hasta el ${write(weekEnd)}`;

  const options = [
    { id: 'week' as const, label: 'Solo esta semana', text: weekText, Icon: CalendarDays, disabled: !isWeekAvailable },
    {
      id: 'month' as const,
      label: 'Un mes (4 semanas)',
      text: `${from} hasta el ${write(scope === 'month' && !endDateError ? endDate : monthEnd)}`,
      Icon: CalendarRange,
      disabled: false,
    },
    { id: 'always' as const, label: 'Siempre', text: `${from}, sin límite. Cambia tu horario habitual.`, Icon: Repeat, disabled: false },
  ];

  const endDateId = `${idPrefix}-endDate`;

  return (
    <fieldset className="space-y-3 min-w-0">
      <legend className="text-[15px] font-semibold text-[var(--ink)] mb-2">¿Hasta cuándo vale este horario?</legend>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        {options.map(({ id, label, text, Icon, disabled }) => {
          const isSelected = scope === id;
          return (
            <label
              key={id}
              className={`min-h-[44px] p-3.5 rounded-[14px] border flex items-start gap-3 transition-colors duration-150 motion-reduce:transition-none has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--action)] has-[:focus-visible]:outline-offset-2 ${
                disabled
                  ? 'border-dashed border-[var(--line-strong)] bg-[var(--surface-2)] cursor-not-allowed'
                  : isSelected
                    ? 'border-[var(--action)] bg-[color-mix(in_oklab,var(--action)_12%,var(--surface))] cursor-pointer'
                    : 'border-[var(--line)] bg-[var(--surface)] hover:border-[var(--line-strong)] cursor-pointer'
              }`}
            >
              <input
                type="radio"
                name={`${idPrefix}-scope`}
                value={id}
                checked={isSelected}
                disabled={disabled}
                onChange={() => onChangeScope(id)}
                aria-describedby={`${idPrefix}-scope-${id}`}
                aria-label={label}
                className="mt-0.5 w-4 h-4 accent-[var(--action)] shrink-0"
              />
              <span className="min-w-0 space-y-1">
                <span className="flex items-center gap-1.5 text-[14px] font-semibold text-[var(--ink)]">
                  <Icon className="w-4 h-4 text-[var(--muted)] shrink-0" aria-hidden="true" />
                  {label}
                </span>
                <span id={`${idPrefix}-scope-${id}`} className="block text-[13px] text-[var(--muted)] leading-snug">
                  {text}
                </span>
              </span>
            </label>
          );
        })}
      </div>

      {scope === 'month' && (
        <div className="rounded-[14px] border border-[var(--line)] bg-[var(--surface-2)] p-4">
          <label htmlFor={endDateId} className="t-label text-[13px]">
            Fecha límite
          </label>
          <input
            id={endDateId}
            type="date"
            value={endDate}
            min={startDate}
            max={monthEnd}
            onChange={(e) => onChangeEndDate(e.target.value)}
            aria-invalid={Boolean(endDateError)}
            aria-describedby={`${endDateId}-help`}
            className="t-input t-num min-h-[44px] w-full sm:max-w-[240px]"
          />
          <p
            id={`${endDateId}-help`}
            className={`mt-2 text-[13px] flex items-start gap-1.5 ${endDateError ? 'text-[var(--ink)] font-medium' : 'text-[var(--muted)]'}`}
          >
            {endDateError && <AlertCircle className="w-4 h-4 text-[var(--danger)] shrink-0 mt-px" aria-hidden="true" />}
            <span>{endDateError ?? `Último día: ${write(endDate)}. Puedes elegir uno anterior.`}</span>
          </p>
        </div>
      )}
    </fieldset>
  );
};
