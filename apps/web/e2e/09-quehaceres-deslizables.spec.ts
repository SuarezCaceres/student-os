import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test';
import {
  bootDevice,
  evidence,
  pullByFocusUntil,
  relevantConsoleErrors,
  sessionFor,
  syncRecordsOf,
  userKey,
  waitSynced,
  type Device,
  type TestSession,
} from './support/harness';

/**
 * Escenario 9 - Quehaceres deslizables (spec 014). Cada quehacer de hoy es una tarjeta de color con icono: a la
 * derecha se cumple (verde y check), a la izquierda se marca como no cumplido y el motivo se elige en la propia
 * tarjeta, sin dialogos. Todo tiene su boton equivalente, se guarda por usuario y viaja a otros dispositivos.
 */
test.describe.configure({ mode: 'serial' });

const BASE = ['Tender la cama', 'Pasear al perro', 'Ducharme', 'Limpiar mi cuarto', 'Avanzar en mis proyectos personales de inteligencia artificial'];
const ICONS = ['lucide-bed-double', 'lucide-dog', 'lucide-shower-head', 'lucide-sparkles', 'lucide-bot'];
const GREEN = 'rgb(21, 128, 61)';
const GRAY = 'rgb(87, 83, 78)';

const card = (page: Page) => page.getByTestId('chores-card');
const chore = (page: Page, index: number) => card(page).getByTestId('chore-card').nth(index);
const surface = (page: Page, index: number) => chore(page, index).getByTestId('chore-card-surface');
const stateOf = (page: Page, index: number) => chore(page, index).getAttribute('data-state');
const nameBlock = (page: Page, index: number) => chore(page, index).locator('p').first();
const background = (page: Page, index: number) => surface(page, index).evaluate((el) => getComputedStyle(el).backgroundColor);

/** Arrastra con el raton una tarjeta: `dir` 1 = derecha, -1 = izquierda; `fraction` del ancho de la tarjeta. */
async function mouseSwipe(page: Page, index: number, dir: 1 | -1, fraction = 0.45): Promise<void> {
  const name = (await nameBlock(page, index).boundingBox())!;
  const width = (await surface(page, index).boundingBox())!.width;
  const y = name.y + name.height / 2;
  const startX = dir === 1 ? name.x + 6 : name.x + name.width - 6;
  await page.mouse.move(startX, y);
  await page.mouse.down();
  await page.mouse.move(startX + (dir * width * fraction) / 2, y, { steps: 6 });
  await page.mouse.move(startX + dir * width * fraction, y, { steps: 6 });
  await page.mouse.up();
}

