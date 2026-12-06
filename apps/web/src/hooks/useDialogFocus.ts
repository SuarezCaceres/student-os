import { useEffect, type RefObject } from 'react';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface UseDialogFocusOptions {
  isOpen: boolean;
  onClose: () => void;
  /** Elemento con `role="dialog"` (lleva `tabIndex={-1}` para poder recibir el foco inicial). */
  containerRef: RefObject<HTMLElement | null>;
  /** Elemento al que vuelve el foco al cerrar (el botón que abrió el diálogo). */
  returnFocusRef: RefObject<HTMLElement | null>;
}

/**
 * Gestión de foco de un diálogo modal: foco inicial dentro, Tab atrapado, Esc para cerrar, fondo sin desplazamiento y
 * foco devuelto al abridor al cerrar. Mismo patrón que `AuthModal`, reutilizable sin tocarlo.
 */
export function useDialogFocus({ isOpen, onClose, containerRef, returnFocusRef }: UseDialogFocusOptions): void {
  // Foco inicial en el propio diálogo (los lectores de pantalla leen su nombre) y devolución al cerrar.
  useEffect(() => {
    if (!isOpen) return;
    const opener = returnFocusRef.current;
    const timer = setTimeout(() => containerRef.current?.focus(), 30);
    return () => {
      clearTimeout(timer);
      opener?.focus?.();
    };
  }, [isOpen, containerRef, returnFocusRef]);

  // Esc, trampa de foco y bloqueo del desplazamiento del fondo.
  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const container = containerRef.current;
      if (!container) return;
      const focusable = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      // Si el foco se perdió (p. ej. un botón se deshabilitó mientras lo tenía) o está en los extremos, se recoloca.
      if (!active || !container.contains(active) || active === container) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose, containerRef]);
}
