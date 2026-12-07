import { expect, test, type Page } from '@playwright/test';
import { bootDevice, evidence, openTab, relevantConsoleErrors, sessionFor, userKey, type Device } from './support/harness';

/**
 * Escenario 14 - Rediseño del tablero (spec 021): vistas, columnas deslizables, gesto táctil para cambiar de estado,
 * «Deshacer» y contraste en claro y oscuro.
 */
test.describe.configure({ mode: 'serial' });

const TASK = 'Leer el capitulo 4';

/** Toque real (CDP): así el navegador aplica `touch-action` y el desplazamiento como en un móvil. */
async function touchDrag(page: Page, dx: number, dy: number): Promise<void> {
  const title = page.getByRole('heading', { name: TASK });
  // Espera a que acabe la inercia de un deslizamiento anterior.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let last = window.scrollY;
        const check = () =>
          setTimeout(() => {
            if (window.scrollY === last) return resolve();
            last = window.scrollY;
            check();
          }, 200);
        check();
      }),
  );
  // Al centro: en el borde inferior el toque caería en la barra de navegación.
  await title.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'nearest' }));
  const box = (await title.boundingBox())!;
  const x = dx >= 0 ? box.x + 5 : box.x + box.width - 5;
  const y = box.y + box.height / 2;
  const hit = await title.evaluate((el, p) => {
    const top = document.elementFromPoint(p.x, p.y);
    return el.contains(top) ? 'tarjeta' : `${top?.tagName} ${top?.getAttribute('class')} @${Math.round(p.x)},${Math.round(p.y)} scrollY=${window.scrollY} vh=${window.innerHeight}`;
  }, { x, y });
  expect(hit, 'el toque cae en la tarjeta').toBe('tarjeta');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 8; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 8, y: y + (dy * i) / 8 }] });
    await page.waitForTimeout(25); // a ritmo de dedo: sin esto el navegador lo trata como un lanzamiento
  }
  // El dedo se queda quieto antes de levantarse: sin velocidad final no hay inercia que se trague el toque siguiente.
  await page.waitForTimeout(150);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx, y: y + dy }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

const status = (page: Page) => page.locator('article', { hasText: TASK }).getByRole('button', { name: /^Estado:/ });

/** Contraste WCAG del botón «Añadir tarea» de cada estado (texto sobre su color). */
const buttonContrast = (page: Page) =>
  page.evaluate(() => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const lum = (color: string) => {
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      return [...canvas.getImageData(0, 0, 1, 1).data.slice(0, 3)]
        .map((v) => v / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    };
    return [...document.querySelectorAll('button[aria-label^="Guardar tarea en"]')].map((el) => {
      const style = getComputedStyle(el);
      const [hi, lo] = [lum(style.color), lum(style.backgroundColor)].sort((a, b) => b - a);
      return (hi + 0.05) / (lo + 0.05);
    });
  });

/** Textos del tablero (cabeceras, tarjetas y chips) por debajo de 4,5:1, componiendo los fondos translúcidos. */
const lowContrastTexts = (page: Page) =>
  page.evaluate(() => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const paint = (colors: string[]) => {
      for (const color of colors) {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
      }
      return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)]
        .map((v) => v / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    };
    const low: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('[data-testid="kanban-columns"] *')) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
      const backgrounds: string[] = [getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()];
      const chain: Element[] = [];
      for (let node: Element | null = el; node && node !== document.body; node = node.parentElement) chain.unshift(node);
      backgrounds.push(...chain.map((node) => getComputedStyle(node).backgroundColor));
      const back = paint(backgrounds);
      const front = paint([...backgrounds, getComputedStyle(el).color]);
      const [hi, lo] = [front, back].sort((a, b) => b - a);
      const ratio = (hi + 0.05) / (lo + 0.05);
      if (ratio < 4.5) low.push(`${el.textContent!.trim()} (${ratio.toFixed(2)})`);
    }
    return low;
  });

