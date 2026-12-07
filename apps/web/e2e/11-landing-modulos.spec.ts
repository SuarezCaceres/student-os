import { expect, test, type Page } from '@playwright/test';
import { PageTap, WEB, evidence, newContext, relevantConsoleErrors } from './support/harness';

/**
 * Escenario 11 - Landing: tarjetas de módulos con popup de pantallas (spec 017). Sin sesión, justo después del Hero hay
 * cuatro tarjetas (Resumen, Gym, Horario, Quehaceres); su «+» abre un popup con 3 pantallas reales que se recorren con
 * flechas, puntos o teclado, se cierra con Esc, «×» o fuera, y devuelve el foco. Las capturas son de PC o de teléfono
 * según el ancho y siempre oscuras, como la landing (spec 022); no se descargan hasta abrir el popup.
 */
const MODULES = ['Resumen', 'Gym', 'Horario', 'Quehaceres'] as const;
const WIDTHS = [320, 360, 390, 768, 1024, 1280, 1536];

const openButton = (page: Page, name: string) => page.getByRole('button', { name: `Ver ${name}` });
const dialog = (page: Page) => page.getByRole('dialog');

async function openLanding(page: Page): Promise<void> {
  await page.goto(WEB, { waitUntil: 'networkidle' });
  await page.locator('#conoce-la-app').scrollIntoViewIfNeeded();
}

