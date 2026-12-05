import { describe, expect, it } from 'vitest';
import { BASE_CHORE_NAMES } from './chores';
import {
  CHORE_CARD_FOREGROUND,
  CHORE_DONE_COLOR,
  CHORE_ICON_KEYS,
  CHORE_ICON_LABELS,
  CHORE_PALETTE,
  CHORE_SKIPPED_COLOR,
  GENERIC_CHORE_ICON,
  autoChoreIcon,
  choreColorAt,
  resolveChoreIcon,
} from './choreVisuals';

// --- Color: contraste y tono -------------------------------------------------------

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
function hue(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

describe('paleta de las tarjetas (spec 014, C1)', () => {
  it('ningún color pendiente es verde (tono 70°-170°): el verde es solo de «cumplido»', () => {
    for (const color of CHORE_PALETTE) {
      const h = hue(color);
      expect(h < 70 || h > 170, `${color} tiene tono ${Math.round(h)}°`).toBe(true);
    }
    const doneHue = hue(CHORE_DONE_COLOR);
    expect(doneHue).toBeGreaterThan(100);
    expect(doneHue).toBeLessThan(160);
  });

  it('todos los fondos dan al menos 4.5:1 con el texto blanco', () => {
    for (const color of [...CHORE_PALETTE, CHORE_DONE_COLOR, CHORE_SKIPPED_COLOR]) {
      expect(contrast(color, CHORE_CARD_FOREGROUND), color).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('hay seis colores distintos y el gris de «no cumplido» no es ninguno de ellos', () => {
    expect(new Set(CHORE_PALETTE).size).toBe(6);
    expect(CHORE_PALETTE).not.toContain(CHORE_SKIPPED_COLOR);
    expect(CHORE_PALETTE).not.toContain(CHORE_DONE_COLOR);
  });

  it('el color sale de la posición, es estable y da la vuelta al llegar al final', () => {
    expect(choreColorAt(0)).toBe(CHORE_PALETTE[0]);
    expect(choreColorAt(5)).toBe(CHORE_PALETTE[5]);
    expect(choreColorAt(6)).toBe(CHORE_PALETTE[0]);
    expect(choreColorAt(29)).toBe(CHORE_PALETTE[5]);
    expect(choreColorAt(3)).toBe(choreColorAt(3));
    expect(choreColorAt(-1)).toBe(CHORE_PALETTE[5]);
  });
});

// --- Icono -------------------------------------------------------------------------

describe('icono automático por el nombre (spec 014, C2)', () => {
  it('los cinco quehaceres base tienen un icono de su tema', () => {
    expect(BASE_CHORE_NAMES.map(autoChoreIcon)).toEqual(['bed', 'dog', 'shower', 'sparkles', 'bot']);
  });

  it('un nombre sin coincidencia usa el icono genérico', () => {
    expect(autoChoreIcon('Hacer algo raro')).toBe(GENERIC_CHORE_ICON);
    expect(autoChoreIcon('')).toBe(GENERIC_CHORE_ICON);
    expect(GENERIC_CHORE_ICON).toBe('check');
  });

  it('ignora mayúsculas, acentos y signos', () => {
    expect(autoChoreIcon('TENDER LA CAMA!!')).toBe('bed');
    expect(autoChoreIcon('Tomar una ducha')).toBe('shower');
    expect(autoChoreIcon('Bañarme')).toBe('shower');
    expect(autoChoreIcon('¿Sacar la basura?')).toBe('trash');
    expect(autoChoreIcon('Lavar la ropa')).toBe('shirt');
    expect(autoChoreIcon('Preparar el almuerzo')).toBe('utensils');
    expect(autoChoreIcon('Hacer las compras')).toBe('cart');
    expect(autoChoreIcon('Ir al gym')).toBe('dumbbell');
    expect(autoChoreIcon('Estudiar 30 minutos')).toBe('book');
  });

  it('busca palabras completas por el principio: «ia» no se confunde dentro de otra palabra', () => {
    expect(autoChoreIcon('Avanzar en mi IA')).toBe('bot');
    expect(autoChoreIcon('Comprar materiales')).toBe('cart');
    expect(autoChoreIcon('Caminar una media hora')).toBe('check');
  });

  it('cada regla produce una clave válida del contrato', () => {
    const samples = ['cama', 'perro', 'ducha', 'basura', 'ropa', 'comida', 'compras', 'gym', 'leer', 'proyecto', 'limpiar'];
    for (const sample of samples) expect(CHORE_ICON_KEYS).toContain(autoChoreIcon(sample));
  });
});

describe('icono que se muestra', () => {
  it('el elegido manda sobre el automático', () => {
    expect(resolveChoreIcon({ name: 'Tender la cama', icon: 'dog' })).toBe('dog');
  });

  it('sin elección se usa el automático, también en quehaceres guardados antes de la 014', () => {
    expect(resolveChoreIcon({ name: 'Tender la cama' })).toBe('bed');
    expect(resolveChoreIcon({ name: 'Algo propio' })).toBe('check');
  });

  it('las doce claves tienen una etiqueta accesible distinta', () => {
    const labels = CHORE_ICON_KEYS.map((key) => CHORE_ICON_LABELS[key]);
    expect(labels).toHaveLength(12);
    expect(new Set(labels).size).toBe(12);
    expect(labels.every((label) => label.trim().length > 0)).toBe(true);
  });
});
