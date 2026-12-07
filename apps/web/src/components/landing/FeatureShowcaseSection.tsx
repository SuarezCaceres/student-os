import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { EASE } from './landingTheme';
import { Reveal } from './motion/Reveal';
import { DAY_MOMENTS, type DayMomentId } from './phone/dayScript';
import { PhoneFrame, PhoneShell } from './phone/PhoneFrame';
import { SCREENS } from './phone/screens';
import { useActiveBlock } from './sections/useActiveBlock';

/** Bloques de «Para qué sirve». Cada uno reutiliza la pantalla dibujada del teléfono del Hero. Solo lo que la app hace. */
export const PURPOSE_BLOCKS: { id: DayMomentId; title: string; body: string }[] = [
  {
    id: 'entrega',
    title: 'Entregas ordenadas por semanas',
    body: 'Cada entrega vive en su semana del semestre, de la 1 a la 16. Abres la app y ves qué vence esta semana, sin buscar en el chat del grupo.',
  },
  {
    id: 'kanban',
    title: 'Un Kanban que se maneja con el dedo',
    body: 'Desliza una tarjeta para pasarla a «En curso» o a «Listo». Si te equivocas, «Deshacer» la devuelve a su sitio.',
  },
  {
    id: 'quehacer',
    title: 'Quehaceres con racha',
    body: 'Lo de casa también cuenta. Marca lo que hiciste hoy y mira cuántos días seguidos llevas.',
  },
  {
    id: 'gym',
    title: 'Tu rutina, serie a serie',
    body: 'Registra cada serie con su peso y sus repeticiones, con el temporizador de descanso a mano y tu progreso por ejercicio.',
  },
  {
    id: 'horario',
    title: 'Tu horario, junto a Google Calendar',
    body: 'Clases, turnos y gym en bloques. Tus sesiones de gym se agendan en Google Calendar y ves tus eventos de Google en el mismo horario.',
  },
];

const momentOf = (id: DayMomentId) => DAY_MOMENTS.find((m) => m.id === id)!;

/** Teléfono con la pantalla de un bloque. `play` anima su secuencia interna. */
const BlockPhone: React.FC<{ id: DayMomentId; play: boolean; className?: string }> = ({ id, play, className }) => {
  const moment = momentOf(id);
  const Screen = SCREENS[id];
  return (
    <PhoneFrame className={className}>
      <PhoneShell tab={moment.tab} title={<p className="font-serif text-[1.3rem] leading-7 text-[var(--l-paper)]">{moment.screenTitle}</p>}>
        <Screen play={play} />
      </PhoneShell>
    </PhoneFrame>
  );
};

/**
 * «Para qué sirve» (spec 022): desde `lg`, un teléfono fijo cambia a la pantalla del bloque que estás leyendo. En
 * pantallas pequeñas cada bloque lleva su pantalla debajo.
 */
export const FeatureShowcaseSection: React.FC = () => {
  const reduce = !!useReducedMotion();
  const { active, register } = useActiveBlock(PURPOSE_BLOCKS.length);
  const activeId = PURPOSE_BLOCKS[active].id;

  return (
    <Reveal as="section" id="para-que-sirve" aria-labelledby="para-que-sirve-title" className="relative scroll-mt-20 border-t border-[var(--line)] py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <h2 id="para-que-sirve-title" className="max-w-3xl text-balance font-serif text-4xl font-normal leading-[1.05] tracking-[-0.02em] text-[var(--l-paper)] sm:text-5xl">
          Lo de toda tu semana, en una sola app.
        </h2>

        <div className="mt-12 grid gap-10 lg:mt-4 lg:grid-cols-[1fr_auto] lg:gap-24">
          <ol className="flex flex-col gap-16 lg:gap-0">
            {PURPOSE_BLOCKS.map((b, i) => (
              <li
                key={b.id}
                ref={register(i)}
                data-active={i === active ? 'true' : 'false'}
                className="flex flex-col gap-8 lg:min-h-[70vh] lg:justify-center"
              >
                <div className={`max-w-md transition-opacity duration-500 motion-reduce:transition-none ${i === active ? 'lg:opacity-100' : 'lg:opacity-40'}`}>
                  <h3 className="font-serif text-3xl font-normal leading-tight text-[var(--l-paper)]">{b.title}</h3>
                  <p className="mt-3 text-pretty text-base leading-relaxed text-[var(--muted)] sm:text-lg">{b.body}</p>
                </div>
                <div className="lg:hidden" aria-hidden="true">
                  <BlockPhone id={b.id} play={false} className="mx-auto w-[15.5rem]" />
                </div>
              </li>
            ))}
          </ol>

          <div className="hidden lg:block">
            <div className="sticky top-28 py-10" data-testid="purpose-phone" data-screen={activeId} aria-hidden="true">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={activeId}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -24 }}
                  transition={{ duration: 0.45, ease: EASE }}
                >
                  <BlockPhone id={activeId} play={!reduce} className="w-[17.5rem]" />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </Reveal>
  );
};
