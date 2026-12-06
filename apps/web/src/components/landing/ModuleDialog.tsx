import React, { useCallback, useEffect, useId, useRef, useState, type RefObject } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useDialogFocus } from '../../hooks/useDialogFocus';
import { ShowcaseImage } from './ShowcaseImage';
import { STEPS_PER_MODULE, type ShowcaseModule } from './modules/modulesShowcase';

interface ModuleDialogProps {
  /** Módulo abierto; `null` = cerrado. */
  module: ShowcaseModule | null;
  /** Cambia en cada apertura: así volver a abrir el mismo módulo monta un panel nuevo (siempre empieza en la pantalla 1). */
  openKey: number;
  /** Botón «+» que lo abrió, para devolverle el foco. */
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

/** Popup de un módulo: recorre sus 3 pantallas con flechas, puntos o las teclas ← →. */
export const ModuleDialog: React.FC<ModuleDialogProps> = ({ module, openKey, returnFocusRef, onClose }) => {
  const reduceMotion = useReducedMotion();
  return (
    // `wait`: el panel que se cierra termina de salir antes de entrar el siguiente (nunca hay dos diálogos a la vez).
    <AnimatePresence mode="wait">
      {module && <DialogPanel key={`${module.id}-${openKey}`} module={module} returnFocusRef={returnFocusRef} onClose={onClose} reduceMotion={Boolean(reduceMotion)} />}
    </AnimatePresence>
  );
};

interface DialogPanelProps extends Omit<ModuleDialogProps, 'module' | 'openKey'> {
  module: ShowcaseModule;
  reduceMotion: boolean;
}

const DialogPanel: React.FC<DialogPanelProps> = ({ module, returnFocusRef, onClose, reduceMotion }) => {
  const [step, setStep] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  /** El clic en el fondo solo cierra si el botón también se pulsó en el fondo (no al soltar fuera tras seleccionar texto). */
  const pressStartedOnBackdrop = useRef(false);
  const titleId = useId();
  const current = module.steps[step];
  const isFirst = step === 0;
  const isLast = step === STEPS_PER_MODULE - 1;

  useDialogFocus({ isOpen: true, onClose, containerRef, returnFocusRef });

  const goTo = useCallback((next: number) => setStep(Math.min(STEPS_PER_MODULE - 1, Math.max(0, next))), []);

  // Teclas ← → mientras el popup está abierto.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Con Alt, Ctrl o Cmd las flechas son del navegador (p. ej. Alt+← = atrás): no se tocan.
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'ArrowRight') setStep((s) => Math.min(STEPS_PER_MODULE - 1, s + 1));
      if (event.key === 'ArrowLeft') setStep((s) => Math.max(0, s - 1));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: reduceMotion ? 0 : 0.2 } }}
      exit={{ opacity: 0, transition: { duration: reduceMotion ? 0 : 0.12 } }}
      onMouseDown={(event) => {
        pressStartedOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && pressStartedOnBackdrop.current) onClose();
        pressStartedOnBackdrop.current = false;
      }}
    >
      <motion.div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative flex max-h-[92svh] w-full max-w-5xl flex-col overflow-hidden rounded-[20px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] shadow-2xl outline-none"
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
        animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1, transition: { duration: 0.2, ease: 'easeOut' } }}
        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, transition: { duration: 0.12, ease: 'easeIn' } }}
      >
        <header className="flex items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="truncate text-lg font-semibold tracking-[-0.02em]">{module.title}</h2>
            <p className="text-xs text-[var(--muted)]" aria-live="polite">
              Pantalla {step + 1} de {STEPS_PER_MODULE}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Cerrar ${module.title}`}
            className="t-btn t-btn-ghost t-btn-icon !min-h-[44px] !min-w-[44px] shrink-0 cursor-pointer rounded-xl text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
          <motion.div
            key={step}
            initial={{ opacity: reduceMotion ? 1 : 0 }}
            animate={{ opacity: 1, transition: { duration: reduceMotion ? 0 : 0.16 } }}
            className="grid gap-6 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] md:items-center md:gap-8"
          >
            <ShowcaseImage moduleId={module.id} step={step} alt={current.alt} />
            <div>
              <h3 className="text-xl font-semibold tracking-[-0.02em]">{current.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{current.description}</p>
              <ul className="mt-4 space-y-2.5">
                {current.points.map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-sm leading-relaxed">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ok)]" aria-hidden="true" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        </div>

        <footer className="flex items-center justify-between gap-2 border-t border-[var(--line)] px-3 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => goTo(step - 1)}
            disabled={isFirst}
            aria-label="Anterior"
            className="t-btn t-btn-secondary !min-h-[44px] !w-11 cursor-pointer rounded-xl !px-0 text-sm sm:!w-auto sm:!px-4"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Anterior</span>
          </button>

          <div role="group" aria-label="Pantallas del módulo" className="flex items-center">
            {module.steps.map((s, i) => (
              <button
                key={s.title}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Pantalla ${i + 1}: ${s.title}`}
                aria-current={i === step ? 'step' : undefined}
                className="group flex h-11 w-9 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--action)]"
              >
                <span
                  className={`block h-2.5 rounded-full transition-all duration-200 motion-reduce:transition-none ${
                    i === step ? 'w-6 bg-[var(--action)]' : 'w-2.5 bg-[var(--line-strong)] group-hover:bg-[var(--muted)]'
                  }`}
                />
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => goTo(step + 1)}
            disabled={isLast}
            aria-label="Siguiente"
            className="t-btn t-btn-secondary !min-h-[44px] !w-11 cursor-pointer rounded-xl !px-0 text-sm sm:!w-auto sm:!px-4"
          >
            <span className="hidden sm:inline">Siguiente</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </footer>
      </motion.div>
    </motion.div>
  );
};
