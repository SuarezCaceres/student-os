import { useEffect, useRef, useState } from 'react';

/**
 * Qué bloque de texto cruza ahora la franja central de la pantalla (spec 022, «Para qué sirve»). Devuelve el índice
 * activo y una función para registrar cada bloque. Sin `IntersectionObserver` se queda en el primero.
 */
export function useActiveBlock(count: number): { active: number; register: (index: number) => (el: HTMLElement | null) => void } {
  const [active, setActive] = useState(0);
  const elements = useRef<(HTMLElement | null)[]>(Array.from({ length: count }, () => null));

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const index = elements.current.indexOf(entry.target as HTMLElement);
          if (index >= 0) setActive(index);
        }
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    for (const el of elements.current) if (el) io.observe(el);
    return () => io.disconnect();
  }, [count]);

  const register = (index: number) => (el: HTMLElement | null) => {
    elements.current[index] = el;
  };
  return { active, register };
}
