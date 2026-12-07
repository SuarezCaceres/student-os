import React from 'react';
import { LazyMotion, MotionConfig } from 'motion/react';
import { loadNavMotionFeatures } from './navMotion';
import { TopBar, type TopBarProps } from './TopBar';
import { BottomTabBar } from './BottomTabBar';
import type { NavTab } from './navTabs';

export type { NavTab } from './navTabs';

export interface NavbarProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  isDark: boolean;
  toggleTheme: () => void;
  onOpenQuickAdd: TopBarProps['onOpenQuickAdd'];
  onResetData: () => void;
  currentAcademicWeek?: number;
  isFreeWeek?: boolean;
  hasReflectionThisWeek?: boolean;
  gymScheduleAlertCount?: number;
  /** `false` = el usuario dijo que no va al gimnasio: no se muestra la pestana Gym (spec 011). */
  gymEnabled?: boolean;
  onNavigateLanding?: () => void;
  userSession?: TopBarProps['userSession'];
  onLogout?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentAcademicWeek = 5,
  isFreeWeek = false,
  hasReflectionThisWeek = false,
  gymScheduleAlertCount = 0,
  gymEnabled = true,
  ...rest
}) => (
  // Spec 019: con prefers-reduced-motion la píldora salta sin deslizarse; las funciones de layout se cargan aparte.
  <MotionConfig reducedMotion="user">
    <LazyMotion features={loadNavMotionFeatures} strict>
      <TopBar
        {...rest}
        currentAcademicWeek={currentAcademicWeek}
        isFreeWeek={isFreeWeek}
        hasReflectionThisWeek={hasReflectionThisWeek}
        gymScheduleAlertCount={gymScheduleAlertCount}
        gymEnabled={gymEnabled}
      />
      <BottomTabBar
        activeTab={rest.activeTab}
        setActiveTab={rest.setActiveTab}
        isFreeWeek={isFreeWeek}
        hasReflectionThisWeek={hasReflectionThisWeek}
        gymScheduleAlertCount={gymScheduleAlertCount}
        gymEnabled={gymEnabled}
      />
    </LazyMotion>
  </MotionConfig>
);
