import { expect, test, type Page } from '@playwright/test';
import { contrastOf, contrastOver } from './support/contrast';
import { PageTap, WEB, evidence, newContext, relevantConsoleErrors } from './support/harness';

/**
 * Escenario 15 - Rediseño de la landing (spec 022): paleta propia siempre oscura con titulares en Georgia, Hero con el
 * teléfono «Un día en la app» (pausable, descrito y quieto con movimiento reducido), secciones y pie que aparecen al
 * bajar, menú móvil, pestañas de perfiles, sin desborde de 320 a 1536 px y con contraste suficiente.
 */
const SECTIONS = ['conoce-la-app', 'problema', 'para-que-sirve', 'para-quienes', 'manifiesto'] as const;
const WIDTHS = [320, 360, 390, 768, 1024, 1280, 1536];

const phone = (page: Page) => page.locator('[data-step]');
const toastText = (page: Page) => page.getByTestId('day-toast').innerText();

async function openLanding(page: Page, hash = ''): Promise<void> {
  await page.goto(`${WEB}/${hash}`, { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

/** Opacidad calculada de una sección (la de su elemento `data-reveal`). */
const opacityOf = (page: Page, id: string) => page.locator(`#${id}`).evaluate((el) => Number(getComputedStyle(el).opacity));

/** Si la parte de arriba de la sección está dentro de la pantalla. */
const isOnScreen = (page: Page, id: string) =>
  page.locator(`#${id}`).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.top < window.innerHeight * 0.5 && r.bottom > 0;
  });

test.describe('15. landing rediseñada (spec 022)', () => {
  test('15a. C1: fondo #0a0b0d y titular en Georgia, también con la app en tema claro', async ({ browser }) => {
    for (const colorScheme of ['dark', 'light'] as const) {
      const context = await newContext(browser, { colorScheme });
      const page = await context.newPage();
      await openLanding(page);
      if (colorScheme === 'light') await page.evaluate(() => document.documentElement.classList.remove('dark'));

      expect(await page.evaluate(() => document.documentElement.classList.contains('landing-theme'))).toBe(true);
      expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), `${colorScheme}: fondo`).toBe('rgb(10, 11, 13)');
      expect(await page.locator('.landing-font').evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(10, 11, 13)');
      expect(await page.getByRole('heading', { level: 1 }).evaluate((el) => getComputedStyle(el).fontFamily), `${colorScheme}: familia`).toMatch(/^Georgia\b/);
      await context.close();
    }
  });

  test('15b. C3, C4 y C5: Hero completo; el teléfono avanza de momento, se describe y se pausa con un botón de 44 px', async ({ browser }) => {
    const context = await newContext(browser);
    const page = await context.newPage();
    const tap = new PageTap(page);
    await openLanding(page);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Menos caos manual. Más tiempo para crecer.');
    await expect(page.getByRole('button', { name: 'Continuar con Google · Es gratis' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ver cómo funciona' })).toHaveAttribute('href', '#conoce-la-app');
    for (const text of ['Gratis', 'Entras con Google', 'Tu calendario se sincroniza solo', 'módulos en una sola app', 'cuenta: la de Google', 'formularios eternos']) {
      await expect(page.locator('#inicio').getByText(text, { exact: true })).toBeVisible();
    }

    // C5: imagen descrita.
    await expect(page.getByRole('img', { name: /Vista animada de StudentOS en un teléfono/ })).toBeVisible();

    // C4: el aviso cambia al pasar del primer momento al segundo.
    await expect(phone(page)).toHaveAttribute('data-step', 'entrega');
    await expect.poll(() => toastText(page)).toContain('Entrega añadida');
    await expect(phone(page)).toHaveAttribute('data-step', 'kanban', { timeout: 6_000 });
    await expect.poll(() => toastText(page)).toContain('Tarea en curso');
    await evidence(page, '15-hero-pc');

    // C5: pausar detiene el bucle; reanudar lo continúa.
    const pause = page.getByRole('button', { name: /Pausar la animación/ });
    const box = await pause.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);
    await pause.click();
    await expect(phone(page)).toHaveAttribute('data-running', 'false');
    const pausedAt = await phone(page).getAttribute('data-step');
    await page.waitForTimeout(4_500);
    await expect(phone(page)).toHaveAttribute('data-step', pausedAt!);
    await page.getByRole('button', { name: /Reanudar la animación/ }).click();
    await expect(phone(page)).toHaveAttribute('data-running', 'true');
    await expect(phone(page)).not.toHaveAttribute('data-step', pausedAt!, { timeout: 6_000 });

    // C5: fuera de pantalla se detiene.
    await page.locator('#manifiesto').scrollIntoViewIfNeeded();
    await expect(phone(page)).toHaveAttribute('data-running', 'false');

    expect(tap.pageErrors).toEqual([]);
    expect(relevantConsoleErrors(tap)).toEqual([]);
    await context.close();
  });

  test('15c. C6: con movimiento reducido nada entra animado, el teléfono queda fijo y la semana se ve ordenada', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', locale: 'es-ES', colorScheme: 'dark' });
    const page = await context.newPage();
    await openLanding(page);

    for (const span of await page.locator('h1 > span').all()) {
      expect(await span.evaluate((el) => getComputedStyle(el).filter)).toBe('none');
    }
    await expect(phone(page)).toHaveAttribute('data-step', 'horario');
    await expect(page.getByRole('button', { name: /Pausar la animación/ })).toHaveCount(0);
    await page.waitForTimeout(4_000);
    await expect(phone(page)).toHaveAttribute('data-step', 'horario');

    // Sin hacer scroll, todas las secciones y el pie ya están visibles y sin animación de entrada.
    for (const id of [...SECTIONS, 'pie']) {
      await expect(page.locator(`#${id}`)).toHaveAttribute('data-reveal', 'static');
      expect(await opacityOf(page, id), `${id}: opacidad`).toBe(1);
    }
    await expect(page.locator('#problema [data-estado]')).toHaveAttribute('data-estado', 'ordenado');
    await context.close();
  });

  test('15d. C7: las secciones y el pie aparecen al llegar, no se vuelven a ocultar y el salto con ancla las deja visibles', async ({ browser }) => {
    const context = await newContext(browser);
    const page = await context.newPage();
    await openLanding(page);

    for (const id of ['para-quienes', 'manifiesto', 'pie']) {
      expect(await opacityOf(page, id), `${id}: antes de llegar`).toBeLessThan(1);
    }
    for (const id of [...SECTIONS, 'pie']) {
      await page.locator(`#${id}`).scrollIntoViewIfNeeded();
      await expect.poll(() => opacityOf(page, id), { message: `${id}: al llegar` }).toBe(1);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(400);
    for (const id of [...SECTIONS, 'pie']) expect(await opacityOf(page, id), `${id}: tras volver arriba`).toBe(1);
    await context.close();

    // Entrar directamente con un ancla.
    const direct = await newContext(browser);
    const page2 = await direct.newPage();
    await openLanding(page2, '#para-quienes');
    await expect.poll(() => isOnScreen(page2, 'para-quienes')).toBe(true);
    await expect.poll(() => opacityOf(page2, 'para-quienes')).toBe(1);
    await direct.close();
  });

  test('15e. C8 y C12: los enlaces de la barra y del pie llevan a su sección; «Subir» vuelve al inicio', async ({ browser }) => {
    const context = await newContext(browser);
    const page = await context.newPage();
    await openLanding(page);

    const header = page.getByRole('navigation', { name: 'Principal' });
    for (const id of SECTIONS) {
      await header.locator(`a[href="#${id}"]`).click();
      await expect.poll(() => isOnScreen(page, id), { message: `barra → #${id}` }).toBe(true);
    }

    const footerNav = page.getByRole('navigation', { name: 'Secciones de la página' });
    await footerNav.scrollIntoViewIfNeeded();
    await expect(page.locator('#pie').getByRole('button', { name: 'Continuar con Google' })).toBeVisible();
    await expect(page.locator('#pie').getByRole('link', { name: 'Política de privacidad' })).toHaveAttribute('href', '/legal/privacidad.html');
    await expect(page.locator('#pie').getByRole('link', { name: 'Términos de uso' })).toHaveAttribute('href', '/legal/terminos.html');
    for (const id of SECTIONS) {
      await footerNav.locator(`a[href="#${id}"]`).click();
      await expect.poll(() => isOnScreen(page, id), { message: `pie → #${id}` }).toBe(true);
      await footerNav.scrollIntoViewIfNeeded();
    }
    await page.locator('#pie').getByRole('button', { name: /Subir/ }).click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await context.close();
  });

  test('15f. C9: en móvil el menú se abre con aria-expanded y se cierra con Esc, con un enlace y al ensanchar', async ({ browser }) => {
    const context = await newContext(browser, { viewport: { width: 390, height: 844 }, isMobile: true });
    const page = await context.newPage();
    await openLanding(page);

    const toggle = page.getByRole('button', { name: /Abrir menú|Cerrar menú/ });
    const menu = page.locator('#landing-menu-movil');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('link')).toHaveCount(SECTIONS.length);
    await evidence(page, '15-menu-movil');
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(toggle).toBeFocused();

    // C8: cada enlace del menú lleva a su sección y cierra el menú.
    for (const id of SECTIONS) {
      await toggle.click();
      await menu.locator(`a[href="#${id}"]`).click();
      await expect(menu).toHaveCount(0);
      await expect.poll(() => isOnScreen(page, id), { message: `menú → #${id}` }).toBe(true);
    }

    await toggle.click();
    await expect(menu).toBeVisible();
    await page.setViewportSize({ width: 1024, height: 844 });
    await expect(menu).toHaveCount(0);
    await context.close();
  });

  test('15g. C11: las pestañas de perfiles se recorren con el teclado y cada una muestra su día', async ({ browser }) => {
    const context = await newContext(browser);
    const page = await context.newPage();
    await openLanding(page, '#para-quienes');

    const tabs = page.getByRole('tablist', { name: 'Perfiles' }).getByRole('tab');
    await expect(tabs).toHaveCount(3);
    await tabs.first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(tabs.nth(1)).toBeFocused();
    const panel = page.getByRole('tabpanel', { name: 'Entrenas fuerza' });
    await expect(panel.getByRole('listitem')).toHaveCount(4);
    await expect(panel).toContainText('anotas el peso de S1 a S4');
    await page.keyboard.press('End');
    await expect(tabs.nth(2)).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Home');
    await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
    await context.close();
  });

  test('15h. C13: de 320 a 1536 px la página no desborda y los botones y enlaces principales miden 44 px', async ({ browser }) => {
    const context = await newContext(browser);
    const page = await context.newPage();
    await openLanding(page);

    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: width < 768 ? 760 : 900 });
      await page.waitForTimeout(200);
      const { scrollWidth, innerWidth } = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
      expect(scrollWidth, `${width}px: ancho del documento`).toBeLessThanOrEqual(innerWidth);

      // La raíz recorta con overflow-x: clip, así que además se mira cada elemento visible: ninguno puede quedar cortado
      // por los lados. Se excluye la decoración (aria-hidden: resplandores, grano) y lo que esté dentro del teléfono.
      const cut = await page.evaluate(() =>
        [...document.querySelectorAll('header *, main *, footer *')]
          .filter((el) => !el.closest('[aria-hidden="true"], [role="img"], [data-step]'))
          .map((el) => ({ el, r: el.getBoundingClientRect() }))
          .filter(({ r }) => r.width > 0 && r.height > 0 && (r.right > window.innerWidth + 1 || r.left < -1))
          .map(({ el, r }) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} [${Math.round(r.left)}, ${Math.round(r.right)}]`)
          .slice(0, 5),
      );
      expect(cut, `${width}px: elementos cortados por los lados`).toEqual([]);

      const small = await page.evaluate(() =>
        [...document.querySelectorAll('header a, header button, #inicio a, #inicio button, [role="tab"], #pie button, #pie nav a')]
          .map((el) => ({ el, r: el.getBoundingClientRect() }))
          .filter(({ r }) => r.width > 0 && r.height > 0 && r.height < 43.5)
          .map(({ el, r }) => `${el.textContent?.trim() || el.getAttribute('aria-label')}: ${Math.round(r.height)}px`),
      );
      expect(small, `${width}px: controles por debajo de 44 px`).toEqual([]);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await evidence(page, '15-hero-movil');
    await context.close();
  });

  test('15i. C14: contraste suficiente, foco visible y sin errores de consola', async ({ browser }) => {
    const context = await newContext(browser);
    const page = await context.newPage();
    const tap = new PageTap(page);
    await openLanding(page);

    const samples: [string, number][] = [
      ['#inicio h1', 3],
      ['#inicio p.text-pretty', 4.5],
      ['#inicio ul[aria-label="Ventajas"] li', 4.5],
      ['#inicio dt', 4.5],
      ['#conoce-la-app h2 + p', 4.5],
      ['#problema dd', 4.5],
      ['#para-que-sirve li p', 4.5],
      ['#para-quienes [role="tabpanel"] p', 4.5],
      ['#para-quienes [role="tabpanel"] li span span', 4.5],
      ['#manifiesto dd', 4.5],
      ['#pie p', 4.5],
      ['#pie .font-mono', 4.5],
      ['#para-quienes [role="tab"][aria-selected="false"]', 4.5],
    ];
    for (const [selector, min] of samples) {
      expect(await contrastOf(page, selector), selector).toBeGreaterThanOrEqual(min);
    }
    // La pestaña activa pinta su fondo con una píldora hermana del texto (no un antepasado).
    const activeTab = page.locator('#para-quienes [role="tab"][aria-selected="true"]');
    expect(await contrastOver(activeTab, 'span.relative', 'span.absolute'), 'pestaña activa').toBeGreaterThanOrEqual(4.5);

    // Foco visible: al recorrer con Tab toda la página (barra, Hero, secciones y pie), cada control enfocado muestra
    // anillo o contorno.
    const seen = new Set<string>();
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        const s = getComputedStyle(el);
        const visible = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none';
        const name = `${el.tagName} ${el.textContent?.trim().slice(0, 40) || el.getAttribute('aria-label')}`;
        return { visible, name, inFooter: !!el.closest('#pie') };
      });
      if (!info) break;
      expect(info.visible, `Tab ${i + 1}: ${info.name}`).toBe(true);
      seen.add(info.inFooter ? 'pie' : 'resto');
    }
    expect([...seen].sort(), 'el recorrido llega hasta el pie').toEqual(['pie', 'resto']);

    expect(tap.pageErrors).toEqual([]);
    expect(relevantConsoleErrors(tap)).toEqual([]);
    await context.close();
  });

  test('15j. un enlace pulsado antes de que lleguen las secciones acaba en su sitio, y lo ya visible no se mueve', async ({ browser }) => {
    const context = await newContext(browser, { viewport: { width: 390, height: 844 }, isMobile: true });
    const page = await context.newPage();
    let release = () => undefined as void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(/LandingBelowFold/, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto(WEB, { waitUntil: 'domcontentloaded' });
    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toBeVisible();
    await expect(page.locator('#conoce-la-app')).toHaveCount(0);

    const heroHeight = () => page.locator('#inicio').evaluate((el) => el.getBoundingClientRect().height);
    const before = await heroHeight();
    await page.getByRole('button', { name: 'Abrir menú' }).click();
    await page.locator('#landing-menu-movil a[href="#para-quienes"]').click();
    release();
    await expect.poll(() => isOnScreen(page, 'para-quienes')).toBe(true);
    expect(await heroHeight()).toBe(before);
    await context.close();
  });

  test('15k. al volver atrás desde una página legal se recupera la altura en la que se estaba', async ({ browser }) => {
    const context = await newContext(browser);
    const page = await context.newPage();
    await openLanding(page);
    await expect(page.locator('#pie')).toBeAttached();
    await page.mouse.wheel(0, 3_500);
    const scrollY = () => page.evaluate(() => Math.round(window.scrollY));
    await expect.poll(scrollY).toBeGreaterThan(3_000);
    await page.waitForTimeout(500);
    const before = await scrollY();

    await page.goto(`${WEB}/legal/privacidad.html`);
    await page.goBack();
    await expect(page.locator('#pie')).toBeAttached();
    await expect.poll(async () => Math.abs((await scrollY()) - before)).toBeLessThan(100);
    await context.close();
  });
});
