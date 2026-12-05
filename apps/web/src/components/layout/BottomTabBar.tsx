import React from 'react';
import { visibleNavTabs, type NavTab } from './navTabs';

export interface BottomTabBarProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  isFreeWeek: boolean;
  hasReflectionThisWeek: boolean;
  gymScheduleAlertCount: number;
  gymEnabled: boolean;
}

/** Barra de pestañas inferior (solo movil). */
export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  activeTab,
  setActiveTab,
  isFreeWeek,
  hasReflectionThisWeek,
  gymScheduleAlertCount,
  gymEnabled,
}) => {
  const tabs = visibleNavTabs(gymEnabled);

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--surface)] border-t border-[var(--line)] pb-[env(safe-area-inset-bottom)]"
      aria-label="Navegación móvil"
    >
      <div className={`grid ${gymEnabled ? 'grid-cols-6' : 'grid-cols-5'} px-1`}>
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
              aria-label={
                hasGymAlertDot
                  ? `${tab.shortLabel}: ${gymScheduleAlertCount} alerta${gymScheduleAlertCount > 1 ? 's' : ''} de horario`
                  : undefined
              }
              className={`relative min-w-0 min-h-[56px] py-1.5 px-0.5 flex flex-col items-center justify-center gap-1 cursor-pointer select-none transition-colors duration-[150ms] focus-visible:outline-2 focus-visible:outline-[var(--action)] -outline-offset-2 ${
                isActive ? 'text-[var(--action)]' : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 inset-x-2.5 h-[2px] rounded-b-full bg-[var(--action)]"
                />
              )}
              <span className="relative inline-flex items-center justify-center">
                <Icon className="w-4 h-4 shrink-0" />
                {showDot && (
                  <span
                    aria-hidden="true"
                    className={`absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full ${
                      hasGymAlertDot
                        ? 'bg-[var(--warn)]'
                        : isFreeWeek
                          ? 'bg-[var(--ok)]'
                          : 'bg-[var(--action)]'
                    }`}
                  />
                )}
              </span>
              <span className="text-xs sm:text-[13px] font-medium leading-none truncate max-w-full">
                {tab.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
