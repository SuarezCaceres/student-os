import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { FocusEvent, PointerEvent } from 'react';

/** Inclinación máxima del icono en grados (a cada lado). */
const MAX_TILT = 12;

/**
 * La inclinación solo tiene sentido con puntero fino y sin «reducir movimiento».
 * Se consulta en cada evento para respetar cambios hechos con la página abierta.
 */
function motionAllowed(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return (
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
    !window.matchMedia('(hover: none)').matches
  );
}

/**
 * Efecto «agarrar» de las tarjetas de Aprendizaje (spec 018): el icono crece y se inclina
 * hacia donde apunta el cursor. Solo escribe variables CSS (`--tilt-x`, `--tilt-y`) y el
 * atributo `data-active` en el propio elemento, con `requestAnimationFrame`: no hay estado
 * de React, así que mover el cursor no vuelve a renderizar nada.
 *
 * El foco con teclado activa el estado elevado (`data-active`) pero sin inclinación.
 */
export function useTiltOnHover<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const frame = useRef(0);

  const reset = useCallback(() => {
    cancelAnimationFrame(frame.current);
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--tilt-x', '0deg');
    el.style.setProperty('--tilt-y', '0deg');
    delete el.dataset.active;
  }, []);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  return useMemo(
    () => ({
      ref,
      onPointerMove(e: PointerEvent<T>) {
        if (e.pointerType === 'touch' || !motionAllowed()) return;
        const el = ref.current;
        if (!el) return;
        const { clientX, clientY } = e;
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(() => {
          const rect = el.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const nx = (clientX - rect.left) / rect.width - 0.5; // -0.5 … 0.5
          const ny = (clientY - rect.top) / rect.height - 0.5;
          el.style.setProperty('--tilt-y', `${(nx * 2 * MAX_TILT).toFixed(2)}deg`);
          el.style.setProperty('--tilt-x', `${(-ny * 2 * MAX_TILT).toFixed(2)}deg`);
          el.dataset.active = 'true';
        });
      },
      onPointerLeave: reset,
      onFocus(e: FocusEvent<T>) {
        if (!motionAllowed()) return;
        let visible = false;
        try {
          visible = e.currentTarget.matches(':focus-visible');
        } catch {
          // Entornos sin soporte del selector (p. ej. jsdom antiguo): no se eleva por foco.
        }
        if (visible) e.currentTarget.dataset.active = 'true';
      },
      onBlur: reset,
    }),
    [reset]
  );
}
