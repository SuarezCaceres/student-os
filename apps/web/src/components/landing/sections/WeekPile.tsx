import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react';
import { L, alpha } from '../landingTheme';

/** Pendientes ficticios de una semana, ya en el orden final (por día). `messy` los amontona hacia el centro. */
const ITEMS = [
  { title: 'Lavar la ropa', module: 'Quehaceres', day: 'hoy', color: L.mint, messy: { x: 34, y: 118, r: -9 } },
  { title: 'Torso en el gym', module: 'Gym', day: 'mar', color: L.coral, messy: { x: -30, y: 62, r: 7 } },
  { title: 'Taller 3 de Cálculo II', module: 'Universidad', day: 'mié', color: L.sky, messy: { x: 22, y: 30, r: 5 } },
  { title: 'Maqueta del proyecto', module: 'Kanban', day: 'jue', color: L.amber, messy: { x: -36, y: -18, r: -6 } },
  { title: 'Laboratorio 5 de Programación', module: 'Universidad', day: 'jue', color: L.sky, messy: { x: 18, y: -84, r: 10 } },
  { title: 'Informe de Física II', module: 'Universidad', day: 'vie', color: L.sky, messy: { x: -14, y: -122, r: -4 } },
] as const;

const ROW = 64; // alto de fila + separación, en px
/** Lo más que un pendiente desordenado sobresale por un lado con todo el desorden: desplazamiento + giro, en px. */
const MAX_REACH = 44;

/**
 * Cuánto desorden cabe (0,25 a 1): en pantallas estrechas el margen a los lados es pequeño y, con todo el desorden, los
 * pendientes se saldrían de la pantalla (C13). Se escala para que lo que sobresale quepa en ese margen.
 */
function useSpread(ref: React.RefObject<HTMLDivElement | null>): number {
  const [spread, setSpread] = useState(1);
  useEffect(() => {
    const measure = () => {
      const r = ref.current?.getBoundingClientRect();
      if (!r) return;
      const margin = Math.min(r.left, window.innerWidth - r.right);
      setSpread(Math.min(1, Math.max(0.25, (margin - 4) / MAX_REACH)));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [ref]);
  return spread;
}

/**
 * «Tu semana hoy» (spec 022): seis pendientes empiezan amontonados y girados y se alinean en una lista por día a medida
 * que la sección sube por la pantalla. Solo se animan `transform` y `opacity`. Con «reducir movimiento» ya está
 * ordenada (C6). `data-estado` lo usan las pruebas.
 */
export const WeekPile: React.FC = () => {
  const reduce = !!useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'center 55%'] });
  const [ordered, setOrdered] = useState(false);
  useMotionValueEvent(scrollYProgress, 'change', (v) => setOrdered(v >= 0.98));

  const spread = useSpread(ref);
  const isOrdered = reduce || ordered;
  return (
    <div ref={ref} data-estado={isOrdered ? 'ordenado' : 'desordenado'} className="relative mx-auto w-full max-w-md" style={{ height: ITEMS.length * ROW }}>
      {ITEMS.map((item, i) => (
        <PileItem key={item.title} item={item} index={i} progress={scrollYProgress} animate={!reduce} spread={spread} />
      ))}
    </div>
  );
};

interface PileItemProps {
  item: (typeof ITEMS)[number];
  index: number;
  progress: MotionValue<number>;
  /** Sin animar, el pendiente se pinta directamente en su fila. */
  animate: boolean;
  /** Fracción del desorden horizontal y del giro que cabe en pantalla (ver `useSpread`). */
  spread: number;
}

const PileItem: React.FC<PileItemProps> = ({ item, index, progress, animate, spread }) => {
  const x = useTransform(progress, [0, 1], [item.messy.x * spread, 0]);
  const y = useTransform(progress, [0, 1], [item.messy.y, 0]);
  const rotate = useTransform(progress, [0, 1], [item.messy.r * spread, 0]);
  const style = animate ? { x, y, rotate, top: index * ROW } : { top: index * ROW };

  return (
    <motion.div
      style={style}
      className="absolute inset-x-0 flex h-14 items-center gap-3 rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 shadow-[0_18px_40px_-22px_rgba(0,0,0,0.9)]"
    >
      <span className="h-7 w-1 shrink-0 rounded-full" style={{ background: item.color }} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] text-[var(--ink)]">{item.title}</p>
        <p className="text-xs text-[var(--l-dim)]">{item.module}</p>
      </div>
      <span className="shrink-0 rounded-full px-2 py-0.5 font-mono text-xs" style={{ background: alpha(item.color, 0.12), color: item.color }}>
        {item.day}
      </span>
    </motion.div>
  );
};
