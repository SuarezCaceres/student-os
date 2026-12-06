import { expect, test, type Page } from '@playwright/test';
import {
  bootDevice,
  evidence,
  openProfileMenu,
  openTab,
  relevantConsoleErrors,
  sessionFor,
  userKey,
  type Device,
  type TestSession,
} from './support/harness';

/**
 * Escenario 8 - Navegacion «liquid glass» (spec 013): barra superior y barra inferior flotantes, menu de perfil,
 * margenes que no tapan contenido, respaldos opacos y sin movimiento. Cubre C1, C2, C4, C5, C7, C8, C10 y C11.
 * Spec 015: 7 pestañas con gym (la nueva «Quehaceres» es la segunda); se comprueba el recuento, el orden, los 44 px y los anchos (C1 y C13).
 * Ojo: con quehaceres pendientes la app abre sola «Quehaceres» al cargar (spec 015, C12), asi que los tests que parten de «Resumen» lo eligen antes.
 */
test.describe.configure({ mode: 'serial' });

const MIN_TOUCH = 44;

const topPill = (page: Page) => page.locator('header .glass').first();
const bottomNav = (page: Page) => page.getByRole('navigation', { name: 'Navegación móvil' });
const bottomPill = (page: Page) => bottomNav(page).locator('.glass').first();

async function boxOf(locator: ReturnType<Page['locator']>) {
  const b = await locator.boundingBox();
  if (!b) throw new Error('El elemento no tiene caja (no esta visible)');
  return b;
}

