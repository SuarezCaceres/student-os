import React, { useId } from 'react';
import type { ChoreHardReason } from '../../types';
import { CHORE_HARD_REASON_LABELS } from '../../utils/chores';

const HARD_REASONS = Object.keys(CHORE_HARD_REASON_LABELS) as ChoreHardReason[];

export interface ChoresHardPanelProps {
  /** Motivo vigente del dia dificil, si lo hay. */
  reason?: ChoreHardReason;
  /** Elige un motivo, o lo quita (`undefined`) al elegir el que ya estaba activo. */
  onReason: (reason: ChoreHardReason | undefined) => void;
}

/** Panel de «Hoy no puedo»: motivo opcional del dia dificil, con tono amable. */
export const ChoresHardPanel: React.FC<ChoresHardPanelProps> = ({ reason: current, onReason }) => {
  const labelId = useId();
  return (
    <div className="mt-3 rounded-[12px] bg-[var(--surface-2)] p-3.5" data-testid="chores-hard-panel">
      <p className="text-[13px] text-[var(--muted)]" id={labelId}>
        ¿Quieres contar qué pasó? Es opcional.
      </p>
      <div role="group" aria-labelledby={labelId} className="flex flex-wrap gap-2 mt-2">
        {HARD_REASONS.map((reason) => (
          <button
            key={reason}
            type="button"
            aria-pressed={current === reason}
            onClick={() => onReason(current === reason ? undefined : reason)}
            className={`t-btn px-3.5 text-[13px] ${current === reason ? 't-btn-primary' : 't-btn-secondary'}`}
          >
            {CHORE_HARD_REASON_LABELS[reason]}
          </button>
        ))}
      </div>
    </div>
  );
};
