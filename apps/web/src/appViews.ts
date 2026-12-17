import { lazyDialog, lazyView } from './utils/lazyComponent';

/**
 * Pestañas y ventanas de la app que no hacen falta al entrar: cada una va en su propio archivo. «Resumen» y «Quehaceres»
 * no están aquí a propósito: son las pestañas en las que se abre la app.
 */
export const KanbanBoard = lazyView('Kanban', () => import('./components/kanban/KanbanBoard').then((m) => m.KanbanBoard));
export const UniversityView = lazyView('Universidad', () =>
  import('./components/university/UniversityView').then((m) => m.UniversityView),
);
export const GymTracker = lazyView('Gym', () => import('./components/gym/GymTracker').then((m) => m.GymTracker));
export const WeeklyCalendar = lazyView('Horario', () => import('./components/calendar/WeeklyCalendar').then((m) => m.WeeklyCalendar));
export const LearningView = lazyView('Aprendizaje', () => import('./components/learning/LearningView').then((m) => m.LearningView));

export const QuickAddModal = lazyDialog('Agregar rápido', () =>
  import('./components/quick-add/QuickAddModal').then((m) => m.QuickAddModal),
);
export const GoogleCalendarSyncModal = lazyDialog('Google Calendar', () =>
  import('./components/calendar/GoogleCalendarSyncModal').then((m) => m.GoogleCalendarSyncModal),
);
export const GoogleImpactModal = lazyDialog('Impacto de cambios', () =>
  import('./components/calendar/GoogleImpactModal').then((m) => m.GoogleImpactModal),
);
export const GymOnboardingModal = lazyDialog('Configurar gym', () =>
  import('./components/gym/GymOnboardingModal').then((m) => m.GymOnboardingModal),
);

/**
 * Descarga en segundo plano todo lo anterior, para que cambiar de pestaña sea inmediato y siga funcionando si luego se va
 * la red. Un fallo aquí no se avisa: al abrir esa pestaña o ventana se vuelve a intentar y ahí sí se explica.
 */
export function preloadAppViews(): void {
  const views = [
    KanbanBoard,
    UniversityView,
    WeeklyCalendar,
    GymTracker,
    LearningView,
    QuickAddModal,
    GoogleCalendarSyncModal,
    GoogleImpactModal,
    GymOnboardingModal,
  ];
  for (const view of views) view.preload().catch(() => undefined);
}
