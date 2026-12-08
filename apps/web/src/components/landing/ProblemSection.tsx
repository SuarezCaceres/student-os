import React from 'react';
import { Reveal } from './motion/Reveal';
import { WeekPile } from './sections/WeekPile';

const PAINS = [
  { title: 'Tu calendario no sabe en qué semana vas.', body: 'La semana 8 de parciales y la 16 de finales no existen para él, y las entregas se pierden entre clases.' },
  { title: 'El gym vive en otra app.', body: 'Y es lo primero que se cae cuando llegan los exámenes.' },
  { title: 'Lo pendiente está en cinco sitios.', body: 'Un chat del grupo, las notas del móvil, un tablero y tu cabeza. Ordenarlo cansa antes de empezar.' },
];

/** «Tu semana hoy» (spec 022): el problema contado con los pendientes de una semana que se ordenan al bajar. */
export const ProblemSection: React.FC = () => (
  <Reveal as="section" id="problema" aria-labelledby="problema-title" className="relative scroll-mt-20 border-t border-[var(--line)] py-20 sm:py-28">
    <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-2 lg:gap-20">
      <div>
        <h2 id="problema-title" className="text-balance font-serif text-4xl font-normal leading-[1.05] tracking-[-0.02em] text-[var(--l-paper)] sm:text-5xl">
          Tu semana, tal como llega.
        </h2>
        <dl className="mt-10 flex flex-col gap-7">
          {PAINS.map((p) => (
            <div key={p.title} className="border-l border-[var(--line-strong)] pl-5">
              <dt className="text-lg text-[var(--ink)]">{p.title}</dt>
              <dd className="mt-1 max-w-md text-pretty text-base leading-relaxed text-[var(--muted)]">{p.body}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div>
        <WeekPile />
        <p className="mt-8 text-center text-sm text-[var(--l-dim)]">En StudentOS, todo queda en su día.</p>
      </div>
    </div>
  </Reveal>
);
