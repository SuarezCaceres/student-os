import { act } from '@testing-library/react';
import { vi } from 'vitest';

/**
 * Utilidades de prueba de la landing (spec 022). jsdom no trae `matchMedia` ni `IntersectionObserver`: se simulan aquí,
 * por prueba, sin tocar la configuración global de Vitest.
 */
export function stubMatchMedia({ desktop = true, reduceMotion = false }: { desktop?: boolean; reduceMotion?: boolean } = {}): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('prefers-reduced-motion') ? reduceMotion : query.includes('min-width') ? desktop : false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    onchange: null,
    dispatchEvent: () => false,
  }));
}

type IOCallback = (entries: IntersectionObserverEntry[], observer: IntersectionObserver) => void;

/** `IntersectionObserver` falso: guarda los observados para poder decir a mano si están o no en pantalla. */
export class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];
  readonly targets = new Set<Element>();
  readonly root = null;
  readonly rootMargin = '0px';
  readonly thresholds = [0];

  constructor(private readonly callback: IOCallback) {
    FakeIntersectionObserver.instances.push(this);
  }

  observe(el: Element): void {
    this.targets.add(el);
  }
  unobserve(el: Element): void {
    this.targets.delete(el);
  }
  disconnect(): void {
    this.targets.clear();
  }
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }

  /** Avisa a todos los observadores que vigilan `el` de que entra o sale de la pantalla. */
  static emit(el: Element, isIntersecting: boolean): void {
    act(() => {
      for (const io of FakeIntersectionObserver.instances) {
        if (!io.targets.has(el)) continue;
        const rect = el.getBoundingClientRect();
        const entry = {
          target: el,
          isIntersecting,
          intersectionRatio: isIntersecting ? 1 : 0,
          boundingClientRect: rect,
          intersectionRect: rect,
          rootBounds: null,
          time: Date.now(),
        } as IntersectionObserverEntry;
        io.callback([entry], io as unknown as IntersectionObserver);
      }
    });
  }
}

/**
 * No se vacía la lista de instancias entre pruebas: `motion` comparte y guarda sus observadores a nivel de módulo, así
 * que uno creado en una prueba anterior puede vigilar los elementos de la siguiente.
 */
export function stubIntersectionObserver(): void {
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
}
