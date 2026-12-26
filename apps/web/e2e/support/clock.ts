/**
 * Reloj simulado de las E2E (spec 027). Solo cambia la hora del NAVEGADOR: la API, Supabase y Google simulados siguen con
 * la real. Por eso:
 *  - usa fechas pasadas: la sesión, que caduca según el servidor, sigue vigente para el navegador;
 *  - siembra los datos con un `updatedAt` simulado. Con la hora real serían más nuevos que lo que edite la página y, como
 *    en la sincronización gana la última edición, los pisarían.
 */
import type { BrowserContext, Page } from '@playwright/test';

/** Fecha local `AAAA-MM-DD`. */
export const isoDate = (at: Date): string =>
  `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;

/** Fija la hora de todas las páginas del contexto, que sigue avanzando desde ahí. Llámalo antes de abrir la primera. */
export async function installClock(context: BrowserContext, at: Date): Promise<void> {
  await context.clock.install({ time: at });
}

/**
 * Falla si la página no ve la fecha simulada. Se comprueban `Date` y `Temporal` porque la app prefiere `Temporal` cuando el
 * navegador lo tiene (`getLocalIsoDate`): si Playwright solo simulase `Date`, la prueba correría con la fecha real.
 */
export async function assertPageDate(page: Page, at: Date): Promise<void> {
  const seen = await page.evaluate(() => {
    const now = new Date();
    const { Temporal } = globalThis as { Temporal?: { Now: { plainDateISO(): { toString(): string } } } };
    return {
      date: [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-'),
      temporal: Temporal?.Now.plainDateISO().toString() ?? null,
    };
  });
  const expected = isoDate(at);
  if (seen.date !== expected || (seen.temporal !== null && seen.temporal !== expected)) {
    throw new Error(`La página no ve la fecha simulada ${expected}: Date=${seen.date}, Temporal=${seen.temporal ?? 'no existe'}`);
  }
}

/**
 * Vuelve a la pestaña en otro momento, como tras suspender el equipo: la hora salta sin que corra ningún temporizador y el
 * navegador avisa de que la página se ve otra vez. Para que los temporizadores sí corran, usa `page.clock.fastForward`.
 */
export async function comeBackAt(page: Page, at: Date): Promise<void> {
  await page.clock.setSystemTime(at);
  await assertPageDate(page, at);
  await page.evaluate(() => {
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
  });
}
