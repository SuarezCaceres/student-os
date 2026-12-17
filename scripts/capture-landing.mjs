// Genera las capturas reales de la app que usa la landing: los popups de los módulos. El Hero ya no usa capturas: su
// teléfono se dibuja en código (spec 022).
//
//   1) Levanta el stack local:  node apps/api/test/e2e-harness/stack.mjs --skip-build     (o `npm run e2e:stack -w @student-os/web`)
//   2) Ejecuta:                 node scripts/capture-landing.mjs
//   3) Apaga el stack:          POST http://127.0.0.1:54343/shutdown
//
// Datos 100 % ficticios (scripts/landing-seed.mjs), sembrados por la API de sync. Salida:
//   apps/web/public/landing/modules/{modulo}-{1..3}-{desktop|mobile}-{dark|light}.jpg
//   apps/web/public/landing/modules/{modulo}-1-desktop-dark-720.jpg   (portadas reducidas para el móvil)
// Para rehacer solo las portadas reducidas a partir de las capturas que ya existen, sin stack:
//   node scripts/capture-landing.mjs --solo-portadas
// Cuando cambie la interfaz de la app, vuelve a ejecutarlo para que las capturas no envejezcan.
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(ROOT, 'package.json'));
const playwright = await import(pathToFileURL(require.resolve('@playwright/test')).href);
const chromium = playwright.chromium ?? playwright.default.chromium;
const { PORTS } = await import(pathToFileURL(join(ROOT, 'apps/api/test/e2e-harness/config.mjs')).href);
const { buildSeed } = await import(pathToFileURL(join(ROOT, 'scripts/landing-seed.mjs')).href);

const OUT = join(ROOT, 'apps/web/public/landing');
mkdirSync(join(OUT, 'modules'), { recursive: true });

const DEVICES = {
  desktop: { viewport: { width: 1440, height: 900 }, isMobile: false, scale: 1, quality: 78 },
  mobile: { viewport: { width: 390, height: 844 }, isMobile: true, scale: 1.5, quality: 74 },
};

// --- utilidades de página -----------------------------------------------------------------------------------------------

async function goTab(page, device, tab) {
  if (device === 'mobile') {
    // La barra móvil solo muestra el texto de la pestaña activa: se navega por nombre accesible.
    await page.getByRole('navigation', { name: 'Navegación móvil' }).getByRole('tab', { name: tab }).or(page.getByRole('navigation', { name: 'Navegación móvil' }).getByRole('button', { name: tab })).first().click();
  } else {
    await page.getByRole('navigation', { name: 'Navegación principal' }).getByText(tab, { exact: true }).click();
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(900);
}

/** Desplaza la página hasta que `locator` quede `top` px por debajo del borde superior (deja sitio a la barra flotante). */
async function scrollTo(page, locator, top) {
  await locator.first().evaluate((el, t) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - t), top);
  await page.waitForTimeout(500);
}

async function closeOverlays(page) {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
}

/** Oculta el indicador de sincronización: en una captura de marketing solo distrae. */
async function hideSyncChrome(page) {
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('[role=status], button')) {
      const text = el.textContent ?? '';
      if (/Pendiente \(|Sincronizar ahora|Sincronizado/.test(text) && text.length < 40) el.style.visibility = 'hidden';
    }
  });
}

// --- escenas ------------------------------------------------------------------------------------------------------------
// Cada escena deja la página lista para fotografiar. `top` es el hueco bajo la barra superior flotante.

const MODULE_SCENES = [
  { module: 'resumen', n: 1, tab: 'Resumen', run: async () => {} },
  { module: 'resumen', n: 2, tab: 'Resumen', run: async (p, d) => scrollTo(p, p.getByRole('heading', { name: 'Entregas por vencer' }), d === 'mobile' ? 100 : 130) },
  { module: 'resumen', n: 3, tab: 'Resumen', run: async (p, d) => scrollTo(p, p.getByRole('heading', { name: 'Hábitos diarios' }), d === 'mobile' ? 100 : 130) },
  { module: 'gym', n: 1, tab: 'Gym', run: async (p, d) => scrollTo(p, p.getByText(/Asistencia esta semana/), d === 'mobile' ? 100 : 130) },
  { module: 'gym', n: 2, tab: 'Gym', run: async (p, d) => (d === 'mobile' ? scrollTo(p, p.getByText('Press de banca', { exact: true }), 160) : scrollTo(p, p.getByText('Pecho y tríceps', { exact: true }), 140)) },
  { module: 'gym', n: 3, tab: 'Gym', run: async () => {} },
  { module: 'horario', n: 1, tab: 'Horario', run: async (p, d) => { if (d === 'mobile') { const chip = p.getByText('Lun', { exact: true }).first(); await scrollTo(p, chip, 300); await chip.click(); await p.waitForTimeout(400); await scrollTo(p, p.getByText(/Turno de tarde en la cafetería: /), 100); } } },
  { module: 'horario', n: 2, tab: 'Horario', run: async (p) => { await p.getByRole('button', { name: /Turno laboral/ }).click(); await p.waitForTimeout(800); } },
  { module: 'horario', n: 3, tab: 'Horario', run: async (p) => { await p.getByRole('button', { name: /Google Calendar/ }).first().click(); await p.waitForTimeout(800); } },
  { module: 'quehaceres', n: 1, tab: 'Quehaceres', run: async (p, d) => { if (d === 'mobile') await scrollTo(p, p.getByText('Tu semana', { exact: true }), 100); } },
  { module: 'quehaceres', n: 2, tab: 'Quehaceres', run: async (p, d) => { await p.getByRole('button', { name: /Ver historial/ }).click(); await p.waitForTimeout(600); await scrollTo(p, p.getByText('Tu historial', { exact: true }), d === 'mobile' ? 100 : 130); } },
  { module: 'quehaceres', n: 3, tab: 'Quehaceres', run: async (p) => { await p.getByRole('button', { name: /Editar/ }).first().click(); await p.waitForTimeout(800); } },
];

