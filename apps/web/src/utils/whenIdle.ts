const MAX_WAIT_MS = 2_000;
/** Safari no tiene `requestIdleCallback`: se deja pasar el primer pintado y poco más. */
const FALLBACK_DELAY_MS = 300;

/** Ejecuta `task` cuando el navegador esté libre. Devuelve la función que lo cancela. */
export function whenIdle(task: () => void): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(task, { timeout: MAX_WAIT_MS });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(task, FALLBACK_DELAY_MS);
  return () => window.clearTimeout(id);
}
