import React from 'react';
import { motion } from 'motion/react';
import { Check, Flame } from 'lucide-react';
import { L, alpha } from '../../landingTheme';
import { useAfter } from '../PhoneFrame';
import type { ScreenProps } from './screenTypes';

/** Quehaceres: se marca «Lavar la ropa» y la racha sube a 4 días. */
export const ChoreScreen: React.FC<ScreenProps> = ({ play }) => {
  const checked = useAfter(900, play);
  const chores = [
    { title: 'Sacar la basura', done: true },
    { title: 'Lavar la ropa', done: checked, focus: true },
    { title: 'Ordenar el escritorio', done: false },
  ];
  const doneCount = chores.filter((c) => c.done).length;

  return (
    <div className="flex h-full flex-col gap-2.5">
      <div className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.03] px-2.5 py-2">
        <div>
          <p className="text-[10px] text-[var(--l-dim)]">Hoy</p>
          <p className="font-mono text-[12px]">{doneCount} de 3 hechos</p>
        </div>
        <span className="flex items-center gap-1 rounded-full px-2 py-1 text-[10.5px] font-medium" style={{ background: alpha(L.amber, 0.14), color: L.amber }}>
          <Flame className="size-3" />
          <motion.span key={String(checked)} initial={play ? { y: 6, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }}>
            Racha {checked ? 4 : 3} días
          </motion.span>
        </span>
      </div>

      <ul className="flex flex-col gap-1.5">
        {chores.map((c) => (
          <li
            key={c.title}
            className="flex items-center gap-2.5 rounded-xl border px-2.5 py-2.5 transition-colors duration-300"
            style={{ borderColor: c.focus && c.done ? alpha(L.mint, 0.4) : 'rgba(255,255,255,0.07)', background: c.focus && c.done ? alpha(L.mint, 0.07) : 'rgba(255,255,255,0.025)' }}
          >
            <motion.span
              className="grid size-[18px] shrink-0 place-items-center rounded-full border"
              initial={false}
              animate={{ backgroundColor: c.done ? L.mint : 'rgba(0,0,0,0)', borderColor: c.done ? L.mint : 'rgba(242,239,232,0.3)', scale: c.focus && c.done && play ? [1, 1.25, 1] : 1 }}
              transition={{ duration: 0.35 }}
            >
              {c.done && <Check className="size-3 text-[#0a0b0d]" strokeWidth={3} />}
            </motion.span>
            <span className={`text-[11.5px] ${c.done ? 'text-[var(--l-dim)] line-through' : ''}`}>{c.title}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
