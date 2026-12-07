import { useCallback, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

/** Cuanto debe arrastrarse (fraccion del ancho de la tarjeta) para que cuente como un gesto (spec 014, C4). */
export const SWIPE_THRESHOLD = 0.35;
/** Pixeles que se mueve el puntero antes de decidir si el gesto es horizontal o vertical. */
const AXIS_LOCK_PX = 8;

export type SwipeDirection = 'left' | 'right';

export interface UseSwipeOptions {
  /** Se llama una vez al soltar pasado el umbral. */
  onSwipe: (direction: SwipeDirection) => void;
  /** Sin gesto (la tarjeta sigue siendo usable con sus botones). */
  disabled?: boolean;
  /** Deja el raton fuera del gesto (spec 021: con raton se arrastra y suelta). */
  ignoreMouse?: boolean;
  /** Fraccion del ancho necesaria, entre 0 y 1. */
  threshold?: number;
}

export interface UseSwipeResult {
  /** Desplazamiento horizontal actual en px (0 en reposo). */
  offset: number;
  /** Hay un arrastre horizontal en curso. */
  dragging: boolean;
  /** Hacia donde se esta arrastrando, o `null` si apenas se movio. */
  direction: SwipeDirection | null;
  /** 0 a 1: cuanto falta para pasar el umbral (1 = ya se completaria al soltar). */
  progress: number;
  handlers: {
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void;
  };
}

/** Elementos desde los que NO se inicia un gesto: ahi el toque o el clic es del propio control. */
const INTERACTIVE = 'button, a, input, select, textarea, label, [role="listbox"], [role="menu"], [data-no-swipe]';

interface Gesture {
  pointerId: number;
  startX: number;
  startY: number;
  width: number;
  axis: 'x' | 'y' | null;
}

/**
 * Gesto de deslizar horizontalmente con eventos de puntero (dedo, lapiz o raton), sin librerias (spec 014).
 *
 * - Necesita `touch-action: pan-y` en el elemento: el navegador conserva el desplazamiento vertical de la pagina y
 *   nos deja el horizontal. Aun asi se decide el eje con unos pocos pixeles: si gana el vertical, no hay gesto (C15).
 * - Un gesto que empieza sobre un boton, enlace o campo no desliza la tarjeta.
 * - Solo se notifica al soltar y pasando el umbral; si no llega, la tarjeta vuelve a su sitio sin cambiar nada (C6).
 */
export function useSwipe({ onSwipe, disabled = false, ignoreMouse = false, threshold = SWIPE_THRESHOLD }: UseSwipeOptions): UseSwipeResult {
  const gesture = useRef<Gesture | null>(null);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  // Ancho de la tarjeta durante el gesto: se guarda en estado (no se lee un ref al renderizar).
  const [width, setWidth] = useState(0);

  const reset = useCallback(() => {
    gesture.current = null;
    setOffset(0);
    setDragging(false);
    setWidth(0);
  }, []);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (disabled || gesture.current) return;
      if (event.pointerType === 'mouse' && (ignoreMouse || event.button !== 0)) return;
      if ((event.target as Element).closest(INTERACTIVE)) return;
      gesture.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        width: event.currentTarget.getBoundingClientRect().width,
        axis: null,
      };
    },
    [disabled, ignoreMouse],
  );

  const onPointerMove = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    const current = gesture.current;
    if (!current || event.pointerId !== current.pointerId) return;
    const dx = event.clientX - current.startX;
    const dy = event.clientY - current.startY;
    if (current.axis === null) {
      if (Math.abs(dx) < AXIS_LOCK_PX && Math.abs(dy) < AXIS_LOCK_PX) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        gesture.current = null; // vertical: es un desplazamiento de la pagina, no un gesto
        return;
      }
      current.axis = 'x';
      // Sin captura el arrastre se perderia al salir de la tarjeta. jsdom no la implementa.
      event.currentTarget.setPointerCapture?.(event.pointerId);
      setDragging(true);
      setWidth(current.width);
    }
    const limit = current.width > 0 ? current.width : Math.abs(dx);
    setOffset(Math.max(-limit, Math.min(limit, dx)));
  }, []);

  const finish = useCallback(
    (event: ReactPointerEvent<HTMLElement>, commit: boolean) => {
      const current = gesture.current;
      if (!current || event.pointerId !== current.pointerId) return;
      const dx = event.clientX - current.startX;
      const passed = commit && current.axis === 'x' && current.width > 0 && Math.abs(dx) >= current.width * threshold;
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture?.(event.pointerId);
      reset();
      if (passed) onSwipe(dx > 0 ? 'right' : 'left');
    },
    [onSwipe, reset, threshold],
  );

  const onPointerUp = useCallback((event: ReactPointerEvent<HTMLElement>) => finish(event, true), [finish]);
  const onPointerCancel = useCallback((event: ReactPointerEvent<HTMLElement>) => finish(event, false), [finish]);

  const direction: SwipeDirection | null = offset === 0 ? null : offset > 0 ? 'right' : 'left';
  const progress = width > 0 ? Math.min(1, Math.abs(offset) / (width * threshold)) : 0;

  return { offset, dragging, direction, progress, handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel } };
}
