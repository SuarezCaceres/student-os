import { useMediaQuery } from '../../hooks/useMediaQuery';

/**
 * Spec 019: movimiento de la navegación. El resorte da el efecto «líquido» al deslizar la píldora activa
 * (un rebote leve, sin oscilar).
 */
export const NAV_SPRING = { type: 'spring', stiffness: 420, damping: 34, mass: 0.9 } as const;

/** Con movimiento reducido todo salta a su sitio (C11). */
export const NAV_INSTANT = { duration: 0 } as const;

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Transición de la navegación según `prefers-reduced-motion`. `MotionConfig reducedMotion="user"` (Navbar) no basta
 * por sí solo: `motion` lee la preferencia al montar cada elemento y, si cambia con la app abierta, el panel podía
 * entrar todavía desplazándose. Aquí la preferencia es estado de React y se aplica en cada render.
 */
export function useNavMotion() {
  const reduce = useMediaQuery(REDUCED_MOTION_QUERY);
  return { reduce, spring: reduce ? NAV_INSTANT : NAV_SPRING };
}

/** Las funciones de layout de `motion` (`domMax`) se cargan aparte para no pesar en la carga inicial. */
export const loadNavMotionFeatures = () => import('./navMotionFeatures').then((m) => m.default);
