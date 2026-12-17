import React, { useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { HOVER_PANEL_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import { DesktopNavTabs } from './DesktopNavTabs';
import { NavHoverPanel } from './NavHoverPanel';
import { NAV_PANEL_WIDTH, panelPositionFor, type NavPanelPosition } from './navPanelGeometry';
import { visibleNavTabs, type NavTab } from './navTabs';
import { ProfileMenu } from './ProfileMenu';
import { useHoverIntent } from './useHoverIntent';

export interface TopBarProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  isDark: boolean;
  toggleTheme: () => void;
  onOpenQuickAdd: (tab?: 'university' | 'gym' | 'kanban' | 'calendar' | 'learning') => void;
  onResetData: () => void;
  currentAcademicWeek: number;
  isFreeWeek: boolean;
  hasReflectionThisWeek: boolean;
  gymScheduleAlertCount: number;
  gymEnabled: boolean;
  onNavigateLanding?: () => void;
  userSession?: {
    name: string;
    email: string;
    avatarUrl?: string;
    provider?: 'google' | 'local' | 'demo';
  } | null;
  onLogout?: () => void;
}

/** Barra superior: marca, pestañas de escritorio y acciones. */
export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  setActiveTab,
  isDark,
  toggleTheme,
  onOpenQuickAdd,
  onResetData,
  currentAcademicWeek,
  isFreeWeek,
  hasReflectionThisWeek,
  gymScheduleAlertCount,
  gymEnabled,
  onNavigateLanding,
  userSession,
  onLogout,
}) => {
  const tabs = visibleNavTabs(gymEnabled);
  // Spec 019: el panel con la tarjeta solo se abre desde 1024 px y con un puntero que puede pasar por encima.
  const hover = useHoverIntent<NavTab>(useMediaQuery(HOVER_PANEL_QUERY));
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const [panelPosition, setPanelPosition] = useState<NavPanelPosition>({ x: 0, width: NAV_PANEL_WIDTH });
  const placePanel = (tab: HTMLElement) => {
    if (anchorRef.current) setPanelPosition(panelPositionFor(tab, anchorRef.current));
  };

  return (
    // El contenedor deja pasar los clics; solo la píldora los recibe. Reserva su propio hueco (sticky),
    // así que el primer contenido nunca queda tapado.
    <header className="sticky top-0 z-40 w-full px-2 sm:px-4 pt-[max(12px,env(safe-area-inset-top,0px))] pb-2 pointer-events-none">
      <div ref={anchorRef} className="relative mx-auto max-w-7xl">
        <div className="glass pointer-events-auto h-16 rounded-full pl-2 pr-2 sm:pl-3 flex items-center justify-between gap-2">
          {/* Marca + semana academica (solo pantallas muy anchas) */}
          <div className="flex items-center gap-2.5 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className="nav-motion inline-flex items-center gap-2.5 min-h-[44px] pr-2 rounded-full cursor-pointer select-none text-left focus-visible:outline-2 focus-visible:outline-[var(--action)] focus-visible:outline-offset-2"
              title="Ir al resumen de hoy"
            >
              <span className="w-10 h-10 rounded-full overflow-hidden border border-[var(--glass-border)] bg-[var(--surface-2)] flex items-center justify-center shrink-0">
                <img src="/logo-96.png" alt="Logo de StudentOS" className="w-full h-full object-cover" />
              </span>
              <span className="hidden min-[380px]:inline text-lg font-semibold tracking-[-0.025em] text-[var(--glass-ink)]">
                StudentOS
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('learning')}
              className="t-badge hidden 2xl:inline-flex min-h-[44px] px-3.5 cursor-pointer hover:border-[var(--line-strong)] hover:text-[var(--ink)] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--action)] focus-visible:outline-offset-2"
              title="Ver aprendizaje de esta semana"
            >
              <span className="t-num font-medium text-[var(--ink)]">Semana {currentAcademicWeek}</span>
              {isFreeWeek ? (
                <span className="text-[var(--ok)]">· Libre</span>
              ) : !hasReflectionThisWeek ? (
                <span className="text-[var(--action)]">· Pendiente</span>
              ) : null}
            </button>
          </div>

          {/* Pestañas (desde 1024 px; por debajo las lleva la barra inferior, spec 019). Con 7 pestañas las inactivas quedan
              solo con icono bajo 1280 px (spec 015): a 1024 px ocupan ~410 px de los ~670 px libres entre marca y acciones. */}
          <nav className="hidden lg:flex items-center min-w-0" aria-label="Navegación principal">
            <DesktopNavTabs
              tabs={tabs}
              activeTab={activeTab}
              onSelect={setActiveTab}
              gymScheduleAlertCount={gymScheduleAlertCount}
              hover={hover}
              onPoint={placePanel}
            />
          </nav>

          {/* Acciones: agregar y menu de perfil (tema, restaurar, portal y cerrar sesion) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenQuickAdd('university')}
              className="t-btn t-btn-primary rounded-full px-0 w-[44px] sm:w-auto sm:px-4 min-w-[44px]"
              title="Agregar entrega, ejercicio, tarea o recurso"
              aria-label="Agregar rápido"
            >
              <Plus className="w-4 h-4 shrink-0" />
              {/* En móvil solo el «+»: el nombre accesible lo da el aria-label */}
              <span className="hidden sm:inline">Agregar</span>
            </button>
            <ProfileMenu
              isDark={isDark}
              toggleTheme={toggleTheme}
              onResetData={onResetData}
              onNavigateLanding={onNavigateLanding}
              onOpenLearning={() => setActiveTab('learning')}
              onLogout={onLogout}
              currentAcademicWeek={currentAcademicWeek}
              isFreeWeek={isFreeWeek}
              hasReflectionThisWeek={hasReflectionThisWeek}
              userSession={userSession}
            />
          </div>
        </div>
        <NavHoverPanel tabs={tabs} hover={hover} position={panelPosition} onSelect={setActiveTab} />
      </div>
    </header>
  );
};
