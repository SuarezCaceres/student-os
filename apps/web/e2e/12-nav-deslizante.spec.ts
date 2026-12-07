import { expect, test, type Page } from '@playwright/test';
import {
  bootDevice,
  evidence,
  gotoApp,
  newContext,
  openProfileMenu,
  openTab,
  relevantConsoleErrors,
  sessionFor,
  userKey,
  waitSynced,
  type Device,
  type TestSession,
} from './support/harness';

/**
 * Escenario 12 - Navegación liquid glass deslizante con tarjeta de módulo (spec 019).
 * Píldora activa que se desliza en las dos barras (C1, C4, C11), corte a 1024 px (C2), barra inferior con iconos y la
 * activa con su nombre por tramos de ancho (C3, C5), panel con la tarjeta en escritorio (C6 a C9) y respaldos (C12).
 * C10 y C13 se cubren en pruebas unitarias (Navbar, DesktopNavTabs y glassTokens).
 */
test.describe.configure({ mode: 'serial' });

const MIN_TOUCH = 44;
const TOP = 'nav[aria-label="Navegación principal"]';
const BOTTOM = 'nav[aria-label="Navegación móvil"]';

const panel = (page: Page) => page.locator('[data-nav-panel]');
const topTab = (page: Page, id: string) => page.locator(`${TOP} [data-nav-tab="${id}"]`);

type Slide = { start: number; end: number; xs: number[] };

/**
 * Pulsa la pestaña `id` dentro de la barra `nav` y muestrea en cada fotograma, durante ~700 ms, la posición del
 * indicador activo. Devuelve el origen, el destino (la pestaña pulsada ya asentada) y las posiciones intermedias.
 */
async function slideTo(page: Page, nav: string, id: string): Promise<Slide> {
  return page.evaluate(
    async ({ nav, id }) => {
      const indicator = () => document.querySelector(`${nav} [data-nav-indicator]`)!.getBoundingClientRect().left;
      const target = document.querySelector<HTMLElement>(`${nav} [data-nav-tab="${id}"]`)!;
      const start = indicator();
      target.click();
      const xs: number[] = [];
      const t0 = performance.now();
      while (performance.now() - t0 < 700) {
        await new Promise((r) => requestAnimationFrame(r));
        xs.push(indicator());
      }
      return { start, end: target.getBoundingClientRect().left, xs };
    },
    { nav, id },
  );
}

const intermediates = ({ start, end, xs }: Slide) => {
  const [lo, hi] = [Math.min(start, end), Math.max(start, end)];
  return xs.filter((x) => x > lo + 2 && x < hi - 2);
};

