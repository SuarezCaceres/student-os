import { expect, test, type Locator, type Page } from '@playwright/test';
import { bootDevice, evidence, openTab, pullByFocusUntil, relevantConsoleErrors, sessionFor, syncRecordsOf, userKey, type Device, type TestSession } from './support/harness';

/**
 * Escenario 10 - Tarjeta de Kanban con prioridad, estado y asignados editables (spec 016). En el PC se cambia la
 * prioridad y el estado desde la propia tarjeta, se anotan personas y subtareas; el movil lo recibe tras sincronizar.
 * Tambien se comprueba que los desplegables no quedan tapados ni arrastran la tarjeta, que se manejan con teclado,
 * que de 320 a 1440 px no hay desborde y que «Urgente» tiene contraste suficiente en claro y en oscuro.
 */
test.describe.configure({ mode: 'serial' });

const TASK = 'Entregar informe final';
const SECOND = 'Preparar la exposicion';
const LONG_NAME = 'M'.repeat(30);
const WIDTHS = [320, 360, 390, 768, 900, 1024, 1280, 1440];

/** Opcion de un desplegable de la tarjeta (el filtro de prioridad del tablero tambien es un select con opciones). */
const option = (page: Page, name: string): Locator => page.getByRole('listbox').getByRole('option', { name, exact: true });
const card = (page: Page, title = TASK): Locator => page.locator('article', { hasText: title });
const priorityButton = (page: Page, title = TASK) => card(page, title).getByRole('button', { name: /^Prioridad:/ });
const statusButton = (page: Page, title = TASK) => card(page, title).getByRole('button', { name: /^Estado:/ });

async function addTask(page: Page, title: string): Promise<void> {
  const input = page.getByLabel('Agregar tarea en Por hacer');
  await input.fill(title);
  await input.press('Enter');
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
}

async function taskData(userId: string, title = TASK): Promise<Record<string, unknown> | undefined> {
  const rows = await syncRecordsOf(userId, 'kanban');
  return rows.find((r) => r.deletedAt === null && (r.data as { title?: string } | null)?.title === title)?.data as Record<string, unknown> | undefined;
}

/** Contraste WCAG entre dos colores `rgb(...)` calculados por el navegador. */
function contrastScript(): string {
  return `(() => {
    const parse = (c) => (c.match(/[\\d.]+/g) || []).slice(0, 3).map(Number);
    const lum = ([r, g, b]) => [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    const el = document.querySelector('article .t-badge-urgent');
    const cs = getComputedStyle(el);
    const [a, b] = [lum(parse(cs.color)), lum(parse(cs.backgroundColor))].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  })()`;
}

