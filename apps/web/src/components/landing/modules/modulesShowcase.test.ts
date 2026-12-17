import { existsSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SHOWCASE_MODULES, STEPS_PER_MODULE, coverImageSources, showcaseImageSrc, type ShowcaseDevice, type ShowcaseTheme } from './modulesShowcase';

const PUBLIC_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../public');

describe('modulesShowcase (spec 017)', () => {
  it('C1: son 4 módulos, en este orden, con nombre y frase', () => {
    expect(SHOWCASE_MODULES.map((m) => m.id)).toEqual(['resumen', 'gym', 'horario', 'quehaceres']);
    expect(SHOWCASE_MODULES.map((m) => m.title)).toEqual(['Resumen', 'Gym', 'Horario', 'Quehaceres']);
    for (const m of SHOWCASE_MODULES) expect(m.tagline.length).toBeGreaterThan(0);
  });

  it('C2: cada módulo tiene 3 pantallas y cada pantalla título, descripción, texto alternativo y exactamente 3 puntos', () => {
    for (const m of SHOWCASE_MODULES) {
      expect(m.steps).toHaveLength(STEPS_PER_MODULE);
      for (const s of m.steps) {
        expect(s.title.trim().length).toBeGreaterThan(0);
        expect(s.description.trim().length).toBeGreaterThan(0);
        expect(s.alt.trim().length).toBeGreaterThan(0);
        expect(s.points).toHaveLength(3);
        for (const p of s.points) expect(p.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('no repite títulos de pantalla dentro de un módulo (se usan como nombre de los puntos de navegación)', () => {
    for (const m of SHOWCASE_MODULES) expect(new Set(m.steps.map((s) => s.title)).size).toBe(STEPS_PER_MODULE);
  });

  it('C6: la ruta de la captura sigue el formato módulo-paso-dispositivo-tema', () => {
    expect(showcaseImageSrc('gym', 1, 'mobile', 'light')).toBe('/landing/modules/gym-2-mobile-light.jpg');
  });

  it('C6: existen las 48 capturas (4 módulos × 3 pantallas × PC/teléfono × claro/oscuro)', () => {
    const devices: ShowcaseDevice[] = ['desktop', 'mobile'];
    const themes: ShowcaseTheme[] = ['dark', 'light'];
    const missing: string[] = [];
    let total = 0;
    for (const m of SHOWCASE_MODULES)
      for (let step = 0; step < STEPS_PER_MODULE; step++)
        for (const d of devices)
          for (const t of themes) {
            total++;
            const src = showcaseImageSrc(m.id, step, d, t);
            if (!existsSync(join(PUBLIC_DIR, src))) missing.push(src);
          }
    expect(total).toBe(48);
    expect(missing).toEqual([]);
  });

  it('existen las 4 portadas reducidas a 720 px y pesan menos que las de 1440 px', () => {
    for (const m of SHOWCASE_MODULES) {
      const { src, smallSrc } = coverImageSources(m.id);
      expect(smallSrc).toBe(`/landing/modules/${m.id}-1-desktop-dark-720.jpg`);
      expect(existsSync(join(PUBLIC_DIR, smallSrc)), smallSrc).toBe(true);
      expect(statSync(join(PUBLIC_DIR, smallSrc)).size).toBeLessThan(statSync(join(PUBLIC_DIR, src)).size);
    }
  });
});
