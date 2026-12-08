import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Timer } from 'lucide-react';
import { EASE, L, alpha } from '../../landingTheme';
import { useAfter } from '../PhoneFrame';
import type { ScreenProps } from './screenTypes';

/** Gym: se completa la serie S3 del press de banca y arranca el descanso. */
export const GymScreen: React.FC<ScreenProps> = ({ play }) => {
  const logged = useAfter(850, play);
  const resting = useAfter(1350, play);
  const series = [true, true, logged, false];

  return (
    <div className="flex h-full flex-col gap-2.5">
      <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-2.5 py-2">
        <p className="text-[10px] text-[var(--l-dim)]">Rutina de hoy</p>
        <p className="text-[12px] font-medium">Torso · 5 ejercicios</p>
      </div>

      <div className="rounded-xl border px-2.5 py-2.5" style={{ borderColor: alpha(L.coral, 0.35), background: alpha(L.coral, 0.06) }}>
        <div className="flex items-baseline justify-between">
          <p className="text-[11.5px] font-medium">Press de banca</p>
          <p className="font-mono text-[10px] text-[var(--l-dim)]">4 × 8</p>
        </div>
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {series.map((done, i) => (
            <motion.div
              key={i}
              initial={false}
              animate={{ backgroundColor: done ? L.coral : 'rgba(255,255,255,0.05)', scale: i === 2 && logged && play ? [1, 1.12, 1] : 1 }}
              transition={{ duration: 0.35 }}
              className="rounded-lg py-1.5 text-center"
            >
              <p className={`font-mono text-[10px] font-medium ${done ? 'text-[#0a0b0d]' : 'text-[var(--l-dim)]'}`}>S{i + 1}</p>
              <p className={`font-mono text-[9px] ${done ? 'text-[#0a0b0d]/80' : 'text-[var(--l-dim)]'}`}>{done ? '60 kg' : '—'}</p>
            </motion.div>
          ))}
        </div>
        <AnimatePresence initial={false}>
          {resting && (
            <motion.p
              initial={play ? { opacity: 0, height: 0 } : false}
              animate={{ opacity: 1, height: 'auto' }}
              transition={{ duration: 0.35, ease: EASE }}
              className="mt-2 flex items-center gap-1 overflow-hidden text-[10.5px]"
              style={{ color: L.coral }}
            >
              <Timer className="size-3" /> Descanso · 1:30
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-2.5 py-2 opacity-70">
        <p className="text-[11.5px] font-medium">Remo con barra</p>
        <p className="font-mono text-[10px] text-[var(--l-dim)]">4 × 10 · siguiente</p>
      </div>
    </div>
  );
};
