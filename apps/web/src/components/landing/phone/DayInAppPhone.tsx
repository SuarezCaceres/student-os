import React, { useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react';
import { Pause, Play } from 'lucide-react';
import { EASE, L, alpha } from '../landingTheme';
import { DAY_MOMENTS, DAY_PHONE_LABEL } from './dayScript';
import { DayProgressChip, DayToast } from './DayOverlays';
import { PhoneFrame, PhoneShell } from './PhoneFrame';
import { SCREENS } from './screens';
import { usePageVisible, useDayLoop } from './useDayLoop';

/**
 * Teléfono del Hero (spec 022, C4–C6): StudentOS se usa solo durante un día de ejemplo. Se detiene con el botón, fuera
 * de pantalla o con la pestaña oculta; con «reducir movimiento» queda fijo en el último momento y no se inclina.
 */
export const DayInAppPhone: React.FC = () => {
  const reduce = !!useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.25 });
  const pageVisible = usePageVisible();
  const [userPaused, setUserPaused] = useState(false);
  const running = !userPaused && inView && pageVisible;
  const { step, cycle } = useDayLoop({ reduce, running });
  const moment = DAY_MOMENTS[step];
  const Screen = SCREENS[moment.id];

  // Inclinación con el ratón, como el diseño (solo puntero de ratón y sin movimiento reducido).
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const spring = { stiffness: 120, damping: 18, mass: 0.6 };
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-7, 7]), spring);
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [6, -6]), spring);
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduce || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  };
  const resetTilt = () => {
    px.set(0);
    py.set(0);
  };

  return (
    <motion.div
      ref={ref}
      className="relative mx-auto w-full min-w-0 max-w-[27rem] pb-20 pt-16 lg:mr-0"
      style={{ perspective: 1200 }}
      initial={reduce ? false : { opacity: 0, y: 32 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 1.1, ease: EASE, delay: 0.3 }}
      onPointerMove={onPointerMove}
      onPointerLeave={resetTilt}
      data-step={moment.id}
      data-running={running && !reduce ? 'true' : 'false'}
    >
      <motion.div role="img" aria-label={DAY_PHONE_LABEL} className="relative isolate" style={reduce ? undefined : { rotateX, rotateY }}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-16 -inset-y-20 -z-10"
          style={{ background: `radial-gradient(closest-side, ${alpha(L.mint, 0.18)}, ${alpha(L.mint, 0)} 75%)` }}
        />
        <PhoneFrame className="mx-auto w-[15.5rem] sm:w-[17rem]">
          <PhoneShell
            tab={moment.tab}
            title={
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.p
                  key={moment.id}
                  initial={{ y: 18, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -18, opacity: 0 }}
                  transition={{ duration: 0.35, ease: EASE }}
                  className="font-serif text-[1.3rem] leading-7 text-[var(--l-paper)]"
                >
                  {moment.screenTitle}
                </motion.p>
              </AnimatePresence>
            }
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={`${moment.id}-${cycle}`}
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.4, ease: EASE }}
                className="h-full"
              >
                <Screen play={!reduce} />
              </motion.div>
            </AnimatePresence>
          </PhoneShell>
        </PhoneFrame>
        <DayToast step={step} />
        <DayProgressChip step={step} />
      </motion.div>

      {!reduce && (
        <button
          type="button"
          onClick={() => setUserPaused((p) => !p)}
          aria-label={userPaused ? 'Reanudar la animación del teléfono' : 'Pausar la animación del teléfono'}
          className="absolute bottom-0 right-0 grid size-11 place-items-center rounded-full border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--muted)] transition-colors hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--action)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]"
        >
          {userPaused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
        </button>
      )}
    </motion.div>
  );
};
