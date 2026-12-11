import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { API, REPO_ROOT, WEB, newContext, openTab, sessionFor, userKey, waitSynced, type TabName } from './support/harness';

/**
 * Escenario 16 - Accesibilidad automática con axe (spec 023, C10). Recorre la landing y las 7 pantallas principales de
 * la app, en oscuro y en claro, con datos de ejemplo sembrados por la API de sync (los mismos ficticios que usan las
 * capturas de la landing). Falla con cualquier infracción «serious» o «critical» y la lista con su selector.
 * Las infracciones se corrigen en el componente: ninguna regla se desactiva para que pase.
 */
test.describe.configure({ mode: 'serial' });

const TABS: TabName[] = ['Resumen', 'Kanban', 'Universidad', 'Gym', 'Horario', 'Quehaceres', 'Aprendizaje'];
const GRAVES = new Set(['serious', 'critical']);

/**
 * Analiza la página y devuelve las infracciones graves en un formato legible para el mensaje del fallo. El detalle
 * completo (todas las ocurrencias, con su HTML) se adjunta al informe de Playwright como `axe-<nombre>.json`.
 */
async function infraccionesGraves(page: Page, nombre: string): Promise<string[]> {
  // Se esperan las animaciones de entrada para que axe mida los colores finales, no los de un fundido a medias.
  await page.waitForTimeout(800);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const graves = violations.filter((v) => GRAVES.has(v.impact ?? ''));
  if (graves.length) {
    const detalle = graves.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map((n) => ({ target: n.target.join(' '), html: n.html, resumen: n.failureSummary })) }));
    await test.info().attach(`axe-${nombre}.json`, { body: JSON.stringify(detalle, null, 2), contentType: 'application/json' });
  }
  return graves.flatMap((v) => v.nodes.slice(0, 5).map((n) => `[${v.impact}] ${v.id}: ${n.target.join(' ')} — ${v.help}`));
}

async function sembrar(theme: 'dark' | 'light', name: string) {
  const session = await sessionFor(userKey(name));
  const { buildSeed } = await import(pathToFileURL(join(REPO_ROOT, 'scripts', 'landing-seed.mjs')).href);
  const res = await fetch(`${API}/sync/push`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${session.accessToken}` },
    body: JSON.stringify({ changes: buildSeed(theme) }),
  });
  expect(res.ok, `siembra ${res.status}`).toBe(true);
  return session;
}

test.describe('16. accesibilidad automática (axe)', () => {
  test('16a. la landing no tiene infracciones serias ni críticas, arriba y con todas las secciones a la vista', async ({ browser }) => {
    const context = await newContext(browser);
    const page = await context.newPage();
    await page.goto(WEB, { waitUntil: 'networkidle' });
    // Las secciones aparecen al bajar: se recorren para que axe las vea ya visibles.
    for (const id of ['conoce-la-app', 'problema', 'para-que-sirve', 'para-quienes', 'manifiesto', 'pie']) {
      await page.locator(`#${id}`).scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
    }
    expect(await infraccionesGraves(page, 'landing')).toEqual([]);
    await context.close();
  });

  for (const theme of ['dark', 'light'] as const) {
    test(`16b. las 7 pantallas de la app en ${theme === 'dark' ? 'oscuro' : 'claro'} no tienen infracciones serias ni críticas`, async ({ browser }) => {
      const session = await sembrar(theme, `s16-${theme}`);
      const context = await newContext(browser, { session, colorScheme: theme });
      const page = await context.newPage();
      await page.goto(WEB, { waitUntil: 'domcontentloaded' });
      await page.getByRole('navigation', { name: 'Navegación principal' }).waitFor({ state: 'visible', timeout: 30_000 });
      await waitSynced(page, 40_000);
      if (theme === 'light') {
        await page.getByRole('button', { name: 'Menú de perfil' }).click();
        await page.getByRole('button', { name: 'Cambiar a modo claro' }).click();
        await page.keyboard.press('Escape');
      }

      const porPantalla: Record<string, string[]> = {};
      for (const tab of TABS) {
        await openTab(page, tab);
        const encontradas = await infraccionesGraves(page, `${theme}-${tab}`);
        if (encontradas.length) porPantalla[tab] = encontradas;
      }
      expect(porPantalla).toEqual({});
      await context.close();
    });
  }
});
