import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { assertPageDate, comeBackAt, installClock, isoDate } from './support/clock';
import {
  PageTap,
  WEB,
  apiFetch,
  bootDevice,
  control,
  evidence,
  newContext,
  openTab,
  pullByFocusUntil,
  relevantConsoleErrors,
  sessionFor,
  syncRecordsOf,
  userKey,
  waitSynced,
  type TestSession,
} from './support/harness';

/**
 * Escenario 18 - Gym: cada semana empieza limpia (spec 027). La hora del navegador es simulada, en una semana fija ya
 * pasada: del lunes 16 al domingo 22 de noviembre de 2026, y el lunes 23. Cada fase de la spec añade aquí sus criterios.
 */
test.describe.configure({ mode: 'serial' });

const LAST_MONDAY = new Date(2026, 10, 16, 18, 0);
const WEDNESDAY = new Date(2026, 10, 18, 18, 0);
const SUNDAY = new Date(2026, 10, 22, 21, 0);
const SUNDAY_BEFORE_MIDNIGHT = new Date(2026, 10, 22, 23, 50);
const MONDAY = new Date(2026, 10, 23, 9, 0);
const NEXT_SUNDAY = new Date(2026, 10, 29, 21, 0);

const routine = (id: string, name: string, dayOfWeek: string, marked = false) => ({
  id, name, dayOfWeek, tag: 'Fuerza',
  exercises: [{ id: `${id}-ex`, name: `Ejercicio ${name}`, sets: 2, reps: '8', weightKg: 50, personalRecordKg: 60, completedSets: [marked, marked] }],
});

/**
 * Entrena lunes y domingo; el lunes 16 ya está hecho, salvo con `mondayDone: false`. `legacyMarks`: las rutinas llevan
 * dentro sus series marcadas, como las guardaba la app antes de la spec 027.
 */
async function seedGym(
  session: TestSession,
  { mondayDone = true, legacyMarks = false }: { mondayDone?: boolean; legacyMarks?: boolean } = {},
): Promise<void> {
  const base = { updatedAt: LAST_MONDAY.toISOString(), deletedAt: null, rev: 0, collection: 'gym' };
  const profile = {
    gymType: 'smart_fit', trainingDaysCount: 2, selectedDays: ['Lunes', 'Domingo'], goal: 'fuerza', experience: 'intermedio',
    heightCm: 174, weightKg: 72, bmi: 23.8, bmiCategory: 'normal', defaultSessionMinutes: 60, configuredAt: '2026-11-02',
  };
  const date = isoDate(LAST_MONDAY);
  // La versión anterior añadía la rutina al id del registro.
  const log = { id: legacyMarks ? `att-${date}-r-pecho` : `att-${date}`, date, dayOfWeek: 'Lunes', routineId: 'r-pecho', routineName: 'Pecho E2E', status: 'completed' };
  const res = await apiFetch('/sync/push', session.accessToken, {
    method: 'POST',
    body: JSON.stringify({
      changes: [
        { ...base, id: 'gym-profile', data: { kind: 'profile', value: profile } },
        { ...base, id: 'r-pecho', data: { kind: 'routine', value: routine('r-pecho', 'Pecho E2E', 'Lunes', legacyMarks) } },
        { ...base, id: 'r-espalda', data: { kind: 'routine', value: routine('r-espalda', 'Espalda E2E', 'Domingo', legacyMarks) } },
        ...(mondayDone ? [{ ...base, id: log.id, data: { kind: 'attendanceLog', value: log } }] : []),
      ],
    }),
  });
  expect(res.status, res.text).toBeLessThan(300);
}

const dayTab = (page: Page, name: RegExp): Locator =>
  page.getByRole('tablist', { name: 'Seleccionar día de entrenamiento' }).getByRole('tab', { name });

/** Elige un día. En móvil se centra antes, porque las barras fijas de arriba y abajo tapan los bordes. */
async function pickDay(page: Page, name: RegExp): Promise<void> {
  await dayTab(page, name).evaluate((tab) => tab.scrollIntoView({ block: 'center', inline: 'center' }));
  await dayTab(page, name).click();
}

/** Serie de la pantalla de Gym. */
const setButton = (page: Page, name: string, set: number): Locator =>
  page.getByRole('button', { name: new RegExp(`Serie ${set} de Ejercicio ${name}:`) });

type GymRecord = { kind: string; value: Record<string, unknown> };
const record = async (session: TestSession, id: string) =>
  ((await syncRecordsOf(session.userId, 'gym')).find((r) => r.id === id)?.data as GymRecord | undefined)?.value;
/** Series guardadas en el servidor para una fecha: cada rutina de prueba tiene un solo ejercicio. */
const savedSets = async (session: TestSession, date: string) =>
  ((await syncRecordsOf(session.userId, 'gym'))
    .map((r) => r.data as GymRecord | null)
    .find((data) => data?.kind === 'attendanceLog' && data.value.date === date)?.value.sets as { done: boolean[] }[] | undefined)?.[0]?.done;