/** Contraste WCAG entre el color del texto y el fondo opaco que lo rodea, medidos por el navegador. */
function contrastOf(page: Page, selector: string): Promise<number> {
  return page.locator(selector).first().evaluate((el) => {
    const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    const lum = ([r, g, b]: number[]) =>
      [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    let bgEl: Element | null = el;
    let bg = 'rgba(0, 0, 0, 0)';
    while (bgEl) {
      bg = getComputedStyle(bgEl).backgroundColor;
      if (!/rgba\(.*,\s*0\)$/.test(bg) && bg !== 'transparent') break;
      bgEl = bgEl.parentElement;
    }
    const [a, b] = [lum(parse(getComputedStyle(el).color)), lum(parse(bg))].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  });
}

test.describe('11. landing: tarjetas de módulos con popup', () => {
  test('11a. C1, C5 y C10: cuatro tarjetas justo después del Hero, con «+» accesibles, y «Ver cómo funciona» lleva a ellas', async ({ browser }) => {
    const context = await newContext(browser);
    const page = await context.newPage();
    const tap = new PageTap(page);
    await openLanding(page);

    // Orden en la página: Hero y justo después «Conoce la app».
    const order = await page.evaluate(() => [...document.querySelectorAll('main > section')].slice(0, 2).map((s) => s.id));
    expect(order).toEqual(['inicio', 'conoce-la-app']);

    const cards = page.locator('#conoce-la-app article');
    await expect(cards).toHaveCount(4);
    for (const name of MODULES) {
      await expect(page.locator('#conoce-la-app').getByRole('heading', { level: 3, name, exact: true })).toBeVisible();
      const button = openButton(page, name);
      await expect(button).toBeVisible();
      await expect(button).toHaveAttribute('aria-haspopup', 'dialog');
      const box = await button.boundingBox();
      expect(box?.width, `${name}: ancho del «+»`).toBeGreaterThanOrEqual(44);
      expect(box?.height, `${name}: alto del «+»`).toBeGreaterThanOrEqual(44);
    }
    await evidence(page, '11-landing-tarjetas-modulos');

    // C10: sigue sin haber demo ni registro y el único acceso es Google.
    for (const prohibited of [/Explorar Demo/i, /Ver Demo/i, /Crear Cuenta/i, /Probar Demo/i, /Iniciar Sesión/i, /Modo Demo/i]) {
      await expect(page.getByText(prohibited), `no debe haber ${prohibited}`).toHaveCount(0);
    }
    await expect(page.getByRole('button', { name: /Continuar con Google/i }).first()).toBeVisible();

    // «Ver cómo funciona» del Hero apunta a la sección nueva.
    await page.evaluate(() => window.scrollTo(0, 0));
    const link = page.getByRole('link', { name: 'Ver cómo funciona' });
    await expect(link).toHaveAttribute('href', '#conoce-la-app');
    await link.click();
    await expect(page.locator('#conoce-la-app')).toBeInViewport({ ratio: 0.2 });

    expect(tap.pageErrors).toEqual([]);
    expect(relevantConsoleErrors(tap)).toEqual([]);
    await context.close();
  });

  test('11b. C2, C3 y C4: el «+» abre el popup, se recorre con flechas, puntos y teclado, y se cierra devolviendo el foco', async ({ browser }) => {
    const context = await newContext(browser);
    const page = await context.newPage();
    await openLanding(page);

    // Se abre con el teclado (Enter sobre el «+») y queda nombrado con el módulo.
    const trigger = openButton(page, 'Gym');
    await trigger.focus();
    await page.keyboard.press('Enter');
    const dlg = dialog(page);
    await expect(dlg).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Gym' })).toBeVisible();
    await expect(dlg).toBeFocused();
    await expect(dlg.getByText('Pantalla 1 de 3')).toBeVisible();
    await expect(dlg.getByRole('listitem')).toHaveCount(3);
    await expect(dlg.getByRole('img').first()).toBeVisible();
    expect(await page.evaluate(() => document.body.style.overflow), 'el fondo no se desplaza con el popup abierto').toBe('hidden');
    await evidence(page, '11-popup-gym-paso-1');

    // Flechas del teclado y botones.
    await page.keyboard.press('ArrowRight');
    await expect(dlg.getByText('Pantalla 2 de 3')).toBeVisible();
    await expect(dlg.getByRole('heading', { level: 3, name: 'Marca tus series en un toque' })).toBeVisible();
    await evidence(page, '11-popup-gym-paso-2');
    await dlg.getByRole('button', { name: /Siguiente/ }).click();
    await expect(dlg.getByText('Pantalla 3 de 3')).toBeVisible();
    await expect(dlg.getByRole('button', { name: /Siguiente/ })).toBeDisabled();
    await page.keyboard.press('ArrowRight');
    await expect(dlg.getByText('Pantalla 3 de 3')).toBeVisible();
    await dlg.getByRole('button', { name: /Pantalla 1:/ }).click();
    await expect(dlg.getByText('Pantalla 1 de 3')).toBeVisible();
    await expect(dlg.getByRole('button', { name: /Anterior/ })).toBeDisabled();

    // Tab no escapa del diálogo (varias vueltas completas).
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      expect(await dlg.evaluate((el) => el.contains(document.activeElement)), `Tab ${i + 1} sigue dentro del popup`).toBe(true);
    }

    // Esc cierra y el foco vuelve al «+».
    await page.keyboard.press('Escape');
    await expect(dlg).toHaveCount(0);
    await expect(trigger).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('');

    // El botón «×» y pulsar fuera también cierran.
    await openButton(page, 'Horario').click();
    await dialog(page).getByRole('button', { name: 'Cerrar Horario' }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(openButton(page, 'Horario')).toBeFocused();

    await openButton(page, 'Quehaceres').click();
    await expect(dialog(page)).toBeVisible();
    await page.mouse.click(4, 4);
    await expect(dialog(page)).toHaveCount(0);
    await expect(openButton(page, 'Quehaceres')).toBeFocused();

    await context.close();
  });

  test('11c. C6 (y C10 de la 022): capturas de PC o de teléfono según el ancho, siempre oscuras, y sin descargar las del popup antes de abrirlo', async ({ browser }) => {
    // PC, oscuro (el tema por defecto de la landing).
    const desktop = await newContext(browser, { viewport: { width: 1440, height: 900 } });
    const page = await desktop.newPage();
    const requested: string[] = [];
    page.on('request', (req) => { if (req.url().includes('/landing/modules/')) requested.push(new URL(req.url()).pathname); });
    // Diagnóstico: si una captura no carga, el fallo dice si fue de red o un error HTTP.
    const imageProblems: string[] = [];
    // Una descarga cancelada (ERR_ABORTED) es normal: se cierra el popup mientras la siguiente pantalla aún carga.
    page.on('requestfailed', (req) => { if (req.url().includes('/landing/modules/') && req.failure()?.errorText !== 'net::ERR_ABORTED') imageProblems.push(`${new URL(req.url()).pathname}: ${req.failure()?.errorText}`); });
    page.on('response', (res) => { if (res.url().includes('/landing/modules/') && !res.ok() && res.status() !== 304) imageProblems.push(`${new URL(res.url()).pathname}: HTTP ${res.status()}`); });
    await openLanding(page);
    await page.locator('#conoce-la-app article').last().scrollIntoViewIfNeeded();
    await page.waitForLoadState('networkidle');
    expect(requested.filter((p) => /-mobile-|-[23]-desktop-/.test(p)), 'antes de abrir solo se piden portadas (pantalla 1, PC)').toEqual([]);

    await openButton(page, 'Gym').click();
    await expect(dialog(page).locator('img').first()).toHaveAttribute('src', '/landing/modules/gym-1-desktop-dark.jpg');
    await expect(dialog(page).locator('svg[role="img"]')).toHaveCount(0); // sin marco de iPhone
    await dialog(page).getByRole('button', { name: /Siguiente/ }).click();
    await expect(dialog(page).locator('img').first()).toHaveAttribute('src', '/landing/modules/gym-2-desktop-dark.jpg');
    await page.keyboard.press('Escape');

    // Mismo ancho, tema claro de la app (sin la clase `dark` en <html>): la landing es siempre oscura (spec 022, C10),
    // así que la captura sigue siendo la oscura.
    await page.evaluate(() => document.documentElement.classList.remove('dark'));
    await openButton(page, 'Gym').click();
    await expect(dialog(page).locator('img').first()).toHaveAttribute('src', '/landing/modules/gym-1-desktop-dark.jpg');
    await evidence(page, '11-popup-gym-pc-tema-claro');
    // Todas las imágenes mostradas cargan de verdad (no hay capturas rotas).
    await expect
      .poll(() => dialog(page).locator('img').first().evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0), { timeout: 20_000, message: `la captura no cargó; problemas de red: ${JSON.stringify(imageProblems)}` })
      .toBe(true);
    expect(imageProblems, 'ninguna captura falla al descargarse').toEqual([]);
    await desktop.close();

    // Teléfono: marco de iPhone con la captura móvil.
    const mobile = await newContext(browser, { viewport: { width: 390, height: 844 }, isMobile: true });
    const phone = await mobile.newPage();
    await openLanding(phone);
    await openButton(phone, 'Quehaceres').click();
    const img = dialog(phone).locator('svg img');
    await expect(img).toHaveAttribute('src', '/landing/modules/quehaceres-1-mobile-dark.jpg');
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
    await evidence(phone, '11-popup-quehaceres-movil');
    await mobile.close();
  });

  test('11d. C7: con movimiento reducido el popup no usa transformaciones animadas', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', locale: 'es-ES' });
    const page = await context.newPage();
    await openLanding(page);
    await openButton(page, 'Resumen').click();
    await expect(dialog(page)).toBeVisible();
    await page.waitForTimeout(50);
    expect(await dialog(page).evaluate((el) => getComputedStyle(el).transform), 'sin escala ni desplazamiento').toBe('none');
    // Las tarjetas tampoco se mueven al pasar el ratón.
    await page.keyboard.press('Escape');
    await openButton(page, 'Gym').hover();
    const coverTransform = await page.locator('#conoce-la-app article').nth(1).locator('img').evaluate((el) => getComputedStyle(el).transform);
    expect(coverTransform).toBe('none');
    await context.close();
  });

  test('11e. C8: de 320 a 1536 px la sección no desborda, la rejilla es 2 × 2 desde 768 px y el popup cabe en la pantalla', async ({ browser }) => {
    const context = await newContext(browser);
    const page = await context.newPage();
    await openLanding(page);

    for (const width of WIDTHS) {
      const height = width < 768 ? 700 : 900;
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(150);
      await page.locator('#conoce-la-app').scrollIntoViewIfNeeded();

      // Se mide la sección nueva: ningún elemento suyo se sale por la derecha (la barra superior de la landing es de otra spec).
      const overflowing = await page.evaluate(() => {
        const w = window.innerWidth;
        return [...document.querySelectorAll('#conoce-la-app, #conoce-la-app *')].filter((el) => el.getBoundingClientRect().right > w + 0.5).map((el) => el.tagName.toLowerCase());
      });
      expect(overflowing, `${width}px: elementos de la sección que se salen por la derecha`).toEqual([]);

      const tops = await page.locator('#conoce-la-app article').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
      const perRow = tops.filter((t) => t === tops[0]).length;
      expect(perRow, `${width}px: tarjetas por fila`).toBe(width >= 768 ? 2 : 1);

      await openButton(page, 'Horario').click();
      const dlg = dialog(page);
      await expect(dlg).toBeVisible();
      await page.waitForTimeout(350);
      const box = await dlg.boundingBox();
      expect(box, `${width}px: el popup existe`).not.toBeNull();
      expect(box!.x, `${width}px: popup dentro por la izquierda`).toBeGreaterThanOrEqual(0);
      expect(box!.y, `${width}px: popup dentro por arriba`).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width, `${width}px: popup dentro por la derecha`).toBeLessThanOrEqual(width + 0.5);
      expect(box!.y + box!.height, `${width}px: popup dentro por abajo`).toBeLessThanOrEqual(height + 0.5);
      for (const control of [dlg.getByRole('button', { name: 'Cerrar Horario' }), dlg.getByRole('button', { name: /Siguiente/ }), dlg.getByRole('button', { name: /Pantalla 2:/ })]) {
        const b = await control.boundingBox();
        expect(b!.height, `${width}px: alto táctil de un control del popup`).toBeGreaterThanOrEqual(44);
        expect(b!.x + b!.width, `${width}px: control dentro del popup`).toBeLessThanOrEqual(width);
      }
      await page.keyboard.press('Escape');
      await expect(dlg).toHaveCount(0);
    }
    await context.close();
  });

  test('11f. C9: el texto de las tarjetas y del popup tiene contraste ≥ 4,5:1 en oscuro y en claro, y no hay errores de consola', async ({ browser }) => {
    const context = await newContext(browser);
    const page = await context.newPage();
    const tap = new PageTap(page);
    await openLanding(page);

    for (const theme of ['dark', 'light'] as const) {
      await page.evaluate((t) => document.documentElement.classList.toggle('dark', t === 'dark'), theme);
      await page.waitForTimeout(150);
      expect(await contrastOf(page, '#conoce-la-app article h3'), `${theme}: título de la tarjeta`).toBeGreaterThanOrEqual(4.5);
      expect(await contrastOf(page, '#conoce-la-app article p'), `${theme}: frase de la tarjeta`).toBeGreaterThanOrEqual(4.5);
      await openButton(page, 'Gym').click();
      const dlg = dialog(page);
      expect(await contrastOf(page, '[role=dialog] p.leading-relaxed'), `${theme}: descripción del popup`).toBeGreaterThanOrEqual(4.5);
      expect(await contrastOf(page, '[role=dialog] li span'), `${theme}: puntos clave`).toBeGreaterThanOrEqual(4.5);
      expect(await contrastOf(page, '[role=dialog] header p'), `${theme}: contador`).toBeGreaterThanOrEqual(4.5);
      await page.keyboard.press('Escape');
      await expect(dlg).toHaveCount(0);
    }

    expect(tap.pageErrors).toEqual([]);
    expect(relevantConsoleErrors(tap)).toEqual([]);
    await context.close();
  });
});