test.describe('10. Tarjeta de Kanban con prioridad, estado y asignados', () => {
  let session: TestSession;
  let desktop: Device;
  let mobile: Device;

  test.beforeAll(async ({ browser }) => {
    session = await sessionFor(userKey('s10'));
    desktop = await bootDevice(browser, session, { kind: 'desktop' });
    mobile = await bootDevice(browser, session, { kind: 'mobile' });
  });

  test.afterAll(async () => {
    await desktop?.context.close();
    await mobile?.context.close();
  });

  test('10a. En el PC se cambia la prioridad y el estado desde la tarjeta y se anotan personas y subtareas', async () => {
    const page = desktop.page;
    await openTab(page, 'Kanban');
    await addTask(page, TASK);

    // Prioridad: Media (por defecto) -> Urgente.
    await expect(priorityButton(page)).toHaveAttribute('aria-label', 'Prioridad: Media');
    await priorityButton(page).click();
    await option(page, 'Urgente').click();
    await expect(priorityButton(page)).toHaveAttribute('aria-label', 'Prioridad: Urgente');
    await expect.poll(async () => (await taskData(session.userId))?.priority, { timeout: 20_000 }).toBe('urgente');

    // Estado: Por hacer -> En progreso; la tarjeta cambia de columna.
    await statusButton(page).click();
    await option(page, 'En progreso').click();
    const inProgress = page.getByRole('heading', { name: 'En progreso', exact: true, level: 3 }).locator('xpath=ancestor::div[contains(@class,"rounded-[20px]")][1]');
    await expect(inProgress.locator('article', { hasText: TASK })).toBeVisible();
    await expect.poll(async () => (await taskData(session.userId))?.status, { timeout: 20_000 }).toBe('in_progress');

    // Asignados: tres personas, una con 30 caracteres anchos, y el campo se cierra con Escape.
    const c = card(page);
    await c.getByRole('button', { name: 'Añadir persona' }).click();
    for (const name of ['Chloe', 'Ana Ruiz', LONG_NAME]) {
      await c.getByRole('textbox', { name: 'Nombre de la persona' }).fill(name);
      await c.getByRole('textbox', { name: 'Nombre de la persona' }).press('Enter');
      await expect(c.getByRole('button', { name: `Quitar a ${name}` })).toBeVisible();
    }
    await c.getByRole('textbox', { name: 'Nombre de la persona' }).press('Escape');
    await expect(c.getByRole('button', { name: 'Añadir persona' })).toBeFocused();

    // Subtareas: dos, y se marca la primera.
    await c.getByRole('button', { name: 'Agregar subtareas' }).click();
    for (const text of ['Redactar el informe', 'Revisar la bibliografia']) {
      await c.getByRole('textbox', { name: 'Nueva subtarea' }).fill(text);
      await c.getByRole('textbox', { name: 'Nueva subtarea' }).press('Enter');
    }
    await c.getByRole('checkbox', { name: 'Redactar el informe' }).check();
    await expect(c.getByRole('button', { name: 'Subtareas: 1 de 2, 50%' })).toBeVisible();
    await expect(c.locator('.k-tree-item')).toHaveCount(2);

    await expect
      .poll(async () => (await taskData(session.userId))?.assignees, { timeout: 20_000 })
      .toEqual(['Chloe', 'Ana Ruiz', LONG_NAME]);
    await evidence(page, '10-kanban-detalle-desktop');
  });

  test('10b. El movil recibe la prioridad, el estado, las personas y las subtareas', async () => {
    const page = mobile.page;
    await openTab(page, 'Kanban');
    await page.getByRole('tab', { name: /En curso/ }).click();
    const attempts = await pullByFocusUntil(page, () => card(page).getByRole('button', { name: 'Subtareas: 1 de 2, 50%' }).isVisible());
    await expect(priorityButton(page)).toHaveAttribute('aria-label', 'Prioridad: Urgente');
    await expect(statusButton(page)).toHaveAttribute('aria-label', 'Estado: En progreso');
    for (const name of ['Chloe', 'Ana Ruiz', LONG_NAME]) await expect(card(page).getByRole('button', { name: `Quitar a ${name}` })).toBeVisible();
    await evidence(page, '10-kanban-detalle-mobile');
    expect(attempts).toBeLessThan(12);
  });

  test('10c. Un cambio hecho en el movil (prioridad y estado) llega al PC', async () => {
    const page = mobile.page;
    await priorityButton(page).click();
    await option(page, 'Alta').tap();
    await statusButton(page).click();
    await option(page, 'Completado').tap();
    await expect.poll(async () => (await taskData(session.userId))?.status, { timeout: 20_000 }).toBe('done');
    expect((await taskData(session.userId))?.priority).toBe('alta');

    await openTab(desktop.page, 'Kanban');
    await pullByFocusUntil(desktop.page, () => priorityButton(desktop.page).getAttribute('aria-label').then((l) => l === 'Prioridad: Alta'));
    await expect(statusButton(desktop.page)).toHaveAttribute('aria-label', 'Estado: Completado');
    // Se deja como estaba para el resto del escenario.
    await priorityButton(desktop.page).click();
    await option(desktop.page, 'Urgente').click();
    await statusButton(desktop.page).click();
    await option(desktop.page, 'En progreso').click();
    await expect.poll(async () => (await taskData(session.userId))?.status, { timeout: 20_000 }).toBe('in_progress');
  });

  test('10d. Los desplegables se manejan con teclado y devuelven el foco', async () => {
    const page = desktop.page;
    await priorityButton(page).focus();
    await page.keyboard.press('Enter');
    const list = page.getByRole('listbox', { name: 'Prioridad' });
    await expect(list).toBeFocused();
    await page.keyboard.press('ArrowDown'); // Urgente -> Alta
    await page.keyboard.press('Enter');
    await expect(priorityButton(page)).toHaveAttribute('aria-label', 'Prioridad: Alta');
    await expect(priorityButton(page)).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(list).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(list).toHaveCount(0);
    await expect(priorityButton(page)).toBeFocused();
    await expect(priorityButton(page)).toHaveAttribute('aria-label', 'Prioridad: Alta');

    // Se vuelve a Urgente con el teclado (Inicio).
    await page.keyboard.press('Enter');
    await page.keyboard.press('Home');
    await page.keyboard.press('Enter');
    await expect(priorityButton(page)).toHaveAttribute('aria-label', 'Prioridad: Urgente');
    await expect.poll(async () => (await taskData(session.userId))?.priority, { timeout: 20_000 }).toBe('urgente');

    // El menu «⋯» tambien: se abre, se cierra con Escape y no elimina nada.
    await card(page).getByRole('button', { name: `Acciones de la tarea: ${TASK}` }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menuitem', { name: `Eliminar tarea: ${TASK}` })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(card(page)).toHaveCount(1);
  });

  test('10e. El desplegable abierto no queda tapado por otra tarjeta y la tarjeta no se arrastra', async () => {
    const page = desktop.page;
    // Una segunda tarea en la misma columna, justo debajo de la primera.
    await page.getByLabel('Agregar tarea en En progreso').fill(SECOND);
    await page.getByLabel('Agregar tarea en En progreso').press('Enter');
    await expect(page.getByRole('heading', { name: SECOND })).toBeVisible();

    for (const [button, label] of [
      [statusButton(page), 'Estado'],
      [priorityButton(page), 'Prioridad'],
    ] as const) {
      await button.click();
      const list = page.getByRole('listbox', { name: label });
      await expect(list).toBeVisible();
      const box = (await list.boundingBox())!;
      const view = page.viewportSize()!;
      expect(box.x, `${label}: borde izquierdo`).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, `${label}: borde derecho`).toBeLessThanOrEqual(view.width);
      // El punto central de cada opcion es la propia opcion y no la tarjeta de abajo.
      for (const option of await list.getByRole('option').all()) {
        const o = (await option.boundingBox())!;
        const onTop = await option.evaluate((el, p) => el.contains(document.elementFromPoint(p.x, p.y)), { x: o.x + o.width / 2, y: o.y + o.height / 2 });
        expect(onTop, `${label}: opcion tapada`).toBe(true);
      }
      await expect(card(page)).toHaveAttribute('draggable', 'false');
      await evidence(page, `10-kanban-${label.toLowerCase()}-abierto`);
      await page.keyboard.press('Escape');
      await expect(card(page)).toHaveAttribute('draggable', 'true');
    }
  });

  test('10f. De 320 a 1440 px no hay desborde, los controles miden 44x44 y las personas largas no se salen', async () => {
    const page = desktop.page;
    const problems: string[] = [];
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await openTab(page, 'Kanban');
      if (width < 1024) await page.getByRole('tab', { name: /En (curso|progreso)/ }).click();
      await expect(card(page)).toBeVisible();
      const result = await page.evaluate((title) => {
        const doc = document.documentElement;
        const article = [...document.querySelectorAll('article')].find((a) => a.textContent?.includes(title)) as HTMLElement;
        const box = article.getBoundingClientRect();
        const small: string[] = [];
        for (const el of article.querySelectorAll<HTMLElement>('button, input[type="text"], [role="option"]')) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          if (r.width < 43.5 || r.height < 43.5) small.push(`${el.getAttribute('aria-label') ?? el.textContent?.trim() ?? el.tagName} (${Math.round(r.width)}x${Math.round(r.height)})`);
        }
        const chips = [...article.querySelectorAll<HTMLElement>('ul[aria-label="Personas asignadas"] li')];
        const wide = [...article.querySelectorAll<HTMLElement>('*')]
          .filter((el) => el.getBoundingClientRect().right > box.right + 0.5)
          .map((el) => `${el.tagName.toLowerCase()}${el.getAttribute('aria-label') ? `[${el.getAttribute('aria-label')}]` : ''}.${String(el.className).split(' ').slice(0, 3).join('.')}`);
        return {
          wide: wide.slice(0, 6),
          pageOverflow: doc.scrollWidth - doc.clientWidth,
          cardOverflow: article.scrollWidth - article.clientWidth,
          chipOutside: chips.filter((chip) => chip.getBoundingClientRect().right > box.right + 0.5).length,
          small,
        };
      }, TASK);
      if (result.pageOverflow > 0) problems.push(`${width}px: desplazamiento horizontal de la pagina (${result.pageOverflow})`);
      if (result.cardOverflow > 0) problems.push(`${width}px: la tarjeta desborda (${result.cardOverflow}): ${result.wide.join(' | ')}`);
      if (result.chipOutside > 0) problems.push(`${width}px: ${result.chipOutside} chip(s) fuera de la tarjeta`);
      if (result.small.length > 0) problems.push(`${width}px: controles pequenos: ${result.small.join(', ')}`);
      if (width === 320 || width === 768 || width === 1024 || width === 1440) await evidence(page, `10-kanban-ancho-${width}`);
    }
    await page.setViewportSize({ width: 1440, height: 960 });
    expect(problems).toEqual([]);
  });

  test('10g. «Urgente» tiene contraste suficiente en claro y en oscuro y se distingue de «Alta»', async () => {
    const page = desktop.page;
    await openTab(page, 'Kanban');
    await expect(priorityButton(page)).toHaveAttribute('aria-label', 'Prioridad: Urgente');
    // La app arranca en oscuro: se fuerza cada tema por separado y se deja la pagina como estaba.
    const wasDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    const setDark = (dark: boolean) => page.evaluate((on) => document.documentElement.classList.toggle('dark', on), dark);
    await setDark(false);
    const light = await page.evaluate<number>(contrastScript());
    await evidence(page, '10-kanban-urgente-claro');
    await setDark(true);
    const dark = await page.evaluate<number>(contrastScript());
    await evidence(page, '10-kanban-urgente-oscuro');
    await setDark(wasDark);
    expect(light, 'contraste en claro').toBeGreaterThanOrEqual(4.5);
    expect(dark, 'contraste en oscuro').toBeGreaterThanOrEqual(4.5);

    // Segunda tarea en «Alta»: la insignia de Urgente y la de Alta no se parecen.
    await priorityButton(page, SECOND).click();
    await option(page, 'Alta').click();
    const bg = (title: string) => priorityButton(page, title).locator('.t-badge').evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(await bg(TASK)).not.toBe(await bg(SECOND));
    await expect(priorityButton(page, TASK).locator('svg').first()).toBeVisible();
  });

  test('10h. Eliminar desde el menu «⋯» borra la tarea tambien en la nube', async () => {
    const page = desktop.page;
    await card(page, SECOND).getByRole('button', { name: `Acciones de la tarea: ${SECOND}` }).click();
    await page.getByRole('menuitem', { name: `Eliminar tarea: ${SECOND}` }).click();
    await expect(card(page, SECOND)).toHaveCount(0);
    await expect.poll(async () => (await taskData(session.userId, SECOND)) === undefined, { timeout: 20_000 }).toBe(true);
    await expect(card(page)).toHaveCount(1);
  });

  test('10i. Sin errores de consola relevantes', async () => {
    expect(relevantConsoleErrors(desktop.tap)).toEqual([]);
    expect(relevantConsoleErrors(mobile.tap)).toEqual([]);
  });
});