test.describe('8. navegacion liquid glass', () => {
  let session: TestSession;
  let mobile: Device;
  let desktop: Device;

  test.beforeAll(async ({ browser }) => {
    session = await sessionFor(userKey('s8'));
    mobile = await bootDevice(browser, session, { kind: 'mobile' });
    desktop = await bootDevice(browser, session, { kind: 'desktop' });
  });

  test.afterAll(async () => {
    await mobile?.context.close();
    await desktop?.context.close();
  });

  test('8a. C1: en movil la barra superior es una pildora flotante con marca y el botón «+» de agregar, sin acciones sueltas', async () => {
    const { page } = mobile;
    const vw = page.viewportSize()!.width;
    const pill = await boxOf(topPill(page));
    expect(pill.x, 'separada del borde izquierdo').toBeGreaterThanOrEqual(8);
    expect(pill.x + pill.width, 'separada del borde derecho').toBeLessThanOrEqual(vw - 8);
    expect(pill.y, 'separada del borde superior').toBeGreaterThanOrEqual(8);

    await expect(topPill(page).getByAltText('Logo de StudentOS')).toBeVisible();
    await expect(topPill(page).getByRole('button', { name: 'Agregar rápido' })).toBeVisible();
    // En móvil el botón muestra solo el «+» (el texto «Agregar» aparece desde 640 px); su nombre accesible sigue siendo «Agregar rápido».
    await expect(topPill(page).getByText('Agregar', { exact: true })).toBeHidden();
    for (const name of [/Cambiar a modo/, 'Restaurar datos de ejemplo', 'Cerrar sesión']) {
      await expect(page.getByRole('button', { name })).toHaveCount(0);
    }
    await evidence(page, '08-movil-oscuro');
  });

  test('8b. C2 y C4: la barra inferior flota, marca la pestaña activa y mide al menos 44 px; no hay barra de escritorio', async () => {
    const { page } = mobile;
    const { width: vw, height: vh } = page.viewportSize()!;
    const pill = await boxOf(bottomPill(page));
    expect(pill.x).toBeGreaterThanOrEqual(8);
    expect(pill.x + pill.width).toBeLessThanOrEqual(vw - 8);
    expect(vh - (pill.y + pill.height), 'separada del borde inferior').toBeGreaterThanOrEqual(8);
    await expect(page.getByRole('navigation', { name: 'Navegación principal' })).toBeHidden();

    // La pestaña inicial puede ser «Quehaceres» (spec 015): se elige «Resumen» a mano antes de comprobar la activa.
    await openTab(page, 'Resumen');
    const buttons = bottomNav(page).getByRole('button');
    expect(await buttons.count()).toBe(7);
    for (let i = 0; i < 7; i++) {
      const b = await boxOf(buttons.nth(i));
      expect(b.width, `ancho del boton ${i}`).toBeGreaterThanOrEqual(MIN_TOUCH);
      expect(b.height, `alto del boton ${i}`).toBeGreaterThanOrEqual(MIN_TOUCH);
    }

    await expect(bottomNav(page).locator('[aria-current="page"]')).toHaveCount(1);
    await expect(bottomNav(page).locator('[aria-current="page"]')).toHaveText('Resumen');
    await bottomNav(page).getByRole('button', { name: 'Kanban' }).click();
    await expect(bottomNav(page).locator('[aria-current="page"]')).toHaveText('Kanban');
    await bottomNav(page).getByRole('button', { name: 'Resumen' }).click();
  });

  test('8b2. spec 015, C1: «Quehaceres» es la segunda pestaña en las dos barras y lleva aria-current al abrirla', async () => {
    const { page } = mobile;
    await openTab(page, 'Resumen');
    const buttons = bottomNav(page).getByRole('button');
    await expect(buttons.nth(0)).toHaveAccessibleName('Resumen');
    await expect(buttons.nth(1)).toHaveAccessibleName('Quehaceres');
    await expect(buttons.nth(2)).toHaveAccessibleName('Kanban');
    await buttons.nth(1).click();
    await expect(bottomNav(page).locator('[aria-current="page"]')).toHaveCount(1);
    await expect(bottomNav(page).locator('[aria-current="page"]')).toHaveAccessibleName('Quehaceres');
    await openTab(page, 'Resumen');

    const tabs = desktop.page.getByRole('tablist', { name: 'Vistas principales' }).getByRole('tab');
    expect(await tabs.count()).toBe(7);
    await expect(tabs.nth(0)).toHaveText('Resumen');
    await expect(tabs.nth(1)).toHaveText('Quehaceres');
    await expect(tabs.nth(2)).toHaveText('Kanban');
    await tabs.nth(1).click();
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
    await openTab(desktop.page, 'Resumen');
  });

  test('8c. C7: el primer contenido no queda bajo la barra superior y el ultimo queda sobre la barra inferior', async () => {
    const { page } = mobile;
    await page.evaluate(() => window.scrollTo(0, 0));
    const top = await boxOf(topPill(page));
    const main = await boxOf(page.locator('main'));
    expect(main.y, 'main empieza por debajo de la pildora').toBeGreaterThanOrEqual(top.y + top.height);

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(200);
    const nav = await boxOf(bottomPill(page));
    const last = await boxOf(page.locator('footer > div').last());
    expect(last.y + last.height, 'el pie termina por encima de la barra').toBeLessThanOrEqual(nav.y);
    await evidence(page, '08-movil-final-de-pagina');
    await page.evaluate(() => window.scrollTo(0, 0));
  });

  test('8d. C5: el avatar abre el menu de perfil; Escape y pulsar fuera lo cierran y el foco vuelve al avatar', async () => {
    const { page } = mobile;
    const menu = await openProfileMenu(page);
    for (const name of [/^Semana \d+/, /Cambiar a modo/, 'Restaurar datos de ejemplo', 'Portal de StudentOS', 'Cerrar sesión']) {
      await expect(menu.getByRole('button', { name })).toBeVisible();
    }
    await expect(menu).toContainText('@');
    const m = await boxOf(menu);
    const vw = page.viewportSize()!.width;
    expect(m.x).toBeGreaterThanOrEqual(0);
    expect(m.x + m.width).toBeLessThanOrEqual(vw);
    await evidence(page, '08-movil-menu-perfil');

    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(page.getByRole('button', { name: 'Menú de perfil' })).toBeFocused();

    await openProfileMenu(page);
    await page.mouse.click(10, 400);
    await expect(menu).toBeHidden();
  });

  test('8e. C5: el tema se cambia desde el menu y la interfaz sigue legible en claro', async () => {
    const { page } = mobile;
    const menu = await openProfileMenu(page);
    await menu.getByRole('button', { name: 'Cambiar a modo claro' }).click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);
    await evidence(page, '08-movil-claro');
    await menu.getByRole('button', { name: 'Cambiar a modo oscuro' }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.keyboard.press('Escape');
  });

  test('8f. C4 y C5: en escritorio la pildora superior lleva las pestañas, no hay barra inferior y el menu funciona', async () => {
    const { page } = desktop;
    const vw = page.viewportSize()!.width;
    const pill = await boxOf(topPill(page));
    expect(pill.x).toBeGreaterThanOrEqual(8);
    expect(pill.x + pill.width).toBeLessThanOrEqual(vw - 8);

    const tabs = page.getByRole('navigation', { name: 'Navegación principal' });
    await expect(tabs).toBeVisible();
    const t = await boxOf(tabs);
    expect(t.x).toBeGreaterThanOrEqual(pill.x);
    expect(t.x + t.width).toBeLessThanOrEqual(pill.x + pill.width);
    await expect(bottomNav(page)).toBeHidden();

    const menu = await openProfileMenu(page);
    await expect(menu.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible();
    await evidence(page, '08-escritorio-menu-perfil');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Menú de perfil' })).toBeFocused();
  });

  test('8g. C11 y spec 015 C13: con las 7 pestañas, sin desplazamiento horizontal ni controles recortados ni menores de 44 px de 320 a 1536 px', async () => {
    const { page } = desktop;
    await openTab(page, 'Resumen');
    // 1280 y 1536 son los cortes de la barra superior (etiquetas inactivas hasta 1280 px; a 1536 px aparece ademas el indicador de semana).
    for (const width of [320, 349, 350, 360, 390, 419, 420, 768, 1024, 1279, 1280, 1440, 1536]) {
      await page.setViewportSize({ width, height: 800 });
      await page.waitForTimeout(150);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `desplazamiento horizontal a ${width}px`).toBeLessThanOrEqual(0);

      const pill = await boxOf(topPill(page));
      expect(pill.x, `pildora superior a ${width}px`).toBeGreaterThanOrEqual(0);
      expect(pill.x + pill.width).toBeLessThanOrEqual(width);
      for (const control of [topPill(page).getByRole('button', { name: 'Agregar rápido' }), topPill(page).getByRole('button', { name: 'Menú de perfil' })]) {
        const b = await boxOf(control);
        expect(b.x, `control recortado a ${width}px`).toBeGreaterThanOrEqual(pill.x);
        expect(b.x + b.width).toBeLessThanOrEqual(pill.x + pill.width + 0.5);
      }

      if (width >= 768) {
        // El control segmentado puede esconder pestañas con scroll interno: se comprueba cada una, no solo el contenedor.
        const tablist = page.getByRole('tablist', { name: 'Vistas principales' });
        const clipped = await tablist.evaluate((el) => el.scrollWidth - el.clientWidth);
        expect(clipped, `pestañas recortadas dentro del control a ${width}px`).toBeLessThanOrEqual(0);
        const tabs = tablist.getByRole('tab');
        expect(await tabs.count(), `pestañas a ${width}px`).toBe(7);
        for (let i = 0; i < (await tabs.count()); i++) {
          const b = await boxOf(tabs.nth(i));
          expect(b.x, `pestaña ${i} a ${width}px`).toBeGreaterThanOrEqual(pill.x);
          expect(b.x + b.width, `pestaña ${i} a ${width}px`).toBeLessThanOrEqual(pill.x + pill.width);
          expect(b.width, `ancho de la pestaña ${i} a ${width}px`).toBeGreaterThanOrEqual(MIN_TOUCH);
          expect(b.height, `alto de la pestaña ${i} a ${width}px`).toBeGreaterThanOrEqual(MIN_TOUCH);
        }
        // La pestaña activa siempre muestra su etiqueta; desde 1280 px la muestran todas (sin recortar).
        const labelWidths = await tablist.evaluate((el) =>
          Array.from(el.querySelectorAll<HTMLElement>('[role="tab"]')).map((tab) => {
            const label = tab.querySelectorAll<HTMLElement>(':scope > span')[1];
            return { selected: tab.getAttribute('aria-selected') === 'true', width: label?.getBoundingClientRect().width ?? 0, clipped: label ? label.scrollWidth > label.clientWidth : false };
          }),
        );
        for (const [i, l] of labelWidths.entries()) {
          if (l.selected || width >= 1280) expect(l.width, `etiqueta de la pestaña ${i} a ${width}px`).toBeGreaterThan(8);
          // Las colapsadas (solo para lectores de pantalla, 1 px) se saltan: su texto desborda a proposito.
          if (l.width > 8) expect(l.clipped, `etiqueta recortada ${i} a ${width}px`).toBe(false);
        }
      } else {
        const bar = await boxOf(bottomPill(page));
        expect(bar.x, `barra inferior a ${width}px`).toBeGreaterThanOrEqual(0);
        expect(bar.x + bar.width).toBeLessThanOrEqual(width);
        const buttons = bottomNav(page).getByRole('button');
        expect(await buttons.count(), `botones de la barra inferior a ${width}px`).toBe(7);
        for (let i = 0; i < (await buttons.count()); i++) {
          const b = await boxOf(buttons.nth(i));
          expect(b.width, `boton ${i} a ${width}px`).toBeGreaterThanOrEqual(MIN_TOUCH);
          expect(b.height, `alto del boton ${i} a ${width}px`).toBeGreaterThanOrEqual(MIN_TOUCH);
          expect(b.x).toBeGreaterThanOrEqual(bar.x);
          expect(b.x + b.width).toBeLessThanOrEqual(bar.x + bar.width + 0.5);
        }
        // Bajo 420 px la barra es solo iconos (etiquetas solo para lectores de pantalla); desde 420 px se ven las 7.
        const visibleLabels = await bottomNav(page).evaluate(
          (nav) =>
            Array.from(nav.querySelectorAll<HTMLElement>('button span.truncate')).filter((el) => getComputedStyle(el).position !== 'absolute').length,
        );
        expect(visibleLabels, `etiquetas visibles a ${width}px`).toBe(width >= 420 ? 7 : 0);
        // Las etiquetas visibles no se truncan (bajo 420 px pasan a solo iconos).
        const truncated = await bottomNav(page).evaluate((nav) =>
          Array.from(nav.querySelectorAll<HTMLElement>('button span.truncate'))
            .filter((el) => getComputedStyle(el).position !== 'absolute')
            .filter((el) => el.scrollWidth > el.clientWidth)
            .map((el) => el.textContent),
        );
        expect(truncated, `etiquetas truncadas a ${width}px`).toEqual([]);
      }
      await evidence(page, `08-ancho-${width}`);
    }
    await page.setViewportSize({ width: 1440, height: 960 });
  });

  test('8h. C8: con menos transparencia las barras y el menu pasan a fondo opaco sin desenfoque', async () => {
    const { page, context } = desktop;
    const blurOf = () => topPill(page).evaluate((el) => getComputedStyle(el).backdropFilter);
    const alphaOf = () =>
      topPill(page).evaluate((el) => {
        const m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g) ?? [];
        return m.length > 3 ? Number(m[3]) : 1;
      });

    expect(await blurOf(), 'con cristal hay desenfoque').toContain('blur');
    expect(await alphaOf(), 'con cristal el fondo es translucido').toBeLessThan(1);

    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
    expect(await blurOf()).toBe('none');
    expect(await alphaOf()).toBe(1);
    const menu = await openProfileMenu(page);
    expect(await menu.evaluate((el) => getComputedStyle(el).backdropFilter)).toBe('none');
    expect(await menu.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toMatch(/rgba\(.*0\.\d+\)/);
    await evidence(page, '08-sin-transparencia');
    await page.keyboard.press('Escape');
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'no-preference' }] });
    await cdp.detach();
  });

  test('8i. C10: con movimiento reducido la navegacion no anima transform', async () => {
    const { page } = desktop;
    const props = () =>
      page.evaluate(() =>
        Array.from(document.querySelectorAll('.nav-motion')).map((el) => getComputedStyle(el).transitionProperty),
      );
    expect((await props()).some((p) => p.includes('transform')), 'normalmente si anima transform').toBe(true);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    const reduced = await props();
    expect(reduced.length).toBeGreaterThan(0);
    for (const p of reduced) {
      expect(p).not.toContain('transform');
      expect(p).not.toBe('all');
    }
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  });

  test('8j. sin errores de consola en toda la escena', async () => {
    expect(relevantConsoleErrors(mobile.tap)).toEqual([]);
    expect(relevantConsoleErrors(desktop.tap)).toEqual([]);
  });
});