const attendanceDates = async (session: TestSession) =>
  (await syncRecordsOf(session.userId, 'gym'))
    .map((r) => r.data as GymRecord | null)
    .filter((data) => data?.kind === 'attendanceLog')
    .map((data) => data!.value.date)
    .sort();

async function expectSundayWeek(page: Page): Promise<void> {
  await expect(dayTab(page, /^Domingo, hoy/)).toHaveAttribute('aria-selected', 'true');
  await expect(dayTab(page, /^Lunes: completada/)).toBeVisible();
  await expect(page.getByText('Domingo · 22 nov')).toBeVisible();
  await expect(page.getByText('Asistencia esta semana: 1/2 completadas')).toBeVisible();
}

async function expectMondayWeek(page: Page): Promise<void> {
  await expect(dayTab(page, /^Lunes, hoy/)).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('Lunes · 23 nov')).toBeVisible();
  await expect(page.getByText('Asistencia esta semana: 0/2 completadas')).toBeVisible();
}

/** Series semanales en Google, a las 18:00, desde un día de noviembre de 2026. */
async function seedGoogleSeries(session: TestSession, series: Array<[id: string, name: string, code: string, day: number]>): Promise<void> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  for (const [id, name, code, day] of series) {
    const at = (hour: number) => ({ dateTime: new Date(2026, 10, day, hour).toISOString(), timeZone });
    await control('/google/seed', {
      email: session.email,
      event: { id, summary: `Gym: ${name}`, start: at(18), end: at(19), recurrence: [`RRULE:FREQ=WEEKLY;BYDAY=${code}`] },
    });
  }
}

/** Entra con Google, que además vincula Calendar. El usuario es el de `loginUserKey`. */
async function signInWithGoogle(browser: Browser, now: Date) {
  const context = await newContext(browser);
  await installClock(context, now);
  const page = await context.newPage();
  const tap = new PageTap(page);
  await page.goto(WEB, { waitUntil: 'domcontentloaded' });
  await assertPageDate(page, now);
  await page.getByRole('button', { name: /Continuar con Google/i }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: /Continuar con Google/i }).click();
  await expect(page.getByRole('navigation', { name: 'Navegación principal' })).toBeVisible({ timeout: 30_000 });
  await waitSynced(page, 40_000);
  return { context, page, tap };
}

const expectNoHorizontalScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

/** Gym a 360 px de ancho, en claro o en oscuro. */
async function bootNarrow(browser: Browser, session: TestSession, theme: 'dark' | 'light', now: Date) {
  const device = await bootDevice(browser, session, { kind: 'desktop', colorScheme: theme, now });
  const { page } = device;
  if (theme === 'light') {
    await page.getByRole('button', { name: 'Menú de perfil' }).click();
    await page.getByRole('button', { name: 'Cambiar a modo claro' }).click();
    await page.keyboard.press('Escape');
  }
  await page.setViewportSize({ width: 360, height: 740 });
  await openTab(page, 'Gym');
  return device;
}

/** Avanza con el teclado hasta el control; falla si no llega a él. */
async function tabTo(page: Page, target: Locator, key = 'Tab'): Promise<void> {
  for (let i = 0; i < 80; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press(key);
  }
  throw new Error('El teclado no llega al control');
}

