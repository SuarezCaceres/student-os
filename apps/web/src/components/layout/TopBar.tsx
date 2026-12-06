import React from 'react';
import { Plus } from 'lucide-react';
import { SegmentedControl } from '../common/SegmentedControl';
import type { SegmentOption } from '../common/SegmentedControl';
import { visibleNavTabs, type NavTab } from './navTabs';
import { ProfileMenu } from './ProfileMenu';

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
  const desktopOptions: SegmentOption<NavTab>[] = visibleNavTabs(gymEnabled).map((tab) => {
    const hasAlert = tab.id === 'gym' && gymScheduleAlertCount > 0;
    const Icon = tab.Icon;
    return {
      id: tab.id,
      label: tab.label,
      icon: <Icon className="w-4 h-4" />,
      badge: hasAlert ? gymScheduleAlertCount : undefined,
      badgeTone: hasAlert ? 'warn' : undefined,
      ariaLabel: hasAlert
        ? `Gym: ${gymScheduleAlertCount} alerta${gymScheduleAlertCount > 1 ? 's' : ''} de horario`
        : undefined,
    };
  });

  return (
    // El contenedor deja pasar los clics; solo la píldora los recibe. Reserva su propio hueco (sticky),
    // así que el primer contenido nunca queda tapado.
    <header className="sticky top-0 z-40 w-full px-2 sm:px-4 pt-[max(12px,env(safe-area-inset-top,0px))] pb-2 pointer-events-none">
      <div className="glass pointer-events-auto mx-auto max-w-7xl h-16 rounded-full pl-2 pr-2 sm:pl-3 flex items-center justify-between gap-2">
        {/* Marca + semana academica (solo pantallas muy anchas) */}
        <div className="flex items-center gap-2.5 shrink-0 min-w-0">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="nav-motion inline-flex items-center gap-2.5 min-h-[44px] pr-2 rounded-full cursor-pointer select-none text-left focus-visible:outline-2 focus-visible:outline-[var(--action)] focus-visible:outline-offset-2"
            title="Ir al resumen de hoy"
          >
            <span className="w-10 h-10 rounded-full overflow-hidden border border-[var(--glass-border)] bg-[var(--surface-2)] flex items-center justify-center shrink-0">
              <img src="/logo.png" alt="Logo de StudentOS" className="w-full h-full object-cover" />
            </span>
            <span className="hidden min-[380px]:inline md:hidden lg:inline text-lg font-semibold tracking-[-0.025em] text-[var(--glass-ink)]">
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

        {/* Pestañas (escritorio y tablet); en movil las muestra la barra inferior.
            Spec 015, 7 pestañas: las etiquetas inactivas se colapsan a solo icono bajo 1280 px (`nav-tabs-collapse`, index.css; el control
            ya lo hace bajo 1024 px) porque 7 etiquetas no caben a 1024 px. Cada pestaña mide al menos 44 x 44 px; con iconos a 44 px
            las 6 inactivas + la activa (~120 px) ocupan ~420 px de los ~490 px libres a 768 px. */}
        <nav className="hidden md:flex items-center min-w-0" aria-label="Navegación principal">
          <SegmentedControl
            options={desktopOptions}
            value={activeTab}
            onChange={setActiveTab}
            size="sm"
            collapseInactiveBelowLg
            ariaLabel="Vistas principales"
            className="max-w-full nav-tabs-collapse [&_[role=tab]]:min-h-[44px] [&_[role=tab]]:min-w-[44px]"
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
    </header>
  );
};
