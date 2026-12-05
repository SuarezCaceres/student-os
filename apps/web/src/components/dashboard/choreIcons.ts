import {
  BedDouble,
  Bot,
  BookOpen,
  ClipboardCheck,
  Dog,
  Dumbbell,
  Shirt,
  ShoppingCart,
  ShowerHead,
  Sparkles,
  Trash2,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import type { ChoreIcon } from '../../types';

/** Componente de `lucide-react` de cada clave de icono de quehacer (spec 014). Registro completo: el tipo exige las 12 claves. */
export const CHORE_ICON_COMPONENTS: Record<ChoreIcon, LucideIcon> = {
  bed: BedDouble,
  dog: Dog,
  shower: ShowerHead,
  sparkles: Sparkles,
  bot: Bot,
  book: BookOpen,
  dumbbell: Dumbbell,
  utensils: Utensils,
  cart: ShoppingCart,
  shirt: Shirt,
  trash: Trash2,
  check: ClipboardCheck,
};
