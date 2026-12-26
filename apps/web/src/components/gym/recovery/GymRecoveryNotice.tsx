import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import type { DayOfWeek } from '../../../types';
import { formatLongSpanishDate } from '../../../utils/gymPlan';
import type { EmptiedTrainingDay, RecoverableRoutine } from '../../../utils/gymRecovery';
import { RecoveryPreviewModal } from './RecoveryPreviewModal';

export interface GymRecoveryNoticeProps {
  /** Rutina que se puede devolver a su día. Si hay varias, se pasa la primera: al resolverla llega la siguiente. */
  offer?: RecoverableRoutine;
  /** Día vaciado que no se puede reconstruir. Solo se muestra si no hay `offer`. */
  emptiedDay?: EmptiedTrainingDay;
  todayIso: string;
  /** Devuelve la rutina a su día. `false` si el estado cambió entre medias y no se movió nada. */
  onRestore: (offer: RecoverableRoutine) => boolean;
  /** «Dejarlo como está» o «Entendido»: no se vuelve a preguntar por ese movimiento. */
  onDismiss: (key: string) => void;
  /** Lleva a ese día y abre «Agregar ejercicio». */
  onAddExercises: (day: DayOfWeek) => void;
}

const SECTION_CLASS =
  'rounded-[18px] border border-[color-mix(in_oklab,var(--warn)_40%,var(--line))] bg-[color-mix(in_oklab,var(--warn)_8%,var(--surface))] p-4 sm:p-5 space-y-4 min-w-0';

/**
 * Aviso de rutinas vaciadas por una reprogramación antigua (spec 027, C15). Debe quedar montado aunque no haya nada que
 * avisar: tras responder, conserva la confirmación, que recibe el foco del botón que desaparece.
 */
export const GymRecoveryNotice: React.FC<GymRecoveryNoticeProps> = ({
  offer,
  emptiedDay,
  todayIso,
  onRestore,
  onDismiss,
  onAddExercises,
}) => {
  // Se guarda qué oferta se está viendo: si llega otra (p. ej. al sincronizar), la ventana no debe confirmar esa.
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<{ text: string } | null>(null);
  const outcomeRef = useRef<HTMLParagraphElement>(null);

  // En un efecto y no al pulsar: al cerrarse, la ventana devuelve antes el foco al botón que la abrió.
  useEffect(() => {
    if (outcome) outcomeRef.current?.focus();
  }, [outcome]);

  const finish = (text: string) => {
    setPreviewKey(null);
    setOutcome({ text });
  };

  const restore = (accepted: RecoverableRoutine) => {
    const isRestored = onRestore(accepted);
    finish(
      isRestored
        ? `Listo: «${accepted.after.origin.name}» volvió al ${accepted.originDay.toLowerCase()}.`
        : 'Tu rutina cambió entre medias, así que no se movió nada.'
    );
  };

  const dismiss = (key: string, text: string) => {
    onDismiss(key);
    finish(text);
  };

  const keep = (key: string) => dismiss(key, 'Queda como está. No te lo volveremos a preguntar.');

  const write = (dateIso: string) => formatLongSpanishDate(dateIso, todayIso);
  const originDay = offer?.originDay.toLowerCase();
  const holderDay = offer?.holderDay.toLowerCase();
  const emptyDay = emptiedDay?.day.toLowerCase();

  return (
    <>
      {outcome && (
        <p
          ref={outcomeRef}
          tabIndex={-1}
          className="rounded-[14px] border border-[var(--line-strong)] bg-[var(--surface)] px-4 py-3 text-[14px] text-[var(--ink)] break-words focus:outline-2 focus:outline-[var(--action)]"
        >
          {outcome.text}
        </p>
      )}

      {offer && (
        <section aria-label="Rutina por recuperar" className={SECTION_CLASS}>
          <div className="flex items-start gap-3 min-w-0">
            <RotateCcw className="w-5 h-5 text-[var(--warn)] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0 space-y-1">
              <h3 className="text-[16px] font-semibold text-[var(--ink)]">
                Tu rutina del {originDay} se quedó en el {holderDay}
              </h3>
              <p className="text-[14px] text-[var(--muted)] break-words">
                Moviste la sesión del {write(offer.movedOn)} y el {originDay} quedó sin ejercicios. Puedes devolverle «
                {offer.after.origin.name}» con sus pesos, récords e historial.
              </p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setPreviewKey(offer.key)}
              className="t-btn t-btn-primary min-h-[44px]"
            >
              Ver cómo quedaría
            </button>
            <button type="button" onClick={() => keep(offer.key)} className="t-btn t-btn-secondary min-h-[44px]">
              Dejarlo como está
            </button>
          </div>
        </section>
      )}

      {offer && previewKey === offer.key && (
        <RecoveryPreviewModal
          offer={offer}
          onClose={() => setPreviewKey(null)}
          onRestore={() => restore(offer)}
          onKeep={() => keep(offer.key)}
        />
      )}

      {!offer && emptiedDay && (
        <section aria-label="Día de entreno sin ejercicios" className={SECTION_CLASS}>
          <div className="flex items-start gap-3 min-w-0">
            <AlertTriangle className="w-5 h-5 text-[var(--warn)] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0 space-y-1">
              <h3 className="text-[16px] font-semibold text-[var(--ink)]">El {emptyDay} quedó sin ejercicios</h3>
              <p className="text-[14px] text-[var(--muted)]">
                Reprogramaste la sesión del {write(emptiedDay.movedOn)} y su rutina pasó a otro día de entreno. Las demás
                también pudieron moverse, así que no se puede devolver sola.
              </p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onAddExercises(emptiedDay.day)}
              className="t-btn t-btn-primary min-h-[44px]"
            >
              Agregar ejercicios al {emptyDay}
            </button>
            <button
              type="button"
              onClick={() => dismiss(emptiedDay.key, 'Entendido. No volveremos a mostrar este aviso.')}
              className="t-btn t-btn-secondary min-h-[44px]"
            >
              Entendido
            </button>
          </div>
        </section>
      )}
    </>
  );
};
