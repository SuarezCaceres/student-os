import React from 'react';
import { RotateCcw } from 'lucide-react';
import type { GymExercise, GymRoutine } from '../../../types';
import type { RecoverableRoutine } from '../../../utils/gymRecovery';
import { ModalShell } from '../../common/ModalShell';

export interface RecoveryPreviewModalProps {
  offer: RecoverableRoutine;
  /** Cerrar o Escape: queda para otro momento, no es un rechazo. */
  onClose: () => void;
  onRestore: () => void;
  onKeep: () => void;
}

const countExercises = (count: number): string => `${count} ${count === 1 ? 'ejercicio' : 'ejercicios'}`;

const describeExercise = ({ sets, reps, weightKg, personalRecordKg }: GymExercise): string =>
  [
    `${sets} × ${reps}`,
    ...(weightKg ? [`${weightKg} kg`] : []),
    ...(personalRecordKg ? [`PR ${personalRecordKg} kg`] : []),
  ].join(' · ');

const PreviewColumn: React.FC<{ title: string; routines: GymRoutine[]; emptyLabel: string }> = ({
  title,
  routines,
  emptyLabel,
}) => (
  <section aria-label={title} className="rounded-[14px] border border-[var(--line-strong)] bg-[var(--surface-2)] p-4 space-y-3 min-w-0">
    <h3 className="text-[15px] font-semibold text-[var(--ink)]">{title}</h3>
    <dl className="space-y-3 text-[14px]">
      {routines.map((routine) => (
        <div key={routine.dayOfWeek} className="min-w-0">
          <dt className="text-[var(--muted)]">{routine.dayOfWeek}</dt>
          <dd className="text-[var(--ink)] break-words">
            {routine.exercises.length > 0
              ? `${routine.name} · ${countExercises(routine.exercises.length)}`
              : emptyLabel}
          </dd>
        </div>
      ))}
    </dl>
  </section>
);

/** «Ver cómo quedaría»: el antes y el después de devolver una rutina a su día (spec 027, C15). */
export const RecoveryPreviewModal: React.FC<RecoveryPreviewModalProps> = ({ offer, onClose, onRestore, onKeep }) => {
  const { before, after } = offer;
  const originDay = offer.originDay.toLowerCase();

  return (
    <ModalShell
      isOpen
      onClose={onClose}
      title={`Devolver la rutina al ${originDay}`}
      subtitle="Nada cambia hasta que lo confirmes."
      icon={<RotateCcw className="w-5 h-5" aria-hidden="true" />}
      maxWidth="2xl"
      footer={
        <div className="w-full flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button type="button" onClick={onKeep} className="t-btn t-btn-secondary min-h-[44px]">
            Dejarlo como está
          </button>
          <button type="button" onClick={onRestore} className="t-btn t-btn-primary min-h-[44px]">
            Devolver al {originDay}
          </button>
        </div>
      }
    >
      {/* Recibe el foco para poder desplazar la lista con el teclado: dentro no hay ningún otro control. */}
      <div
        role="group"
        aria-label="Cómo quedaría tu semana"
        tabIndex={0}
        className="space-y-5 rounded-[14px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--action)]"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <PreviewColumn title="Antes" routines={[before.origin, before.holder]} emptyLabel="Sin ejercicios" />
          <PreviewColumn title="Después" routines={[after.origin, after.holder]} emptyLabel="Descanso" />
        </div>
        <section aria-label={`Lo que vuelve al ${originDay}`} className="space-y-2 min-w-0">
          <h3 className="text-[15px] font-semibold text-[var(--ink)]">Lo que vuelve al {originDay}</h3>
          <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {after.origin.exercises.map((exercise) => (
              <li key={exercise.id} className="py-2.5 min-w-0">
                <span className="block text-[14px] font-medium text-[var(--ink)] break-words">{exercise.name}</span>
                <span className="block text-[13px] text-[var(--muted)] t-num break-words">{describeExercise(exercise)}</span>
              </li>
            ))}
          </ul>
          <p className="text-[13px] text-[var(--muted)]">
            También vuelve el historial de pesos. Tu asistencia y tu racha no cambian.
          </p>
        </section>
      </div>
    </ModalShell>
  );
};
