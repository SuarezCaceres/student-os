import { useEffect, useState } from 'react';

const NON_TEXT_INPUT_TYPES = new Set([
  'button',
  'checkbox',
  'radio',
  'range',
  'color',
  'file',
  'image',
  'reset',
  'submit',
]);

/** `true` si el elemento abre el teclado (campo de texto, area, desplegable o contenido editable). */
export const isTextEntryTarget = (el: EventTarget | null): boolean => {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true;
  return el instanceof HTMLInputElement && !NON_TEXT_INPUT_TYPES.has(el.type);
};

/**
 * Devuelve `true` mientras el foco esta en un campo de texto. La barra inferior flotante se oculta
 * entonces para que el teclado virtual de un movil no la deje encima de lo que se escribe (spec 013).
 */
export function useHideOnTextFocus(): boolean {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => setHidden(isTextEntryTarget(e.target));
    // Al saltar de un campo a otro, relatedTarget evita que la barra parpadee entre ambos.
    const onFocusOut = (e: FocusEvent) => setHidden(isTextEntryTarget(e.relatedTarget));
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  return hidden;
}
