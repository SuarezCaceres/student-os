import { expect, test } from '@playwright/test';
import { bootDevice, evidence, openTab, relevantConsoleErrors, serverHas, sessionFor, userKey, type Device, type TestSession } from './support/harness';

/**
 * Escenario 13 - Rediseno de Aprendizaje (spec 019). La semana actual sale de la fecha de inicio del semestre (18
 * semanas): al fijarla, la app deja de decir «Semana 1», lo ve el otro dispositivo y Universidad usa esa semana. La
 * linea de tiempo es una sola fila, la nota es una tarjeta con editor y el «+» agrega fuentes.
 */
test.describe.configure({ mode: 'serial' });

/** Hoy menos `days` dias, en hora local, como AAAA-MM-DD (lo que escribe un `<input type="date">`). */
const isoDaysAgo = (days: number): string => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const START = isoDaysAgo(16 * 7); // 112 dias atras -> semana 17

test.describe('13. rediseno de Aprendizaje', () => {
  let session: TestSession;
  let a: Device;

  test.beforeAll(async ({ browser }) => {
    session = await sessionFor(userKey('s13'));
    a = await bootDevice(browser, session, { kind: 'desktop' });
  });

  test.afterAll(async () => {
    await a?.context.close();
  });

  test('13a. sin fecha avisa, la linea de tiempo es una fila de 18 semanas y no hay cuadro de texto grande (C5, C6)', async () => {
    await openTab(a.page, 'Aprendizaje');
    await expect(a.page.getByText('Configura cuándo empezó tu semestre')).toBeVisible();
    const tabs = a.page.getByRole('tablist', { name: /Seleccionar semana/ }).getByRole('tab');
    await expect(tabs).toHaveCount(18);
    await expect(a.page.getByRole('tab', { name: /^Semana 1(,|$)/ })).toHaveAttribute('aria-selected', 'true');
    await expect(a.page.locator('textarea')).toHaveCount(0);
    // Una sola fila: todas las semanas comparten la misma altura de pantalla.
    const tops = await tabs.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
  });

  test('13b. fijar la fecha de inicio lleva a la semana 17 y avisa si la fecha no es valida (C4)', async () => {
    await a.page.getByRole('button', { name: 'Configurar' }).click();
    await a.page.getByRole('button', { name: 'Guardar fecha' }).click();
    await expect(a.page.getByRole('alert')).toContainText('fecha válida');

    await a.page.getByLabel('Fecha de inicio del semestre').fill(START);
    await a.page.getByRole('button', { name: 'Guardar fecha' }).click();
    await expect(a.page.getByRole('tab', { name: /^Semana 17(,|$)/ })).toHaveAttribute('aria-selected', 'true');
    await expect(a.page.getByText(/semana\s*17\s*de 18/)).toBeVisible();
    await evidence(a.page, '13-aprendizaje-semana-17');
  });

  test('13c. Universidad usa la semana 17 y la fecha llega al servidor (C1, C13)', async () => {
    await openTab(a.page, 'Universidad');
    await expect(a.page.getByLabel('Nueva entrega para la semana 17')).toBeVisible();
    await expect.poll(() => serverHas(session.userId, 'profile', START), { timeout: 20_000 }).toBe(true);
  });

  test('13d. el otro dispositivo entra directo en la semana 17 (C4)', async ({ browser }) => {
    const m = await bootDevice(browser, session, { kind: 'mobile' });
    try {
      await openTab(m.page, 'Aprendizaje');
      await expect(m.page.getByRole('tab', { name: /^Semana 17(,|$)/ })).toHaveAttribute('aria-selected', 'true');
      await expect(m.page.getByText(/semana\s*17\s*de 18/)).toBeVisible();
      // La pagina no se desplaza de lado en movil (C6).
      expect(await m.page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      await evidence(m.page, '13-aprendizaje-movil');
    } finally {
      await m.context.close();
    }
  });

  test('13e. la nota es una tarjeta: se edita en un editor con prompts y la vista previa se actualiza (C9)', async () => {
    await openTab(a.page, 'Aprendizaje');
    await a.page.getByRole('button', { name: /Nota de la semana/ }).click();
    const dialog = a.page.getByRole('dialog');
    await dialog.getByLabel(/Nota de aprendizaje de la semana 17/).fill('Hoy repase sharding con hash key.');
    await dialog.getByRole('button', { name: /Analogía del mundo real/ }).click();
    await dialog.getByRole('button', { name: 'Listo' }).click();

    const note = a.page.getByRole('button', { name: /Nota de la semana/ });
    await expect(note).toContainText('Hoy repase sharding con hash key.');
    await expect(note).toContainText('Editar');
    await evidence(a.page, '13-aprendizaje-nota');
  });

  test('13f. el «+» agrega una fuente y el pop-up de guardado ya no la contiene (C11, C12)', async () => {
    await a.page.getByRole('button', { name: 'Agregar fuente' }).click();
    await a.page.getByLabel(/Título del recurso/).fill('Video de sharding');
    await a.page.getByRole('button', { name: 'Guardar Fuente' }).click();
    await expect(a.page.getByText('Video de sharding')).toBeVisible();

    await a.page.getByRole('button', { name: /Guardar reflexiones de la semana 17/ }).click();
    const dialog = a.page.getByRole('dialog');
    await expect(dialog.getByText(/Nueva Fuente/)).toHaveCount(0);
    await expect(dialog.getByText('Video de sharding')).toHaveCount(0);
    await dialog.getByRole('button', { name: /Confirmar y Guardar Semana 17/ }).click();
    await expect.poll(() => serverHas(session.userId, 'learning', 'Video de sharding'), { timeout: 20_000 }).toBe(true);
  });

  test('13g. ir a otra semana y volver con «Ir a la semana actual» (C7)', async () => {
    await a.page.getByRole('tab', { name: /^Semana 3(,|$)/ }).click();
    await a.page.getByRole('button', { name: /Ir a la semana actual \(17\)/ }).click();
    await expect(a.page.getByRole('tab', { name: /^Semana 17(,|$)/ })).toHaveAttribute('aria-selected', 'true');
  });

  test('13h. sin consola con errores', async () => {
    expect(relevantConsoleErrors(a.tap)).toEqual([]);
  });
});
