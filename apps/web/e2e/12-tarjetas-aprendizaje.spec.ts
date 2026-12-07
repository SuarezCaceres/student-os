import { expect, test, type Page } from '@playwright/test';
import { bootDevice, evidence, openProfileMenu, openTab, relevantConsoleErrors, sessionFor, userKey, type Device, type TestSession } from './support/harness';

/**
 * Escenario 12 - Tarjetas de Aprendizaje (specs 018 y 019). La pantalla principal muestra la «Nota de la semana», una
 * tarjeta por fuente (icono 3D) y una tarjeta «+». Al pasar el cursor el icono crece y se inclina; con teclado la
 * tarjeta se eleva; el enlace se abre en pestana nueva y eliminar no lo abre.
 */
test.describe.configure({ mode: 'serial' });

const TITLE = 'Prompts avanzados en Claude Code';
const URL = 'https://www.youtube.com/watch?v=abc123';

const addSource = async (page: Page, title: string, url = '') => {
  await page.getByRole('button', { name: 'Agregar fuente' }).click();
  await page.getByLabel(/Título del recurso/).fill(title);
  if (url) await page.getByLabel(/Enlace URL/).fill(url);
  await page.getByRole('button', { name: 'Guardar Fuente' }).click();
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

  test('12a. sin fuentes se ve el mensaje vacio, la nota de la semana y el «+» (C10)', async () => {
    await openTab(a.page, 'Aprendizaje');
    await expect(a.page.getByText('Aún no guardaste fuentes esta semana')).toBeVisible();
    // La unica tarjeta con color es la nota; no hay textarea grande en la pantalla.
    await expect(a.page.locator('.learning-card')).toHaveCount(1);
    await expect(a.page.getByText('Nota de la semana')).toBeVisible();
    await expect(a.page.getByRole('button', { name: 'Agregar fuente' })).toBeVisible();
    await expect(a.page.locator('textarea')).toHaveCount(0);
  });

  test('12b. el «+» agrega una fuente que aparece como tarjeta con su icono 3D (C11)', async () => {
    await addSource(a.page, TITLE, URL);
    const card = a.page.getByRole('link', { name: new RegExp(TITLE) });
    await expect(card).toBeVisible();
    await expect(a.page.getByRole('button', { name: /Claude \(1\)/ })).toBeVisible();
    // El icono 3D carga de verdad (no cae al emoji de respaldo).
    await expect(iconOf(card).locator('img')).toBeVisible();
    await expect.poll(() => iconOf(card).locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  });

  test('12c. al pasar el cursor el icono crece y se inclina hacia el cursor; al salir vuelve', async () => {
    const card = a.page.getByRole('link', { name: new RegExp(TITLE) });
    const icon = iconOf(card);
    await card.scrollIntoViewIfNeeded();
    const box = (await card.boundingBox())!;

    await expect(card).not.toHaveAttribute('data-active', 'true');
    // A la derecha pero fuera del boton de eliminar (esquina superior derecha, hermano de la tarjeta).
    await a.page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.45, { steps: 6 });
    await expect(card).toHaveAttribute('data-active', 'true');
    await expect.poll(() => card.evaluate((el) => (el as HTMLElement).style.getPropertyValue('--tilt-y'))).not.toBe('0deg');
    const tiltY = parseFloat(await card.evaluate((el) => (el as HTMLElement).style.getPropertyValue('--tilt-y')));
    expect(tiltY).toBeGreaterThan(5);
    await expect.poll(() => icon.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m11)).toBeGreaterThan(1.1);
    await evidence(a.page, '12-tarjeta-hover');

    await a.page.mouse.move(5, 5, { steps: 4 });
    await expect(card).not.toHaveAttribute('data-active', 'true');
    await expect.poll(() => card.evaluate((el) => (el as HTMLElement).style.getPropertyValue('--tilt-y'))).toBe('0deg');
  });

  test('12d. con teclado la tarjeta se eleva con anillo de foco', async () => {
    const note = a.page.getByRole('button', { name: /Nota de la semana/ });
    await note.focus();
    await a.page.keyboard.press('Tab');
    const card = a.page.getByRole('link', { name: new RegExp(TITLE) });
    await expect(card).toBeFocused();
    await expect(card).toHaveAttribute('data-active', 'true');
    expect(await card.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none');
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
      await addSource(m.page, 'Guia oficial de Gemini', 'https://ai.google.dev/gemini');
      await addSource(m.page, 'Apunte de redes');
      const cards = m.page.locator('.learning-card');
      await expect(cards).toHaveCount(3); // la nota + 2 fuentes
      // La pagina no se desplaza de lado (spec 020, C6).
      expect(await m.page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      // Una columna en movil: ninguna tarjeta se sale del ancho de la pantalla.
      const width = m.page.viewportSize()!.width;
      for (const card of await cards.all()) {
        const box = (await card.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
      }
      // El pop-up de guardado no desborda de lado (el pie con «Confirmar y Guardar» antes se salia 15 px).
      await m.page.getByRole('button', { name: /Guardar reflexiones de la semana/ }).click();
      const panel = m.page.getByRole('dialog');
      expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await m.page.getByRole('button', { name: 'Continuar editando' }).click();
      // En tactil no hay inclinacion aunque se toque una tarjeta.
      await cards.first().tap();
      await expect(m.page.getByRole('dialog')).toBeVisible();
      await expect(m.page.locator('.learning-card[data-active]')).toHaveCount(0);
      await m.page.getByRole('button', { name: 'Listo' }).click();
      await evidence(m.page, '12-tarjetas-movil-claro');
    } finally {
      await m.context.close();
    }
  });
});
