import { describe, expect, it } from 'vitest';
import { detectFromUrl, suggestCategoryFromTitle } from './sourceDetection';

describe('detectFromUrl', () => {
  it('reconoce la plataforma por el enlace', () => {
    expect(detectFromUrl('https://www.youtube.com/watch?v=abc').type).toBe('youtube');
    expect(detectFromUrl('https://youtu.be/abc').type).toBe('youtube');
    expect(detectFromUrl('https://vt.tiktok.com/xyz').type).toBe('tiktok');
    expect(detectFromUrl('https://example.com/articulo').type).toBeUndefined();
  });

  it('un reel o publicación de Instagram es de tipo instagram y de la categoría Reels', () => {
    expect(detectFromUrl('https://www.instagram.com/reel/abc')).toEqual({ type: 'instagram', category: 'reels_instagram' });
    expect(detectFromUrl('https://instagr.am/p/abc').type).toBe('instagram');
  });

  it('sugiere la categoría por palabras del enlace, con prioridad de arriba abajo', () => {
    expect(detectFromUrl('https://docs.anthropic.com/x').category).toBe('ia_claude');
    expect(detectFromUrl('https://deepmind.google/gemini').category).toBe('ia_gemini');
    expect(detectFromUrl('https://github.com/x/mcp-server').category).toBe('skills');
    expect(detectFromUrl('https://runway.ml').category).toBe('video_gen');
    expect(detectFromUrl('https://www.udemy.com/x').category).toBe('cursos');
    // «claude» gana a «video» aunque ambas aparezcan.
    expect(detectFromUrl('https://youtube.com/claude-video').category).toBe('ia_claude');
    expect(detectFromUrl('https://example.com/nada')).toEqual({});
  });
});

describe('suggestCategoryFromTitle', () => {
  it('sugiere por palabras del título', () => {
    expect(suggestCategoryFromTitle('Prompts avanzados en Claude Code')).toBe('ia_claude');
    expect(suggestCategoryFromTitle('Keynote de Google I/O')).toBe('conferencias');
    expect(suggestCategoryFromTitle('Curso de SQL')).toBe('cursos');
    expect(suggestCategoryFromTitle('Sharding en MongoDB')).toBeUndefined();
  });
});
