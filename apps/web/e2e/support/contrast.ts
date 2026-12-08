import type { Locator, Page } from '@playwright/test';

/**
 * Contraste WCAG entre el color del texto y el primer fondo opaco de sus antepasados, medidos por el navegador.
 * Lo usan los escenarios de la landing (11 y 15).
 */
export function contrastOf(page: Page, selector: string): Promise<number> {
  return contrastOfLocator(page.locator(selector).first());
}

/**
 * Igual, pero con el fondo tomado de `backgroundSelector` (relativo al elemento de `locator`): para textos cuyo fondo
 * es un hermano superpuesto, como la píldora animada de una pestaña activa.
 */
export function contrastOver(locator: Locator, textSelector: string, backgroundSelector: string): Promise<number> {
  return locator.evaluate(
    (root, [textSel, bgSel]) => {
      const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
      const lum = ([r, g, b]: number[]) =>
        [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
      const text = root.querySelector(textSel) ?? root;
      const bg = root.querySelector(bgSel);
      if (!bg) return 0;
      const [a, b] = [lum(parse(getComputedStyle(text).color)), lum(parse(getComputedStyle(bg).backgroundColor))].sort((x, y) => y - x);
      return (a + 0.05) / (b + 0.05);
    },
    [textSelector, backgroundSelector] as const,
  );
}

export function contrastOfLocator(locator: Locator): Promise<number> {
  return locator.evaluate((el) => {
    const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    const lum = ([r, g, b]: number[]) =>
      [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    let bgEl: Element | null = el;
    let bg = 'rgba(0, 0, 0, 0)';
    while (bgEl) {
      bg = getComputedStyle(bgEl).backgroundColor;
      if (!/rgba\(.*,\s*0\)$/.test(bg) && bg !== 'transparent') break;
      bgEl = bgEl.parentElement;
    }
    const [a, b] = [lum(parse(getComputedStyle(el).color)), lum(parse(bg))].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  });
}
