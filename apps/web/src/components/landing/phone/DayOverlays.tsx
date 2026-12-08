import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Sun } from 'lucide-react';
import { EASE, L, alpha } from '../landingTheme';
import { DAY_LENGTH, DAY_MOMENTS } from './dayScript';

/** Aviso flotante sobre el teléfono: narra el momento actual (como el «toast» del diseño). */
export const DayToast: React.FC<{ step: number }> = ({ step }) => {
  const m = DAY_MOMENTS[step];
  const Icon = m.icon;
  return (
    <div className="absolute bottom-[calc(100%-18px)] right-0 z-10 w-[15.5rem] max-w-[calc(100%-0.5rem)] sm:-right-14 sm:w-72" data-testid="day-toast" data-moment={m.id}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={m.id}
          initial={{ opacity: 0, y: 10, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.98 }}
          transition={{ duration: 0.35, ease: EASE }}
          className="flex items-center gap-3 rounded-xl border bg-[#17191d]/95 p-2.5 pr-3.5 shadow-[0_20px_50px_-18px_rgba(0,0,0,0.95)] backdrop-blur-md"
          style={{ borderColor: alpha(m.color, 0.3) }}
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-lg" style={{ backgroundColor: alpha(m.color, 0.12), color: m.color }}>
            <Icon className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-[var(--ink)]">{m.toastTitle}</p>
            <p className="truncate text-xs text-[var(--l-dim)]">{m.toastDetail}</p>
          </div>
          <span className="ml-auto hidden shrink-0 font-mono text-[10px] text-[var(--l-dim)] sm:inline">ahora</span>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

/** Ficha flotante bajo el teléfono: cuántos momentos del día van hechos (como el chip de recordatorios del diseño). */
export const DayProgressChip: React.FC<{ step: number }> = ({ step }) => {
  const done = step + 1;
  const status = done === DAY_LENGTH ? 'Todo en tu calendario' : `${done} de ${DAY_LENGTH} hechos`;
  return (
    <div className="absolute left-0 top-[calc(100%-18px)] z-10 sm:-left-14" data-testid="day-progress" data-status={status}>
      <div className="flex items-center gap-3 rounded-xl border border-[var(--line-strong)] bg-[#17191d]/95 py-2.5 pl-2.5 pr-3.5 shadow-[0_20px_50px_-18px_rgba(0,0,0,0.95)] backdrop-blur-md">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg" style={{ backgroundColor: alpha(L.amber, 0.12), color: L.amber }}>
          <Sun className="size-4" />
        </span>
        <div className="w-[8.5rem]">
          <p className="text-[13px] font-medium text-[var(--ink)]">Tu día</p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={status}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.25 }}
              className="whitespace-nowrap text-[11.5px] text-[var(--l-dim)]"
            >
              {status}
            </motion.p>
          </AnimatePresence>
        </div>
        <div className="flex items-end gap-1">
          {DAY_MOMENTS.map((m, i) => (
            <motion.span
              key={m.id}
              className="block h-5 w-1.5 rounded-full"
              initial={false}
              animate={{ backgroundColor: i <= step ? m.color : 'rgba(242, 239, 232, 0.16)' }}
              transition={{ duration: 0.4 }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
