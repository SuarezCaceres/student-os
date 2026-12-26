import React from 'react';
import { Check, Eye, Minus } from 'lucide-react';
import type { GymSetMark } from '../../../types';
import { formatLongSpanishDate } from '../../../utils/gymPlan';
import { PAST_DAY_STATUS_LABEL, type PastDayStatus, type PastGymDay } from '../../../utils/gymWeekView';

export interface GymPastDayPanelProps {
  day: PastGymDay;
  todayIso: string;
}

const STATUS_BADGE: Record<PastDayStatus, string> = {
  completed: 't-badge-ok',
  open: 't-badge-accent',
  unfinished: 't-badge-warn',
  missed: 't-badge-warn',
  rescheduled: '',
  no_record: '',
  rest: '',
};

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Qué decir cuando no hay series que enseñar. */
function describeWithoutSets(day: PastGymDay): string | null {
  if (day.isBeforeDatedSets) {
    return 'Esta sesión es anterior a las series por fecha: no sabemos cuáles marcaste.';
  }
  if (day.isBeforePlan) return 'No hay registro de este día: es anterior a tu plan de gym actual.';
  switch (day.status) {
    case 'rest':
      return 'Era día de descanso.';
    case 'no_record':
      return 'Tocaba entrenar, pero no quedó nada registrado.';
    case 'open':
      return 'Todavía no has marcado ninguna serie.';
    case 'completed':
    case 'unfinished':
      return 'No marcaste ninguna serie.';
    default:
      return null;
  }
}

const ExerciseSets: React.FC<{ mark: GymSetMark }> = ({ mark }) => (
  <li className="py-3 space-y-2 min-w-0">
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-[14px] font-medium text-[var(--ink)] break-words min-w-0">{mark.name}</span>
      <span className="text-[13px] text-[var(--muted)] t-num shrink-0">
        {mark.done.filter(Boolean).length} de {mark.done.length}
      </span>
    </div>
    <ul className="flex flex-wrap gap-1.5" aria-label={`Series de ${mark.name}`}>
      {mark.done.map((isDone, index) => (
        <li
          key={index}
          className={`inline-flex items-center gap-1 rounded-[8px] border px-2 py-1 text-[13px] ${
            isDone
              ? 'border-[var(--ok)] text-[var(--ink)] bg-[color-mix(in_oklab,var(--ok)_12%,var(--surface))]'
              : 'border-dashed border-[var(--line-strong)] text-[var(--muted)]'
          }`}
        >
          <span className="t-num" aria-hidden="true">
            S{index + 1}
          </span>
          {isDone ? (
            <Check className="w-3.5 h-3.5 text-[var(--ok)] shrink-0" aria-hidden="true" />
          ) : (
            <Minus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span className="sr-only">
            Serie {index + 1} {isDone ? 'hecha' : 'sin hacer'}
          </span>
        </li>
      ))}
    </ul>
  </li>
);

/** Un día de una semana pasada, tal como quedó registrado. No tiene ningún control: solo se consulta (spec 027, C2). */
export const GymPastDayPanel: React.FC<GymPastDayPanelProps> = ({ day, todayIso }) => {
  const write = (dateIso: string) => formatLongSpanishDate(dateIso, todayIso);
  const { movedTo, sets = [] } = day;
  const emptyText = sets.length === 0 ? describeWithoutSets(day) : null;
  const details: Array<[string, string]> = [
    ...(day.durationMinutes ? [['Duración', `${day.durationMinutes} min`] as [string, string]] : []),
    ...(movedTo
      ? [['Pasó al', movedTo.dateIso ? write(movedTo.dateIso) : movedTo.day.toLowerCase()] as [string, string]]
      : []),
    ...(day.missReason ? [['Motivo', day.missReason] as [string, string]] : []),
    ...(day.missNote ? [['Nota', day.missNote] as [string, string]] : []),
  ];

  return (
    <article className="t-card p-5 sm:p-6 space-y-4 min-w-0">
      <div className="space-y-2 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`t-badge ${STATUS_BADGE[day.status]}`}>{PAST_DAY_STATUS_LABEL[day.status]}</span>
          <span className="t-badge">
            <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Solo consulta
          </span>
        </div>
        <h3 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--ink)]">
          {capitalize(write(day.dateIso))}
        </h3>
        {day.sessionName && <p className="text-[15px] text-[var(--ink)] break-words">{day.sessionName}</p>}
      </div>

      {details.length > 0 && (
        <dl className="border-y border-[var(--line)] divide-y divide-[var(--line)] text-[14px]">
          {details.map(([term, detail]) => (
            <div key={term} className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1 min-w-0">
              <dt className="text-[var(--muted)] shrink-0">{term}</dt>
              <dd className="text-[var(--ink)] break-words min-w-0">{detail}</dd>
            </div>
          ))}
        </dl>
      )}

      {emptyText && <p className="text-[14px] text-[var(--muted)]">{emptyText}</p>}

      {sets.length > 0 && (
        <ul aria-label="Ejercicios de la sesión" className="divide-y divide-[var(--line)]">
          {sets.map((mark) => (
            <ExerciseSets key={mark.exerciseId} mark={mark} />
          ))}
        </ul>
      )}
    </article>
  );
};
