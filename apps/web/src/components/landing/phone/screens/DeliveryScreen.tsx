import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Plus } from 'lucide-react';
import { EASE, L, alpha } from '../../landingTheme';
import { useAfter } from '../PhoneFrame';
import type { ScreenProps } from './screenTypes';

const ROWS = [
  { course: 'Cálculo II', title: 'Taller 3', due: 'mié' },
  { course: 'Programación', title: 'Laboratorio 5', due: 'jue' },
];

/** Universidad: la entrega nueva aparece en la semana en curso (la 9 de 18). */
export const DeliveryScreen: React.FC<ScreenProps> = ({ play }) => {
  const pressed = useAfter(500, play);
  const added = useAfter(950, play);

  return (
    <div className="flex h-full flex-col gap-2.5">
      <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-2.5">
        <div className="flex items-center justify-between text-[10px] text-[var(--l-dim)]">
          <span>Avance del semestre</span>
          <span className="font-mono">50 %</span>
        </div>
        <div className="mt-1.5 h-1.5 rounded-full bg-white/10">
          <div className="h-full w-1/2 rounded-full" style={{ background: L.sky }} />
        </div>
      </div>

      <div className="flex items-center justify-between px-0.5">
        <p className="text-[11px] font-medium">Entregas de esta semana</p>
        <motion.span
          className="grid size-6 place-items-center rounded-full"
          style={{ background: L.paper, color: L.ink }}
          animate={{ scale: pressed && !added ? 0.85 : 1 }}
          transition={{ duration: 0.15 }}
        >
          <Plus className="size-3.5" strokeWidth={2.6} />
        </motion.span>
      </div>

      <ul className="flex flex-col gap-1.5">
        <AnimatePresence initial={false}>
          {added && (
            <motion.li
              key="nueva"
              initial={play ? { opacity: 0, y: -12, height: 0 } : false}
              animate={{ opacity: 1, y: 0, height: 'auto' }}
              transition={{ duration: 0.45, ease: EASE }}
              className="overflow-hidden"
            >
              <Row course="Física II" title="Informe de laboratorio" due="vie" highlight />
            </motion.li>
          )}
        </AnimatePresence>
        {ROWS.map((r) => (
          <li key={r.title}>
            <Row {...r} />
          </li>
        ))}
      </ul>
    </div>
  );
};

const Row: React.FC<{ course: string; title: string; due: string; highlight?: boolean }> = ({ course, title, due, highlight }) => (
  <div
    className="flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2"
    style={{ borderColor: highlight ? alpha(L.sky, 0.45) : 'rgba(255,255,255,0.07)', background: highlight ? alpha(L.sky, 0.08) : 'rgba(255,255,255,0.025)' }}
  >
    <div className="min-w-0">
      <p className="truncate text-[11.5px] font-medium">{title}</p>
      <p className="truncate text-[10px] text-[var(--l-dim)]">{course}</p>
    </div>
    <span className="shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[9.5px]" style={{ background: highlight ? alpha(L.sky, 0.16) : 'rgba(255,255,255,0.06)', color: highlight ? L.sky : undefined }}>
      {highlight ? `nueva · ${due}` : due}
    </span>
  </div>
);
