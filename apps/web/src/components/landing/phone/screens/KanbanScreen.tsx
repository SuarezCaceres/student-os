import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { EASE, L, alpha } from '../../landingTheme';
import { useAfter } from '../PhoneFrame';
import type { ScreenProps } from './screenTypes';

const REST = [
  { title: 'Resumen del capítulo 4', meta: 'Historia · personal' },
  { title: 'Preparar exposición', meta: 'Física II · equipo' },
];

/** Kanban: la tarjeta de arriba se desliza a la derecha y pasa a «En curso». */
export const KanbanScreen: React.FC<ScreenProps> = ({ play }) => {
  const swiping = useAfter(450, play);
  const moved = useAfter(1500, play);

  const counts = [
    { label: 'Por hacer', n: moved ? 2 : 3, active: true },
    { label: 'En curso', n: moved ? 2 : 1, active: false },
    { label: 'Listo', n: 4, active: false },
  ];

  return (
    <div className="flex h-full flex-col gap-2.5">
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/[0.07] bg-white/[0.03] p-1">
        {counts.map((c) => (
          <div key={c.label} className={`rounded-lg px-1 py-1.5 text-center ${c.active ? 'bg-white/[0.08]' : ''}`}>
            <p className="text-[9.5px] text-[var(--l-dim)]">{c.label}</p>
            <motion.p key={c.n} initial={play ? { y: 6, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} className="font-mono text-[12px] font-medium">
              {c.n}
            </motion.p>
          </div>
        ))}
      </div>

      <ul className="flex flex-col gap-1.5">
        <AnimatePresence initial={false}>
          {!moved && (
            <motion.li
              key="maqueta"
              exit={{ height: 0, opacity: 0, marginBottom: -6 }}
              transition={{ duration: 0.35, ease: EASE }}
              className="relative overflow-hidden rounded-xl"
            >
              {/* Fondo que se descubre al deslizar: el estado destino */}
              <div className="absolute inset-0 flex items-center gap-1 rounded-xl pl-3 text-[10.5px] font-medium" style={{ background: alpha(L.amber, 0.22), color: L.amber }}>
                En curso <ArrowRight className="size-3" />
              </div>
              <motion.div
                animate={{ x: swiping ? '72%' : '0%' }}
                transition={{ duration: 0.9, ease: EASE }}
                className="relative rounded-xl border border-white/[0.1] bg-[#191b20] px-2.5 py-2"
              >
                <p className="text-[11.5px] font-medium">Maqueta del proyecto</p>
                <p className="text-[10px] text-[var(--l-dim)]">Diseño · vence el jueves</p>
                {play && (
                  <motion.span
                    className="absolute right-6 top-1/2 size-5 -translate-y-1/2 rounded-full border border-white/40 bg-white/25"
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: swiping ? [1, 1, 0] : 1, scale: 1 }}
                    transition={{ duration: 0.9 }}
                  />
                )}
              </motion.div>
            </motion.li>
          )}
        </AnimatePresence>
        {REST.map((t) => (
          <li key={t.title} className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-2.5 py-2">
            <p className="text-[11.5px] font-medium">{t.title}</p>
            <p className="text-[10px] text-[var(--l-dim)]">{t.meta}</p>
          </li>
        ))}
      </ul>
    </div>
  );
};
