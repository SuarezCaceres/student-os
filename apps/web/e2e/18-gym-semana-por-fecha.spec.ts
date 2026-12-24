import { expect, test, type Locator, type Page } from '@playwright/test';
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
  relevantConsoleErrors,
  sessionFor,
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
const SUNDAY = new Date(2026, 10, 22, 21, 0);
const SUNDAY_BEFORE_MIDNIGHT = new Date(2026, 10, 22, 23, 50);
const MONDAY = new Date(2026, 10, 23, 9, 0);

const routine = (id: string, name: string, dayOfWeek: string) => ({
  id, name, dayOfWeek, tag: 'Fuerza',
  exercises: [{ id: `${id}-ex`, name: `Ejercicio ${name}`, sets: 2, reps: '8', weightKg: 50, personalRecordKg: 60, completedSets: [false, false] }],
});

/** Entrena lunes y domingo; el lunes 16 ya está hecho. */
async function seedGym(session: TestSession): Promise<void> {
  const base = { updatedAt: LAST_MONDAY.toISOString(), deletedAt: null, rev: 0, collection: 'gym' };
  const profile = {
    gymType: 'smart_fit', trainingDaysCount: 2, selectedDays: ['Lunes', 'Domingo'], goal: 'fuerza', experience: 'intermedio',
    heightCm: 174, weightKg: 72, bmi: 23.8, bmiCategory: 'normal', defaultSessionMinutes: 60, configuredAt: '2026-11-02',
  };
  const date = isoDate(LAST_MONDAY);
  const log = { id: `att-${date}`, date, dayOfWeek: 'Lunes', routineId: 'r-pecho', routineName: 'Pecho E2E', status: 'completed' };
  const res = await apiFetch('/sync/push', session.accessToken, {
    method: 'POST',
    body: JSON.stringify({
      changes: [
        { ...base, id: 'gym-profile', data: { kind: 'profile', value: profile } },
        { ...base, id: 'r-pecho', data: { kind: 'routine', value: routine('r-pecho', 'Pecho E2E', 'Lunes') } },
        { ...base, id: 'r-espalda', data: { kind: 'routine', value: routine('r-espalda', 'Espalda E2E', 'Domingo') } },
        { ...base, id: log.id, data: { kind: 'attendanceLog', value: log } },
      ],
    }),
  });
  expect(res.status, res.text).toBeLessThan(300);
}

const dayTab = (page: Page, name: RegExp): Locator =>
  page.getByRole('tablist', { name: 'Seleccionar día de entrenamiento' }).getByRole('tab', { name });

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
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    for (const [id, name, code, day] of [['e2e-pecho', 'Pecho E2E', 'MO', 2], ['e2e-espalda', 'Espalda E2E', 'SU', 8]] as const) {
      const at = (hour: number) => ({ dateTime: new Date(2026, 10, day, hour).toISOString(), timeZone });
      await control('/google/seed', {
        email: session.email,
        event: { id, summary: `Gym: ${name}`, start: at(18), end: at(19), recurrence: [`RRULE:FREQ=WEEKLY;BYDAY=${code}`] },
      });
    }

    const context = await newContext(browser);
    await installClock(context, SUNDAY);
    const page = await context.newPage();
    const tap = new PageTap(page);
    await page.goto(WEB, { waitUntil: 'domcontentloaded' });
    await assertPageDate(page, SUNDAY);
    await page.getByRole('button', { name: /Continuar con Google/i }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: /Continuar con Google/i }).click();
    await expect(page.getByRole('navigation', { name: 'Navegación principal' })).toBeVisible({ timeout: 30_000 });
    await waitSynced(page, 40_000);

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
});
