import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Estado de un desplegable o menú pequeño (spec 016): abierto/cerrado, cierre al pulsar fuera y con Escape.
 * Escape devuelve el foco al botón que lo abrió; un clic fuera no (la persona ya eligió otro destino).
 * `onOpenChange` avisa de cada cambio, para que la tarjeta pueda dejar de ser arrastrable mientras haya uno abierto.
 */
export function usePopover(onOpenChange?: (open: boolean) => void) {
  const [open, setOpenState] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const notifyRef = useRef(onOpenChange);
  useEffect(() => {
    notifyRef.current = onOpenChange;
  });

  const setOpen = useCallback((next: boolean) => {
    setOpenState(next);
    notifyRef.current?.(next);
  }, []);

  const close = useCallback(
    (restoreFocus = false) => {
      setOpen(false);
      if (restoreFocus) triggerRef.current?.focus();
    },
    [setOpen],
  );

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      close(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(true);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, close]);

  // Si el componente se desmonta abierto, la tarjeta no puede quedarse sin poder arrastrarse.
  useEffect(
    () => () => {
      notifyRef.current?.(false);
    },
    [],
  );

  return { open, setOpen, close, triggerRef, panelRef };
}
