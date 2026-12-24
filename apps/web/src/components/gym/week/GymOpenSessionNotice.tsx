import React from 'react';
import { Clock } from 'lucide-react';

export interface GymOpenSessionNoticeProps {
  /** «domingo 22 de noviembre». */
  startedOn: string;
  onReturn: () => void;
}

/** La sesión que empezó ayer sigue abierta y se está mirando otro día (spec 027, C6). */
export const GymOpenSessionNotice: React.FC<GymOpenSessionNoticeProps> = ({ startedOn, onReturn }) => (
  <section
    aria-label="Sesión en curso"
    className="t-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
  >
    <p className="flex items-start gap-2 text-[14px] text-[var(--ink)]">
      <Clock className="w-4 h-4 text-[var(--action)] shrink-0 mt-0.5" aria-hidden="true" />
      <span>Tienes una sesión en curso. Empezó el {startedOn}.</span>
    </p>
    <button type="button" onClick={onReturn} className="t-btn t-btn-secondary min-h-[44px] shrink-0">
      Volver a la sesión
    </button>
  </section>
);
