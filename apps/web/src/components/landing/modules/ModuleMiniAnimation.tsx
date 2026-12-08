import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { CalendarCheck, Check, Flame } from 'lucide-react';
import { EASE, L, alpha } from '../landingTheme';
import type { ModuleId } from './modulesShowcase';

/**
 * Mini animación de cada tarjeta del mosaico (spec 022): una ficha que flota sobre la portada y se anima una sola vez
 * cuando la tarjeta llega a la pantalla. Es decorativa (`aria-hidden`); con «reducir movimiento» se pinta terminada.
 */
export const ModuleMiniAnimation: React.FC<{ id: ModuleId }> = ({ id }) => {
  const reduce = !!useReducedMotion();
  const play = reduce
    ? { initial: 'to' as const, animate: 'to' as const }
    : { initial: 'from' as const, whileInView: 'to' as const, viewport: { once: true, amount: 0.6 } };

  return (
    <motion.span
      aria-hidden="true"
      {...play}
      variants={{ from: { opacity: 0, y: 12 }, to: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE, when: 'beforeChildren', staggerChildren: 0.18 } } }}
      className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-xl border border-white/10 bg-[#17191d]/95 px-2.5 py-2 text-[12px] font-medium text-[var(--ink)] shadow-[0_20px_50px_-18px_rgba(0,0,0,0.95)] backdrop-blur-md"
    >
      {CONTENT[id]}
    </motion.span>
  );
};

const pop = { from: { opacity: 0, scale: 0.6 }, to: { opacity: 1, scale: 1, transition: { type: 'spring' as const, stiffness: 420, damping: 22 } } };
const fill = (color: string) => ({ from: { backgroundColor: 'rgba(242,239,232,0.14)' }, to: { backgroundColor: color, transition: { duration: 0.3 } } });

const CONTENT: Record<ModuleId, React.ReactNode> = {
  resumen: (
    <>
      <motion.span variants={pop} className="grid size-6 place-items-center rounded-lg" style={{ background: alpha(L.amber, 0.16), color: L.amber }}>
        <Flame className="size-3.5" />
      </motion.span>
      Racha de 12 días
    </>
  ),
  gym: (
    <>
      <span>Press de banca</span>
      <span className="flex gap-1">
        {[0, 1, 2, 3].map((i) => (
          <motion.span key={i} variants={fill(L.coral)} className="block size-2.5 rounded-full" />
        ))}
      </span>
    </>
  ),
  horario: (
    <>
      <motion.span variants={pop} className="grid size-6 place-items-center rounded-lg" style={{ background: alpha(L.mint, 0.14), color: L.mint }}>
        <CalendarCheck className="size-3.5" />
      </motion.span>
      Google Calendar al día
    </>
  ),
  quehaceres: (
    <>
      <motion.span variants={fill(L.mint)} className="grid size-5 place-items-center rounded-full">
        <Check className="size-3 text-[#0a0b0d]" strokeWidth={3} />
      </motion.span>
      Lavar la ropa
    </>
  ),
};