// --- ejecución ----------------------------------------------------------------------------------------------------------

const ctl = async (path) => (await fetch(`http://127.0.0.1:${PORTS.control}${path}`)).json();

async function openApp(browser, device, theme) {
  const cfg = DEVICES[device];
  const session = await ctl(`/session?user=landing-${theme}-${device}-${Date.now()}`);
  const push = await fetch(`http://localhost:${PORTS.api}/sync/push`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${session.session.access_token}` },
    body: JSON.stringify({ changes: buildSeed(theme) }),
  });
  if (!push.ok) throw new Error(`push ${push.status}: ${await push.text()}`);

  const ctx = await browser.newContext({
    viewport: cfg.viewport, isMobile: cfg.isMobile, hasTouch: cfg.isMobile, deviceScaleFactor: cfg.scale, colorScheme: theme, locale: 'es-ES',
  });
  await ctx.addInitScript(([key, value]) => {
    if (localStorage.getItem('__seeded')) return;
    localStorage.setItem(key, value);
    localStorage.setItem('__seeded', '1');
  }, [session.storageKey, JSON.stringify(session.session)]);
  const page = await ctx.newPage();
  await page.goto(`http://localhost:${PORTS.web}/`);
  await page.getByRole('status').filter({ hasText: /^\s*Sincronizado\s*$/ }).first().waitFor({ state: 'visible', timeout: 40_000 });
  await page.getByText(/Pendiente \(/).waitFor({ state: 'detached', timeout: 40_000 }).catch(() => {});
  if (theme === 'light') {
    await page.getByRole('button', { name: 'Menú de perfil' }).click();
    await page.getByRole('button', { name: 'Cambiar a modo claro' }).click();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    if (await page.getByRole('group', { name: 'Opciones de cuenta' }).isVisible().catch(() => false)) await page.mouse.click(5, 300);
  }
  return { ctx, page };
}

async function shoot(page, device, path) {
  await hideSyncChrome(page);
  await page.waitForTimeout(700);
  await page.screenshot({ path, type: 'jpeg', quality: DEVICES[device].quality, animations: 'disabled' });
  console.log('ok', path.replace(ROOT, '').replaceAll('\\', '/'));
}

/** Portadas de las tarjetas a 720 px de ancho: la misma captura de 1440 px, reducida por el navegador. */
async function shrinkCovers(browser) {
  const width = 720;
  const height = 450;
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  for (const module of new Set(MODULE_SCENES.map((s) => s.module))) {
    const source = join(OUT, 'modules', `${module}-1-desktop-dark.jpg`);
    const data = readFileSync(source).toString('base64');
    await page.setContent(`<body style="margin:0"><img src="data:image/jpeg;base64,${data}" style="display:block;width:${width}px;height:${height}px"></body>`);
    await page.locator('img').evaluate((img) => img.decode());
    await shoot(page, 'desktop', source.replace(/\.jpg$/, `-${width}.jpg`));
  }
  await ctx.close();
}

const onlyCovers = process.argv.includes('--solo-portadas');
const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? 'chrome' });
try {
  for (const theme of onlyCovers ? [] : ['dark', 'light']) {
    for (const device of ['desktop', 'mobile']) {
      const { ctx, page } = await openApp(browser, device, theme);
      for (const scene of MODULE_SCENES) {
        await closeOverlays(page);
        await goTab(page, device, scene.tab);
        await scene.run(page, device);
        await shoot(page, device, join(OUT, 'modules', `${scene.module}-${scene.n}-${device}-${theme}.jpg`));
        await closeOverlays(page);
        const hide = page.getByRole('button', { name: /Ocultar historial/ });
        if (await hide.isVisible().catch(() => false)) await hide.click();
      }
      await ctx.close();
    }
  }
  await shrinkCovers(browser);
} finally {
  await browser.close();
}
