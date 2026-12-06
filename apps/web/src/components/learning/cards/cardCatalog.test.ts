import { describe, expect, it } from 'vitest';
import type { ResourceCategory, ResourceType } from '../../../types';
import {
  RESOURCE_CATEGORIES,
  RESOURCE_TYPES,
  categoryOf,
  contrastRatio,
  iconSrc,
  normalizeUrl,
  typeOfResource,
} from './cardCatalog';

const ALL_CATEGORIES: ResourceCategory[] = [
  'ia_claude',
  'ia_gemini',
  'skills',
  'video_gen',
  'cursos',
  'conferencias',
  'reels_instagram',
  'general',
];
const ALL_TYPES: ResourceType[] = ['youtube', 'tiktok', 'instagram', 'articulo', 'documentacion', 'libro', 'texto'];

describe('cardCatalog', () => {
  it('C1/C3 · cubre todas las categorías, sin repetir, cada una con icono y emoji de respaldo', () => {
    expect(RESOURCE_CATEGORIES.map((c) => c.id).sort()).toEqual([...ALL_CATEGORIES].sort());
    for (const c of RESOURCE_CATEGORIES) {
      expect(c.icon).toMatch(/^[a-z-]+$/);
      expect(c.emoji.length).toBeGreaterThan(0);
    }
  });

  it('C3 · cubre todos los tipos de fuente con icono, emoji y etiqueta', () => {
    expect(Object.keys(RESOURCE_TYPES).sort()).toEqual([...ALL_TYPES].sort());
    for (const t of ALL_TYPES) {
      expect(RESOURCE_TYPES[t].icon).toMatch(/^[a-z-]+$/);
      expect(RESOURCE_TYPES[t].label.length).toBeGreaterThan(0);
    }
  });

  it('C9 · el texto de cada categoría tiene contraste ≥ 4.5:1 sobre su fondo', () => {
    for (const c of RESOURCE_CATEGORIES) {
      expect(contrastRatio(c.bg, c.ink), c.id).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('solo Claude y Gemini llevan color vivo; el resto es gris oscuro', () => {
    const vivid = RESOURCE_CATEGORIES.filter((c) => !['#141414', '#262626'].includes(c.bg)).map((c) => c.id);
    expect(vivid.sort()).toEqual(['ia_claude', 'ia_gemini']);
  });

  it('una fuente sin categoría cuenta como General', () => {
    expect(categoryOf(undefined).id).toBe('general');
    expect(categoryOf('skills').id).toBe('skills');
  });

  it('iconSrc apunta a public/learning', () => {
    expect(iconSrc('robot')).toBe('/learning/robot.webp');
  });

  it('contrastRatio da 21 entre negro y blanco', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0);
  });

  it('typeOfResource manda el enlace sobre el tipo guardado', () => {
    expect(typeOfResource({ type: 'articulo', url: 'https://youtu.be/abc' }).id).toBe('youtube');
    expect(typeOfResource({ type: 'texto', url: 'https://vt.tiktok.com/x' }).id).toBe('tiktok');
    expect(typeOfResource({ type: 'articulo', url: 'https://instagr.am/p/x' }).id).toBe('instagram');
    expect(typeOfResource({ type: 'libro' }).id).toBe('libro');
  });

  it('normalizeUrl añade https:// y devuelve null si no hay enlace', () => {
    expect(normalizeUrl('example.com/a')).toBe('https://example.com/a');
    expect(normalizeUrl('http://example.com')).toBe('http://example.com');
    expect(normalizeUrl('  ')).toBeNull();
    expect(normalizeUrl(undefined)).toBeNull();
  });

  it('normalizeUrl nunca deja pasar un esquema peligroso: se queda dentro de https://', () => {
    expect(normalizeUrl('javascript:alert(1)')).toBe('https://javascript:alert(1)');
    expect(normalizeUrl('data:text/html,<b>x</b>')?.startsWith('https://')).toBe(true);
  });
});
