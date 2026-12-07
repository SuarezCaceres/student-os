import React, { useEffect, useId, useState } from 'react';
import { motion } from 'motion/react';
import { CalendarDays, Dumbbell, GraduationCap, LayoutDashboard, ListChecks, SquareKanban, type LucideIcon } from 'lucide-react';
import type { PhoneTab } from './dayScript';

/** Marco de teléfono en CSS (spec 022): bisel, isla y pantalla. El contenido de la pantalla lo pone quien lo usa. */
export const PhoneFrame: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div
    className={`relative rounded-[2.6rem] border border-white/[0.12] bg-[#16181c] p-[9px] shadow-[0_50px_120px_-40px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.08)] ${className}`}
  >
    <div className="relative aspect-[9/18] overflow-hidden rounded-[2.1rem] bg-[#0e1012]">
      <div className="absolute left-1/2 top-2 z-20 h-[20px] w-[78px] -translate-x-1/2 rounded-full bg-black" />
      {children}
    </div>
  </div>
);

const TABS: { id: PhoneTab; icon: LucideIcon }[] = [
  { id: 'resumen', icon: LayoutDashboard },
  { id: 'quehaceres', icon: ListChecks },
  { id: 'kanban', icon: SquareKanban },
  { id: 'universidad', icon: GraduationCap },
  { id: 'gym', icon: Dumbbell },
  { id: 'horario', icon: CalendarDays },
];

interface PhoneShellProps {
  title: React.ReactNode;
  tab: PhoneTab;
  children: React.ReactNode;
}

/** Interior de la app dibujada: barra de estado, cabecera con la semana, contenido y barra de pestañas. */
export const PhoneShell: React.FC<PhoneShellProps> = ({ title, tab, children }) => {
  // Cada teléfono tiene su propia píldora: con un `layoutId` compartido saltaría de un teléfono a otro.
  const pillId = `phone-tab-pill-${useId()}`;
  return (
    <div className="flex h-full flex-col text-[var(--ink)]">
      <div className="flex h-9 shrink-0 items-end justify-between px-6 pb-0.5 font-mono text-[10px] font-medium text-[var(--ink)]">
        <span>9:41</span>
        <span className="flex items-center gap-1" aria-hidden="true">
          <span className="h-2 w-3 rounded-[2px] bg-[var(--ink)]/80" />
          <span className="h-2 w-4 rounded-[3px] border border-[var(--ink)]/70" />
        </span>
      </div>
      <div className="shrink-0 px-4 pb-2 pt-3">
        <p className="text-[10px] text-[var(--l-dim)]">Semana 8 de 16 · miércoles</p>
        <div className="relative h-7 overflow-hidden">{title}</div>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden px-3">{children}</div>
      <div className="shrink-0 px-3 pb-3 pt-2">
        <div className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-white/[0.04] px-1.5 py-1.5">
          {TABS.map(({ id, icon: Icon }) => (
            <span key={id} className="relative grid size-8 place-items-center">
              {id === tab && (
                <motion.span layoutId={pillId} className="absolute inset-0 rounded-xl bg-[var(--action)]/15" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />
              )}
              <Icon className={`relative size-[15px] ${id === tab ? 'text-[var(--action)]' : 'text-[var(--l-dim)]'}`} strokeWidth={id === tab ? 2.4 : 2} />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

/**
 * Se vuelve cierto `ms` después de montarse si `play`; sin `play` (movimiento reducido o pantalla estática) es cierto
 * desde el principio, para que la pantalla muestre su estado final.
 */
export function useAfter(ms: number, play: boolean): boolean {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!play) return;
    const t = window.setTimeout(() => setDone(true), ms);
    return () => window.clearTimeout(t);
  }, [ms, play]);
  return !play || done;
}
