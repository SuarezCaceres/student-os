import React from 'react';
import { ArrowRight } from 'lucide-react';
import { motion, useReducedMotion, type TargetAndTransition, type Variants } from 'motion/react';
import { useIsDark } from '../../hooks/useIsDark';
import { AnimatedGroup } from './AnimatedGroup';
import { Iphone15Pro } from './Iphone15Pro';

interface HeroSectionProps {
  onOpenAuth: () => void;
}

const textVariants: Variants = {
  hidden: { opacity: 0, filter: 'blur(10px)', y: 20 },
  visible: {
    opacity: 1,
    filter: 'blur(0px)',
    y: 0,
    transition: { type: 'spring', bounce: 0.2, duration: 1 },
  },
};

export const HeroSection: React.FC<HeroSectionProps> = ({ onOpenAuth }) => {
  const isDark = useIsDark();
  const theme = isDark ? 'dark' : 'light';
  const reduceMotion = useReducedMotion();
  // Con «reducir movimiento» las capturas aparecen ya en su sitio.
  const enter = (initial: TargetAndTransition, animate: TargetAndTransition, delay: number) =>
    reduceMotion
      ? { initial: false as const }
      : { initial, animate, transition: { duration: 0.8, delay, ease: 'easeOut' as const } };

  return (
    <section
      id="inicio"
      className="relative w-full h-[calc(100svh-4.5rem)] min-h-[680px] max-h-[960px] overflow-hidden border-b border-[var(--line)] bg-[var(--bg)]"
    >
      {/* Fondo radial: neutro arriba, teñido con el acento hacia los bordes */}
      <div
        className="absolute inset-0 z-0"
        aria-hidden="true"
        style={{ background: 'radial-gradient(125% 125% at 50% 10%, var(--bg) 40%, color-mix(in oklab, var(--action) 38%, var(--bg)) 100%)' }}
      />

      <div className="relative z-10 mx-auto flex max-w-7xl flex-col items-center justify-start px-4 pt-14 pb-0 text-center md:pt-12">
        <AnimatedGroup
          className="mx-auto flex max-w-4xl flex-col items-center text-center"
          variants={{ container: { visible: { transition: { staggerChildren: 0.1 } } }, item: textVariants }}
        >
          <h1 className="mb-5 px-6 text-3xl font-bold leading-[1.1] tracking-[-0.03em] text-[var(--ink)] md:px-0 md:text-4xl lg:text-6xl">
            Menos caos manual.
            <br />
            <span className="text-[var(--action)]">Más tiempo para crecer.</span>
          </h1>
          <p className="mx-auto mb-6 max-w-[350px] text-sm leading-relaxed text-[var(--muted)] md:mb-5 md:max-w-xl md:text-lg lg:text-xl">
            Tus entregas por semanas, tu gimnasio y tus proyectos en un solo lugar, conectados a tu Google Calendar y sin formularios eternos.
          </p>
          <div className="mx-auto mb-14 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center md:mb-16">
            <button
              type="button"
              onClick={onOpenAuth}
              className="t-btn t-btn-primary cursor-pointer rounded-xl px-6 py-3 text-sm font-medium shadow-sm hover:shadow-md"
            >
              <span>Continuar con Google · Es gratis</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <a href="#conoce-la-app" className="t-btn t-btn-secondary cursor-pointer rounded-xl px-6 py-3 text-sm font-medium">
              Ver cómo funciona
            </a>
          </div>
        </AnimatedGroup>

        {/* Producto real: Resumen en el PC y Kanban en el teléfono */}
        <div className="relative z-20 mx-auto w-full">
          <div className="relative">
            <motion.div
              {...enter({ opacity: 0, y: 30, scale: 0.98 }, { opacity: 1, y: 0, scale: 1 }, 0.4)}
              className="relative w-full overflow-hidden rounded-md border border-[var(--line-strong)] bg-[var(--surface)] shadow-xl"
            >
              <img
                src={`/landing/hero-desktop-${theme}.jpg`}
                alt="Pantalla de Resumen de StudentOS en el ordenador: racha, hábitos de hoy y entregas por vencer"
                width={1440}
                height={900}
                fetchPriority="high"
                decoding="async"
                className="h-auto w-full object-cover object-left"
              />
            </motion.div>

            <div className="absolute left-1/2 top-1/2 w-[150px] -translate-x-1/2 -translate-y-[55%] sm:w-[220px] md:w-[260px] md:-translate-y-[45%] lg:w-[320px] lg:-translate-y-[55%] xl:w-[380px]">
              <motion.div {...enter({ opacity: 0, scale: 0.8, y: 20 }, { opacity: 1, scale: 1, y: 0 }, 0.7)}>
                <Iphone15Pro
                  src={`/landing/hero-mobile-${theme}.jpg`}
                  alt="Tablero de Kanban de StudentOS en el teléfono, con tareas en curso"
                  className="h-[240px] w-full md:h-[420px] lg:h-[480px] xl:h-[540px]"
                />
              </motion.div>
            </div>
          </div>

          {/* Desvanecido hacia el fondo para las dos capturas */}
          <motion.div
            {...enter({ opacity: 0 }, { opacity: 1 }, 0.4)}
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-2 left-0 right-0 z-30 h-48 rounded-md md:h-60 lg:h-80"
            style={{ background: 'linear-gradient(to top, var(--bg) 0%, color-mix(in oklab, var(--bg) 80%, transparent) 35%, transparent 100%)' }}
          />
        </div>
      </div>
    </section>
  );
};