/** Sin fallos de axe, sin desplazamiento horizontal y con botones de al menos 44 px. */
async function checkAccessible(page: Page, name: string, scope: Locator): Promise<void> {
  await page.waitForTimeout(600); // animación de entrada: axe debe medir los colores finales
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`)), name).toEqual([]);
  await expectNoHorizontalScroll(page);
  const small = await scope.locator('button:visible').evaluateAll((els) =>
    els.filter((el) => el.getBoundingClientRect().height < 43.5).map((el) => el.getAttribute('aria-label') ?? el.textContent),
  );
  expect(small, `${name}: controles de menos de 44 px`).toEqual([]);
}

/** Marca que se pierde si la página se recarga. */
const markPage = (page: Page) => page.evaluate(() => void Object.assign(window, { __e2eSinRecargar: true }));
const isSamePage = (page: Page) => page.evaluate(() => '__e2eSinRecargar' in window);

test.describe('18. gym: semana por fecha', () => {
  test('18a. con la app a la vista, a medianoche del domingo aparece la semana nueva con sus fechas (C7)', async ({ browser }) => {
    const session = await sessionFor(userKey('s18a'));
    await seedGym(session);
    const { context, page, tap } = await bootDevice(browser, session, { kind: 'desktop', now: SUNDAY_BEFORE_MIDNIGHT });
    await openTab(page, 'Gym');
    await expectSundayWeek(page);
    await markPage(page);

    await page.clock.fastForward('10:00');
    await assertPageDate(page, MONDAY);

    await expectMondayWeek(page);
    expect(await isSamePage(page)).toBe(true);
    await evidence(page, '18-lunes-sin-recargar');
    expect(tap.pageErrors).toEqual([]);
    expect(relevantConsoleErrors(tap)).toEqual([]);
    await context.close();
  });

  test('18b. tras entrar con Google el domingo y volver el lunes, la semana es la nueva y no se anuncian cambios falsos del calendario (C7)', async ({ browser }) => {
    const key = userKey('s18b');
    await control('/supabase/config', { loginUserKey: key });
    const session = await sessionFor(key);
    await seedGym(session);
    await seedGoogleSeries(session, [['e2e-pecho', 'Pecho E2E', 'MO', 2], ['e2e-espalda', 'Espalda E2E', 'SU', 8]]);
    const { context, page, tap } = await signInWithGoogle(browser, SUNDAY);

    const snapshot = () =>
      page.evaluate(() => {
        const saved = JSON.parse(localStorage.getItem('student_os_gcal_snapshot_v1') ?? 'null');
        return saved && { weekStart: saved.weekStart, dates: saved.events.map((e: { dateIso: string }) => e.dateIso).sort() };
      });
    await openTab(page, 'Gym');
    await expectSundayWeek(page);
    await expect.poll(snapshot, { timeout: 30_000 }).toEqual({ weekStart: '2026-11-16', dates: ['2026-11-16', '2026-11-22'] });
    await markPage(page);

    await comeBackAt(page, MONDAY);

    await expectMondayWeek(page);
    await expect.poll(snapshot, { timeout: 30_000 }).toEqual({ weekStart: '2026-11-23', dates: ['2026-11-23', '2026-11-29'] });
    await expect(page.getByRole('region', { name: /sincronización automática con Google Calendar/ })).toHaveCount(0);
    await expect(page.locator('#gym-schedule-mismatch-title')).toHaveCount(0);
    await expect(dayTab(page, /^Lunes, hoy: rutina programada/)).toBeVisible();
    await expect(dayTab(page, /^Domingo: rutina programada/)).toBeVisible();
    expect(await isSamePage(page)).toBe(true);
    expect(tap.pageErrors).toEqual([]);
    await context.close();
  });

  test('18c. las series se ven igual en Resumen y en Gym, y el domingo siguiente empieza a cero sin borrar las de este (C1, C3)', async ({ browser }) => {
    const session = await sessionFor(userKey('s18c'));
    await seedGym(session);
    const { context, page, tap } = await bootDevice(browser, session, { kind: 'desktop', now: SUNDAY });
    await openTab(page, 'Resumen');
    await page.getByRole('button', { name: 'S1 · Ejercicio Espalda E2E, serie 1' }).click();
    await openTab(page, 'Gym');
    await expect(setButton(page, 'Espalda E2E', 1)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('1/2 series · 50%')).toBeVisible();
    await expect.poll(() => savedSets(session, '2026-11-22'), { timeout: 20_000 }).toEqual([true, false]);
    // La rutina guardada no cambia.
    expect(await record(session, 'r-espalda')).toMatchObject({ exercises: [{ completedSets: [false, false], weightKg: 50 }] });

    await comeBackAt(page, NEXT_SUNDAY);
    await openTab(page, 'Resumen');
    await expect(page.getByRole('button', { name: 'S1 · Ejercicio Espalda E2E, serie 1' })).toHaveAttribute('aria-pressed', 'false');
    expect(await savedSets(session, '2026-11-22')).toEqual([true, false]);
    expect(tap.pageErrors).toEqual([]);
    await context.close();
  });

  test('18d. el miércoles se marcan las series del lunes y quedan en la fecha del lunes (C5)', async ({ browser }) => {
    const session = await sessionFor(userKey('s18d'));
    await seedGym(session, { mondayDone: false });
    const { context, page } = await bootDevice(browser, session, { kind: 'mobile', now: WEDNESDAY });
    await openTab(page, 'Gym');
    await pickDay(page, /^Lunes/);
    await page.getByRole('button', { name: 'Sí entrené: marcar mis series' }).click();
    await setButton(page, 'Pecho E2E', 1).click();
    await expect(setButton(page, 'Pecho E2E', 1)).toHaveAttribute('aria-pressed', 'true');
    await expectNoHorizontalScroll(page);
    await evidence(page, '18-marcar-dia-pasado');
    await page.getByRole('button', { name: 'Terminar rutina del lunes' }).click();
    await expect(dayTab(page, /^Lunes: completada/)).toBeVisible();
    await expect.poll(() => savedSets(session, '2026-11-16'), { timeout: 20_000 }).toEqual([true, false]);
    expect(await attendanceDates(session)).toEqual(['2026-11-16']);
    await context.close();
  });

  test('18e. una sesión del domingo por la noche sigue abierta el lunes, también al recargar, y se cierra en el domingo (C6)', async ({ browser }) => {
    const session = await sessionFor(userKey('s18e'));
    await seedGym(session);
    const { context, page, tap } = await bootDevice(browser, session, { kind: 'mobile', now: new Date(2026, 10, 22, 23, 30) });
    await openTab(page, 'Gym');
    await page.getByRole('button', { name: /Iniciemos con el entrenamiento/ }).click();
    await setButton(page, 'Espalda E2E', 1).click();
    await expect.poll(() => savedSets(session, '2026-11-22'), { timeout: 20_000 }).toEqual([true, false]);

    await comeBackAt(page, new Date(2026, 10, 23, 0, 10));
    const open = page.getByText('Sesión en curso · empezó el domingo 22 de noviembre');
    await expect(open).toBeVisible();
    await page.reload();
    await waitSynced(page, 40_000);
    await openTab(page, 'Gym');
    await expect(open).toBeVisible();
    await expectNoHorizontalScroll(page);
    await evidence(page, '18-sesion-de-anoche');

    await pickDay(page, /^Lunes, hoy/);
    await expect(open).toHaveCount(0);
    await page.getByRole('button', { name: 'Volver a la sesión' }).click();
    await setButton(page, 'Espalda E2E', 2).click();
    await page.getByRole('button', { name: 'Terminar rutina del domingo' }).click();
    await expect(dayTab(page, /^Lunes, hoy/)).toHaveAttribute('aria-selected', 'true');
    await expect.poll(async () => (await record(session, 'att-2026-11-22'))?.status, { timeout: 20_000 }).toBe('completed');
    expect(await savedSets(session, '2026-11-22')).toEqual([true, true]);
    expect(await attendanceDates(session)).toEqual(['2026-11-16', '2026-11-22']);
    expect(tap.pageErrors).toEqual([]);
    await context.close();
  });

  test('18f. al actualizar la app se conservan las series del día terminado y el resto sale sin marcar (C13)', async ({ browser }) => {
    const session = await sessionFor(userKey('s18f'));
    await seedGym(session, { legacyMarks: true });
    const routineBefore = await record(session, 'r-pecho');
    const { context, page } = await bootDevice(browser, session, { kind: 'desktop', now: SUNDAY });
    await openTab(page, 'Gym');
    await dayTab(page, /^Lunes: completada/).click();
    await expect(page.getByText('2/2 series · 100%')).toBeVisible();
    await expect.poll(() => savedSets(session, '2026-11-16'), { timeout: 20_000 }).toEqual([true, true]);
    await openTab(page, 'Resumen');
    await expect(page.getByRole('button', { name: 'S1 · Ejercicio Espalda E2E, serie 1' })).toHaveAttribute('aria-pressed', 'false');
    expect(await record(session, 'r-pecho')).toEqual(routineBefore);
    await context.close();
  });

  test('18g. dos dispositivos sin conexión marcan fechas distintas y al sincronizar los dos ven ambas (C16)', async ({ browser }) => {
    const session = await sessionFor(userKey('s18g'));
    await seedGym(session);
    const a = await bootDevice(browser, session, { kind: 'desktop', now: SUNDAY });
    const b = await bootDevice(browser, session, { kind: 'mobile', now: SUNDAY });
    for (const { page } of [a, b]) await openTab(page, 'Gym');
    await pickDay(b.page, /^Lunes: completada/);
    await pickDay(a.page, /^Domingo, hoy/);
    await a.page.getByRole('button', { name: /Iniciemos con el entrenamiento/ }).click();
    for (const { context } of [a, b]) await context.setOffline(true);
    await setButton(a.page, 'Espalda E2E', 1).click();
    await setButton(b.page, 'Pecho E2E', 2).click();
    for (const { context } of [a, b]) await context.setOffline(false);

    await expect.poll(() => savedSets(session, '2026-11-22'), { timeout: 40_000 }).toEqual([true, false]);
    await expect.poll(() => savedSets(session, '2026-11-16'), { timeout: 40_000 }).toEqual([false, true]);
    for (const { page } of [a, b]) {
      await pickDay(page, /^Lunes/);
      await pullByFocusUntil(page, () => page.getByRole('button', { name: /Serie 2 de Ejercicio Pecho E2E: completada/ }).isVisible());
      await pickDay(page, /^Domingo/);
      await pullByFocusUntil(page, () => page.getByRole('button', { name: /Serie 1 de Ejercicio Espalda E2E: completada/ }).isVisible());
    }
    for (const { context } of [a, b]) await context.close();
  });
});

/**
 * Entrena lunes, miércoles y domingo. El jueves es libre, pero conserva una rutina antigua con sus ejercicios. Es miércoles
 * por la mañana y el lunes no se entrenó.
 */
test.describe('18. gym: mover y correr la semana', () => {
  const WEDNESDAY_MORNING = new Date(2026, 10, 18, 9, 0);
  const BACK_TO_USUAL = 'El lunes 23 de noviembre vuelve tu horario habitual.';
  const ROUTINES = [
    routine('r-pecho', 'Pecho E2E', 'Lunes'),
    routine('r-pierna', 'Pierna E2E', 'Miércoles'),
    routine('r-antigua', 'Antigua E2E', 'Jueves'),
    routine('r-espalda', 'Espalda E2E', 'Domingo'),
  ];

  async function seedWeek(session: TestSession): Promise<void> {
    const base = { updatedAt: LAST_MONDAY.toISOString(), deletedAt: null, rev: 0, collection: 'gym' };
    const days = ['Lunes', 'Miércoles', 'Domingo'];
    const profile = {
      gymType: 'smart_fit', trainingDaysCount: 3, selectedDays: days, goal: 'fuerza', experience: 'intermedio',
      heightCm: 174, weightKg: 72, bmi: 23.8, bmiCategory: 'normal', defaultSessionMinutes: 60, configuredAt: '2026-11-02',
      habitualSlots: days.map((day) => ({ day, startTime: '18:00', endTime: '19:00' })),
    };
    const res = await apiFetch('/sync/push', session.accessToken, {
      method: 'POST',
      body: JSON.stringify({
        changes: [
          { ...base, id: 'gym-profile', data: { kind: 'profile', value: profile } },
          ...ROUTINES.map((value) => ({ ...base, id: value.id, data: { kind: 'routine', value } })),
        ],
      }),
    });
    expect(res.status, res.text).toBeLessThan(300);
  }
  const savedRoutines = (session: TestSession) => Promise.all(ROUTINES.map(({ id }) => record(session, id)));

  /** Elige el día al que pasa la sesión, en el formulario de una falta. */
  const chooseDay = async (page: Page, day: string, badge: 'Día libre' | 'Correr semana'): Promise<void> => {
    const choice = page.locator('label').filter({ hasText: day }).filter({ hasText: badge });
    await choice.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await choice.click();
    await expect(page.getByText(`Vale solo esta semana. ${BACK_TO_USUAL}`)).toBeVisible();
  };
  const reportMiss = (page: Page) => page.getByRole('button', { name: 'Registrar motivo y continuar' }).click();
  const confirmMove = (page: Page) => page.getByRole('button', { name: /^Reprogramar rutina \(/ }).click();

  test('18h. al correr la semana solo cambian las sesiones que chocan, y el lunes vuelve todo a su sitio con el récord nuevo (C8, C9, C10, C11)', async ({ browser }) => {
    const session = await sessionFor(userKey('s18h'));
    await seedWeek(session);
    const { context, page, tap } = await bootDevice(browser, session, { kind: 'mobile', now: WEDNESDAY_MORNING });
    await openTab(page, 'Gym');
    const before = await savedRoutines(session);

    await reportMiss(page);
    await chooseDay(page, 'Hoy (Miércoles)', 'Correr semana');
    await expect(page.getByText('Cambios: Lunes → Miércoles · Miércoles → Jueves')).toBeVisible();
    await expectNoHorizontalScroll(page);
    await evidence(page, '18-correr-semana');
    await confirmMove(page);
    await expect(page.getByText(`Semana corrida: Lunes → Miércoles · Miércoles → Jueves. ${BACK_TO_USUAL}`)).toBeVisible();
    await expect(page.getByRole('heading', { name: /Horario temporal/ })).toHaveCount(0);

    await pickDay(page, /^Jueves/);
    await expect(setButton(page, 'Pierna E2E', 1)).toBeVisible();
    await expect(setButton(page, 'Antigua E2E', 1)).toHaveCount(0);
    await pickDay(page, /^Domingo/);
    await expect(setButton(page, 'Espalda E2E', 1)).toBeVisible();
    expect(await savedRoutines(session)).toEqual(before);

    await pickDay(page, /^Miércoles, hoy/);
    await page.getByRole('button', { name: /Iniciemos con el entrenamiento/ }).click();
    await setButton(page, 'Pecho E2E', 1).click();
    await page.getByRole('button', { name: 'Cargar peso' }).click();
    for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Sumar 2.5 kilogramos' }).click();
    await page.getByRole('button', { name: 'Guardar Carga (62.5 kg)' }).click();
    await page.getByRole('button', { name: /^Terminar rutina/ }).click();
    await expect.poll(async () => (await record(session, 'r-pecho'))?.exercises, { timeout: 20_000 }).toMatchObject([{ weightKg: 62.5, personalRecordKg: 62.5 }]);
    await expect.poll(async () => (await record(session, 'att-2026-11-18'))?.status, { timeout: 20_000 }).toBe('completed');

    await comeBackAt(page, MONDAY);
    await pickDay(page, /^Lunes, hoy/);
    await page.getByRole('button', { name: /Iniciemos con el entrenamiento/ }).click();
    await expect(setButton(page, 'Pecho E2E', 1)).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('article', { name: 'Ejercicio Pecho E2E' })).toContainText('62.5');
    await pickDay(page, /^Miércoles/);
    await expect(setButton(page, 'Pierna E2E', 1)).toBeVisible();
    // La rutina antigua del jueves sigue guardada (C10); de las demás solo cambió la entrenada.
    expect((await savedRoutines(session)).slice(1)).toEqual(before.slice(1));
    expect(tap.pageErrors).toEqual([]);
    expect(relevantConsoleErrors(tap)).toEqual([]);
    await context.close();
  });

  test('18i. en Google la semana corrida y vuelta a mover sale sin duplicados, y las demás semanas no cambian (C12)', async ({ browser }) => {
    const key = userKey('s18i');
    await control('/supabase/config', { loginUserKey: key });
    const session = await sessionFor(key);
    await seedWeek(session);
    await seedGoogleSeries(session, [
      ['e2e-pecho', 'Pecho E2E', 'MO', 2],
      ['e2e-pierna', 'Pierna E2E', 'WE', 4],
      ['e2e-espalda', 'Espalda E2E', 'SU', 8],
    ]);
    /** Sesiones de noviembre en Google entre dos días: «19 18:00 Gym: Pierna E2E». */
    const sessions = async (from: number, to: number): Promise<string[]> => {
      const query = new URLSearchParams({
        timeMin: new Date(2026, 10, from).toISOString(), timeMax: new Date(2026, 10, to + 1).toISOString(), singleEvents: 'true',
      });
      const res = await apiFetch(`/google/calendar/events?${query}`, session.accessToken);
      expect(res.status, res.text).toBe(200);
      return (res.json as { items: Array<{ summary: string; status?: string; start: { dateTime: string } }> }).items
        .filter((e) => e.status !== 'cancelled')
        .map((e) => ({ at: new Date(e.start.dateTime), summary: e.summary }))
        .sort((x, y) => x.at.getTime() - y.at.getTime())
        .map(({ at, summary }) => `${at.getDate()} ${at.getHours()}:00 ${summary}`);
    };

    const { context, page, tap } = await signInWithGoogle(browser, WEDNESDAY_MORNING);
    const [past, next] = [await sessions(9, 15), await sessions(23, 29)];
    expect([past.length, next.length]).toEqual([3, 3]);
    expect(await sessions(16, 22)).toEqual(['16 18:00 Gym: Pecho E2E', '18 18:00 Gym: Pierna E2E', '22 18:00 Gym: Espalda E2E']);

    await openTab(page, 'Gym');
    await reportMiss(page);
    await chooseDay(page, 'Hoy (Miércoles)', 'Correr semana');
    await confirmMove(page);
    await expect(page.getByText(/^Semana corrida: /)).toBeVisible({ timeout: 45_000 });
    expect(await sessions(16, 22)).toEqual(['18 18:00 Gym: Pecho E2E', '19 18:00 Gym: Pierna E2E', '22 18:00 Gym: Espalda E2E']);

    // Hoy tampoco puede: la misma sesión se mueve otra vez.
    await pickDay(page, /^Miércoles, hoy/);
    await page.getByRole('button', { name: 'Hoy no puedo ir' }).click();
    await reportMiss(page);
    await chooseDay(page, 'Viernes', 'Día libre');
    await confirmMove(page);
    await expect(page.getByText(`Sesión del miércoles movida al viernes. ${BACK_TO_USUAL}`)).toBeVisible({ timeout: 45_000 });
    expect(await sessions(16, 22)).toEqual(['19 18:00 Gym: Pierna E2E', '20 18:00 Gym: Pecho E2E', '22 18:00 Gym: Espalda E2E']);
    expect([await sessions(9, 15), await sessions(23, 29)]).toEqual([past, next]);
    await expect(page.locator('#gym-schedule-mismatch-title')).toHaveCount(0);
    await evidence(page, '18-semana-movida-google');

    await comeBackAt(page, MONDAY);
    await expect(dayTab(page, /^Lunes, hoy: rutina programada/)).toBeVisible();
    await expect(dayTab(page, /^Miércoles: rutina programada/)).toBeVisible();
    await expect(dayTab(page, /^Viernes: descanso/)).toBeVisible();
    await expect(page.getByRole('region', { name: /sincronización automática con Google Calendar/ })).toHaveCount(0);
    await expect(page.locator('#gym-schedule-mismatch-title')).toHaveCount(0);
    expect(await sessions(23, 29)).toEqual(next);
    expect(tap.pageErrors).toEqual([]);
    await context.close();
  });

  for (const theme of ['dark', 'light'] as const) {
    test(`18q. en ${theme === 'dark' ? 'oscuro' : 'claro'}, a 360 px y solo con teclado: correr la semana`, async ({ browser }) => {
      const session = await sessionFor(userKey(`s18q-${theme}`));
      await seedWeek(session);
      const { context, page, tap } = await bootNarrow(browser, session, theme, WEDNESDAY_MORNING);
      const main = page.locator('main');

      const report = page.getByRole('button', { name: 'Registrar motivo y continuar' });
      await checkAccessible(page, 'motivo de la falta', main);
      await tabTo(page, report);
      await page.keyboard.press('Enter');
      const days = page.getByRole('group', { name: /^Reprogramar "Pecho E2E"/ });
      await tabTo(page, days.getByRole('radio', { checked: true }));
      const today = days.getByRole('radio', { name: /^Hoy \(Miércoles\)/ });
      for (let i = 0; i < 7 && !(await today.isChecked()); i++) await page.keyboard.press('ArrowDown');
      await expect(today).toBeChecked();
      await expect(page.getByText(`Vale solo esta semana. ${BACK_TO_USUAL}`)).toBeVisible();
      await checkAccessible(page, 'elegir el día', main);
      await evidence(page, `18-correr-semana-${theme}`);

      await tabTo(page, page.getByRole('button', { name: /^Reprogramar rutina \(/ }));
      await page.keyboard.press('Enter');
      await expect(page.getByText(/^Semana corrida: /)).toBeVisible();
      await checkAccessible(page, 'semana corrida', main);
      expect(tap.pageErrors).toEqual([]);
      await context.close();
    });
  }
});

/** Semana del 16 tal como la dejaba «Mover solo esta semana» antes de la spec 027: el lunes, vacío; su rutina, en el martes. */
async function seedMovedWeek(session: TestSession): Promise<void> {
  await seedGym(session, { mondayDone: false });
  const base = { updatedAt: new Date(LAST_MONDAY.getTime() + 60_000).toISOString(), deletedAt: null, rev: 0, collection: 'gym' };
  const emptied = { id: 'r-pecho', name: 'Sesión reprogramada al Martes', dayOfWeek: 'Lunes', tag: 'Reprogramado', exercises: [] };
  const moved = { ...routine('r-martes', 'Pecho E2E', 'Martes'), tag: 'Fuerza · Reprogramado' };
  const log = {
    id: 'att-lunes-16', date: '2026-11-16', dayOfWeek: 'Lunes', routineId: 'r-pecho', routineName: 'Pecho E2E', status: 'rescheduled',
    rescheduledToDay: 'Martes', rescheduledToDate: '2026-11-17',
  };
  const res = await apiFetch('/sync/push', session.accessToken, {
    method: 'POST',
    body: JSON.stringify({
      changes: [
        { ...base, id: emptied.id, data: { kind: 'routine', value: emptied } },
        { ...base, id: moved.id, data: { kind: 'routine', value: moved } },
        { ...base, id: log.id, data: { kind: 'attendanceLog', value: log } },
      ],
    }),
  });
  expect(res.status, res.text).toBeLessThan(300);
}

test.describe('18. gym: semana anterior y rutinas por recuperar', () => {
  test('18m. la semana anterior se consulta con sus series y no se puede cambiar (C2)', async ({ browser }) => {
    const session = await sessionFor(userKey('s18m'));
    await seedGym(session);
    const { context, page, tap } = await bootDevice(browser, session, { kind: 'desktop', now: SUNDAY });
    await openTab(page, 'Gym');
    await page.getByRole('button', { name: /Iniciemos con el entrenamiento/ }).click();
    await setButton(page, 'Espalda E2E', 2).click();
    await expect.poll(() => savedSets(session, '2026-11-22'), { timeout: 20_000 }).toEqual([false, true]);

    await comeBackAt(page, MONDAY);
    await page.getByRole('button', { name: 'Ver semana anterior' }).click();
    await expect(page.getByRole('heading', { name: 'Semana del 16 al 22 de noviembre' })).toBeFocused();
    await page.getByRole('tablist', { name: 'Días de la semana anterior' }).getByRole('tab', { name: /^Domingo/ }).click();
    const panel = page.getByRole('tabpanel');
    for (const text of ['Solo consulta', 'Sin terminar', 'Espalda E2E', 'Serie 1 sin hacer', 'Serie 2 hecha']) {
      await expect(panel.getByText(text, { exact: true }).first()).toBeAttached();
    }
    await expect(panel.getByRole('button')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Agregar ejercicio' })).toHaveCount(0);
    await evidence(page, '18-semana-anterior');

    await page.getByRole('button', { name: 'Volver a esta semana' }).click();
    await expect(dayTab(page, /^Lunes, hoy/)).toHaveAttribute('aria-selected', 'true');
    expect(tap.pageErrors).toEqual([]);
    await context.close();
  });

  test('18n. una rutina que se quedó en otro día se devuelve al suyo, también en otro dispositivo (C15)', async ({ browser }) => {
    const session = await sessionFor(userKey('s18n'));
    await seedMovedWeek(session);
    const a = await bootDevice(browser, session, { kind: 'desktop', now: MONDAY });
    await openTab(a.page, 'Gym');
    const notice = (page: Page) => page.getByRole('region', { name: 'Rutina por recuperar' });
    await expect(notice(a.page)).toContainText('Tu rutina del lunes se quedó en el martes');
    await notice(a.page).getByRole('button', { name: 'Ver cómo quedaría' }).click();
    await evidence(a.page, '18-recuperar-rutina');
    await a.page.getByRole('dialog').getByRole('button', { name: 'Devolver al lunes' }).click();
    await expect(a.page.getByText('Listo: «Pecho E2E» volvió al lunes.')).toBeFocused();
    await expect(notice(a.page)).toHaveCount(0);
    await expect.poll(async () => (await record(session, 'r-pecho'))?.name, { timeout: 20_000 }).toBe('Pecho E2E');
    expect(await record(session, 'r-pecho')).toMatchObject({ exercises: [{ weightKg: 50, personalRecordKg: 60 }] });
    expect(await record(session, 'r-martes')).toMatchObject({ exercises: [] });

    const b = await bootDevice(browser, session, { kind: 'mobile', now: MONDAY });
    await openTab(b.page, 'Gym');
    await expect(b.page.getByRole('button', { name: /Iniciemos con el entrenamiento/ })).toBeVisible();
    await expect(notice(b.page)).toHaveCount(0);
    for (const { context } of [a, b]) await context.close();
  });

  test('18o. si se deja como está, nada cambia y no se vuelve a preguntar en ningún dispositivo (C15)', async ({ browser }) => {
    const session = await sessionFor(userKey('s18o'));
    await seedMovedWeek(session);
    const before = [await record(session, 'r-pecho'), await record(session, 'r-martes')];
    const a = await bootDevice(browser, session, { kind: 'desktop', now: MONDAY });
    await openTab(a.page, 'Gym');
    await a.page.getByRole('button', { name: 'Dejarlo como está' }).click();
    await expect(a.page.getByText('Queda como está. No te lo volveremos a preguntar.')).toBeVisible();
    await expect
      .poll(async () => JSON.stringify(await syncRecordsOf(session.userId, 'gym')).includes('2026-11-16#rutina'), { timeout: 20_000 })
      .toBe(true);
    const b = await bootDevice(browser, session, { kind: 'mobile', now: MONDAY });
    await openTab(b.page, 'Gym');
    await expect(b.page.getByRole('button', { name: 'Ver semana anterior' })).toBeVisible();
    await expect(b.page.getByRole('region', { name: 'Rutina por recuperar' })).toHaveCount(0);
    expect([await record(session, 'r-pecho'), await record(session, 'r-martes')]).toEqual(before);
    for (const { context } of [a, b]) await context.close();
  });

  for (const theme of ['dark', 'light'] as const) {
    test(`18p. en ${theme === 'dark' ? 'oscuro' : 'claro'}, a 360 px y solo con teclado: recuperar una rutina y consultar la semana anterior (C19)`, async ({ browser }) => {
      const session = await sessionFor(userKey(`s18p-${theme}`));
      await seedMovedWeek(session);
      const { context, page, tap } = await bootNarrow(browser, session, theme, MONDAY);

      const notice = page.getByRole('region', { name: 'Rutina por recuperar' });
      await checkAccessible(page, 'aviso', notice);
      await tabTo(page, notice.getByRole('button', { name: 'Ver cómo quedaría' }));
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await checkAccessible(page, 'antes y después', dialog);
      await tabTo(page, dialog.getByRole('button', { name: 'Devolver al lunes' }));
      await page.keyboard.press('Enter');
      await expect(page.getByText('Listo: «Pecho E2E» volvió al lunes.')).toBeFocused();

      await tabTo(page, page.getByRole('button', { name: 'Ver semana anterior' }));
      await page.keyboard.press('Enter');
      await expect(page.getByRole('heading', { name: 'Semana del 16 al 22 de noviembre' })).toBeFocused();
      const days = page.getByRole('tablist', { name: 'Días de la semana anterior' });
      await tabTo(page, days.getByRole('tab', { selected: true }));
      await page.keyboard.press('End');
      await expect(days.getByRole('tab', { name: /^Domingo/ })).toBeFocused();
      await page.keyboard.press('ArrowRight');
      await expect(days.getByRole('tab', { name: /^Lunes/ })).toHaveAttribute('aria-selected', 'true');
      await checkAccessible(page, 'semana anterior', page.locator('main'));
      await evidence(page, `18-semana-anterior-movil-${theme}`);

      const back = page.getByRole('button', { name: 'Volver a esta semana' });
      await tabTo(page, back, 'Shift+Tab');
      await page.keyboard.press('Enter');
      await expect(page.getByRole('button', { name: 'Ver semana anterior' })).toBeFocused();
      expect(tap.pageErrors).toEqual([]);
      await context.close();
    });
  }
});
