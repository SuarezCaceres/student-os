import React, { useState } from 'react';
import { AlertTriangle, CalendarClock, Edit3, RefreshCw, RotateCcw } from 'lucide-react';
import type { GymRoutine, GymScheduleOverride } from '../../types';
import { formatLongSpanishDate, isWeekChange } from '../../utils/gymPlan';
import { addIsoDays } from '../../utils/gymScheduleSync';

export interface GymActiveScheduleBannerProps {
  /**
   * Horario temporal vigente. Sin él, el aviso solo aparece si falta actualizar Google. Un cambio de semana (spec 027) no
   * se anuncia: termina solo el domingo.
   */
  override?: GymScheduleOverride;
  routines: GymRoutine[];
  todayIso: string;
  isGooglePending: boolean;
  isBusy: boolean;
  onEdit: () => void;
  onRevert: () => void;
  onRetry: () => void;
}

/** Aviso del horario temporal: cuál es, cuándo termina, «Editar» y «Volver al habitual» (spec 026, C7 y C8). */
export const GymActiveScheduleBanner: React.FC<GymActiveScheduleBannerProps> = ({
  override: active,
  routines,
  todayIso,
  isGooglePending,
  isBusy,
  onEdit,
  onRevert,
  onRetry,
}) => {
  const [isConfirming, setIsConfirming] = useState(false);
  const override = active && !isWeekChange(active) ? active : undefined;
  if (!override && !isGooglePending) return null;

  const write = (dateIso: string) => formatLongSpanishDate(dateIso, todayIso);

  return (
    <section
      aria-label={override ? 'Horario temporal de gym' : 'Google Calendar pendiente'}
      className="rounded-[18px] border border-[color-mix(in_oklab,var(--action)_40%,var(--line))] bg-[color-mix(in_oklab,var(--action)_8%,var(--surface))] p-4 sm:p-5 space-y-4 min-w-0"
    >
      {override && (
        <>
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <CalendarClock className="w-5 h-5 text-[var(--action)] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <h3 className="text-[16px] font-semibold text-[var(--ink)]">
                  Horario temporal hasta el {write(override.endDate)}
                </h3>
                <p className="text-[14px] text-[var(--muted)]">
                  {override.startDate > todayIso ? `Empieza el ${write(override.startDate)}. ` : ''}
                  El {write(addIsoDays(override.endDate, 1))} vuelve solo tu horario habitual.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button type="button" onClick={onEdit} disabled={isBusy} className="t-btn t-btn-secondary min-h-[44px]">
                <Edit3 className="w-4 h-4" aria-hidden="true" />
                <span>Editar</span>
              </button>
              <button
                type="button"
                onClick={() => setIsConfirming((prev) => !prev)}
                disabled={isBusy}
                aria-expanded={isConfirming}
                className="t-btn t-btn-secondary min-h-[44px]"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Volver al habitual</span>
              </button>
            </div>
          </div>

          {override.days.length === 0 ? (
            <p className="text-[14px] text-[var(--ink)]">Descanso todo el periodo. No se cuenta ninguna falta.</p>
          ) : (
            <ul className="flex flex-wrap gap-2" aria-label="Días del horario temporal">
              {override.days.map((slot) => (
                <li
                  key={slot.day}
                  className="rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-1.5 text-[13px] text-[var(--ink)]"
                >
                  <strong className="font-semibold">{slot.day}</strong>{' '}
                  <span className="t-num">
                    {slot.startTime}–{slot.endTime}
                  </span>
                  {' · '}
                  {routines.find((r) => r.dayOfWeek === slot.sourceDay)?.name ?? 'Entrenamiento'}
                </li>
              ))}
            </ul>
          )}

          {isConfirming && (
            <div className="rounded-[14px] border border-[var(--line-strong)] bg-[var(--surface)] p-4 space-y-3">
              <p className="text-[14px] text-[var(--ink)]">
                ¿Volver ya a tu horario habitual? Lo que ya entrenaste se conserva y las sesiones temporales que faltan se quitan.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsConfirming(false);
                    onRevert();
                  }}
                  className="t-btn t-btn-primary min-h-[44px]"
                >
                  Sí, volver al habitual
                </button>
                <button type="button" onClick={() => setIsConfirming(false)} className="t-btn t-btn-ghost min-h-[44px]">
                  Seguir con el temporal
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {isGooglePending && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="flex items-start gap-2 text-[14px] text-[var(--ink)]">
            <AlertTriangle className="w-4 h-4 text-[var(--warn)] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {isBusy ? 'Actualizando Google Calendar…' : 'Tu horario está guardado en la app, pero falta actualizar Google Calendar.'}
            </span>
          </p>
          <button type="button" onClick={onRetry} disabled={isBusy} className="t-btn t-btn-secondary min-h-[44px] shrink-0">
            <RefreshCw className={`w-4 h-4 ${isBusy ? 'animate-spin motion-reduce:animate-none' : ''}`} aria-hidden="true" />
            <span>Reintentar</span>
          </button>
        </div>
      )}
    </section>
  );
};
