import {
  LayoutDashboard,
  KanbanSquare,
  GraduationCap,
  Dumbbell,
  CalendarDays,
  BookOpen,
} from 'lucide-react';
import type { ComponentType } from 'react';

export type NavTab = 'overview' | 'chores' | 'kanban' | 'university' | 'gym' | 'calendar' | 'learning';

export interface NavTabDef {
  id: NavTab;
  /** Etiqueta completa (barra de escritorio). */
  label: string;
  /** Etiqueta abreviada (barra inferior de movil). */
  shortLabel: string;
  Icon: ComponentType<{ className?: string }>;
}

/** Fuente unica de las pestañas de la app: el orden y los nombres no se duplican entre barras. */
export const NAV_TABS: NavTabDef[] = [
  { id: 'overview', label: 'Resumen', shortLabel: 'Resumen', Icon: LayoutDashboard },
  { id: 'kanban', label: 'Kanban', shortLabel: 'Kanban', Icon: KanbanSquare },
  { id: 'university', label: 'Universidad', shortLabel: 'Uni', Icon: GraduationCap },
  { id: 'gym', label: 'Gym', shortLabel: 'Gym', Icon: Dumbbell },
  { id: 'calendar', label: 'Horario', shortLabel: 'Horario', Icon: CalendarDays },
  { id: 'learning', label: 'Aprendizaje', shortLabel: 'Aprender', Icon: BookOpen },
];

/** Con el gimnasio desactivado la pestaña no existe (spec 011). */
export const visibleNavTabs = (gymEnabled: boolean): NavTabDef[] =>
  gymEnabled ? NAV_TABS : NAV_TABS.filter((t) => t.id !== 'gym');
