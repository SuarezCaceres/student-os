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
 * Escenario 9 - Quehaceres deslizables en su pestana (specs 014 y 015). La lista principal solo muestra PENDIENTES:
 * a la derecha se cumple y a la izquierda se marca como no cumplido; la tarjeta sale de la lista, las siguientes suben
 * y lo resuelto vive en dos secciones plegables debajo («Cumplidos hoy», «No cumplidos»), donde se deshace y donde se
 * elige el motivo, sin dialogos. Todo tiene su boton equivalente, se guarda por usuario y viaja a otros dispositivos.
 */
test.describe.configure({ mode: 'serial' });

const BASE = ['Tender la cama', 'Pasear al perro', 'Ducharme', 'Limpiar mi cuarto', 'Avanzar en mis proyectos personales de inteligencia artificial'];
const ICONS = ['lucide-bed-double', 'lucide-dog', 'lucide-shower-head', 'lucide-sparkles', 'lucide-bot'];
const GREEN = 'rgb(21, 128, 61)';
const NO_TRANSFORM = /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/;

const card = (page: Page) => page.getByTestId('chores-card');
/** Tarjetas PENDIENTES, en el orden de la lista (las resueltas ya no estan aqui). */
const cards = (page: Page) => card(page).getByTestId('chore-card');
const chore = (page: Page, index: number) => cards(page).nth(index);
const surface = (page: Page, index: number) => chore(page, index).getByTestId('chore-card-surface');
const nameBlock = (page: Page, index: number) => chore(page, index).locator('p').first();
const background = (page: Page, index: number) => surface(page, index).evaluate((el) => getComputedStyle(el).backgroundColor);
const counter = (page: Page, done: number) => page.getByLabel(`${done} de 5 quehaceres completados`);
const pendingNames = (page: Page) => cards(page).evaluateAll((els) => els.map((el) => el.querySelector('input[type="checkbox"]')?.getAttribute('aria-label') ?? ''));

const doneSection = (page: Page) => card(page).getByTestId('chores-done-section');
const skippedSection = (page: Page) => card(page).getByTestId('chores-skipped-section');
const sectionButton = (section: Locator) => section.getByRole('button').first();
const row = (page: Page, name: string) => card(page).getByTestId('chore-resolved-row').filter({ hasText: name });
const undo = (page: Page, name: string) => card(page).getByRole('button', { name: `Deshacer: ${name}` });

