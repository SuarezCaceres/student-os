import React from 'react';
import * as m from 'motion/react-m';
import type { NavTab, NavTabDef } from './navTabs';
import { useNavMotion } from './navMotion';
import type { NavPanelPosition } from './navPanelGeometry';
import { NavModuleCard } from './NavModuleCard';
import type { HoverIntent } from './useHoverIntent';

export interface NavHoverPanelProps {
  tabs: NavTabDef[];
  hover: HoverIntent<NavTab>;
  /** Posición bajo la pestaña señalada, calculada al entrar en ella (`panelPositionFor`). */
  position: NavPanelPosition;
  onSelect: (tab: NavTab) => void;
}

/**
 * Panel de cristal bajo la barra superior con la tarjeta del módulo señalado (spec 019, C6 y C7).
 * Es una ayuda visual: `aria-hidden` (la frase ya es la descripción accesible de cada pestaña) y nunca recibe el foco.
 * Al pasar a otra pestaña se desplaza hasta ella con el mismo resorte que la píldora; con movimiento reducido solo
 * cambia de opacidad (`useNavMotion`).
 */
export const NavHoverPanel: React.FC<NavHoverPanelProps> = ({ tabs, hover, position, onSelect }) => {
  const { reduce, spring } = useNavMotion();
  const tab = tabs.find((t) => t.id === hover.openId);
  if (!tab) return null;

  return (
    <m.div
      aria-hidden="true"
      data-nav-panel=""
      initial={{ opacity: 0, y: reduce ? 0 : -6, x: position.x }}
      animate={{ opacity: 1, y: 0, x: position.x }}
      transition={{ ...spring, opacity: { duration: 0.15 } }}
      onPointerEnter={hover.hold}
      onPointerLeave={hover.leave}
      // El relleno superior cubre el hueco entre la barra y el panel: cruzarlo no lo cierra.
      className="pointer-events-auto absolute left-0 top-full pt-2"
      style={{ width: position.width }}
    >
      <div className="glass rounded-[24px] p-2.5">
        <NavModuleCard
          tab={tab}
          onGo={() => {
            onSelect(tab.id);
            hover.close();
          }}
        />
      </div>
    </m.div>
  );
};
