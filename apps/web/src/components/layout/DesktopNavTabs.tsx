import React from "react";
import * as m from "motion/react-m";
import { navDescriptionId, type NavTab, type NavTabDef } from "./navTabs";
import { useNavMotion } from "./navMotion";
import type { HoverIntent } from "./useHoverIntent";

export interface DesktopNavTabsProps {
  tabs: NavTabDef[];
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
  gymScheduleAlertCount: number;
  /** Intención de hover del panel con la tarjeta del módulo (spec 019, C6 a C9). */
  hover: HoverIntent<NavTab>;
  /** Se llama al señalar una pestaña (ratón o teclado) con su botón, para colocar el panel bajo ella. */
  onPoint: (tab: HTMLElement) => void;
}

const isFocusVisible = (el: Element) => {
  try {
    return el.matches(":focus-visible");
  } catch {
    return false;
  }
};

/**
 * Pestañas de la barra superior (desde 1024 px). Spec 019: una única píldora de cristal (`layoutId`) se desliza con
 * un resorte de la pestaña anterior a la nueva. Spec 015: bajo 1280 px las inactivas quedan solo con icono (su nombre
 * sigue para lectores de pantalla) y los botones cambian de ancho animados (`layout`). Cada pestaña mide al menos 44 px.
 * La frase de cada módulo es su descripción accesible (`aria-describedby`), esté o no abierto el panel.
 */
export const DesktopNavTabs: React.FC<DesktopNavTabsProps> = ({
  tabs,
  activeTab,
  onSelect,
  gymScheduleAlertCount,
  hover,
  onPoint,
}) => {
  const { spring } = useNavMotion();
  return (
    <>
      <div
        role="tablist"
        aria-label="Vistas principales"
        className="flex items-center gap-0.5 min-w-0"
      >
        {tabs.map((tab) => {
          const Icon = tab.Icon;
          const isActive = tab.id === activeTab;
          const hasAlert = tab.id === "gym" && gymScheduleAlertCount > 0;
          return (
            <m.button
              key={tab.id}
              layout
              transition={spring}
              style={{ borderRadius: 9999 }}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={
                hasAlert
                  ? `Gym: ${gymScheduleAlertCount} alerta${gymScheduleAlertCount > 1 ? "s" : ""} de horario`
                  : undefined
              }
              aria-describedby={navDescriptionId(tab.id)}
              data-nav-tab={tab.id}
              onClick={() => {
                onSelect(tab.id);
                hover.close();
              }}
              onPointerEnter={(e: React.PointerEvent<HTMLButtonElement>) => {
                if (e.pointerType !== "mouse") return;
                onPoint(e.currentTarget);
                hover.enter(tab.id);
              }}
              onPointerLeave={() => hover.leave()}
              onFocus={(e: React.FocusEvent<HTMLButtonElement>) => {
                // Solo con teclado: un clic también enfoca, pero no debe abrir el panel.
                if (!isFocusVisible(e.currentTarget)) return;
                onPoint(e.currentTarget);
                hover.openNow(tab.id);
              }}
              onBlur={() => hover.leave()}
              className={`relative min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center text-[13px] font-medium whitespace-nowrap select-none cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[var(--action)] focus-visible:outline-offset-2 ${
                isActive
                  ? "text-[var(--glass-active-ink)]"
                  : "text-[var(--glass-ink-muted)] hover:text-[var(--glass-ink)]"
              }`}
            >
              {isActive && (
                <m.span
                  layoutId="nav-top-indicator"
                  transition={spring}
                  aria-hidden="true"
                  data-nav-indicator=""
                  className="glass-indicator absolute inset-0"
                  style={{ borderRadius: 9999 }}
                />
              )}
              {/* `layout="position"` evita que el contenido se deforme mientras el botón cambia de ancho. */}
              <m.span
                layout="position"
                transition={spring}
                className="relative z-10 inline-flex items-center gap-2"
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span
                  data-nav-label=""
                  className={isActive ? undefined : "max-xl:sr-only"}
                >
                  {tab.label}
                </span>
                {hasAlert && (
                  <span className="px-1.5 py-0.5 rounded-full text-[12px] leading-none t-num font-semibold bg-[color-mix(in_oklab,var(--warn)_20%,var(--glass-solid))] text-[var(--warn)] border border-[color-mix(in_oklab,var(--warn)_42%,transparent)]">
                    {gymScheduleAlertCount}
                  </span>
                )}
              </m.span>
            </m.button>
          );
        })}
      </div>
      {tabs.map((tab) => (
        <span key={tab.id} id={navDescriptionId(tab.id)} hidden>
          {tab.description}
        </span>
      ))}
    </>
  );
};