/** Despliega una seccion si esta plegada. */
async function expand(section: Locator): Promise<void> {
  const header = sectionButton(section);
  await expect(header).toBeVisible();
  if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click();
  await expect(header).toHaveAttribute('aria-expanded', 'true');
}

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

  test('9a. con pendientes se abre «Quehaceres»: gráfica arriba y cada quehacer es una tarjeta de color con su icono, sin verde (spec 014 C1, C2; spec 015 C3, C12)', async () => {
    await expect(card(a.page)).toBeVisible({ timeout: 30_000 });
    await expect(cards(a.page)).toHaveCount(5);
    expect(await pendingNames(a.page)).toEqual(BASE);
    const seen = new Set<string>();
    for (const [index, name] of BASE.entries()) {
      await expect(chore(a.page, index)).toContainText(name);
      await expect(chore(a.page, index).locator('span[aria-hidden="true"] svg').first()).toHaveClass(new RegExp(ICONS[index]));
      const color = await background(a.page, index);
      expect(color, 'una tarjeta pendiente nunca es verde').not.toBe(GREEN);
      seen.add(color);
    }
    expect(seen.size, 'cada tarjeta toma un color distinto').toBe(5);
    await expect(card(a.page).getByRole('checkbox')).toHaveCount(5);

    // La grafica «Tu semana» esta arriba, antes que la lista, sin boton para abrirla.
    const chart = (await card(a.page).getByText('Tu semana').first().boundingBox())!;
    const first = (await chore(a.page, 0).boundingBox())!;
    expect(chart.y, 'la gráfica va antes que la primera tarjeta').toBeLessThan(first.y);
    // Aun no hay nada resuelto: no hay secciones.
    await expect(card(a.page).getByTestId('chores-resolved')).toHaveCount(0);
  });

  test('9b. arrastrar a la derecha cumple: la tarjeta sale, las siguientes suben y aparece en «Cumplidos hoy» plegada (spec 015 C4, C7)', async () => {
    const first = (await chore(a.page, 0).boundingBox())!;
    await mouseSwipe(a.page, 0, 1);
    await expect(cards(a.page)).toHaveCount(4);
    expect(await pendingNames(a.page)).toEqual(BASE.slice(1));
    // El segundo pasa a ocupar el lugar del primero.
    await expect
      .poll(async () => {
        const now = (await chore(a.page, 0).boundingBox())!;
        return Math.abs(now.x - first.x) + Math.abs(now.y - first.y);
      })
      .toBeLessThan(3);
    await expect(counter(a.page, 1)).toBeVisible();
    await expect(sectionButton(doneSection(a.page))).toHaveText(/Cumplidos hoy \(1\)/);
    await expect(sectionButton(doneSection(a.page))).toHaveAttribute('aria-expanded', 'false'); // plegada por defecto
  });

  test('9c. arrastrar a la izquierda marca no cumplido: sale de la lista, «No cumplidos» se abre sola y el motivo se elige ahí, sin diálogos y sin mover la lista (spec 015 C5, C6)', async () => {
    await mouseSwipe(a.page, 0, -1);
    await expect(cards(a.page)).toHaveCount(3);
    expect(await pendingNames(a.page)).toEqual(BASE.slice(2));
    await expect(counter(a.page, 1)).toBeVisible(); // no cumplido no suma

    await expect(sectionButton(skippedSection(a.page))).toHaveText(/No cumplidos \(1\)/);
    await expect(sectionButton(skippedSection(a.page))).toHaveAttribute('aria-expanded', 'true'); // se abre sola
    const reasons = row(a.page, BASE[1]).getByTestId('chore-reasons');
    await expect(reasons).toBeVisible();
    await expect(reasons.getByRole('button')).toHaveText(['Cansado', 'Agobiado', 'Enfermo', 'Otro']);
    await expect(a.page.getByRole('dialog'), 'sin pop-up').toHaveCount(0);
    expect(dialogs, 'ningún alert/confirm del navegador').toEqual([]);
    await expect(card(a.page).getByTestId('chore-card').getByTestId('chore-reasons'), 'los motivos nunca van en la lista de pendientes').toHaveCount(0);

    // Elegir el motivo no mueve ni cambia la lista de pendientes. Se mide dentro de su tarjeta: la posición en la
    // ventana también cambia si la página se desplaza para pulsar el botón o si aparece arriba el aviso de
    // sincronización pendiente, y nada de eso es lo que se comprueba aquí.
    const list = card(a.page).getByRole('list', { name: 'Quehaceres de hoy' });
    const inCard = () =>
      list.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const c = el.closest('[data-testid="chores-card"]')!.getBoundingClientRect();
        return { x: r.left - c.left, y: r.top - c.top, width: r.width, height: r.height };
      });
    const before = await inCard();
    await reasons.getByRole('button', { name: 'Cansado' }).click();
    await expect(reasons.getByRole('button', { name: 'Cansado' })).toHaveAttribute('aria-pressed', 'true');
    await expect(row(a.page, BASE[1]).getByTestId('chore-skip-reason')).toHaveText(/cansado/);
    const after = await inCard();
    expect(after, 'la lista de pendientes no cambia de tamaño ni de sitio').toEqual(before);
    expect(await pendingNames(a.page)).toEqual(BASE.slice(2));
    await expect(a.page.getByRole('dialog')).toHaveCount(0);
  });

  test('9d. un arrastre corto no cambia nada y la tarjeta vuelve a su sitio (spec 014 C6)', async () => {
    await mouseSwipe(a.page, 0, 1, 0.15);
    await expect(cards(a.page)).toHaveCount(3);
    await expect.poll(() => surface(a.page, 0).evaluate((el) => getComputedStyle(el).transform)).toMatch(NO_TRANSFORM);
    await mouseSwipe(a.page, 0, -1, 0.15);
    await expect(cards(a.page)).toHaveCount(3);
    await expect(counter(a.page, 1)).toBeVisible();
  });

  test('9e. lo cumplido y lo no cumplido con su motivo se guardan en el servidor (spec 014 C12)', async () => {
    await expect
      .poll(async () => {
        const day = await serverDay(session.userId);
        return { done: day?.completed?.map((c) => c.name), skipped: day?.skipped };
      }, { timeout: 20_000 })
      // `toEqual` no depende del orden de las claves (jsonb las reordena).
      .toEqual({ done: [BASE[0]], skipped: [{ choreId: 'chore-base-2', name: BASE[1], reason: 'cansado' }] });
  });

  test('9f. otro dispositivo ve pendientes y resueltos, cambia el motivo y llega al primero; otro usuario no ve nada (spec 014 C12)', async ({ browser }) => {
    const b = await bootDevice(browser, session, { kind: 'desktop' });
    try {
      await expect(card(b.page)).toBeVisible({ timeout: 30_000 }); // quedan pendientes: abre «Quehaceres»
      expect(await pendingNames(b.page)).toEqual(BASE.slice(2));
      await expect(sectionButton(doneSection(b.page))).toHaveText(/Cumplidos hoy \(1\)/);
      await expect(sectionButton(skippedSection(b.page))).toHaveText(/No cumplidos \(1\)/);
      await expand(skippedSection(b.page));
      await expect(row(b.page, BASE[1]).getByTestId('chore-skip-reason')).toHaveText(/cansado/);

      await row(b.page, BASE[1]).getByRole('button', { name: 'Agobiado' }).click();
      await waitSynced(b.page, 30_000);
      await pullByFocusUntil(a.page, async () => (await row(a.page, BASE[1]).getByTestId('chore-skip-reason').innerText()).includes('agobiado'));
      await expect(row(a.page, BASE[1]).getByTestId('chore-skip-reason')).toHaveText(/agobiado/);
      expect(relevantConsoleErrors(b.tap)).toEqual([]);
    } finally {
      await b.context.close();
    }

    const other = await sessionFor(userKey('s9-otro'));
    const c = await bootDevice(browser, other, { kind: 'desktop' });
    try {
      await expect(card(c.page)).toBeVisible({ timeout: 30_000 });
      await expect(cards(c.page)).toHaveCount(5);
      await expect(card(c.page).getByTestId('chores-resolved')).toHaveCount(0);
    } finally {
      await c.context.close();
    }
  });

  test('9g. «Deshacer» devuelve cada quehacer a su posición original y nunca está cumplido y no cumplido a la vez (spec 015 C8; spec 014 C9)', async () => {
    await expand(doneSection(a.page));
    await undo(a.page, BASE[0]).click(); // cumplido -> pendiente, primero de la lista
    expect(await pendingNames(a.page)).toEqual([BASE[0], ...BASE.slice(2)]);
    await undo(a.page, BASE[1]).click(); // no cumplido -> pendiente, segundo de la lista
    expect(await pendingNames(a.page)).toEqual(BASE);
    await expect(counter(a.page, 0)).toBeVisible();
    await expect(card(a.page).getByTestId('chores-resolved')).toHaveCount(0);

    // Un no cumplido que se cumple tiene que volver antes a pendiente: pasa de una seccion a la otra, nunca a las dos.
    await mouseSwipe(a.page, 3, -1);
    await expect(row(a.page, BASE[3])).toHaveCount(1);
    await undo(a.page, BASE[3]).click();
    await card(a.page).getByRole('checkbox', { name: BASE[3] }).click(); // click, no check(): al resolverse, la casilla sale de la lista
    await expect(row(a.page, BASE[3])).toHaveCount(1);
    await expect(skippedSection(a.page)).toHaveCount(0);
    await expect
      .poll(async () => {
        const day = await serverDay(session.userId);
        return { done: day?.completed?.map((c) => c.name), skipped: day?.skipped ?? null };
      }, { timeout: 20_000 })
      .toEqual({ done: [BASE[3]], skipped: null });
    await expand(doneSection(a.page));
    await undo(a.page, BASE[3]).click();
    expect(await pendingNames(a.page)).toEqual(BASE);
  });

  test('9h. con teclado: casilla, «No cumplido» y «Deshacer»; cada cambio se anuncia y el foco pasa a la siguiente tarjeta (spec 015 C10)', async () => {
    const live = card(a.page).getByTestId('chores-announcement');
    const focusedName = () => a.page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '');

    await card(a.page).getByRole('checkbox', { name: BASE[2] }).focus();
    await a.page.keyboard.press('Space');
    await expect(cards(a.page)).toHaveCount(4);
    await expect(live).toHaveText(`${BASE[2]}: pasó a Cumplidos hoy`);
    await expect.poll(focusedName, { message: 'el foco pasa a la siguiente tarjeta' }).toBe(BASE[3]);

    await card(a.page).getByRole('button', { name: `No cumplido: ${BASE[4]}` }).focus();
    await a.page.keyboard.press('Enter');
    await expect(cards(a.page)).toHaveCount(3);
    await expect(live).toHaveText(`${BASE[4]}: pasó a No cumplidos`);
    await expect.poll(focusedName, { message: 'era la última: el foco pasa a la anterior' }).toBe(BASE[3]);

    await undo(a.page, BASE[4]).focus();
    await a.page.keyboard.press('Enter');
    await expect(live).toHaveText(`${BASE[4]}: de nuevo pendiente`);
    await expect(live).toHaveAttribute('aria-live', 'polite');
    await expand(doneSection(a.page));
    await undo(a.page, BASE[2]).click();
    expect(await pendingNames(a.page)).toEqual(BASE);
  });

  test('9i. con movimiento reducido la tarjeta no anima su desplazamiento y el cambio es inmediato (spec 014 C14, spec 015 C15)', async () => {
    const transitioned = () => surface(a.page, 0).evaluate((el) => getComputedStyle(el).transitionProperty);
    await a.page.emulateMedia({ reducedMotion: 'no-preference' });
    expect(await transitioned(), 'con movimiento normal sí anima el desplazamiento').toContain('transform');
    await a.page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await transitioned(), 'con movimiento reducido no anima transform').not.toContain('transform');
    await mouseSwipe(a.page, 0, 1);
    await expect(cards(a.page)).toHaveCount(4); // el cambio es inmediato
    await expect(surface(a.page, 0)).toHaveCSS('transform', NO_TRANSFORM);
    await expand(doneSection(a.page));
    await undo(a.page, BASE[0]).click();
    await a.page.emulateMedia({ reducedMotion: 'no-preference' });
  });

  test('9j. de 320 a 1440 px no hay desplazamiento horizontal y cada control mide al menos 44 x 44 (spec 014 C15, spec 015 C13)', async () => {
    // Estado con todo a la vista: un cumplido, un no cumplido con motivos y pendientes.
    await mouseSwipe(a.page, 0, 1);
    await mouseSwipe(a.page, 0, -1);
    await expand(doneSection(a.page));
    await expand(skippedSection(a.page));
    await expect(cards(a.page)).toHaveCount(3);

    for (const width of [320, 360, 390, 768, 1024, 1440]) {
      await a.page.setViewportSize({ width, height: 900 });
      await expect(row(a.page, BASE[1]).getByTestId('chore-reasons')).toBeVisible();
      const overflow = await a.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `sin desplazamiento horizontal a ${width} px`).toBeLessThanOrEqual(0);

      const small: string[] = [];
      const controls = card(a.page).locator('[data-testid="chore-card"] input[type="checkbox"], [data-testid="chore-card"] button, [data-testid="chores-resolved"] button');
      for (let i = 0; i < (await controls.count()); i += 1) {
        const box = (await controls.nth(i).boundingBox())!;
        // La casilla nativa va dentro de un area de 44 x 44; se mide el area (su etiqueta), no el input escalado.
        const target = (await controls.nth(i).evaluate((el) => el.tagName)) === 'INPUT' ? (await controls.nth(i).locator('xpath=..').boundingBox())! : box;
        if (target.width < 43.5 || target.height < 43.5) small.push(`${i}: ${Math.round(target.width)}x${Math.round(target.height)}`);
      }
      expect(small, `controles menores de 44 px a ${width} px`).toEqual([]);

      const outside = await card(a.page).evaluate((el, vw) => Array.from(el.querySelectorAll('[data-testid="chore-card"], [data-testid="chore-resolved-row"]')).filter((c) => c.getBoundingClientRect().right > vw + 0.5).length, width);
      expect(outside, `tarjetas o filas fuera de pantalla a ${width} px`).toBe(0);

      // En móvil, al llegar al final de la pestaña (con las secciones desplegadas) el último contenido queda sobre la barra inferior.
      if (width < 1024) {
        await a.page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await a.page.waitForTimeout(150);
        const bar = (await a.page.getByRole('navigation', { name: 'Navegación móvil' }).locator('.glass').first().boundingBox())!;
        const last = (await a.page.locator('footer > div').last().boundingBox())!;
        expect(last.y + last.height, `el final de la pestaña queda sobre la barra inferior a ${width} px`).toBeLessThanOrEqual(bar.y);
        await a.page.evaluate(() => window.scrollTo(0, 0));
      }
    }
    await a.page.setViewportSize({ width: 1440, height: 960 });
  });

  test('9k. en escritorio las tarjetas pendientes van en dos columnas y se guarda la captura', async () => {
    await expect(card(a.page).getByRole('list', { name: 'Quehaceres de hoy' })).toBeVisible();
    const first = (await chore(a.page, 0).boundingBox())!;
    const second = (await chore(a.page, 1).boundingBox())!;
    expect(Math.abs(first.y - second.y), 'la primera y la segunda comparten fila').toBeLessThan(4);
    expect(second.x).toBeGreaterThan(first.x + first.width - 1);
    await card(a.page).scrollIntoViewIfNeeded();
    await evidence(a.page, '09-quehaceres-deslizables-desktop');
    expect(relevantConsoleErrors(a.tap)).toEqual([]);
  });

  test('9l. en el móvil se desliza con el dedo, el motivo se toca en «No cumplidos» y arrastrar en vertical sigue desplazando la página (spec 014 C4, C5, C15)', async ({ browser }) => {
    const fresh = await sessionFor(userKey('s9-movil'));
    const d = await bootDevice(browser, fresh, { kind: 'mobile' });
    try {
      const cdp = await d.context.newCDPSession(d.page);
      await expect(card(d.page)).toBeVisible({ timeout: 30_000 });
      await expect(cards(d.page)).toHaveCount(5);

      const reach = async (index: number, dir: 1 | -1) => {
        await chore(d.page, index).scrollIntoViewIfNeeded();
        const name = (await nameBlock(d.page, index).boundingBox())!;
        const width = (await surface(d.page, index).boundingBox())!.width;
        const y = name.y + name.height / 2;
        const x = dir === 1 ? name.x + 6 : name.x + name.width - 6;
        return { from: { x, y }, to: { x: x + dir * width * 0.45, y } };
      };

      // Derecha con el dedo: cumple y sale de la lista.
      const right = await reach(0, 1);
      await touchDrag(cdp, right.from, right.to);
      await expect(cards(d.page)).toHaveCount(4);
      expect(await pendingNames(d.page)).toEqual(BASE.slice(1));

      // Izquierda con el dedo: no cumplido; el motivo se toca en su fila.
      const left = await reach(0, -1);
      await touchDrag(cdp, left.from, left.to);
      await expect(cards(d.page)).toHaveCount(3);
      await expect(sectionButton(skippedSection(d.page))).toHaveAttribute('aria-expanded', 'true');
      const chip = row(d.page, BASE[1]).getByRole('button', { name: 'Enfermo' });
      await chip.scrollIntoViewIfNeeded();
      // El toque va por la MISMA via que los arrastres: mezclar dos canales tactiles confunde al navegador.
      await d.page.waitForTimeout(1_000);
      await touchTap(cdp, await centerOf(chip));
      await expect(chip).toHaveAttribute('aria-pressed', 'true');
      await expect(d.page.getByRole('dialog')).toHaveCount(0);
      await evidence(d.page, '09-quehaceres-deslizables-mobile');

      // Un arrastre vertical desplaza la pagina y no resuelve ningun quehacer.
      await d.page.evaluate(() => window.scrollTo(0, 0));
      const before = await d.page.evaluate(() => window.scrollY);
      const target = chore(d.page, 0);
      await target.scrollIntoViewIfNeeded();
      const start = await centerOf(nameBlock(d.page, 0));
      await touchDrag(cdp, start, { x: start.x + 6, y: Math.max(40, start.y - 220) }, 16);
      await expect.poll(() => d.page.evaluate(() => window.scrollY), { message: 'la página se desplaza' }).toBeGreaterThan(before);
      await expect(cards(d.page)).toHaveCount(3);
      await expect(counter(d.page, 1)).toBeVisible();
      expect(relevantConsoleErrors(d.tap)).toEqual([]);
    } finally {
      await d.context.close();
    }
  });
});
