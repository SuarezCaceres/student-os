import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  PageTap,
  WEB,
  apiFetch,
  bootDevice,
  control,
  evidence,
  newContext,
  openTab,
  relevantConsoleErrors,
  sessionFor,
  syncRecordsOf,
  userKey,
  waitSynced,
  type TestSession,
} from './support/harness';

/**
 * Escenario 17 - Horario de gym por semana, por mes o fijo (spec 026). Las fechas se calculan desde hoy, así que la
 * prueba vale cualquier día. El horario habitual de ejemplo son los días de mañana y de dentro de tres días.
 */
test.describe.configure({ mode: 'serial' });

const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

const dateIn = (offset: number, hour = 12): Date => {
  const d = new Date();
  d.setHours(hour, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d;
};
const dayIn = (offset: number): string => DAYS[dateIn(offset).getDay()];
const isoIn = (offset: number): string => {
  const d = dateIn(offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** «domingo 20 de diciembre», con el año si no es el actual. Escrita aparte del código de la app a propósito. */
const written = (offset: number): string => {
  const d = dateIn(offset);
  const text = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' }).format(d).replace(',', '');
  return d.getFullYear() === new Date().getFullYear() ? text : `${text} de ${d.getFullYear()}`;
};
const daysToSunday = (7 - new Date().getDay()) % 7;

const CHEST = dayIn(1); // habitual
const EXTRA = dayIn(2); // descanso habitual
const BACK = dayIn(3); // habitual

const routine = (id: string, name: string, dayOfWeek: string) => ({
  id, name, dayOfWeek, tag: 'Fuerza',
  exercises: [{ id: `${id}-ex`, name: `Ejercicio ${name}`, sets: 2, reps: '8', weightKg: 50, personalRecordKg: 60, completedSets: [true, true] }],
});

/** Perfil como el de antes de esta spec: sin horas guardadas ni horarios temporales. */
async function seedGym(session: TestSession): Promise<void> {
  const base = { updatedAt: new Date().toISOString(), deletedAt: null, rev: 0, collection: 'gym' };
  const profile = {
    gymType: 'smart_fit', trainingDaysCount: 2, selectedDays: [CHEST, BACK], goal: 'fuerza', experience: 'intermedio',
    heightCm: 174, weightKg: 72, bmi: 23.8, bmiCategory: 'normal', defaultSessionMinutes: 60, configuredAt: new Date().toISOString(),
  };
  const res = await apiFetch('/sync/push', session.accessToken, {
    method: 'POST',
    body: JSON.stringify({
      changes: [
        { ...base, id: 'gym-profile', data: { kind: 'profile', value: profile } },
        ...[routine('r-pecho', 'Pecho E2E', CHEST), routine('r-espalda', 'Espalda E2E', BACK)].map((value) => ({
          ...base, id: value.id, data: { kind: 'routine', value },
        })),
      ],
    }),
  });
  expect(res.status, res.text).toBeLessThan(300);
}

type GymRecord = { kind: string; value: Record<string, unknown> };
const gymRecord = async (session: TestSession, id: string) =>
  ((await syncRecordsOf(session.userId, 'gym')).find((r) => r.id === id)?.data as GymRecord | undefined)?.value;

const dialogOf = (page: Page): Locator => page.getByRole('dialog', { name: /Configurar horario/ });
const dayButton = (dialog: Locator, day: string): Locator => dialog.getByRole('button', { name: new RegExp(`^${day}\\b`) });
const openSchedule = async (page: Page): Promise<Locator> => {
  await page.getByRole('button', { name: 'Configurar horario' }).click();
  await expect(dialogOf(page)).toBeVisible();
  return dialogOf(page);
};

test.describe('17. horario de gym temporal', () => {
  test('17a. se elige la vigencia con sus fechas, se añade un día, viaja a otro dispositivo y se puede volver al habitual (C1, C2, C5, C7, C8, C12)', async ({ browser }) => {
    const session = await sessionFor(userKey('s17a'));
    await seedGym(session);
    const a = await bootDevice(browser, session, { kind: 'desktop' });
    await openTab(a.page, 'Gym');
    const routinesBefore = [await gymRecord(session, 'r-pecho'), await gymRecord(session, 'r-espalda')];

    const dialog = await openSchedule(a.page);
    const summary = dialog.getByRole('region', { name: /^Resumen del horario/ });
    for (const [scope, end] of [
      ['Solo esta semana', written(daysToSunday)],
      ['Siempre', 'Sin límite'],
      ['Un mes (4 semanas)', written(27)],
    ]) {
      await dialog.getByRole('radio', { name: scope }).check();
      await expect(summary).toContainText(`Hoy, ${written(0)}`);
      await expect(summary).toContainText(end);
    }

    await dayButton(dialog, CHEST).click();
    await dayButton(dialog, EXTRA).click();
    await dialog.getByLabel(`Rutina que repites el ${EXTRA.toLowerCase()}`).selectOption({ value: BACK });
    await evidence(a.page, '17-configurar-horario');
    await dialog.getByRole('button', { name: /^Guardar hasta el/ }).click();
    await expect(dialog).toHaveCount(0);

    const heading = `Horario temporal hasta el ${written(27)}`;
    await expect(a.page.getByRole('heading', { name: heading })).toBeVisible();
    await expect(a.page.getByRole('list', { name: 'Días del horario temporal' })).toContainText('Espalda E2E');
    await evidence(a.page, '17-horario-temporal-activo');

    await expect.poll(async () => (await gymRecord(session, 'gym-profile'))?.scheduleOverrides, { timeout: 20_000 }).toMatchObject([
      { scope: 'month', startDate: isoIn(0), endDate: isoIn(27) },
    ]);
    expect((await gymRecord(session, 'gym-profile'))?.selectedDays).toEqual([CHEST, BACK]);
    expect([await gymRecord(session, 'r-pecho'), await gymRecord(session, 'r-espalda')]).toEqual(routinesBefore);

    const b = await bootDevice(browser, session, { kind: 'mobile' });
    await openTab(b.page, 'Gym');
    await expect(b.page.getByRole('heading', { name: heading })).toBeVisible();
    await expect(b.page.getByRole('list', { name: 'Días del horario temporal' }).getByRole('listitem')).toHaveCount(2);
    await b.context.close();

    await a.page.getByRole('button', { name: 'Volver al habitual' }).click();
    await a.page.getByRole('button', { name: 'Sí, volver al habitual' }).click();
    await expect(a.page.getByRole('heading', { name: heading })).toHaveCount(0);
    await expect.poll(async () => (await gymRecord(session, 'gym-profile'))?.scheduleOverrides, { timeout: 20_000 }).toEqual([]);
    expect(a.tap.pageErrors).toEqual([]);
    expect(relevantConsoleErrors(a.tap)).toEqual([]);
    await a.context.close();
  });

  test('17b. en Google las sesiones temporales solo existen en la vigencia, las habituales siguen después y lo pasado no cambia (C8, C9, C10)', async ({ browser }) => {
    const key = userKey('s17b');
    const email = `${key}@e2e.test`;
    await control('/supabase/config', { loginUserKey: key });
    const session = await sessionFor(key);
    await seedGym(session);
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    for (const [id, name, offset] of [['e2e-pecho', 'Pecho E2E', 1 - 21], ['e2e-espalda', 'Espalda E2E', 3 - 21]] as const) {
      const at = (hour: number) => ({ dateTime: dateIn(offset, hour).toISOString(), timeZone });
      await control('/google/seed', {
        email,
        event: { id, summary: `Gym: ${name}`, start: at(18), end: at(19), recurrence: [`RRULE:FREQ=WEEKLY;BYDAY=${CODES[dateIn(offset).getDay()]}`] },
      });
    }

    /** Sesiones de gym que se ven en Google entre dos días contados desde hoy: «+2 Gym: Espalda E2E». */
    const sessions = async (from: number, to: number): Promise<string[]> => {
      const query = new URLSearchParams({ timeMin: dateIn(from, 0).toISOString(), timeMax: dateIn(to + 1, 0).toISOString(), singleEvents: 'true' });
      const res = await apiFetch(`/google/calendar/events?${query}`, session.accessToken);
      expect(res.status, res.text).toBe(200);
      const items = (res.json as { items: Array<{ summary: string; status?: string; start: { dateTime: string } }> }).items;
      return items
        .filter((e) => e.status !== 'cancelled')
        .map((e) => [Math.round((new Date(e.start.dateTime).setHours(12, 0, 0, 0) - dateIn(0).getTime()) / 86_400_000), e.summary] as const)
        .sort(([x], [y]) => x - y)
        .map(([day, summary]) => `${day} ${summary}`);
    };

    const context = await newContext(browser);
    const page = await context.newPage();
    const tap = new PageTap(page);
    await page.goto(WEB, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /Continuar con Google/i }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: /Continuar con Google/i }).click();
    await expect(page.getByRole('navigation', { name: 'Navegación principal' })).toBeVisible({ timeout: 30_000 });
    await expect.poll(async () => (await apiFetch('/google/status', session.accessToken)).json, { timeout: 15_000 }).toMatchObject({ connected: true });
    await waitSynced(page, 40_000);

    const past = await sessions(-21, -1);
    const after = await sessions(28, 48);
    const during = await sessions(0, 27);
    expect([past.length, during.length, after.length]).toEqual([6, 8, 6]);

    await openTab(page, 'Gym');
    const dialog = await openSchedule(page);
    await dialog.getByRole('radio', { name: 'Un mes (4 semanas)' }).check();
    await dayButton(dialog, CHEST).click();
    await dayButton(dialog, EXTRA).click();
    await dialog.getByLabel(`Rutina que repites el ${EXTRA.toLowerCase()}`).selectOption({ value: CHEST });
    await dialog.getByRole('button', { name: /^Guardar hasta el/ }).click();
    await expect(page.getByText(`Horario temporal guardado hasta el ${written(27)}.`)).toBeVisible({ timeout: 45_000 });

    expect(await sessions(0, 27)).toEqual([0, 7, 14, 21].flatMap((w) => [`${w + 2} Gym: Pecho E2E`, `${w + 3} Gym: Espalda E2E`]));
    expect(await sessions(28, 48)).toEqual(after);
    expect(await sessions(-21, -1)).toEqual(past);

    await page.getByRole('button', { name: 'Volver al habitual' }).click();
    await page.getByRole('button', { name: 'Sí, volver al habitual' }).click();
    await expect(page.getByText('Vuelves a tu horario habitual desde hoy.')).toBeVisible({ timeout: 45_000 });
    expect(await sessions(0, 27)).toEqual(during);
    expect(await sessions(28, 48)).toEqual(after);
    expect(await sessions(-21, -1)).toEqual(past);

    // «Siempre» (C10 y C11): cambia desde hoy, sin reescribir los días que ya pasaron.
    const always = await openSchedule(page);
    await always.getByRole('radio', { name: 'Siempre' }).check();
    await dayButton(always, CHEST).click();
    await always.getByRole('button', { name: 'Guardar como horario habitual' }).click();
    await expect(page.getByText('Horario habitual guardado.')).toBeVisible({ timeout: 45_000 });
    expect(await sessions(-21, -1)).toEqual(past);
    expect(await sessions(0, 27)).toEqual([3, 10, 17, 24].map((day) => `${day} Gym: Espalda E2E`));
    expect(tap.pageErrors).toEqual([]);
    await context.close();
  });

  for (const theme of ['dark', 'light'] as const) {
    test(`17c. en ${theme === 'dark' ? 'oscuro' : 'claro'} se completa solo con teclado a 360 px, sin desplazamiento horizontal ni fallos de axe (C14)`, async ({ browser }) => {
      const session = await sessionFor(userKey(`s17c-${theme}`));
      await seedGym(session);
      const { context, page, tap } = await bootDevice(browser, session, { kind: 'desktop', colorScheme: theme });
      if (theme === 'light') {
        await page.getByRole('button', { name: 'Menú de perfil' }).click();
        await page.getByRole('button', { name: 'Cambiar a modo claro' }).click();
        await page.keyboard.press('Escape');
      }
      await page.setViewportSize({ width: 360, height: 740 });
      await openTab(page, 'Gym');

      /** Avanza con Tab hasta el control; falla si el teclado no llega a él. */
      const tabTo = async (target: Locator): Promise<void> => {
        for (let i = 0; i < 80; i++) {
          if (await target.evaluate((el) => el === document.activeElement)) return;
          await page.keyboard.press('Tab');
        }
        throw new Error('El teclado no llega al control');
      };
      const check = async (name: string): Promise<void> => {
        await page.waitForTimeout(600); // animación de entrada: axe debe medir los colores finales
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`)), name).toEqual([]);
        const wide = await page.evaluate(() =>
          [document.documentElement, ...document.querySelectorAll('[role="dialog"], [role="dialog"] *')]
            .filter((el) => el.scrollWidth > el.clientWidth + 1 && ['auto', 'scroll', 'visible'].includes(getComputedStyle(el).overflowX) && el.clientWidth > 0)
            .filter((el) => el.getBoundingClientRect().left + el.scrollWidth > window.innerWidth + 1)
            .map((el) => `${el.tagName}.${el.className}`),
        );
        expect(wide, name).toEqual([]);
      };

      await page.getByRole('button', { name: 'Configurar horario' }).focus();
      await page.keyboard.press('Enter');
      const dialog = dialogOf(page);
      await expect(dialog).toBeVisible();
      await tabTo(dialog.getByRole('radio', { checked: true }));
      await page.keyboard.press('ArrowDown');
      if (daysToSunday === 0) await page.keyboard.press('ArrowUp');
      await expect(dialog.getByRole('radio', { name: 'Un mes (4 semanas)' })).toBeChecked();
      await evidence(page, `17-movil-${theme}`);

      await tabTo(dayButton(dialog, EXTRA));
      await page.keyboard.press('Space');
      const select = dialog.getByLabel(`Rutina que repites el ${EXTRA.toLowerCase()}`);
      await tabTo(select);
      await check('pantalla de horario');

      const small = await dialog.locator('button:visible, select:visible, input[type="date"]:visible').evaluateAll((els) =>
        els.filter((el) => el.getBoundingClientRect().height < 43.5).map((el) => `${el.getAttribute('aria-label') ?? el.textContent} ${Math.round(el.getBoundingClientRect().height)}`),
      );
      expect(small, 'controles de menos de 44 px').toEqual([]);

      await tabTo(dialog.getByRole('button', { name: /^Guardar hasta el/ }));
      await page.keyboard.press('Enter');
      await expect(page.getByRole('heading', { name: /^Horario temporal hasta el/ })).toBeVisible();
      await check('aviso del horario temporal');
      expect(tap.pageErrors).toEqual([]);
      await context.close();
    });
  }
});
