import { expect, test, type Page } from '@playwright/test';
import { bootDevice, evidence, openProfileMenu, openTab, relevantConsoleErrors, sessionFor, userKey, type Device, type TestSession } from './support/harness';

/**
 * Escenario 12 - Tarjetas de Aprendizaje (spec 018). La pestana «Fuentes» del pop-up «Consolidar y Guardar Semana»
 * muestra tarjetas: una por categoria (con icono 3D y contador) y, al entrar, una por fuente. Al pasar el cursor el
 * icono crece y se inclina; con teclado la tarjeta se eleva; el enlace se abre en pestana nueva y eliminar no lo abre.
 */
test.describe.configure({ mode: 'serial' });

const TITLE = 'Prompts avanzados en Claude Code';
const URL = 'https://www.youtube.com/watch?v=abc123';

const openSources = async (page: Page) => {
  await page.getByRole('button', { name: 'Abrir fuentes de estudio' }).click();
  await expect(page.getByRole('button', { name: '+ Nueva Fuente' })).toBeVisible();
};
const iconOf = (card: ReturnType<Page['locator']>) => card.locator('.learning-card__icon');

test.describe('12. tarjetas de aprendizaje', () => {
  let session: TestSession;
  let a: Device;

  test.beforeAll(async ({ browser }) => {
    session = await sessionFor(userKey('s12'));
    a = await bootDevice(browser, session, { kind: 'desktop' });
  });

  test.afterAll(async () => {
    await a?.context.close();
  });

  test('12a. sin fuentes se ve el mensaje vacio y ninguna tarjeta (C10)', async () => {
    await openTab(a.page, 'Aprendizaje');
    await openSources(a.page);
    await expect(a.page.getByText('Aún no guardaste fuentes esta semana')).toBeVisible();
    await expect(a.page.locator('.learning-card')).toHaveCount(0);
  });

  test('12b. una fuente nueva aparece en una tarjeta de su categoria con contador (C1, C3)', async () => {
    await a.page.getByRole('button', { name: '+ Nueva Fuente' }).click();
    await a.page.getByLabel(/Título del recurso/).fill(TITLE);
    await a.page.getByLabel(/Enlace URL/).fill(URL);
    await a.page.getByRole('button', { name: 'Guardar Fuente' }).click();

    const category = a.page.getByRole('button', { name: /IA en Claude/ });
    await expect(category).toBeVisible();
    await expect(category).toContainText('1 fuente');
    await expect(category).toContainText('Ver más');
    // El icono 3D carga de verdad (no cae al emoji de respaldo).
    await expect(iconOf(category).locator('img')).toBeVisible();
    await expect.poll(() => iconOf(category).locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  });

  test('12c. al pasar el cursor el icono crece y se inclina hacia el cursor; al salir vuelve (C6)', async () => {
    const card = a.page.getByRole('button', { name: /IA en Claude/ });
    const icon = iconOf(card);
    const box = (await card.boundingBox())!;

    await expect(card).not.toHaveAttribute('data-active', 'true');
    await a.page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.15, { steps: 6 });
    await expect(card).toHaveAttribute('data-active', 'true');
    await expect.poll(() => card.evaluate((el) => (el as HTMLElement).style.getPropertyValue('--tilt-y'))).not.toBe('0deg');
    // Esquina superior derecha: inclinacion positiva en Y y en X.
    const tiltY = parseFloat(await card.evaluate((el) => (el as HTMLElement).style.getPropertyValue('--tilt-y')));
    expect(tiltY).toBeGreaterThan(5);
    // El icono se agranda (escala ≈ 1.25) una vez termina la transicion.
    await expect.poll(() => icon.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m11)).toBeGreaterThan(1.1);
    await evidence(a.page, '12-tarjeta-hover');

    await a.page.mouse.move(5, 5, { steps: 4 });
    await expect(card).not.toHaveAttribute('data-active', 'true');
    await expect.poll(() => card.evaluate((el) => (el as HTMLElement).style.getPropertyValue('--tilt-y'))).toBe('0deg');
  });

  test('12d. con teclado la tarjeta se eleva con anillo de foco y Enter la abre (C8)', async () => {
    const card = a.page.getByRole('button', { name: /IA en Claude/ });
    await a.page.getByRole('button', { name: '+ Nueva Fuente' }).focus();
    await a.page.keyboard.press('Tab');
    await expect(card).toBeFocused();
    await expect(card).toHaveAttribute('data-active', 'true');
    expect(await card.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none');

    await a.page.keyboard.press('Enter');
    await expect(a.page.getByRole('button', { name: /Volver/ })).toBeVisible();
    await expect(a.page.getByRole('button', { name: /Todas \(1\)/ })).toBeVisible();
  });

  test('12e. la tarjeta de la fuente abre el enlace en pestana nueva y eliminar no lo abre (C4, C5)', async () => {
    const link = a.page.getByRole('link', { name: new RegExp(TITLE) });
    await expect(link).toHaveAttribute('href', URL);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(link).toContainText('Abrir');
    await evidence(a.page, '12-tarjeta-fuente');

    const pages = a.context.pages().length;
    await a.page.getByRole('button', { name: `Eliminar fuente ${TITLE}` }).click();
    await expect(a.page.getByText(TITLE)).toHaveCount(0);
    expect(a.context.pages().length).toBe(pages);
  });

  test('12f. sin consola con errores (C11)', async () => {
    expect(relevantConsoleErrors(a.tap)).toEqual([]);
  });

  test('12g. en movil y tema claro las tarjetas caben y no se desbordan (C7, C9)', async ({ browser }) => {
    const m = await bootDevice(browser, session, { kind: 'mobile' });
    try {
      // El tema es una preferencia de la cuenta: se cambia desde el menu de perfil (spec 013).
      const menu = await openProfileMenu(m.page);
      await menu.getByRole('button', { name: 'Cambiar a modo claro' }).click();
      await m.page.keyboard.press('Escape');
      await expect(m.page.locator('html')).not.toHaveClass(/dark/);
      await openTab(m.page, 'Aprendizaje');
      await openSources(m.page);
      for (const [title, url] of [
        ['Guia oficial de Gemini', 'https://ai.google.dev/gemini'],
        ['Apunte de redes', ''],
      ]) {
        await m.page.getByRole('button', { name: '+ Nueva Fuente' }).click();
        await m.page.getByLabel(/Título del recurso/).fill(title);
        if (url) await m.page.getByLabel(/Enlace URL/).fill(url);
        await m.page.getByRole('button', { name: 'Guardar Fuente' }).click();
      }
      const cards = m.page.locator('.learning-card');
      await expect(cards).toHaveCount(2);
      // El pop-up no desborda de lado (el pie con «Confirmar y Guardar» antes se salia 15 px).
      const panel = m.page.getByRole('dialog');
      expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      // Una columna en movil: ninguna tarjeta se sale del ancho de la pantalla.
      const width = m.page.viewportSize()!.width;
      for (const card of await cards.all()) {
        const box = (await card.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
      }
      // En tactil no hay inclinacion aunque se toque la tarjeta.
      await cards.first().tap();
      await expect(m.page.getByRole('button', { name: /Volver/ })).toBeVisible();
      await expect(m.page.locator('.learning-card[data-active]')).toHaveCount(0);
      await m.page.getByRole('button', { name: /Todas/ }).click();
      await evidence(m.page, '12-tarjetas-movil-claro');
    } finally {
      await m.context.close();
    }
  });
});
