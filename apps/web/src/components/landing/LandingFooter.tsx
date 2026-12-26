import React from 'react';
import { ArrowRight, ArrowUp } from 'lucide-react';
import { LegalLinks } from '../legal/LegalLinks';
import { LANDING_SECTIONS } from './sections/landingSections';
import { Reveal } from './motion/Reveal';

const CURRENT_YEAR = new Date().getFullYear();

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--action)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]';

interface LandingFooterProps {
  onOpenAuth: () => void;
}

/**
 * Pie de la landing (spec 022, C12): cierre con el acceso, navegación, enlaces legales (Google exige la política de
 * privacidad visible en la página de inicio) y «Subir». Aparece al llegar a él (C7).
 */
export const LandingFooter: React.FC<LandingFooterProps> = ({ onOpenAuth }) => {
  const reduceMotionQuery = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const scrollToTop = () => window.scrollTo({ top: 0, behavior: reduceMotionQuery ? 'auto' : 'smooth' });

  return (
    <Reveal as="footer" id="pie" className="relative border-t border-[var(--line)] bg-[var(--bg)] text-[var(--muted)]">
      {/* Cierre: el último empujón antes de los enlaces */}
      <div className="mx-auto max-w-7xl px-5 pb-16 pt-20 sm:px-8 sm:pt-28">
        <div className="grid items-end gap-10 lg:grid-cols-[1.4fr_1fr]">
          <h2 className="max-w-3xl text-balance font-serif text-[2.4rem] font-normal leading-[1.04] tracking-[-0.02em] text-[var(--l-paper)] sm:text-6xl">
            Empieza la semana sabiendo qué toca.
          </h2>
          <div className="flex flex-col items-start gap-4 lg:items-end">
            <p className="max-w-sm text-pretty text-base leading-relaxed lg:text-right">
              Entras con tu cuenta de Google y tu calendario queda conectado. Sin formularios ni tarjeta.
            </p>
            <button
              type="button"
              onClick={onOpenAuth}
              className={`group inline-flex h-12 items-center gap-3 rounded-full bg-[var(--l-paper)] pl-6 pr-2 text-[15px] font-medium text-[var(--bg)] shadow-[0_10px_40px_-12px_rgba(126,226,168,0.55)] transition-colors hover:bg-white motion-reduce:transition-none ${focusRing}`}
            >
              Continuar con Google
              <span className="grid size-8 place-items-center rounded-full bg-[var(--bg)] text-[var(--l-paper)] transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none">
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </span>
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="grid gap-10 border-t border-[var(--line)] py-12 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <img src="/logo-96.png" alt="" width={28} height={28} className="size-7 rounded-[8px] border border-[var(--line)]" />
              <span className="font-serif text-xl text-[var(--l-paper)]">StudentOS</span>
            </div>
            <p className="mt-3 max-w-sm text-sm leading-relaxed">
              Entregas por semanas, Kanban, quehaceres, gym, horario y lo que aprendes, en una sola app que se sincroniza entre tus
              dispositivos.
            </p>
          </div>

          <nav aria-label="Secciones de la página" className="md:col-span-4">
            <p className="mb-2 text-sm font-medium text-[var(--ink)]">En esta página</p>
            <ul className="grid grid-cols-2 gap-x-6 md:grid-cols-1">
              {LANDING_SECTIONS.map((l) => (
                <li key={l.href}>
                  <a href={l.href} className={`inline-flex min-h-[44px] items-center rounded-md text-sm transition-colors hover:text-[var(--ink)] ${focusRing}`}>
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="md:col-span-3">
            <p className="mb-2 text-sm font-medium text-[var(--ink)]">Legal</p>
            <LegalLinks layout="stacked" />
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-3 border-t border-[var(--line)] py-6 font-mono text-xs text-[var(--l-dim)] sm:flex-row sm:items-center">
          <p>
            © {CURRENT_YEAR} StudentOS ·{' '}
            <a
              href="https://opensource.org/licenses/MIT"
              target="_blank"
              rel="noopener noreferrer"
              className={`underline underline-offset-2 transition-colors hover:text-[var(--ink)] ${focusRing}`}
            >
              Licencia MIT
            </a>{' '}
            · Tus datos en tu cuenta
          </p>
          <button
            type="button"
            onClick={scrollToTop}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-[var(--muted)] transition-colors hover:bg-white/[0.05] hover:text-[var(--ink)] ${focusRing}`}
          >
            Subir
            <ArrowUp className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </Reveal>
  );
};