/** Arrastra con un dedo real (eventos tactiles del navegador, no simulados por la app). */
async function touchDrag(cdp: CDPSession, from: { x: number; y: number }, to: { x: number; y: number }, steps = 12): Promise<void> {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  for (let i = 1; i <= steps; i += 1) {
    const point = { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

/** Un toque con el dedo (por la misma via que `touchDrag`). */
async function touchTap(cdp: CDPSession, point: { x: number; y: number }): Promise<void> {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function centerOf(locator: Locator): Promise<{ x: number; y: number }> {
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Registro `choreDay` mas reciente de la cuenta en el servidor. */
async function serverDay(userId: string) {
  const rows = await syncRecordsOf(userId, 'calendar');
  const days = rows.filter((r) => r.deletedAt === null && (r.data as { kind?: string } | null)?.kind === 'choreDay');
  return (days[0]?.data as { value?: { completed?: Array<{ name: string }>; skipped?: Array<{ name: string; reason?: string }> } } | undefined)?.value;
}

test.describe('9. quehaceres deslizables', () => {
  let session: TestSession;
  let a: Device;
  const dialogs: string[] = [];

  test.beforeAll(async ({ browser }) => {
    session = await sessionFor(userKey('s9'));
    a = await bootDevice(browser, session, { kind: 'desktop' });
    a.page.on('dialog', (dialog) => {
      dialogs.push(dialog.message());
      void dialog.dismiss();
    });
  });

  test.afterAll(async () => {
    await a?.context.close();
  });

  test('9a. cada quehacer es una tarjeta de color con su icono, pendiente y sin verde (C1, C2)', async () => {
    await expect(card(a.page)).toBeVisible({ timeout: 30_000 });
    await expect(card(a.page).getByTestId('chore-card')).toHaveCount(5);
    const seen = new Set<string>();
    for (const [index, name] of BASE.entries()) {
      await expect(chore(a.page, index)).toContainText(name);
      await expect(chore(a.page, index)).toHaveAttribute('data-state', 'pending');
      await expect(chore(a.page, index).locator('span[aria-hidden="true"] svg').first()).toHaveClass(new RegExp(ICONS[index]));
      const color = await background(a.page, index);
      expect(color, 'una tarjeta pendiente nunca es verde').not.toBe(GREEN);
      seen.add(color);
    }
    expect(seen.size, 'cada tarjeta toma un color distinto').toBe(5);
    // La casilla nativa sigue ahi: cada quehacer conserva su control accesible.
    await expect(card(a.page).getByRole('checkbox')).toHaveCount(5);
  });

  test('9b. arrastrar a la derecha cumple: verde, check y el contador sube (C4)', async () => {
    await mouseSwipe(a.page, 0, 1);
    await expect(chore(a.page, 0)).toHaveAttribute('data-state', 'done');
    await expect.poll(() => background(a.page, 0)).toBe(GREEN);
    await expect(card(a.page).getByRole('checkbox', { name: BASE[0] })).toBeChecked();
    await expect(chore(a.page, 0).getByTestId('chore-status')).toHaveText('Cumplido');
    await expect(a.page.getByLabel('1 de 5 quehaceres completados')).toBeVisible();
    await expect.poll(() => surface(a.page, 0).evaluate((el) => getComputedStyle(el).transform), { message: 'la tarjeta vuelve a su sitio' }).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
  });

  test('9c. arrastrar a la izquierda marca no cumplido y el motivo se elige en la tarjeta, sin dialogos (C5, C7)', async () => {
    await mouseSwipe(a.page, 1, -1);
    await expect(chore(a.page, 1)).toHaveAttribute('data-state', 'skipped');
    await expect.poll(() => background(a.page, 1)).toBe(GRAY);
    await expect(chore(a.page, 1).getByTestId('chore-status')).toHaveText('No cumplido');

    const reasons = chore(a.page, 1).getByTestId('chore-reasons');
    await expect(reasons).toBeVisible();
    await expect(reasons.getByRole('button')).toHaveText(['Cansado', 'Agobiado', 'Enfermo', 'Otro']);
    await expect(a.page.getByRole('dialog'), 'sin pop-up').toHaveCount(0);
    expect(dialogs, 'ningun alert/confirm del navegador').toEqual([]);
    await expect(a.page.getByLabel('1 de 5 quehaceres completados')).toBeVisible(); // no suma

    await reasons.getByRole('button', { name: 'Cansado' }).click();
    await expect(reasons.getByRole('button', { name: 'Cansado' })).toHaveAttribute('aria-pressed', 'true');
    await expect(chore(a.page, 1).getByTestId('chore-status')).toHaveText('No cumplido · cansado');
    await expect(a.page.getByRole('dialog')).toHaveCount(0);
  });

  test('9d. un arrastre corto no cambia nada y la tarjeta vuelve a su sitio (C6)', async () => {
    await mouseSwipe(a.page, 2, 1, 0.15);
    await expect(chore(a.page, 2)).toHaveAttribute('data-state', 'pending');
    await expect.poll(() => surface(a.page, 2).evaluate((el) => getComputedStyle(el).transform)).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
    await mouseSwipe(a.page, 2, -1, 0.15);
    await expect(chore(a.page, 2)).toHaveAttribute('data-state', 'pending');
    await expect(a.page.getByLabel('1 de 5 quehaceres completados')).toBeVisible();
  });

  test('9e. lo cumplido y lo no cumplido con su motivo se guardan en el servidor (C12)', async () => {
    await expect
      .poll(async () => {
        const day = await serverDay(session.userId);
        return { done: day?.completed?.map((c) => c.name), skipped: day?.skipped };
      }, { timeout: 20_000 })
      // `toEqual` no depende del orden de las claves (jsonb las reordena).
      .toEqual({ done: [BASE[0]], skipped: [{ choreId: 'chore-base-2', name: BASE[1], reason: 'cansado' }] });
  });

  test('9f. otro dispositivo ve los estados, cambia el motivo y llega al primero; otro usuario no ve nada (C12)', async ({ browser }) => {
    const b = await bootDevice(browser, session, { kind: 'desktop' });
    try {
      await expect(card(b.page)).toBeVisible({ timeout: 30_000 });
      await expect(chore(b.page, 0)).toHaveAttribute('data-state', 'done');
      await expect(chore(b.page, 1)).toHaveAttribute('data-state', 'skipped');
      await expect(chore(b.page, 1).getByTestId('chore-status')).toHaveText('No cumplido · cansado');
      await expect(chore(b.page, 2)).toHaveAttribute('data-state', 'pending');

      await chore(b.page, 1).getByRole('button', { name: 'Agobiado' }).click();
      await waitSynced(b.page, 30_000);
      await pullByFocusUntil(a.page, async () => (await chore(a.page, 1).getByTestId('chore-status').innerText()).includes('agobiado'));
      await expect(chore(a.page, 1).getByTestId('chore-status')).toHaveText('No cumplido · agobiado');
      expect(relevantConsoleErrors(b.tap)).toEqual([]);
    } finally {
      await b.context.close();
    }

    const other = await sessionFor(userKey('s9-otro'));
    const c = await bootDevice(browser, other, { kind: 'desktop' });
    try {
      await expect(card(c.page)).toBeVisible({ timeout: 30_000 });
      await expect(card(c.page).locator('[data-state="pending"]')).toHaveCount(5);
      await expect(card(c.page).locator('[data-state="done"], [data-state="skipped"]')).toHaveCount(0);
    } finally {
      await c.context.close();
    }
  });

  test('9g. deslizar en sentido contrario y «Deshacer» devuelven a pendiente; nunca cumplido y no cumplido a la vez (C9)', async () => {
    await mouseSwipe(a.page, 0, -1); // cumplido -> pendiente
    await expect(chore(a.page, 0)).toHaveAttribute('data-state', 'pending');
    await chore(a.page, 1).getByRole('button', { name: `Deshacer: ${BASE[1]}` }).click(); // no cumplido -> pendiente
    await expect(chore(a.page, 1)).toHaveAttribute('data-state', 'pending');
    await expect(a.page.getByLabel('0 de 5 quehaceres completados')).toBeVisible();
    await expect(chore(a.page, 1).getByTestId('chore-reasons')).toHaveCount(0);

    // Un no cumplido que se cumple con la casilla deja de ser no cumplido.
    await mouseSwipe(a.page, 3, -1);
    await expect(chore(a.page, 3)).toHaveAttribute('data-state', 'skipped');
    await card(a.page).getByRole('checkbox', { name: BASE[3] }).check();
    await expect(chore(a.page, 3)).toHaveAttribute('data-state', 'done');
    await expect(chore(a.page, 3).getByTestId('chore-reasons')).toHaveCount(0);
    await expect
      .poll(async () => {
        const day = await serverDay(session.userId);
        return { done: day?.completed?.map((c) => c.name), skipped: day?.skipped ?? null };
      }, { timeout: 20_000 })
      .toEqual({ done: [BASE[3]], skipped: null });
    await chore(a.page, 3).getByRole('button', { name: `Deshacer: ${BASE[3]}` }).click();
  });

  test('9h. con teclado: casilla, «No cumplido» y «Deshacer», y cada cambio se anuncia (C8)', async () => {
    const live = card(a.page).getByTestId('chores-announcement');
    await card(a.page).getByRole('checkbox', { name: BASE[2] }).focus();
    await a.page.keyboard.press('Space');
    await expect(chore(a.page, 2)).toHaveAttribute('data-state', 'done');
    await expect(live).toHaveText(`${BASE[2]}: cumplido`);

    await card(a.page).getByRole('button', { name: `No cumplido: ${BASE[4]}` }).focus();
    await a.page.keyboard.press('Enter');
    await expect(chore(a.page, 4)).toHaveAttribute('data-state', 'skipped');
    await expect(live).toHaveText(`${BASE[4]}: no cumplido`);

    await card(a.page).getByRole('button', { name: `Deshacer: ${BASE[4]}` }).focus();
    await a.page.keyboard.press('Enter');
    await expect(chore(a.page, 4)).toHaveAttribute('data-state', 'pending');
    await expect(live).toHaveText(`${BASE[4]}: de nuevo pendiente`);
    await expect(live).toHaveAttribute('aria-live', 'polite');
  });

  test('9i. con movimiento reducido la tarjeta no anima su desplazamiento (C14)', async () => {
    const transitioned = () => surface(a.page, 0).evaluate((el) => getComputedStyle(el).transitionProperty);
    await a.page.emulateMedia({ reducedMotion: 'no-preference' });
    expect(await transitioned(), 'con movimiento normal si anima el desplazamiento').toContain('transform');
    await a.page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await transitioned(), 'con movimiento reducido no anima transform').not.toContain('transform');
    await mouseSwipe(a.page, 0, 1);
    await expect(chore(a.page, 0)).toHaveAttribute('data-state', 'done'); // el cambio de estado es inmediato
    await expect(surface(a.page, 0)).toHaveCSS('transform', /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
    await a.page.emulateMedia({ reducedMotion: 'no-preference' });
  });

  test('9j. de 320 a 1440 px no hay desplazamiento horizontal y cada control mide al menos 44 x 44 (C15)', async () => {
    // Estado de prueba con los tres estados a la vista: cumplido (0), no cumplido con motivos (1) y pendientes.
    await mouseSwipe(a.page, 1, -1);
    await expect(chore(a.page, 1)).toHaveAttribute('data-state', 'skipped');
    await expect(chore(a.page, 3)).toHaveAttribute('data-state', 'pending');

    for (const width of [320, 360, 390, 768, 1024, 1440]) {
      await a.page.setViewportSize({ width, height: 900 });
      await expect(chore(a.page, 1).getByTestId('chore-reasons')).toBeVisible();
      const overflow = await a.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `sin desplazamiento horizontal a ${width} px`).toBeLessThanOrEqual(0);

      const small: string[] = [];
      const controls = card(a.page).getByTestId('chore-card').locator('input[type="checkbox"], button');
      for (let i = 0; i < (await controls.count()); i += 1) {
        const box = (await controls.nth(i).boundingBox())!;
        // La casilla nativa va dentro de un area de 44 x 44; se mide el area (su etiqueta), no el input escalado.
        const target = (await controls.nth(i).evaluate((el) => el.tagName)) === 'INPUT' ? (await controls.nth(i).locator('xpath=..').boundingBox())! : box;
        if (target.width < 43.5 || target.height < 43.5) small.push(`${i}: ${Math.round(target.width)}x${Math.round(target.height)}`);
      }
      expect(small, `controles menores de 44 px a ${width} px`).toEqual([]);

      // Las tarjetas no se salen de la pantalla.
      const outside = await card(a.page).getByTestId('chore-card').evaluateAll((els, vw) => els.filter((el) => el.getBoundingClientRect().right > vw + 0.5).length, width);
      expect(outside, `tarjetas fuera de pantalla a ${width} px`).toBe(0);
    }
    await a.page.setViewportSize({ width: 1440, height: 960 });
  });

  test('9k. en escritorio las tarjetas van en dos columnas y se guarda la captura', async () => {
    await expect(card(a.page).getByRole('list', { name: 'Quehaceres de hoy' })).toBeVisible();
    const first = (await chore(a.page, 0).boundingBox())!;
    const second = (await chore(a.page, 1).boundingBox())!;
    expect(Math.abs(first.y - second.y), 'la primera y la segunda comparten fila').toBeLessThan(4);
    expect(second.x).toBeGreaterThan(first.x + first.width - 1);
    await card(a.page).scrollIntoViewIfNeeded();
    await evidence(a.page, '09-quehaceres-deslizables-desktop');
    expect(relevantConsoleErrors(a.tap)).toEqual([]);
  });

  test('9l. en el movil se desliza con el dedo, y arrastrar en vertical sigue desplazando la pagina (C4, C5, C15)', async ({ browser }) => {
    const fresh = await sessionFor(userKey('s9-movil'));
    const d = await bootDevice(browser, fresh, { kind: 'mobile' });
    try {
      const cdp = await d.context.newCDPSession(d.page);
      await expect(card(d.page)).toBeVisible({ timeout: 30_000 });
      await expect(chore(d.page, 0)).toBeVisible();

      const reach = async (index: number, dir: 1 | -1) => {
        const name = (await nameBlock(d.page, index).boundingBox())!;
        const width = (await surface(d.page, index).boundingBox())!.width;
        const y = name.y + name.height / 2;
        const x = dir === 1 ? name.x + 6 : name.x + name.width - 6;
        return { from: { x, y }, to: { x: x + dir * width * 0.45, y } };
      };

      // Derecha con el dedo: cumple.
      const right = await reach(0, 1);
      await touchDrag(cdp, right.from, right.to);
      await expect(chore(d.page, 0)).toHaveAttribute('data-state', 'done');
      await expect.poll(() => background(d.page, 0)).toBe(GREEN);

      // Izquierda con el dedo: no cumplido, con los motivos a la vista.
      const left = await reach(1, -1);
      await touchDrag(cdp, left.from, left.to);
      await expect(chore(d.page, 1)).toHaveAttribute('data-state', 'skipped');
      await expect(chore(d.page, 1).getByTestId('chore-reasons')).toBeVisible();
      // El toque va por la MISMA via que los arrastres: mezclar dos canales tactiles confunde al navegador.
      await d.page.waitForTimeout(1_000); // una persona no toca a milisegundos de arrastrar: evita la ventana de doble toque
      await touchTap(cdp, await centerOf(chore(d.page, 1).getByRole('button', { name: 'Enfermo' })));
      await expect(chore(d.page, 1).getByTestId('chore-status')).toHaveText('No cumplido · enfermo');
      await expect(d.page.getByRole('dialog')).toHaveCount(0);
      await evidence(d.page, '09-quehaceres-deslizables-mobile');

      // Un arrastre vertical desplaza la pagina y no cambia ningun quehacer.
      const before = await d.page.evaluate(() => window.scrollY);
      const start = await centerOf(nameBlock(d.page, 2));
      await touchDrag(cdp, start, { x: start.x + 6, y: Math.max(40, start.y - 260) }, 16);
      await expect.poll(() => d.page.evaluate(() => window.scrollY), { message: 'la pagina se desplaza' }).toBeGreaterThan(before + 40);
      await expect(chore(d.page, 2)).toHaveAttribute('data-state', 'pending');
      await expect(d.page.getByLabel('1 de 5 quehaceres completados')).toBeVisible();
      expect(relevantConsoleErrors(d.tap)).toEqual([]);
    } finally {
      await d.context.close();
    }
  });
});
