// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SWIPE_THRESHOLD, useSwipe, type SwipeDirection } from './useSwipe';

const WIDTH = 300;

function Probe({ onSwipe, disabled }: { onSwipe: (d: SwipeDirection) => void; disabled?: boolean }) {
  const swipe = useSwipe({ onSwipe, disabled });
  return (
    <div data-testid="card" {...swipe.handlers} data-offset={swipe.offset} data-dragging={swipe.dragging} data-direction={swipe.direction ?? ''} data-progress={swipe.progress.toFixed(2)}>
      <button type="button">Botón</button>
      <input type="checkbox" aria-label="casilla" />
      <span data-testid="text">texto</span>
    </div>
  );
}

const card = () => screen.getByTestId('card');
const offset = () => Number(card().dataset.offset);

function drag(target: Element, from: [number, number], to: Array<[number, number]>, extra: { pointerId?: number; pointerType?: string } = {}) {
  const base = { pointerId: extra.pointerId ?? 1, pointerType: extra.pointerType ?? 'touch', button: 0 };
  fireEvent.pointerDown(target, { ...base, clientX: from[0], clientY: from[1] });
  for (const [x, y] of to) fireEvent.pointerMove(target, { ...base, clientX: x, clientY: y });
}
const release = (target: Element, at: [number, number], pointerId = 1) =>
  fireEvent.pointerUp(target, { pointerId, pointerType: 'touch', button: 0, clientX: at[0], clientY: at[1] });

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: WIDTH, height: 60, x: 0, y: 0, top: 0, left: 0, right: WIDTH, bottom: 60, toJSON: () => ({}) });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('useSwipe (spec 014)', () => {
  it('el umbral es el 35 % del ancho', () => {
    expect(SWIPE_THRESHOLD).toBe(0.35);
  });

  it('arrastrar a la derecha pasando el umbral avisa una vez con «right» y la tarjeta vuelve a 0 (C4)', () => {
    const onSwipe = vi.fn();
    render(<Probe onSwipe={onSwipe} />);
    drag(card(), [20, 100], [[60, 101], [140, 102]]);
    expect(card().dataset.dragging).toBe('true');
    expect(card().dataset.direction).toBe('right');
    expect(offset()).toBe(120);
    release(card(), [140, 102]);
    expect(onSwipe).toHaveBeenCalledTimes(1);
    expect(onSwipe).toHaveBeenCalledWith('right');
    expect(offset()).toBe(0);
    expect(card().dataset.dragging).toBe('false');
  });

  it('arrastrar a la izquierda pasando el umbral avisa con «left» (C5)', () => {
    const onSwipe = vi.fn();
    render(<Probe onSwipe={onSwipe} />);
    drag(card(), [250, 100], [[200, 100], [100, 100]]);
    expect(card().dataset.direction).toBe('left');
    release(card(), [100, 100]);
    expect(onSwipe).toHaveBeenCalledWith('left');
  });

  it('un arrastre que no llega al umbral no cambia nada y la tarjeta vuelve a su sitio (C6)', () => {
    const onSwipe = vi.fn();
    render(<Probe onSwipe={onSwipe} />);
    drag(card(), [20, 100], [[60, 100], [100, 100]]); // 80 px < 105 px (35 % de 300)
    expect(offset()).toBe(80);
    release(card(), [100, 100]);
    expect(onSwipe).not.toHaveBeenCalled();
    expect(offset()).toBe(0);
  });

  it('el umbral exacto cuenta y un píxel menos no', () => {
    const onSwipe = vi.fn();
    render(<Probe onSwipe={onSwipe} />);
    drag(card(), [0, 0], [[104, 0]]);
    release(card(), [104, 0]);
    expect(onSwipe).not.toHaveBeenCalled();
    drag(card(), [0, 0], [[105, 0]]);
    release(card(), [105, 0]);
    expect(onSwipe).toHaveBeenCalledWith('right');
  });

  it('el progreso crece hasta 1 al llegar al umbral', () => {
    render(<Probe onSwipe={vi.fn()} />);
    drag(card(), [0, 0], [[52, 0]]);
    expect(Number(card().dataset.progress)).toBeCloseTo(0.5, 1);
    fireEvent.pointerMove(card(), { pointerId: 1, pointerType: 'touch', clientX: 200, clientY: 0 });
    expect(card().dataset.progress).toBe('1.00');
  });

  it('el desplazamiento no pasa del ancho de la tarjeta', () => {
    render(<Probe onSwipe={vi.fn()} />);
    drag(card(), [0, 0], [[900, 0]]);
    expect(offset()).toBe(WIDTH);
    fireEvent.pointerMove(card(), { pointerId: 1, pointerType: 'touch', clientX: -900, clientY: 0 });
    expect(offset()).toBe(-WIDTH);
  });

  it('un arrastre vertical es un desplazamiento de la página: no hay gesto ni aviso (C15)', () => {
    const onSwipe = vi.fn();
    render(<Probe onSwipe={onSwipe} />);
    drag(card(), [100, 100], [[104, 130], [180, 220]]); // gana el eje vertical
    expect(card().dataset.dragging).toBe('false');
    expect(offset()).toBe(0);
    release(card(), [180, 220]);
    expect(onSwipe).not.toHaveBeenCalled();
  });

  it('un movimiento diminuto (menos de 8 px) todavía no decide nada', () => {
    render(<Probe onSwipe={vi.fn()} />);
    drag(card(), [100, 100], [[104, 103]]);
    expect(card().dataset.dragging).toBe('false');
    expect(offset()).toBe(0);
  });

  it('cancelar el puntero (p. ej. el navegador toma el scroll) deshace el gesto sin avisar', () => {
    const onSwipe = vi.fn();
    render(<Probe onSwipe={onSwipe} />);
    drag(card(), [0, 0], [[200, 0]]);
    fireEvent.pointerCancel(card(), { pointerId: 1, pointerType: 'touch', clientX: 200, clientY: 0 });
    expect(onSwipe).not.toHaveBeenCalled();
    expect(offset()).toBe(0);
    expect(card().dataset.dragging).toBe('false');
  });

  it('un gesto que empieza sobre un botón o una casilla no desliza la tarjeta', () => {
    const onSwipe = vi.fn();
    render(<Probe onSwipe={onSwipe} />);
    for (const target of [screen.getByRole('button', { name: 'Botón' }), screen.getByRole('checkbox', { name: 'casilla' })]) {
      drag(target, [0, 0], [[200, 0]]);
      expect(offset()).toBe(0);
      release(target, [200, 0]);
    }
    expect(onSwipe).not.toHaveBeenCalled();
  });

  it('sí desliza si empieza sobre texto de la tarjeta', () => {
    const onSwipe = vi.fn();
    render(<Probe onSwipe={onSwipe} />);
    drag(screen.getByTestId('text'), [0, 0], [[200, 0]]);
    release(screen.getByTestId('text'), [200, 0]);
    expect(onSwipe).toHaveBeenCalledWith('right');
  });

  it('con `disabled` no hay gesto', () => {
    const onSwipe = vi.fn();
    render(<Probe onSwipe={onSwipe} disabled />);
    drag(card(), [0, 0], [[200, 0]]);
    expect(offset()).toBe(0);
    release(card(), [200, 0]);
    expect(onSwipe).not.toHaveBeenCalled();
  });

  it('con el ratón solo cuenta el botón principal', () => {
    const onSwipe = vi.fn();
    render(<Probe onSwipe={onSwipe} />);
    fireEvent.pointerDown(card(), { pointerId: 1, pointerType: 'mouse', button: 2, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(card(), { pointerId: 1, pointerType: 'mouse', clientX: 200, clientY: 0 });
    expect(offset()).toBe(0);
    drag(card(), [0, 0], [[200, 0]], { pointerType: 'mouse' });
    fireEvent.pointerUp(card(), { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 200, clientY: 0 });
    expect(onSwipe).toHaveBeenCalledWith('right');
  });

  it('ignora los eventos de otro puntero (segundo dedo) mientras hay un gesto', () => {
    const onSwipe = vi.fn();
    render(<Probe onSwipe={onSwipe} />);
    drag(card(), [0, 0], [[50, 0]]);
    fireEvent.pointerDown(card(), { pointerId: 2, pointerType: 'touch', button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(card(), { pointerId: 2, pointerType: 'touch', clientX: 280, clientY: 0 });
    expect(offset()).toBe(50);
    fireEvent.pointerUp(card(), { pointerId: 2, pointerType: 'touch', button: 0, clientX: 280, clientY: 0 });
    expect(onSwipe).not.toHaveBeenCalled();
    release(card(), [50, 0]);
    expect(onSwipe).not.toHaveBeenCalled(); // 50 px: no llega
  });

  it('soltar sin haber movido (un toque) no avisa', () => {
    const onSwipe = vi.fn();
    render(<Probe onSwipe={onSwipe} />);
    fireEvent.pointerDown(card(), { pointerId: 1, pointerType: 'touch', button: 0, clientX: 10, clientY: 10 });
    release(card(), [10, 10]);
    expect(onSwipe).not.toHaveBeenCalled();
  });

  it('puede hacerse otro gesto después de terminar uno', () => {
    const onSwipe = vi.fn();
    render(<Probe onSwipe={onSwipe} />);
    drag(card(), [0, 0], [[200, 0]]);
    release(card(), [200, 0]);
    drag(card(), [250, 0], [[50, 0]]);
    release(card(), [50, 0]);
    expect(onSwipe.mock.calls.map((c) => c[0])).toEqual(['right', 'left']);
  });
});