test.describe('12. navegacion deslizante con tarjeta de modulo', () => {
  let session: TestSession;
  let mobile: Device;
  let desktop: Device;

  test.beforeAll(async ({ browser }) => {
    session = await sessionFor(userKey('s12'));
    desktop = await bootDevice(browser, session, { kind: 'desktop' });
    mobile = await bootDevice(browser, session, { kind: 'mobile' });
  });

  test.afterAll(async () => {
    await mobile?.context.close();
    await desktop?.context.close();
  });

  test('12a. C1: en escritorio la píldora activa pasa por posiciones intermedias y termina en la pestaña pulsada', async () => {
    const { page } = desktop;
    await openTab(page, 'Resumen');
    await page.waitForTimeout(400);
    const slide = await slideTo(page, TOP, 'learning');
    expect(slide.end, 'el destino está a la derecha del origen').toBeGreaterThan(slide.start + 100);
    expect(intermediates(slide).length, 'posiciones intermedias').toBeGreaterThan(0);
    expect(Math.abs(slide.xs.at(-1)! - slide.end), 'asentada sobre la pestaña nueva').toBeLessThanOrEqual(1);
    await expect(topTab(page, 'learning')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator(`${TOP} [data-nav-indicator]`)).toHaveCount(1);
  });

  test('12a2. casos límite: clics rápidos seguidos y cambio de pestaña desde el logo', async () => {
    const { page } = desktop;
    const settledOn = (id: string) =>
      page.evaluate(
        ({ nav, id }) => {
          const ind = document.querySelector(`${nav} [data-nav-indicator]`)!.getBoundingClientRect().left;
          const tab = document.querySelector(`${nav} [data-nav-tab="${id}"]`)!.getBoundingClientRect().left;
          return Math.abs(ind - tab);
        },
        { nav: TOP, id },
      );

    // Tres clics sin esperar a que termine la animación: la píldora acaba en la última pulsada.
    await openTab(page, 'Resumen');
    await page.waitForTimeout(400);
    for (const id of ['kanban', 'gym', 'calendar']) await topTab(page, id).click();
    await expect(topTab(page, 'calendar')).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => settledOn('calendar'), { message: 'asentada en la última pulsada' }).toBeLessThanOrEqual(1);
    await expect(page.locator(`${TOP} [data-nav-indicator]`)).toHaveCount(1);

    // El logo lleva a Resumen desde fuera de las pestañas: la píldora también se muda allí.
    await page.getByTitle('Ir al resumen de hoy').click();
    await expect(topTab(page, 'overview')).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => settledOn('overview'), { message: 'asentada en Resumen tras el logo' }).toBeLessThanOrEqual(1);
  });

  test('12b. C2: la barra inferior existe hasta 1023 px y las pestañas superiores desde 1024 px', async () => {
    const { page } = desktop;
    for (const [width, bottom] of [[390, true], [768, true], [1023, true], [1024, false], [1440, false]] as const) {
      await page.setViewportSize({ width, height: 900 });
      if (bottom) {
        await expect(page.locator(BOTTOM), `barra inferior a ${width}px`).toBeVisible();
        await expect(page.locator(TOP), `sin pestañas arriba a ${width}px`).toBeHidden();
      } else {
        await expect(page.locator(BOTTOM), `sin barra inferior a ${width}px`).toBeHidden();
        await expect(page.locator(TOP), `pestañas arriba a ${width}px`).toBeVisible();
      }
    }
    await page.setViewportSize({ width: 1440, height: 960 });
  });

  test('12c. C3 y C4: en móvil las inactivas son iconos y la activa se desliza y se expande con su nombre', async () => {
    const { page } = mobile;
    await openTab(page, 'Resumen');
    await page.waitForTimeout(400);
    const nav = page.locator(BOTTOM);
    const current = nav.locator('[aria-current="page"]');
    await expect(current).toHaveAccessibleName('Resumen');
    await expect(current.locator('[data-nav-label="full"]')).toBeHidden();
    await expect(current.locator('[data-nav-label="short"]')).toHaveText('Resumen');
    for (const name of ['Quehaceres', 'Kanban', 'Universidad', 'Gym', 'Horario', 'Aprendizaje']) {
      expect(await nav.getByRole('button', { name, exact: true }).locator('[data-nav-label]').count(), `${name} sin texto`).toBe(0);
    }

    const slide = await slideTo(page, BOTTOM, 'calendar');
    expect(intermediates(slide).length, 'posiciones intermedias').toBeGreaterThan(0);
    expect(Math.abs(slide.xs.at(-1)! - slide.end)).toBeLessThanOrEqual(1);
    await expect(current).toHaveAccessibleName('Horario');
    await expect(current.locator('[data-nav-label="short"]')).toHaveText('Horario');
    await expect(nav.getByRole('button', { name: 'Resumen', exact: true }).locator('[data-nav-label]')).toHaveCount(0);
    await evidence(page, '12-movil-390-horario');
  });

  test('12d. C5: de 320 a 1023 px, con cada pestaña activa, sin desbordes, botones de 44 px y etiqueta sin recortes', async () => {
    const { page } = desktop;
    const names = ['Resumen', 'Quehaceres', 'Kanban', 'Universidad', 'Gym', 'Horario', 'Aprendizaje'];
    for (const width of [320, 360, 389, 390, 419, 420, 768, 1023]) {
      await page.setViewportSize({ width, height: 800 });
      for (const name of names) {
        await page.locator(BOTTOM).getByRole('button', { name: new RegExp(`^${name}`) }).click();
        await page.waitForTimeout(450);
        const r = await page.evaluate((nav) => {
          const bar = document.querySelector(`${nav} .glass`)!.getBoundingClientRect();
          const buttons = Array.from(document.querySelectorAll<HTMLElement>(`${nav} button`)).map((b) => b.getBoundingClientRect());
          const labels = Array.from(document.querySelectorAll<HTMLElement>(`${nav} [data-nav-label]`))
            .filter((el) => getComputedStyle(el).display !== 'none')
            .map((el) => ({ kind: el.dataset.navLabel, clipped: el.scrollWidth > el.clientWidth || el.parentElement!.scrollWidth > el.parentElement!.clientWidth + 0.5 }));
          return {
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            // Elementos que se salen por la derecha, para que el fallo diga cuál desborda.
            culprits: Array.from(document.querySelectorAll('body *'))
              .filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5)
              .slice(0, 6)
              .map((e) => `${e.tagName}.${String(e.className).slice(0, 80)}`),
            bar: { left: bar.left, right: bar.right },
            small: buttons.filter((b) => b.width < 43.5 || b.height < 43.5).length,
            outside: buttons.filter((b) => b.left < bar.left - 0.5 || b.right > bar.right + 0.5).length,
            labels,
          };
        }, BOTTOM);
        const at = `${name} activa a ${width}px`;
        expect(r.overflow, `desplazamiento horizontal, ${at}: ${r.culprits.join(' | ')}`).toBeLessThanOrEqual(0);
        expect(r.bar.left, at).toBeGreaterThanOrEqual(0);
        expect(r.bar.right, at).toBeLessThanOrEqual(width);
        expect(r.small, `botones menores de ${MIN_TOUCH} px, ${at}`).toBe(0);
        expect(r.outside, `botones fuera de la barra, ${at}`).toBe(0);
        const kind = width < 390 ? null : width < 420 ? 'short' : 'full';
        expect(r.labels, `etiqueta de la activa, ${at}`).toEqual(kind ? [{ kind, clipped: false }] : []);
      }
      if ([320, 390, 420, 768].includes(width)) await evidence(page, `12-ancho-${width}`);
    }
    await page.setViewportSize({ width: 1440, height: 960 });
    await openTab(page, 'Resumen');
  });

  test('12e. C6: el panel con la tarjeta aparece tras 250 ms de hover, no antes, con su contenido', async () => {
    const { page } = desktop;
    await page.mouse.move(10, 500);
    await topTab(page, 'kanban').hover();
    await page.waitForTimeout(100);
    await expect(panel(page), 'una pasada corta no abre el panel').toHaveCount(0);
    await expect(panel(page)).toBeVisible({ timeout: 1000 });
    await expect(panel(page).locator('[data-nav-card="kanban"]')).toBeVisible();
    await expect(panel(page)).toContainText('Kanban');
    await expect(panel(page)).toContainText('Organiza tus tareas en columnas, con prioridad, subtareas y personas asignadas.');
    await expect(panel(page).locator('button', { hasText: 'Ir a Kanban' })).toBeVisible();
    await expect(panel(page).locator('[data-nav-card-tile]')).toBeVisible();
    // El panel cabe en la pantalla y, una vez asentado (entra bajando 6 px), queda bajo la barra.
    const bar = (await page.locator('header .glass').first().boundingBox())!;
    await expect
      .poll(async () => (await panel(page).boundingBox())!.y, { message: 'el panel asentado queda bajo la barra' })
      .toBeGreaterThanOrEqual(bar.y + bar.height - 1);
    const p = (await panel(page).boundingBox())!;
    expect(p.x).toBeGreaterThanOrEqual(0);
    expect(p.x + p.width).toBeLessThanOrEqual(1440);
    await page.waitForTimeout(400);
    await evidence(page, '12-escritorio-panel-kanban');
  });

  test('12f. C7: moverse a otra pestaña cambia la tarjeta sin cerrar; salir, Escape e «Ir a…» lo cierran', async () => {
    const { page } = desktop;
    await expect(panel(page)).toBeVisible();
    const before = (await panel(page).boundingBox())!.x;
    await topTab(page, 'learning').hover();
    await expect(panel(page).locator('[data-nav-card="learning"]')).toBeVisible();
    await expect(panel(page)).toHaveCount(1);
    await page.waitForTimeout(600);
    const after = (await panel(page).boundingBox())!;
    expect(after.x, 'el panel se desplaza hacia la pestaña').toBeGreaterThan(before);
    expect(after.x + after.width, 'sin salirse por la derecha').toBeLessThanOrEqual(1440);

    // Cruzar al panel no lo cierra; salir de la barra y del panel, sí.
    await panel(page).hover();
    await page.waitForTimeout(400);
    await expect(panel(page)).toBeVisible();
    await page.mouse.move(700, 700);
    await expect(panel(page)).toHaveCount(0);

    await topTab(page, 'gym').hover();
    await expect(panel(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel(page)).toHaveCount(0);

    await page.mouse.move(700, 700);
    await topTab(page, 'kanban').hover();
    await expect(panel(page)).toBeVisible();
    await panel(page).locator('button', { hasText: 'Ir a Kanban' }).click();
    await expect(topTab(page, 'kanban')).toHaveAttribute('aria-selected', 'true');
    await expect(panel(page)).toHaveCount(0);
    await page.mouse.move(700, 700);
  });

  test('12g. C8: con teclado la frase describe la pestaña, el panel no roba el foco y Escape lo cierra', async () => {
    const { page } = desktop;
    await openTab(page, 'Resumen');
    await page.mouse.move(700, 700);
    await page.getByTitle('Ir al resumen de hoy').focus();
    await page.keyboard.press('Tab');
    const focused = page.locator(':focus');
    await expect(focused).toHaveAttribute('data-nav-tab', 'overview');
    await expect(focused).toHaveAccessibleDescription('Tu día en una pantalla: racha, entrenamiento, hábitos y entregas próximas.');
    await expect(panel(page)).toBeVisible();
    await expect(panel(page)).toHaveAttribute('aria-hidden', 'true');

    await page.keyboard.press('Tab');
    await expect(focused).toHaveAttribute('data-nav-tab', 'chores');
    await expect(panel(page).locator('[data-nav-card="chores"]')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(panel(page)).toHaveCount(0);
    await expect(focused).toHaveAttribute('data-nav-tab', 'chores');
    await page.locator('body').click({ position: { x: 5, y: 700 } });
  });

  test('12h. C9: en una pantalla táctil ancha y en móvil tocar una pestaña navega sin abrir el panel', async ({ browser }) => {
    const context = await newContext(browser, { session, viewport: { width: 1280, height: 800 }, isMobile: true });
    try {
      const page = await context.newPage();
      await gotoApp(page);
      await page.locator(TOP).waitFor({ state: 'visible', timeout: 30_000 });
      await waitSynced(page, 40_000);
      await topTab(page, 'kanban').tap();
      await expect(topTab(page, 'kanban')).toHaveAttribute('aria-selected', 'true');
      await page.waitForTimeout(500);
      await expect(panel(page)).toHaveCount(0);
    } finally {
      await context.close();
    }

    await mobile.page.locator(BOTTOM).getByRole('button', { name: 'Kanban', exact: true }).tap();
    await mobile.page.waitForTimeout(500);
    await expect(panel(mobile.page)).toHaveCount(0);
  });

  test('12i. C11: con movimiento reducido la píldora salta sin posiciones intermedias en las dos barras', async () => {
    for (const { page, nav, from, to } of [
      { page: desktop.page, nav: TOP, from: 'Resumen' as const, to: 'learning' },
      { page: mobile.page, nav: BOTTOM, from: 'Resumen' as const, to: 'calendar' },
    ]) {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openTab(page, from);
      await page.waitForTimeout(400);
      const slide = await slideTo(page, nav, to);
      expect(intermediates(slide), `sin posiciones intermedias en ${nav}`).toEqual([]);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
    }

    // El panel aparece en su sitio (sin bajar desde arriba).
    const page = desktop.page;
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.mouse.move(700, 700);
    await topTab(page, 'kanban').hover();
    await expect(panel(page)).toBeVisible();
    // Se mide respecto al borde inferior de la barra: si la página aún se está recolocando tras cambiar de pestaña,
    // la barra y el panel se mueven juntos, y lo que importa es que el panel no baje respecto a la barra.
    const offsets = await page.evaluate(async () => {
      const out: number[] = [];
      for (let i = 0; i < 15; i++) {
        const bar = document.querySelector('header .glass')!.getBoundingClientRect().bottom;
        out.push(Math.round(document.querySelector('[data-nav-panel]')!.getBoundingClientRect().top - bar));
        await new Promise((r) => requestAnimationFrame(r));
      }
      return out;
    });
    expect(new Set(offsets).size, `el panel no se desplaza respecto a la barra: ${offsets.join(', ')}`).toBe(1);
    await page.mouse.move(700, 700);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  });

  test('12j. C12: con menos transparencia la píldora activa y el panel son opacos y sin desenfoque', async () => {
    const { page, context } = desktop;
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
    const alpha = (bg: string) => {
      const m = bg.match(/[\d.]+/g) ?? [];
      return m.length > 3 ? Number(m[3]) : 1;
    };
    expect(alpha(await page.locator(`${TOP} [data-nav-indicator]`).evaluate((el) => getComputedStyle(el).backgroundColor))).toBe(1);
    await topTab(page, 'gym').hover();
    await expect(panel(page)).toBeVisible();
    const glass = panel(page).locator('.glass');
    expect(await glass.evaluate((el) => getComputedStyle(el).backdropFilter)).toBe('none');
    expect(alpha(await glass.evaluate((el) => getComputedStyle(el).backgroundColor))).toBe(1);
    await page.mouse.move(700, 700);
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'no-preference' }] });
    await cdp.detach();
  });

  test('12k. evidencias en claro (escritorio con panel y móvil) y sin errores de consola', async () => {
    const { page } = desktop;
    const menu = await openProfileMenu(page);
    await menu.getByRole('button', { name: 'Cambiar a modo claro' }).click();
    await page.keyboard.press('Escape');
    await page.mouse.move(700, 700);
    await topTab(page, 'calendar').hover();
    await expect(panel(page)).toBeVisible();
    await page.waitForTimeout(400);
    await evidence(page, '12-escritorio-panel-claro');
    await page.mouse.move(700, 700);
    await page.setViewportSize({ width: 768, height: 900 });
    await evidence(page, '12-tablet-768-claro');
    await page.setViewportSize({ width: 1440, height: 960 });
    const again = await openProfileMenu(page);
    await again.getByRole('button', { name: 'Cambiar a modo oscuro' }).click();
    await page.keyboard.press('Escape');

    expect(relevantConsoleErrors(desktop.tap)).toEqual([]);
    expect(relevantConsoleErrors(mobile.tap)).toEqual([]);
  });
});
