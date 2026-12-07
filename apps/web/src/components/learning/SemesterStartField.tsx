import React, { useId, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { SEMESTER_WEEKS, isIsoDate, localIsoToday, startsInFuture } from '../../utils/semesterWeek';

interface SemesterStartFieldProps {
  /** Fecha de inicio guardada (`AAAA-MM-DD`) o `undefined` si aún no se configura. */
  value?: string;
  week: number;
  onSave: (iso: string) => void;
  /** Hoy como `AAAA-MM-DD`; se inyecta en las pruebas. */
  today?: string;
}

const FORMAT = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const pretty = (iso: string) => FORMAT.format(new Date(`${iso}T00:00:00Z`));

/** Fecha de inicio del semestre: de aquí se calcula la semana actual (spec 020, C4 y C5). */
export const SemesterStartField: React.FC<SemesterStartFieldProps> = ({ value, week, onSave, today = localIsoToday() }) => {
  const uid = useId();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? '');
  const [error, setError] = useState('');

  const open = () => {
    setDraft(value ?? '');
    setError('');
    setEditing(true);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isIsoDate(draft)) {
      setError('Elige una fecha válida (día, mes y año).');
      return;
    }
    onSave(draft);
    setEditing(false);
  };

  return (
    <div className="space-y-2">
      {!editing && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-[var(--muted)]">
          <p className="flex items-start gap-2 min-w-0">
            <CalendarDays className="w-4 h-4 shrink-0 mt-px" aria-hidden="true" />
          {value && isIsoDate(value) ? (
            <span>
              Semestre desde el <strong className="text-[var(--ink)]">{pretty(value)}</strong> · semana{' '}
              <strong className="text-[var(--ink)] t-num">{week}</strong> de {SEMESTER_WEEKS}
              {startsInFuture(value, today) && ' (aún no empieza)'}
            </span>
          ) : (
            <span>Configura cuándo empezó tu semestre y la semana se calcula sola.</span>
          )}
          </p>
          <button
            type="button"
            onClick={open}
            className="t-btn t-btn-secondary min-h-[44px] px-3 text-xs font-medium cursor-pointer"
          >
            {value ? 'Cambiar fecha' : 'Configurar'}
          </button>
        </div>
      )}

      {editing && (
        <form onSubmit={save} className="flex flex-wrap items-end gap-2" noValidate>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${uid}-start`} className="text-xs font-medium text-[var(--ink)]">
              Fecha de inicio del semestre
            </label>
            <input
              id={`${uid}-start`}
              type="date"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setError('');
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${uid}-err` : undefined}
              className="t-input min-h-[44px] text-sm"
            />
          </div>
          <button type="submit" className="t-btn t-btn-primary min-h-[44px] px-4 text-xs font-medium cursor-pointer">
            Guardar fecha
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="t-btn t-btn-ghost min-h-[44px] px-3 text-xs font-medium cursor-pointer"
          >
            Cancelar
          </button>
          {error && (
            <p id={`${uid}-err`} role="alert" className="basis-full text-xs text-[var(--danger)]">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
};
