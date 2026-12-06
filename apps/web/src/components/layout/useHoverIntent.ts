import { useCallback, useEffect, useRef, useState } from 'react';

/** Tiempo que el ratón debe quedarse sobre una pestaña antes de abrir el panel (spec 019, C6). */
export const HOVER_OPEN_DELAY_MS = 250;
/** Margen para cruzar de la pestaña al panel (o a otra pestaña) sin que se cierre (spec 019, C7). */
export const HOVER_CLOSE_GRACE_MS = 150;

export interface HoverIntent<T> {
  /** Elemento señalado mientras el panel está abierto; `null` si está cerrado. */
  openId: T | null;
  /** El puntero entra en un disparador: abre tras el retardo o, si ya está abierto, cambia al instante. */
  enter: (id: T) => void;
  /** El puntero sale de un disparador o del panel: cierra tras el margen de gracia. */
  leave: () => void;
  /** El puntero entra en el panel: mantiene lo abierto. */
  hold: () => void;
  /** Abre ya, sin retardo (foco con teclado). */
  openNow: (id: T) => void;
  /** Cierra ya. */
  close: () => void;
}

/**
 * Intención de hover para el panel de la barra superior: una pasada rápida no abre nada, moverse entre pestañas
 * con el panel abierto lo mantiene y cambia su contenido, y `Escape` lo cierra sin tocar el foco.
 * Con `enabled = false` (pantalla táctil o estrecha) no abre nunca y cierra lo que hubiera abierto.
 */
export function useHoverIntent<T>(enabled: boolean): HoverIntent<T> {
  const [openId, setOpenId] = useState<T | null>(null);
  const openRef = useRef<T | null>(null);
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (openTimer.current) clearTimeout(openTimer.current);
    if (closeTimer.current) clearTimeout(closeTimer.current);
    openTimer.current = null;
    closeTimer.current = null;
  }, []);

  const set = useCallback((id: T | null) => {
    openRef.current = id;
    setOpenId(id);
  }, []);

  const close = useCallback(() => {
    clearTimers();
    set(null);
  }, [clearTimers, set]);

  const openNow = useCallback(
    (id: T) => {
      if (!enabled) return;
      clearTimers();
      set(id);
    },
    [enabled, clearTimers, set],
  );

  const enter = useCallback(
    (id: T) => {
      if (!enabled) return;
      clearTimers();
      if (openRef.current !== null) {
        set(id);
        return;
      }
      openTimer.current = setTimeout(() => {
        openTimer.current = null;
        set(id);
      }, HOVER_OPEN_DELAY_MS);
    },
    [enabled, clearTimers, set],
  );

  const leave = useCallback(() => {
    if (openTimer.current) {
      clearTimeout(openTimer.current);
      openTimer.current = null;
    }
    if (openRef.current === null || closeTimer.current) return;
    closeTimer.current = setTimeout(() => {
      closeTimer.current = null;
      set(null);
    }, HOVER_CLOSE_GRACE_MS);
  }, [set]);

  const hold = useCallback(() => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  // Al dejar de estar disponible (cruzar 1024 px, quitar el ratón) se cierra sin animaciones extrañas.
  // Se ajusta durante el render (patrón de React para estado que depende de una prop); el efecto solo limpia temporizadores.
  const [prevEnabled, setPrevEnabled] = useState(enabled);
  if (prevEnabled !== enabled) {
    setPrevEnabled(enabled);
    if (!enabled) setOpenId(null);
  }
  useEffect(() => {
    if (enabled) return;
    clearTimers();
    openRef.current = null;
  }, [enabled, clearTimers]);

  useEffect(() => {
    if (openId === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    // Al redimensionar el panel quedaría mal colocado: se cierra (spec 019, casos límite).
    window.addEventListener('resize', close);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [openId, close]);

  useEffect(() => clearTimers, [clearTimers]);

  return { openId, enter, leave, hold, openNow, close };
}
