import {
  LayoutDashboard,
  KanbanSquare,
  GraduationCap,
  Dumbbell,
  CalendarDays,
  BookOpen,
  ListChecks,
} from 'lucide-react';
import type { ComponentType } from 'react';

export type NavTab = 'overview' | 'chores' | 'kanban' | 'university' | 'gym' | 'calendar' | 'learning';

export interface NavTabDef {
  id: NavTab;
  /** Etiqueta completa (barra de escritorio y, desde 420 px, la pestaña activa de la barra inferior). */
  label: string;
  /** Etiqueta abreviada (pestaña activa de la barra inferior entre 390 y 419 px). */
  shortLabel: string;
  Icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  /**
   * Spec 019: frase de la tarjeta del panel de escritorio. También es la descripción accesible de la pestaña.
   * El degradado de la tarjeta sale de los tokens `--mod-<id>-from` y `--mod-<id>-to` de `index.css`.
   */
  description: string;
}

/** Fuente unica de las pestañas de la app: el orden y los nombres no se duplican entre barras. */
export const NAV_TABS: NavTabDef[] = [
  {
    id: 'overview',
    label: 'Resumen',
    shortLabel: 'Resumen',
    Icon: LayoutDashboard,
    description: 'Tu día en una pantalla: racha, entrenamiento, hábitos y entregas próximas.',
  },
  // Spec 015: los quehaceres diarios tienen su propia pestaña, justo después de «Resumen».
  // «Quehac.» en la barra inferior entre 390 y 419 px: «Quehaceres» (~62 px a 12 px) no cabe junto a 6 iconos de 44 px.
  {
    id: 'chores',
    label: 'Quehaceres',
    shortLabel: 'Quehac.',
    Icon: ListChecks,
    description: 'Marca tus tareas de casa y cumple tu meta diaria sin agobiarte.',
  },
  {
    id: 'kanban',
    label: 'Kanban',
    shortLabel: 'Kanban',
    Icon: KanbanSquare,
    description: 'Organiza tus tareas en columnas, con prioridad, subtareas y personas asignadas.',
  },
  {
    id: 'university',
    label: 'Universidad',
    shortLabel: 'Uni',
    Icon: GraduationCap,
    description: 'Tus entregas por semana del ciclo, ordenadas por fecha y con avisos.',
  },
  {
    id: 'gym',
    label: 'Gym',
    shortLabel: 'Gym',
    Icon: Dumbbell,
    description: 'Tu rutina de la semana y tus series, marcadas en un toque.',
  },
  {
    id: 'calendar',
    label: 'Horario',
    shortLabel: 'Horario',
    Icon: CalendarDays,
    description: 'Clases, estudio y trabajo en tu semana, conectados con Google Calendar.',
  },
  {
    id: 'learning',
    label: 'Aprendizaje',
    shortLabel: 'Aprender',
    Icon: BookOpen,
    description: 'Lo que aprendiste cada semana y tu reflexión, para no perder el hilo.',
  },
];

/** Id del texto que describe cada pestaña (la frase de su tarjeta), para `aria-describedby` (spec 019). */
export const navDescriptionId = (id: NavTab) => `nav-desc-${id}`;

/** Con el gimnasio desactivado la pestaña no existe (spec 011). */
export const visibleNavTabs = (gymEnabled: boolean): NavTabDef[] =>
  gymEnabled ? NAV_TABS : NAV_TABS.filter((t) => t.id !== 'gym');
