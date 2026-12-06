/**
 * Spec 019: movimiento de la navegación. El resorte da el efecto «líquido» al deslizar la píldora activa
 * (un rebote leve, sin oscilar). Con `prefers-reduced-motion` lo anula `MotionConfig reducedMotion="user"` (Navbar).
 */
export const NAV_SPRING = { type: 'spring', stiffness: 420, damping: 34, mass: 0.9 } as const;

/** Las funciones de layout de `motion` (`domMax`) se cargan aparte para no pesar en la carga inicial. */
export const loadNavMotionFeatures = () => import('./navMotionFeatures').then((m) => m.default);
