import { useLayoutEffect } from 'react';

/**
 * Tema de la landing (spec 022): paleta del diseño de referencia, solo oscura. Los colores de CSS viven en
 * `html.landing-theme` (`src/index.css`); aquí van los que se necesitan en estilos en línea (resplandores, estados del
 * teléfono) y la curva de las animaciones.
 */
export const LANDING_THEME_CLASS = 'landing-theme';

export const L = {
  ink: '#0a0b0d',
  paper: '#f2efe8',
  mint: '#7ee2a8',
  amber: '#f5c46b',
  sky: '#8fb8ff',
  stone: '#a19e96',
  /** Gym: naranja suave, en la línea del color del módulo en la app. */
  coral: '#ff9b73',
} as const;

/** Curva de salida suave del diseño. */
export const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** `#rrggbb` → `rgba(r, g, b, a)`. */
export function alpha(hex: string, a: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/**
 * Pone la clase del tema en <html> mientras la landing está montada. Va en un efecto de diseño para que no haya un
 * fotograma con la paleta de la app; al desmontarse (al entrar a la app) la quita.
 */
export function useLandingTheme(): void {
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add(LANDING_THEME_CLASS);
    return () => root.classList.remove(LANDING_THEME_CLASS);
  }, []);
}
