import type { ResourceCategory, ResourceType } from '../../../types';

/**
 * Autodetección del formulario «Nueva Fuente»: plataforma y categoría sugeridas a partir del
 * enlace o del título. Es la lógica que tenía `LearningView` antes de la spec 018, sin cambios,
 * pero como funciones puras para poder probarla.
 */

type Rule = [ResourceCategory, string[]];

const URL_RULES: Rule[] = [
  ['ia_claude', ['claude', 'anthropic']],
  ['ia_gemini', ['gemini', 'antigravity', 'deepmind']],
  ['skills', ['skill', 'mcp', 'agent']],
  ['video_gen', ['sora', 'runway', 'kling', 'luma', 'video']],
  ['reels_instagram', ['reel', 'instagram']],
  ['cursos', ['coursera', 'udemy', 'curso']],
];

const TITLE_RULES: Rule[] = [
  ['ia_claude', ['claude', 'anthropic']],
  ['ia_gemini', ['gemini', 'antigravity']],
  ['skills', ['skill', 'mcp']],
  ['video_gen', ['sora', 'runway', 'kling', 'video ai']],
  ['reels_instagram', ['reel', 'instagram']],
  ['cursos', ['curso', 'certificacion']],
  ['conferencias', ['talk', 'conferencia', 'keynote']],
];

function firstMatch(text: string, rules: Rule[]): ResourceCategory | undefined {
  return rules.find(([, words]) => words.some((w) => text.includes(w)))?.[0];
}

export interface UrlDetection {
  type?: ResourceType;
  category?: ResourceCategory;
}

/** Plataforma (YouTube / TikTok / Instagram) y categoría que sugiere un enlace pegado. */
export function detectFromUrl(url: string): UrlDetection {
  const lower = url.toLowerCase();
  const out: UrlDetection = {};

  if (lower.includes('tiktok.com')) {
    out.type = 'tiktok';
  } else if (
    lower.includes('instagram.com/reel') ||
    lower.includes('instagram.com/p/') ||
    lower.includes('instagr.am')
  ) {
    out.type = 'instagram';
    out.category = 'reels_instagram';
  } else if (lower.includes('youtube.com') || lower.includes('youtu.be')) {
    out.type = 'youtube';
  }

  const byText = firstMatch(lower, URL_RULES);
  if (byText) out.category = byText;
  return out;
}

/** Categoría sugerida por el título; el formulario solo la aplica mientras siga en «General». */
export function suggestCategoryFromTitle(title: string): ResourceCategory | undefined {
  return firstMatch(title.toLowerCase(), TITLE_RULES);
}
