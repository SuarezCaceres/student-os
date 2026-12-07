import React from 'react';
import * as m from 'motion/react-m';
import { visibleNavTabs, type NavTab } from './navTabs';
import { useNavMotion } from './navMotion';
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
 * Barra de pestañas inferior flotante (móvil y tablet, menos de 1024 px).
 *
 * Spec 019: las inactivas muestran solo el icono y la activa se expande con su nombre dentro de una píldora que se
 * desliza de una pestaña a otra (`layoutId`), mientras los botones cambian de ancho a la vez (`layout`).
 * Anchos con 7 pestañas (márgenes 8 + 8 y relleno 4 + 4, sin huecos; cada inactiva mide al menos 44 px):
 *  - Bajo 390 px no cabe ninguna etiqueta: la activa queda resaltada solo con el icono y todas reparten el ancho.
 *  - De 390 a 419 px la activa muestra la etiqueta corta: a 390 px le quedan 390 − 24 − 6 × 44 = 102 px, menos icono,
 *    hueco y relleno (44) = 58 px de texto («Resumen» ~54 px a 12 px).
 *  - Desde 420 px la activa muestra el nombre completo: 132 − 44 = 88 px de texto («Universidad» ~72 px).
 * El nombre accesible es siempre el completo (`aria-label`).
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
  const { spring } = useNavMotion();

  return (
    <nav
      aria-label="Navegación móvil"
      // Con el teclado abierto se oculta y se saca del orden de tabulacion.
      inert={keyboardOpen}
      className={`nav-motion lg:hidden fixed inset-x-2 max-[350px]:inset-x-0.5 bottom-[calc(12px+env(safe-area-inset-bottom,0px))] z-40 mx-auto max-w-[560px] ${
        keyboardOpen ? 'translate-y-[calc(100%+32px)] opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
      }`}
    >
      <div className="glass rounded-full p-1 flex items-stretch max-[350px]:p-0.5">
        {tabs.map((tab) => {
          const Icon = tab.Icon;
          const isActive = activeTab === tab.id;
          const hasLearningDot = tab.id === 'learning' && (isFreeWeek || !hasReflectionThisWeek);
          const hasGymAlertDot = tab.id === 'gym' && gymScheduleAlertCount > 0;
          const showDot = hasLearningDot || hasGymAlertDot;

          return (
            <m.button
              key={tab.id}
              layout
              transition={spring}
              style={{ borderRadius: 9999 }}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              aria-label={
                hasGymAlertDot
                  ? `${tab.label}: ${gymScheduleAlertCount} alerta${gymScheduleAlertCount > 1 ? 's' : ''} de horario`
                  : tab.label
              }
              data-nav-tab={tab.id}
              // Sin `nav-motion`: su transición CSS de transform pelearía con los transforms que aplica motion.
              className={`relative min-w-[44px] min-h-[56px] flex items-center justify-center cursor-pointer select-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[var(--action)] focus-visible:outline-offset-1 ${
                isActive
                  ? 'flex-1 min-[390px]:flex-none min-[390px]:px-2.5 text-[var(--glass-active-ink)]'
                  : 'flex-1 px-0 text-[var(--glass-ink-muted)] hover:text-[var(--glass-ink)]'
              }`}
            >
              {isActive && (
                <m.span
                  layoutId="nav-bottom-indicator"
                  transition={spring}
                  aria-hidden="true"
                  data-nav-indicator=""
                  className="glass-indicator absolute inset-0"
                  style={{ borderRadius: 9999 }}
                />
              )}
              {/* `layout="position"` corrige la escala que motion aplica al botón mientras cambia de ancho: el icono no se deforma. */}
              <m.span layout="position" transition={spring} className="relative z-10 inline-flex items-center gap-1">
                <span className="relative inline-flex items-center justify-center">
                  <Icon className="w-5 h-5 shrink-0" />
                  {showDot && (
                    <span
                      aria-hidden="true"
                      className={`absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full ring-2 ring-[var(--glass-solid)] ${
                        hasGymAlertDot ? 'bg-[var(--warn)]' : isFreeWeek ? 'bg-[var(--ok)]' : 'bg-[var(--action)]'
                      }`}
                    />
                  )}
                </span>
                {isActive && (
                  <m.span
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.18, delay: 0.06 }}
                    aria-hidden="true"
                    className="text-xs font-semibold leading-none tracking-[-0.01em] whitespace-nowrap"
                  >
                    <span data-nav-label="short" className="hidden min-[390px]:inline min-[420px]:hidden">
                      {tab.shortLabel}
                    </span>
                    <span data-nav-label="full" className="hidden min-[420px]:inline">
                      {tab.label}
                    </span>
                  </m.span>
                )}
              </m.span>
            </m.button>
          );
        })}
      </div>
    </nav>
  );
};
