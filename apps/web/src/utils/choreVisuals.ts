import { CHORE_ICON_KEYS } from '@student-os/shared';
import type { Chore, ChoreIcon } from '../types';

/**
 * Aspecto de cada quehacer (spec 014): icono y color. Es logica pura (sin React ni iconos): los componentes de
 * `lucide-react` se asocian a las claves en `components/dashboard/choreIcons.ts`.
 *
 * - El ICONO se guarda en el quehacer (`Chore.icon`); sin el se elige uno automatico por las palabras del nombre.
 * - El COLOR NO se guarda: sale de la posicion del quehacer en la lista, asi que es estable y no engorda el contrato.
 *   La paleta NO incluye verde: el verde esta reservado a «cumplido».
 */

export { CHORE_ICON_KEYS };

/** Icono generico cuando el nombre no coincide con nada conocido. */
export const GENERIC_CHORE_ICON: ChoreIcon = 'check';

/** Nombre accesible de cada icono (selector del editor). */
export const CHORE_ICON_LABELS: Record<ChoreIcon, string> = {
  bed: 'Cama',
  dog: 'Perro',
  shower: 'Ducha',
  sparkles: 'Limpieza',
  bot: 'Proyectos',
  book: 'Estudio',
  dumbbell: 'Ejercicio',
  utensils: 'Comida',
  cart: 'Compras',
  shirt: 'Ropa',
  trash: 'Basura',
  check: 'General',
};

/** Texto sin acentos ni mayusculas ni signos, para comparar palabras. */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ñ\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Reglas por orden: la primera que coincide gana. Cada patron se busca como INICIO de palabra. */
const ICON_RULES: ReadonlyArray<readonly [ChoreIcon, RegExp]> = [
  ['bed', /\b(cama|colchon|sabana|almohada|dormir|siesta)/],
  ['dog', /\b(perr|mascota|gat[oa]|pasear|paseo)/],
  ['shower', /\b(duch|ban[oa]r|banarme|aseo|lavarme|dientes)/],
  ['trash', /\b(basura|reciclaj|reciclar)/],
  ['shirt', /\b(ropa|lavander|planch|camisa)/],
  ['utensils', /\b(cocin|comer|comida|desayun|almuerz|cena\b|cenar|platos|vajilla|trastes)/],
  ['cart', /\b(compra|mercado|supermercado|super\b)/],
  ['dumbbell', /\b(gym|gimnasio|ejercicio|entren|correr|pesas|flexion|estirar|yoga)/],
  ['book', /\b(estudi|leer|lectura|libro|tarea|repasar|apuntes)/],
  ['bot', /\b(proyecto|inteligencia|programar|codigo|ia\b|app\b)/],
  ['sparkles', /\b(limpi|barrer|trapear|aspirar|ordenar|polvo|cuarto|habitacion|arreglar)/],
];

/** Icono automatico segun el nombre; `GENERIC_CHORE_ICON` si no coincide con ninguna regla. */
export function autoChoreIcon(name: string): ChoreIcon {
  const text = normalize(name);
  for (const [icon, pattern] of ICON_RULES) {
    if (pattern.test(text)) return icon;
  }
  return GENERIC_CHORE_ICON;
}

/** Icono que se muestra: el elegido por la persona o, sin eleccion, el automatico por el nombre. */
export function resolveChoreIcon(chore: Pick<Chore, 'name' | 'icon'>): ChoreIcon {
  return chore.icon ?? autoChoreIcon(chore.name);
}

/** Texto de las tarjetas sobre cualquier color de fondo. */
export const CHORE_CARD_FOREGROUND = '#ffffff';

/** Colores de fondo de una tarjeta pendiente. Sin verde (reservado a «cumplido»); cada uno da >= 4.5:1 con texto blanco. */
export const CHORE_PALETTE: ReadonlyArray<string> = [
  '#1d4ed8', // azul
  '#6d28d9', // violeta
  '#be185d', // rosa
  '#c2410c', // naranja
  '#0e7490', // turquesa
  '#4338ca', // indigo
];

/** Fondo de una tarjeta cumplida: el unico verde. */
export const CHORE_DONE_COLOR = '#15803d';
/** Fondo de una tarjeta no cumplida: gris neutro, sin rojo ni tono de fallo. */
export const CHORE_SKIPPED_COLOR = '#57534e';

/** Color de la tarjeta segun su posicion en la lista completa (estable entre dias y sesiones). */
export function choreColorAt(position: number): string {
  const size = CHORE_PALETTE.length;
  return CHORE_PALETTE[((position % size) + size) % size];
}
