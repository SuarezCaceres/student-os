import { useEffect, useState } from 'react';

/**
 * Se vuelve cierto `ms` después de montarse si `play`; sin `play` (movimiento reducido o pantalla estática) es cierto
 * desde el principio, para que la pantalla muestre su estado final.
 */
export function useAfter(ms: number, play: boolean): boolean {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!play) return;
    const t = window.setTimeout(() => setDone(true), ms);
    return () => window.clearTimeout(t);
  }, [ms, play]);
  return !play || done;
}
