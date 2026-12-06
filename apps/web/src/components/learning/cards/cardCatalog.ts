import type { LearningResource, ResourceCategory, ResourceType } from '../../../types';

/**
 * Catálogo de las tarjetas de Aprendizaje (spec 018): qué icono 3D, qué color y qué
 * etiqueta lleva cada categoría y cada tipo de fuente. Solo datos; la vista no decide nada.
 * Los iconos son Fluent Emoji 3D de Microsoft (MIT), en `public/learning/`.
 */

export interface CategoryMeta {
  id: ResourceCategory;
  label: string;
  shortLabel: string;
  emoji: string;
  /** Nombre del archivo en `public/learning/` (sin extensión). */
  icon: string;
  /** Fondo de la tarjeta. */
  bg: string;
  /** Color del texto sobre `bg` (contraste ≥ 4.5:1, comprobado en la prueba). */
  ink: string;
}

export interface TypeMeta {
  id: ResourceType;
  label: string;
  emoji: string;
  icon: string;
}

// Paleta «como la referencia»: solo Claude (rojo) y Gemini (azul) llevan color vivo;
// el resto va en grises oscuros alternando dos tonos.
const RED = '#d92332';
const BLUE = '#2563eb';
const GREY_A = '#141414';
const GREY_B = '#262626';
const LIGHT_INK = '#ffffff';

export const RESOURCE_CATEGORIES: CategoryMeta[] = [
  { id: 'ia_claude', label: 'IA en Claude', shortLabel: 'Claude', emoji: '🤖', icon: 'robot', bg: RED, ink: LIGHT_INK },
  { id: 'ia_gemini', label: 'IA en Gemini', shortLabel: 'Gemini', emoji: '💎', icon: 'gem-stone', bg: BLUE, ink: LIGHT_INK },
  { id: 'skills', label: 'Skills & Agentes', shortLabel: 'Skills', emoji: '⚡', icon: 'high-voltage', bg: GREY_A, ink: LIGHT_INK },
  { id: 'video_gen', label: 'Generación de Videos', shortLabel: 'Video Gen', emoji: '🎬', icon: 'clapper-board', bg: GREY_B, ink: LIGHT_INK },
  { id: 'reels_instagram', label: 'Reels de Instagram', shortLabel: 'Reels', emoji: '📱', icon: 'mobile-phone', bg: GREY_A, ink: LIGHT_INK },
  { id: 'cursos', label: 'Cursos', shortLabel: 'Cursos', emoji: '🎓', icon: 'graduation-cap', bg: GREY_B, ink: LIGHT_INK },
  { id: 'conferencias', label: 'Conferencias & Talks', shortLabel: 'Talks', emoji: '🎙️', icon: 'studio-microphone', bg: GREY_A, ink: LIGHT_INK },
  { id: 'general', label: 'General / Software', shortLabel: 'General', emoji: '📚', icon: 'books', bg: GREY_B, ink: LIGHT_INK },
];

export const RESOURCE_TYPES: Record<ResourceType, TypeMeta> = {
  youtube: { id: 'youtube', label: 'YouTube', emoji: '▶️', icon: 'play-button' },
  tiktok: { id: 'tiktok', label: 'TikTok', emoji: '🎵', icon: 'musical-note' },
  instagram: { id: 'instagram', label: 'Instagram Reel', emoji: '📸', icon: 'camera' },
  documentacion: { id: 'documentacion', label: 'Documentación', emoji: '📖', icon: 'open-book' },
  articulo: { id: 'articulo', label: 'Artículo', emoji: '📰', icon: 'newspaper' },
  libro: { id: 'libro', label: 'Libro / PDF', emoji: '📕', icon: 'closed-book' },
  texto: { id: 'texto', label: 'Apunte propio', emoji: '📝', icon: 'memo' },
};

/** Una fuente sin categoría cuenta como «General» (igual que antes de la spec 018). */
export function categoryOf(id: ResourceCategory | undefined): CategoryMeta {
  return RESOURCE_CATEGORIES.find((c) => c.id === (id ?? 'general')) ?? RESOURCE_CATEGORIES[RESOURCE_CATEGORIES.length - 1];
}

/**
 * Tipo con el que se pinta una fuente: si el enlace es de YouTube, TikTok o Instagram manda
 * el enlace (igual que la lista anterior a la spec 018), aunque el tipo guardado diga otra cosa.
 */
export function typeOfResource(res: Pick<LearningResource, 'type' | 'url'>): TypeMeta {
  const url = (res.url ?? '').toLowerCase();
  if (res.type === 'youtube' || url.includes('youtube.com') || url.includes('youtu.be')) return RESOURCE_TYPES.youtube;
  if (res.type === 'tiktok' || url.includes('tiktok.com')) return RESOURCE_TYPES.tiktok;
  if (res.type === 'instagram' || url.includes('instagram.com') || url.includes('instagr.am')) return RESOURCE_TYPES.instagram;
  return RESOURCE_TYPES[res.type] ?? RESOURCE_TYPES.texto;
}

/** Enlace listo para abrir: añade `https://` si el usuario lo pegó sin protocolo. */
export function normalizeUrl(url: string | undefined): string | null {
  const clean = url?.trim();
  if (!clean) return null;
  return /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
}

/** Ruta pública del icono 3D. */
export function iconSrc(icon: string): string {
  return `/learning/${icon}.webp`;
}

/** Luminancia relativa WCAG de un color `#rrggbb`. */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razón de contraste WCAG entre dos colores `#rrggbb`. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
