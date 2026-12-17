import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, ChevronRight, Menu, X } from 'lucide-react';
import { EASE } from './landingTheme';

interface LandingNavbarProps {
  onOpenAuth: () => void;
}

/** Secciones de la landing (spec 022, C8). El pie reutiliza la misma lista. */
export const LANDING_SECTIONS = [
  { label: 'Módulos', href: '#conoce-la-app' },
  { label: 'Tu semana', href: '#problema' },
  { label: 'Para qué sirve', href: '#para-que-sirve' },
  { label: 'Para quiénes', href: '#para-quienes' },
  { label: 'Por qué existe', href: '#manifiesto' },
] as const;

const DESKTOP_MIN = 768;
const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--action)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]';

/**
 * Barra superior de la landing (spec 022): logo, enlaces a las secciones y «Continuar con Google». Por debajo de 768 px
 * los enlaces y el acceso van en un menú desplegable que se cierra con Esc, al elegir un enlace o al ensanchar (C9).
 */
export const LandingNavbar: React.FC<LandingNavbarProps> = ({ onOpenAuth }) => {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    const onResize = () => {
      if (window.innerWidth >= DESKTOP_MIN) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[var(--line)] bg-[color-mix(in_oklab,var(--bg)_80%,transparent)] backdrop-blur-xl">
      <nav aria-label="Principal" className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-5 sm:h-[4.5rem] sm:px-8">
        <a href="#inicio" className={`flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-lg ${focusRing}`} aria-label="StudentOS, ir al inicio">
          <img src="/logo-96.png" alt="" width={28} height={28} className="size-7 rounded-[8px] border border-[var(--line)]" />
          <span className="font-serif text-[1.35rem] leading-none tracking-tight text-[var(--l-paper)]">StudentOS</span>
        </a>

        <ul className="hidden items-center gap-0.5 md:flex">
          {LANDING_SECTIONS.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                className={`inline-flex min-h-[44px] items-center rounded-full px-3 text-sm text-[var(--muted)] transition-colors hover:text-[var(--ink)] motion-reduce:transition-none lg:px-3.5 ${focusRing}`}
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenAuth}
            className={`hidden min-h-[44px] items-center gap-2 rounded-full border border-[var(--line-strong)] bg-white/[0.04] px-4 text-sm font-medium text-[var(--ink)] transition-colors hover:border-white/25 hover:bg-white/[0.08] motion-reduce:transition-none sm:inline-flex ${focusRing}`}
          >
            Continuar con Google
          </button>
          <button
            ref={toggleRef}
            type="button"
            aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={open}
            aria-controls="landing-menu-movil"
            onClick={() => setOpen((o) => !o)}
            className={`grid size-11 place-items-center rounded-full border border-[var(--line-strong)] text-[var(--ink)] transition-colors hover:bg-white/[0.06] md:hidden ${focusRing}`}
          >
            {open ? <X className="size-4" aria-hidden="true" /> : <Menu className="size-4" aria-hidden="true" />}
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            id="landing-menu-movil"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.15 } }}
            transition={{ duration: 0.2, ease: EASE }}
            className="absolute inset-x-4 top-full mt-1 rounded-2xl border border-[var(--line-strong)] bg-[var(--surface)]/95 p-2 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl md:hidden"
          >
            <ul>
              {LANDING_SECTIONS.map((l) => (
                <li key={l.href}>
                  <a
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className={`flex min-h-[48px] items-center justify-between rounded-xl px-3.5 text-[15px] text-[var(--ink)] hover:bg-white/[0.05] ${focusRing}`}
                  >
                    {l.label}
                    <ChevronRight className="size-4 text-[var(--l-dim)]" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-1 border-t border-[var(--line)] pt-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenAuth();
                }}
                className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--l-paper)] text-[15px] font-medium text-[var(--bg)] ${focusRing}`}
              >
                Continuar con Google
                <ArrowRight className="size-4" aria-hidden="true" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
