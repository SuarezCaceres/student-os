/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Vitest vacía los .css importados (incluso con ?raw), así que se lee el archivo real.
const css = readFileSync(fileURLToPath(new URL('./index.css', import.meta.url)), 'utf8');

/**
 * Spec 013 (C8, C9): el material «liquid glass» de la navegación.
 * Lee los tokens reales de `index.css` y comprueba el contraste del texto, de los iconos y del
 * indicador de pestaña activa sobre el peor fondo posible, y que existan los respaldos opacos.
 * El desenfoque no se simula: el cálculo mezcla el tinte con un fondo plano (caso conservador).
 */

type Rgba = { r: number; g: number; b: number; a: number };

const block = (selector: string): string => {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`No se encontró el bloque ${selector}`);
  return css.slice(start, css.indexOf('\n}', start));
};

const tokens = (selector: string): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const m of block(selector).matchAll(/(--[\w-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
};

const parseColor = (value: string): Rgba => {
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
  }
  const rgba = value.match(/^rgba?\(([^)]+)\)$/);
  if (rgba) {
    const [r, g, b, a = '1'] = rgba[1].split(',').map((p) => p.trim());
    return { r: +r, g: +g, b: +b, a: +a };
  }
  throw new Error(`Color no soportado: ${value}`);
};

const over = (top: Rgba, bottom: Rgba): Rgba => ({
  r: top.r * top.a + bottom.r * (1 - top.a),
  g: top.g * top.a + bottom.g * (1 - top.a),
  b: top.b * top.a + bottom.b * (1 - top.a),
  a: 1,
});

const luminance = ({ r, g, b }: Rgba): number => {
  const [R, G, B] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
};

const contrast = (a: Rgba, b: Rgba): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const themes = {
  claro: { ...tokens(':root') },
  oscuro: { ...tokens(':root'), ...tokens('.dark') },
} as const;

describe.each(Object.entries(themes))('cristal del tema %s (C9)', (_name, t) => {
  const glass = parseColor(t['--glass-bg']);
  // Fondos que pueden quedar detrás de una barra: página, tarjeta, tarjeta secundaria y un botón de acción.
  const backdrops = ['--bg', '--surface', '--surface-2', '--action'].map((k) => ({ k, c: parseColor(t[k]) }));

  it('el tinte tiene alfa >= 0.7 para que el contenido de detrás no compita con el texto', () => {
    expect(glass.a).toBeGreaterThanOrEqual(0.7);
  });

  it.each(backdrops)('el texto y los iconos tienen contraste >= 4.5:1 sobre $k', ({ c }) => {
    const surface = over(glass, c);
    expect(contrast(parseColor(t['--glass-ink']), surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(parseColor(t['--glass-ink-muted']), surface)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(backdrops.filter(({ k }) => k !== '--action'))(
    'el foco y los iconos de acento tienen contraste >= 3:1 sobre $k',
    ({ c }) => {
      expect(contrast(parseColor(t['--action']), over(glass, c))).toBeGreaterThanOrEqual(3);
    },
  );

  it.each(backdrops)('la pestaña activa se lee sobre $k', ({ c }) => {
    const active = parseColor(t['--glass-active-bg']);
    const bg = over(active, over(glass, c));
    expect(contrast(parseColor(t['--glass-active-ink']), bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('el respaldo opaco cumple el mismo contraste', () => {
    const solid = parseColor(t['--glass-solid']);
    expect(solid.a).toBe(1);
    expect(contrast(parseColor(t['--glass-ink']), solid)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(parseColor(t['--glass-ink-muted']), solid)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('respaldos del cristal (C8)', () => {
  it('sin backdrop-filter la barra usa el fondo opaco', () => {
    const m = css.match(/@supports not \(\(backdrop-filter[^{]*\{\s*\.glass \{([^}]*)\}/);
    expect(m?.[1]).toContain('background: var(--glass-solid)');
  });

  it('con prefers-reduced-transparency la barra usa el fondo opaco y quita el desenfoque', () => {
    const m = css.match(/@media \(prefers-reduced-transparency: reduce\) \{\s*\.glass \{([^}]*)\}/);
    expect(m?.[1]).toContain('background: var(--glass-solid)');
    expect(m?.[1]).toContain('backdrop-filter: none');
  });

  it('el material declara el desenfoque también con prefijo de Safari', () => {
    const m = css.match(/\.glass \{([^}]*)\}/);
    expect(m?.[1]).toContain('-webkit-backdrop-filter: blur(');
    expect(m?.[1]).toMatch(/[^-]backdrop-filter: blur\(/);
  });

  it('con prefers-reduced-motion la navegación no anima transform', () => {
    const m = css.match(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.nav-motion \{([^}]*)\}/);
    expect(m?.[1]).toContain('transition-property: opacity, background-color, color');
    expect(m?.[1]).not.toContain('transform');
  });
});

/**
 * Spec 019 (C12 y C13): píldora deslizante de la pestaña activa y tarjeta de módulo del panel de escritorio.
 * El texto de la tarjeta va sobre el cristal (cubierto arriba); aquí se comprueba el icono sobre su degradado y la
 * etiqueta activa sobre la píldora, también con el respaldo opaco.
 */
const MODULES = ['overview', 'chores', 'kanban', 'university', 'gym', 'calendar', 'learning'] as const;

describe.each(Object.entries(themes))('píldora activa y tarjetas de módulo del tema %s (spec 019, C13)', (_name, t) => {
  it.each(MODULES)('el icono de «%s» tiene contraste >= 3:1 en los dos extremos de su degradado', (id) => {
    const ink = parseColor(t['--mod-ink']);
    for (const stop of ['from', 'to']) {
      const value = t[`--mod-${id}-${stop}`];
      expect(value, `falta --mod-${id}-${stop}`).toBeDefined();
      expect(contrast(ink, parseColor(value)), `--mod-${id}-${stop}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('la etiqueta activa cumple 4,5:1 sobre la píldora translúcida y sobre su respaldo opaco', () => {
    const ink = parseColor(t['--glass-active-ink']);
    const solid = parseColor(t['--glass-active-solid']);
    expect(solid.a).toBe(1);
    expect(contrast(ink, solid)).toBeGreaterThanOrEqual(4.5);
    for (const k of ['--bg', '--surface', '--surface-2']) {
      const bg = over(parseColor(t['--glass-active-bg']), over(parseColor(t['--glass-bg']), parseColor(t[k])));
      expect(contrast(ink, bg), k).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('respaldo opaco de la píldora activa (spec 019, C12)', () => {
  it('con prefers-reduced-transparency la píldora usa el fondo opaco', () => {
    const m = css.match(/@media \(prefers-reduced-transparency: reduce\) \{\s*\.glass-indicator \{([^}]*)\}/);
    expect(m?.[1]).toContain('background: var(--glass-active-solid)');
  });
});
