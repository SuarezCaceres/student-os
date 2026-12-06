/** Ancho del panel con la tarjeta del módulo (spec 019); se acota al ancho de la barra. */
export const NAV_PANEL_WIDTH = 420;

export interface NavPanelPosition {
  /** Desplazamiento horizontal del panel respecto al contenedor de la barra. */
  x: number;
  width: number;
}

/** Centra el panel bajo la pestaña sin salirse del contenedor (pestañas de los extremos, spec 019). */
export const panelOffset = (tabCenter: number, containerWidth: number, panelWidth: number): number =>
  Math.min(Math.max(tabCenter - panelWidth / 2, 0), Math.max(containerWidth - panelWidth, 0));

/** Posición del panel bajo una pestaña, medida en el momento del evento (no durante el render). */
export const panelPositionFor = (tab: Element, container: Element): NavPanelPosition => {
  const a = container.getBoundingClientRect();
  const t = tab.getBoundingClientRect();
  const width = Math.min(NAV_PANEL_WIDTH, a.width);
  return { x: panelOffset(t.left + t.width / 2 - a.left, a.width, width), width };
};
