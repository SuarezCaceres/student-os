import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check } from 'lucide-react';
import { EASE, L, alpha } from '../../landingTheme';
import { useAfter } from '../PhoneFrame';
import type { ScreenProps } from './screenTypes';

const BLOCKS = [
  { time: '08:00', title: 'Arquitectura de Software', meta: 'Clase · 2 h', color: L.sky },
  { time: '15:00', title: 'Informe de Física II', meta: 'Entrega · viernes', color: L.sky },
  { time: '18:00', title: 'Gym · Torso', meta: '1 h 30 min', color: L.coral },
  { time: '20:30', title: 'Lavar la ropa', meta: 'Quehacer', color: L.mint },
];

/** Horario: lo de hoy, en bloques, sincronizado con Google Calendar. */
export const CalendarScreen: React.FC<ScreenProps> = ({ play }) => {
  const synced = useAfter(1500, play);

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex h-7 items-center">
        <AnimatePresence initial={false} mode="wait">
          {synced ? (
            <motion.span
              key="ok"
              initial={play ? { opacity: 0, scale: 0.9 } : false}
              animate={{ opacity: 1, scale: 1 }}
              className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-medium"
              style={{ background: alpha(L.mint, 0.14), color: L.mint }}
            >
              <Check className="size-3" strokeWidth={2.6} /> Google Calendar al día
            </motion.span>
          ) : (
            <motion.span key="sync" exit={{ opacity: 0 }} className="text-[10px] text-[var(--l-dim)]">
              Sincronizando con Google Calendar…
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <ol className="relative flex flex-col gap-1.5 pl-9">
        <span className="absolute bottom-1 left-[1.85rem] top-1 w-px bg-white/10" aria-hidden="true" />
        {BLOCKS.map((b, i) => (
          <motion.li
            key={b.title}
            initial={play ? { opacity: 0, x: 10 } : false}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45, ease: EASE, delay: 0.15 + i * 0.14 }}
            className="relative rounded-lg border-l-2 py-1.5 pl-2 pr-1.5"
            style={{ borderColor: b.color, background: alpha(b.color, 0.08) }}
          >
            <span className="absolute -left-9 top-1.5 font-mono text-[9.5px] text-[var(--l-dim)]">{b.time}</span>
            <p className="truncate text-[11px] font-medium">{b.title}</p>
            <p className="text-[9.5px] text-[var(--l-dim)]">{b.meta}</p>
          </motion.li>
        ))}
      </ol>
    </div>
  );
};
