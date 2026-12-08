import React from 'react';
import { Reveal } from './motion/Reveal';

const PRINCIPLES = [
  {
    title: 'Privado y bajo tu control',
    body: 'Tus notas y rutinas son tuyas. Se guardan en tu cuenta, sin rastreadores ni venta de datos, y puedes exportarlas o borrarlas cuando quieras.',
  },
  {
    title: 'Cero fricción',
    body: 'Añadir una entrega o marcar una serie es un toque. Si una herramienta te hace perder tiempo, no sirve.',
  },
];

/** «Por qué existe» (spec 022): la historia del creador como carta, con la cita en grande. */
export const CreatorStorySection: React.FC = () => (
  <Reveal as="section" id="manifiesto" aria-labelledby="manifiesto-title" className="relative scroll-mt-20 border-t border-[var(--line)] py-20 sm:py-28">
    <div className="mx-auto max-w-7xl px-5 sm:px-8">
      <h2 id="manifiesto-title" className="font-serif text-4xl font-normal leading-[1.05] tracking-[-0.02em] text-[var(--l-paper)] sm:text-5xl">
        Por qué existe StudentOS
      </h2>

      <blockquote className="mt-12 max-w-5xl border-l-2 border-[var(--action)] pl-6 sm:pl-10">
        <p className="text-balance font-serif text-[1.85rem] italic leading-[1.2] text-[var(--l-paper)] sm:text-[2.6rem]">
          «Ninguna herramienta entendía la realidad de un universitario: semanas de la 1 a la 16, parciales, proyectos de código y las
          ganas de no dejar el gimnasio.»
        </p>
      </blockquote>

      <div className="mt-14 grid gap-12 lg:grid-cols-[1.3fr_1fr] lg:gap-20">
        <div className="max-w-2xl space-y-6 font-serif text-lg leading-[1.75] text-[var(--muted)] sm:text-xl">
          <p>
            <span className="text-[var(--ink)]">Todo empezó en una semana de parciales.</span> Tenía seis pestañas abiertas: una plantilla de
            Notion que tardaba en cargar, un tablero con tareas atrasadas, hojas de cálculo con porcentajes confusos y una app de gimnasio que
            cobraba una suscripción solo por anotar cuánto levantaba en press de banca.
          </p>
          <p>
            Estaba harto de perder quince minutos configurando bases de datos en lugar de estudiar. Y, sobre todo, de sentir que para ser
            disciplinado en la universidad había que sacrificar la salud y el tiempo libre.
          </p>
          <p>
            Por eso programé StudentOS: con la cabeza de quien pasa el día entre el aula, el laboratorio y la sala de pesas, para rendir sin
            perder la tranquilidad.
          </p>
          <p className="pt-2 font-sans text-sm text-[var(--l-dim)]">Hecho por un estudiante, para estudiantes · código abierto con licencia MIT</p>
        </div>

        <dl className="flex flex-col gap-8 self-start">
          {PRINCIPLES.map((p) => (
            <div key={p.title} className="border-t border-[var(--line-strong)] pt-5">
              <dt className="text-lg text-[var(--ink)]">{p.title}</dt>
              <dd className="mt-2 text-pretty text-base leading-relaxed text-[var(--muted)]">{p.body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  </Reveal>
);
