import { useCallback, useSyncExternalStore } from 'react';

/**
 * `true` mientras la consulta de medios se cumple, y se actualiza al cambiar (redimensionar, conectar un ratón...).
 * Sin `matchMedia` (por ejemplo, en jsdom) devuelve `false`.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => undefined;
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    [query],
  );
  const getSnapshot = () =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

/** Spec 019: la barra superior con pestañas existe desde 1024 px; por debajo, la barra inferior. */
export const DESKTOP_NAV_QUERY = '(min-width: 1024px)';

/** Spec 019: el panel con la tarjeta solo se abre con un puntero que de verdad puede pasar por encima. */
export const HOVER_PANEL_QUERY = '(min-width: 1024px) and (hover: hover) and (pointer: fine)';
