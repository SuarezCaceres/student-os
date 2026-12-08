import React from 'react';
import { motion, useReducedMotion, type Variants } from 'motion/react';
import { ArrowRight, Check, ChevronRight } from 'lucide-react';
import { Backdrop } from './chrome/Backdrop';
import { HeroHeadline } from './hero/HeroHeadline';
import { EASE } from './landingTheme';
import { DayInAppPhone } from './phone/DayInAppPhone';

interface HeroSectionProps {
  onOpenAuth: () => void;
}

/** Ventajas y datos del Hero (spec 022, C3). Cada dato está justificado en `docs/specs/022-landing-rediseno/plan.md`. */
export const HERO_PERKS = ['Gratis', 'Entras con Google', 'Tu calendario se sincroniza solo'] as const;
export const HERO_FACTS = [
  { value: '7', label: 'módulos en una sola app' },
  { value: '1', label: 'cuenta: la de Google' },
  { value: '0', label: 'formularios eternos' },
] as const;

const containerV: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.09, delayChildren: 0.1 } } };
const itemV: Variants = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.8, ease: EASE } } };

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--action)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]';

/** Hero de la landing (spec 022): titular, accesos y el teléfono con «Un día en la app». */
export const HeroSection: React.FC<HeroSectionProps> = ({ onOpenAuth }) => {
  const reduce = !!useReducedMotion();

  return (
    <section id="inicio" className="relative isolate flex min-h-[calc(100svh-4rem)] w-full flex-col overflow-hidden sm:min-h-[calc(100svh-4.5rem)]">
      <Backdrop />

      <div className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 items-center gap-6 px-5 pb-16 pt-10 sm:px-8 sm:pb-20 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:pb-24 lg:pt-6">
        <motion.div variants={containerV} initial={reduce ? false : 'hidden'} animate="show" className="relative min-w-0 max-w-2xl">
          <motion.div variants={itemV}>
            <a
              href="#para-que-sirve"
              className={`group inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-full border border-[var(--line-strong)] bg-white/[0.03] py-1.5 pl-1.5 pr-3 text-[13px] text-[#c9c6be] transition-colors hover:border-white/20 hover:text-[var(--ink)] motion-reduce:transition-none ${focusRing}`}
            >
              <span className="shrink-0 rounded-full bg-[var(--action)]/15 px-2 py-0.5 text-[11px] font-medium text-[var(--action)]">Nuevo</span>
              <span className="truncate">Kanban con gesto de deslizar</span>
              <ChevronRight className="size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
            </a>
          </motion.div>

          <HeroHeadline reduce={reduce} />

          <motion.p variants={itemV} className="mt-6 max-w-[34rem] text-pretty text-base leading-relaxed text-[var(--muted)] sm:text-lg">
            Tus entregas por semanas, tu Kanban, tu gym y tus quehaceres en un solo lugar, conectados a tu Google Calendar y sin formularios
            eternos.
          </motion.p>

          <motion.div variants={itemV} className="mt-9 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenAuth}
              className={`group relative inline-flex h-12 items-center gap-3 rounded-full bg-[var(--l-paper)] pl-6 pr-2 text-[15px] font-medium text-[var(--bg)] shadow-[0_10px_40px_-12px_rgba(126,226,168,0.55),inset_0_-2px_0_rgba(0,0,0,0.12)] transition-[background-color,transform] duration-200 hover:bg-white active:scale-[0.98] motion-reduce:transition-none ${focusRing}`}
            >
              Continuar con Google · Es gratis
              <span className="grid size-8 place-items-center rounded-full bg-[var(--bg)] text-[var(--l-paper)] transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none">
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </span>
            </button>
            <a
              href="#conoce-la-app"
              className={`inline-flex h-12 items-center rounded-full border border-[var(--line-strong)] px-5 text-[15px] text-[#d6d3cb] transition-colors hover:border-white/25 hover:bg-white/[0.03] hover:text-[var(--ink)] motion-reduce:transition-none ${focusRing}`}
            >
              Ver cómo funciona
            </a>
          </motion.div>

          <motion.ul variants={itemV} className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-[var(--l-dim)]" aria-label="Ventajas">
            {HERO_PERKS.map((p) => (
              <li key={p} className="inline-flex items-center gap-1.5">
                <Check className="size-3.5 text-[var(--action)]" strokeWidth={2.5} aria-hidden="true" />
                {p}
              </li>
            ))}
          </motion.ul>

          <motion.dl variants={itemV} className="mt-12 grid max-w-lg grid-cols-3 gap-4 border-t border-[var(--line)] pt-6 sm:gap-6">
            {HERO_FACTS.map((s) => (
              <div key={s.label} className="flex min-w-0 flex-col-reverse gap-1">
                <dt className="text-xs leading-snug text-[var(--l-dim)] sm:text-[13px]">{s.label}</dt>
                <dd className="font-serif text-2xl tracking-tight text-[var(--l-paper)] sm:text-3xl">{s.value}</dd>
              </div>
            ))}
          </motion.dl>
        </motion.div>

        <DayInAppPhone />
      </div>
    </section>
  );
};
