import React from 'react';
import { visibleNavTabs, type NavTab } from './navTabs';
import { useHideOnTextFocus } from './useHideOnTextFocus';

export interface BottomTabBarProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  isFreeWeek: boolean;
  hasReflectionThisWeek: boolean;
  gymScheduleAlertCount: number;
  gymEnabled: boolean;
}

/**
 * Barra de pestañas inferior (solo movil).
 *
 * Anchos con 7 pestañas (spec 015), columnas iguales de `1fr`: ancho = (pantalla - margenes - relleno - huecos) / 7.
 *  - Normal: margenes 8 + 8, relleno 4 + 4 y 6 huecos de 2 px = 36 px. A 350 px cada columna mide 44,9 px y a 360 px, 46,3 px.
 *  - Bajo 350 px la barra se pega a 2 px del borde, con relleno de 2 px y sin huecos (8 px en total): a 320 px cada columna mide 44,6 px.
 *  - Etiquetas: con 7 columnas «Aprender» (~48 px a 12 px) cabe desde ~400 px (columna ~52 px). Se muestran desde 420 px
 *    (columna ~55 px) y por debajo quedan solo los iconos. «Quehaceres» (~62 px) no cabe hasta ~480 px, de ahí la etiqueta corta «Quehac.».
 *  - Alto: `min-h-[56px]`, sin cambios.
 */
export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  activeTab,
  setActiveTab,
  isFreeWeek,
  hasReflectionThisWeek,
  gymScheduleAlertCount,
  gymEnabled,
}) => {
  const tabs = visibleNavTabs(gymEnabled);

  const keyboardOpen = useHideOnTextFocus();

  return (
    <nav
      aria-label="Navegación móvil"
      // Con el teclado abierto se oculta y se saca del orden de tabulacion.
      inert={keyboardOpen}
      className={`nav-motion md:hidden fixed inset-x-2 max-[349px]:inset-x-0.5 bottom-[calc(12px+env(safe-area-inset-bottom,0px))] z-40 mx-auto max-w-[520px] ${
        keyboardOpen ? 'translate-y-[calc(100%+32px)] opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
      }`}
    >
      <div
        className={`glass rounded-full p-1 grid items-stretch gap-0.5 max-[349px]:p-0.5 max-[349px]:gap-0 ${
          gymEnabled ? 'grid-cols-7' : 'grid-cols-6'
        }`}
      >
        {tabs.map((tab) => {
          const Icon = tab.Icon;
          const isActive = activeTab === tab.id;
          const hasLearningDot = tab.id === 'learning' && (isFreeWeek || !hasReflectionThisWeek);
          const hasGymAlertDot = tab.id === 'gym' && gymScheduleAlertCount > 0;
          const showDot = hasLearningDot || hasGymAlertDot;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              // El nombre accesible es siempre la etiqueta completa («Quehaceres», no «Quehac.»).
              aria-label={
                hasGymAlertDot
                  ? `${tab.shortLabel}: ${gymScheduleAlertCount} alerta${gymScheduleAlertCount > 1 ? 's' : ''} de horario`
                  : tab.shortLabel !== tab.label
                    ? tab.label
                    : undefined
              }
              className={`nav-motion relative min-w-0 min-h-[56px] rounded-full px-0 flex flex-col items-center justify-center gap-1 cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-[var(--action)] focus-visible:outline-offset-1 active:scale-[0.96] ${
                isActive
                  ? 'bg-[var(--glass-active-bg)] text-[var(--glass-active-ink)]'
                  : 'text-[var(--glass-ink-muted)] hover:text-[var(--glass-ink)]'
              }`}
            >
              <span className="relative inline-flex items-center justify-center">
                <Icon className="w-5 h-5 shrink-0" />
                {showDot && (
                  <span
                    aria-hidden="true"
                    className={`absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full ring-2 ring-[var(--glass-solid)] ${
                      hasGymAlertDot
                        ? 'bg-[var(--warn)]'
                        : isFreeWeek
                          ? 'bg-[var(--ok)]'
                          : 'bg-[var(--action)]'
                    }`}
                  />
                )}
              </span>
              {/* Bajo 420 px solo iconos: 7 etiquetas no caben sin recortarse (el nombre sigue para lectores de pantalla) */}
              <span className="max-[419px]:sr-only text-xs font-medium leading-none tracking-[-0.01em] truncate max-w-full">
                {tab.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
