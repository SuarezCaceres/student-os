import { useSyncExternalStore } from 'react';

/**
 * Tema activo de la app: la clase `dark` de <html> (la pone `App.tsx`). Se observa el atributo `class` para que lo que
 * dependa del tema (p. ej. las capturas de la landing) cambie al instante, sin recargar.
 */
function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}

const getSnapshot = (): boolean => document.documentElement.classList.contains('dark');

/** La landing arranca en oscuro (es la clase de `index.html`); en el servidor se asume oscuro. */
export function useIsDark(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => true);
}
