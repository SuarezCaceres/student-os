import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createLazyModule } from '../../utils/lazyModule';
import { reloadPage } from '../../utils/reloadPage';
import { whenIdle } from '../../utils/whenIdle';

/** Las secciones y el pie llegan juntos: se pintan de una vez y nada de lo que ya se ve cambia de sitio. */
export const belowFold = createLazyModule(() => import('./LandingBelowFold'));

/** Con un ancla, al recargar o al volver atrás hay un punto de la página al que llegar: no se espera. */
function hasScrollTarget(): boolean {
  if (window.location.hash) return true;
  const [navigation] = performance.getEntriesByType?.('navigation') ?? [];
  const type = (navigation as PerformanceNavigationTiming | undefined)?.type;
  return type === 'reload' || type === 'back_forward';
}

/**
 * Lo de debajo del Hero, sin competir con el primer pintado: se pide cuando la página ha terminado de cargar y el
 * navegador está libre, o antes si la persona baja o pulsa un enlace a una sección.
 */
export function useBelowFold() {
  const content = useSyncExternalStore(belowFold.subscribe, belowFold.get);
  const [failed, setFailed] = useState(false);
  const [scrollTarget] = useState(hasScrollTarget);

  useEffect(() => {
    if (belowFold.get()) return;
    const load = () => {
      belowFold.load().then(
        () => setFailed(false),
        () => setFailed(true),
      );
    };
    if (scrollTarget) {
      load();
      return;
    }
    let cancelIdle: (() => void) | undefined;
    const loadWhenIdle = () => {
      cancelIdle = whenIdle(load);
    };
    if (document.readyState === 'complete') loadWhenIdle();
    else window.addEventListener('load', loadWhenIdle, { once: true });
    window.addEventListener('scroll', load, { once: true, passive: true });
    window.addEventListener('hashchange', load, { once: true });
    return () => {
      cancelIdle?.();
      window.removeEventListener('load', loadWhenIdle);
      window.removeEventListener('scroll', load);
      window.removeEventListener('hashchange', load);
    };
  }, [scrollTarget]);

  const retry = useCallback(() => {
    setFailed(false);
    belowFold.load().catch(() => {
      // Con red, lo normal es que el archivo ya no exista porque se publicó otra versión: solo lo arregla recargar.
      if (navigator.onLine) reloadPage();
      else setFailed(true);
    });
  }, []);

  return { content, failed, retry, reserveHeight: scrollTarget && !failed };
}
