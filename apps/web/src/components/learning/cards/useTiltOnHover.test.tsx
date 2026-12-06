// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useTiltOnHover } from './useTiltOnHover';

function Probe() {
  const { ref, ...handlers } = useTiltOnHover<HTMLButtonElement>();
  return (
    <button ref={ref} data-testid="card" {...handlers}>
      tarjeta
    </button>
  );
}

function stubMedia(matching: string[]) {
  vi.stubGlobal(
    'matchMedia',
    (query: string) =>
      ({
        matches: matching.includes(query),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList
  );
}

function renderCard() {
  render(<Probe />);
  const card = screen.getByTestId('card');
  // jsdom devuelve un rectángulo vacío: 200 × 100 en (0, 0).
  card.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 200, height: 100, right: 200, bottom: 100, x: 0, y: 0 }) as DOMRect;
  return card;
}

describe('useTiltOnHover', () => {
  beforeEach(() => {
    // requestAnimationFrame síncrono para poder comprobar el resultado al instante.
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', () => {});
    stubMedia([]);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('C6 · inclina el icono según la posición del cursor', () => {
    const card = renderCard();
    // Esquina superior derecha: cursor a la derecha (+) y arriba (−).
    fireEvent.pointerMove(card, { clientX: 200, clientY: 0 });
    expect(card.dataset.active).toBe('true');
    expect(card.style.getPropertyValue('--tilt-y')).toBe('12.00deg');
    expect(card.style.getPropertyValue('--tilt-x')).toBe('12.00deg');

    // Centro: sin inclinación pero sigue activo.
    fireEvent.pointerMove(card, { clientX: 100, clientY: 50 });
    expect(card.style.getPropertyValue('--tilt-y')).toBe('0.00deg');
    expect(card.style.getPropertyValue('--tilt-x')).toBe('0.00deg');
    expect(card.dataset.active).toBe('true');
  });

  it('C6 · al salir vuelve a su posición y se desactiva', () => {
    const card = renderCard();
    fireEvent.pointerMove(card, { clientX: 200, clientY: 100 });
    fireEvent.pointerLeave(card);
    expect(card.dataset.active).toBeUndefined();
    expect(card.style.getPropertyValue('--tilt-x')).toBe('0deg');
    expect(card.style.getPropertyValue('--tilt-y')).toBe('0deg');
  });

  it('C7 · con «reducir movimiento» no hay inclinación', () => {
    stubMedia(['(prefers-reduced-motion: reduce)']);
    const card = renderCard();
    fireEvent.pointerMove(card, { clientX: 200, clientY: 0 });
    expect(card.dataset.active).toBeUndefined();
    expect(card.style.getPropertyValue('--tilt-y')).toBe('');
  });

  it('C7 · en dispositivos sin hover (táctil) no hay inclinación', () => {
    stubMedia(['(hover: none)']);
    const card = renderCard();
    fireEvent.pointerMove(card, { clientX: 200, clientY: 0 });
    expect(card.dataset.active).toBeUndefined();
  });

  it('C7 · ignora los punteros táctiles aunque el navegador diga que hay hover', () => {
    const card = renderCard();
    fireEvent.pointerMove(card, { clientX: 200, clientY: 0, pointerType: 'touch' });
    expect(card.dataset.active).toBeUndefined();
  });

  it('C8 · al perder el foco se desactiva el estado elevado', () => {
    const card = renderCard();
    card.dataset.active = 'true';
    fireEvent.blur(card);
    expect(card.dataset.active).toBeUndefined();
  });
});