test.describe('14. Rediseño del tablero Kanban', () => {
  let mobile: Device;
  let desktop: Device;

  test.beforeAll(async ({ browser }) => {
    mobile = await bootDevice(browser, await sessionFor(userKey('s14m')), { kind: 'mobile' });
    desktop = await bootDevice(browser, await sessionFor(userKey('s14d')), { kind: 'desktop' });
  });

  test.afterAll(async () => {
    await mobile?.context.close();
    await desktop?.context.close();
  });

  test('14a. En el móvil las columnas encajan al deslizar, asoma la siguiente y la página no desborda', async () => {
    const page = mobile.page;
    await openTab(page, 'Kanban');
    const columns = page.getByTestId('kanban-columns');
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 844 });
      const layout = await columns.evaluate((el) => ({
        snap: getComputedStyle(el).scrollSnapType,
        scrollable: el.scrollWidth > el.clientWidth,
        peek: el.children[1].getBoundingClientRect().left < el.getBoundingClientRect().right,
        page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }));
      expect(layout, `${width}px`).toEqual({ snap: 'x mandatory', scrollable: true, peek: true, page: 0 });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('tab', { name: /Listo/ }).click();
    await expect.poll(() => columns.evaluate((el) => el.scrollLeft)).toBeGreaterThan(300);
    await page.getByRole('tab', { name: /Por hacer/ }).click();
    await expect.poll(() => columns.evaluate((el) => el.scrollLeft)).toBe(0);
  });

  test('14b. Deslizar la tarjeta cambia el estado; en vertical y en corto no', async () => {
    const page = mobile.page;
    const input = page.getByLabel('Agregar tarea en Por hacer');
    await input.fill(TASK);
    await input.press('Enter');
    await expect(status(page)).toHaveAttribute('aria-label', 'Estado: Por hacer');
    await evidence(page, '14-kanban-movil-por-estado');

    await touchDrag(page, 40, 0);
    await touchDrag(page, 0, -200);
    await expect(status(page)).toHaveAttribute('aria-label', 'Estado: Por hacer');

    await touchDrag(page, 220, 0);
    await expect(status(page)).toHaveAttribute('aria-label', 'Estado: En progreso');
    await touchDrag(page, -220, 0);
    await expect(status(page)).toHaveAttribute('aria-label', 'Estado: Por hacer');
    await touchDrag(page, 220, 0);
    await expect(status(page)).toHaveAttribute('aria-label', 'Estado: En progreso');
    await touchDrag(page, 220, 0);
    await expect(status(page)).toHaveAttribute('aria-label', 'Estado: Completado');
    await page.getByRole('button', { name: 'Deshacer' }).tap();
    await expect(status(page)).toHaveAttribute('aria-label', 'Estado: En progreso');
  });

  test('14c. Lista y compacta se recuerdan al recargar y la compacta también desliza', async () => {
    const page = mobile.page;
    await page.getByRole('tab', { name: 'Lista', exact: true }).tap();
    await evidence(page, '14-kanban-movil-lista');
    await page.getByRole('tab', { name: 'Compacta' }).tap();
    await page.reload();
    await openTab(page, 'Kanban');
    await expect(page.getByRole('tab', { name: 'Compacta' })).toHaveAttribute('aria-selected', 'true');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await touchDrag(page, 250, 0);
    await expect(page.getByRole('status').filter({ hasText: TASK })).toHaveText(`${TASK}: Completado`);
    await evidence(page, '14-kanban-movil-compacta');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });

  test('14d. En el PC se ven las tres columnas y el texto de color cumple contraste en claro y oscuro', async () => {
    const page = desktop.page;
    await openTab(page, 'Kanban');
    for (const width of [1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const name of ['Por hacer', 'En progreso', 'Completado']) {
        await expect(page.getByRole('heading', { name, exact: true })).toBeInViewport();
      }
    }
    await page.getByLabel('Agregar tarea en Por hacer').fill('Tarea para medir');
    await page.getByLabel('Agregar tarea en Por hacer').press('Enter');
    for (const dark of [false, true]) {
      await page.evaluate((on) => document.documentElement.classList.toggle('dark', on), dark);
      await page.waitForTimeout(600); // transiciones de color
      const ratios = await buttonContrast(page);
      expect(ratios).toHaveLength(3);
      for (const ratio of ratios) expect(ratio, dark ? 'oscuro' : 'claro').toBeGreaterThanOrEqual(4.5);
      expect(await lowContrastTexts(page), dark ? 'oscuro' : 'claro').toEqual([]);
      await evidence(page, `14-kanban-pc-${dark ? 'oscuro' : 'claro'}`);
    }
    expect(relevantConsoleErrors(desktop.tap)).toEqual([]);
    expect(relevantConsoleErrors(mobile.tap)).toEqual([]);
  });
});
