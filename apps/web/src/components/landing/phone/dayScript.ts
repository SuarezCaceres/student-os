import { CalendarCheck, Check, Dumbbell, GraduationCap, SquareKanban, type LucideIcon } from 'lucide-react';
import { L } from '../landingTheme';

/**
 * Guion del teléfono del Hero (spec 022, C4): un día de ejemplo en StudentOS, en 5 momentos que se repiten en bucle.
 * Todos los datos son ficticios.
 */
export type DayMomentId = 'entrega' | 'kanban' | 'quehacer' | 'gym' | 'horario';

/** Pestaña de la barra inferior del teléfono que queda marcada en cada momento. */
export type PhoneTab = 'resumen' | 'quehaceres' | 'kanban' | 'universidad' | 'gym' | 'horario';

export interface DayMoment {
  id: DayMomentId;
  tab: PhoneTab;
  /** Título de la pantalla del teléfono. */
  screenTitle: string;
  /** Aviso flotante que narra el momento. */
  toastTitle: string;
  toastDetail: string;
  icon: LucideIcon;
  color: string;
  /** Cuánto dura el momento antes de pasar al siguiente. */
  durationMs: number;
}

export const DAY_MOMENTS: readonly DayMoment[] = [
  {
    id: 'entrega',
    tab: 'universidad',
    screenTitle: 'Universidad',
    toastTitle: 'Entrega añadida',
    toastDetail: 'Física II · vence el viernes',
    icon: GraduationCap,
    color: L.sky,
    durationMs: 3400,
  },
  {
    id: 'kanban',
    tab: 'kanban',
    screenTitle: 'Kanban',
    toastTitle: 'Tarea en curso',
    toastDetail: '«Maqueta del proyecto» avanzó',
    icon: SquareKanban,
    color: L.amber,
    durationMs: 3400,
  },
  {
    id: 'quehacer',
    tab: 'quehaceres',
    screenTitle: 'Quehaceres',
    toastTitle: 'Quehacer hecho',
    toastDetail: 'Lavar la ropa · 4 días seguidos',
    icon: Check,
    color: L.mint,
    durationMs: 3000,
  },
  {
    id: 'gym',
    tab: 'gym',
    screenTitle: 'Gym',
    toastTitle: 'Serie registrada',
    toastDetail: 'Press de banca · 60 kg × 8',
    icon: Dumbbell,
    color: L.coral,
    durationMs: 3200,
  },
  {
    id: 'horario',
    tab: 'horario',
    screenTitle: 'Horario',
    toastTitle: 'Agenda al día',
    toastDetail: 'Sincronizada con Google',
    icon: CalendarCheck,
    color: L.mint,
    durationMs: 4400,
  },
];

export const DAY_LENGTH = DAY_MOMENTS.length;

/** Descripción del teléfono para lectores de pantalla (C5). */
export const DAY_PHONE_LABEL =
  'Vista animada de StudentOS en un teléfono: se añade una entrega de la universidad, se desliza una tarea a «En curso» en el Kanban, se marca un quehacer, se registra una serie del gym y todo aparece en el horario sincronizado con Google Calendar.';
