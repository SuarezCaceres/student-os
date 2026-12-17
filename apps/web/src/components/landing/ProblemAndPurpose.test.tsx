// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FeatureShowcaseSection } from './FeatureShowcaseSection';
import { PURPOSE_BLOCKS } from './sections/purposeBlocks';
import { ProblemSection } from './ProblemSection';
import { FakeIntersectionObserver, stubIntersectionObserver, stubMatchMedia } from './test/landingTestUtils';

const reduce = vi.hoisted(() => ({ value: false }));
vi.mock('motion/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('motion/react')>()),
  useReducedMotion: () => reduce.value,
}));

beforeEach(() => {
  reduce.value = false;
  stubMatchMedia();
  stubIntersectionObserver();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const pile = () => document.querySelector('[data-estado]') as HTMLElement;

describe('ProblemSection: «Tu semana hoy» (spec 022)', () => {
  it('es la sección #problema, aparece al hacer scroll (C7) y los pendientes empiezan desordenados', () => {
    const { container } = render(<ProblemSection />);
    const section = container.querySelector('section#problema')!;
    expect(section.getAttribute('data-reveal')).toBe('motion');
    expect(screen.getByRole('heading', { level: 2, name: 'Tu semana, tal como llega.' })).toBeTruthy();
    expect(pile().getAttribute('data-estado')).toBe('desordenado');
    expect(pile().children).toHaveLength(6);
  });

  it('C6: con movimiento reducido la sección no anima y la semana se ve ya ordenada', () => {
    reduce.value = true;
    const { container } = render(<ProblemSection />);
    expect(container.querySelector('section#problema')!.getAttribute('data-reveal')).toBe('static');
    expect(pile().getAttribute('data-estado')).toBe('ordenado');
    for (const item of pile().children) expect((item as HTMLElement).style.transform).toBe('');
  });
});

describe('FeatureShowcaseSection: «Para qué sirve» (spec 022)', () => {
  const phone = () => screen.getByTestId('purpose-phone');

  it('el teléfono fijo muestra la pantalla del bloque que cruza el centro de la pantalla', () => {
    render(<FeatureShowcaseSection />);
    const blocks = document.querySelectorAll('#para-que-sirve li[data-active]');
    expect(blocks).toHaveLength(PURPOSE_BLOCKS.length);
    expect(phone().getAttribute('data-screen')).toBe('entrega');

    FakeIntersectionObserver.emit(blocks[3], true);
    expect(phone().getAttribute('data-screen')).toBe('gym');
    expect(blocks[3].getAttribute('data-active')).toBe('true');

    FakeIntersectionObserver.emit(blocks[4], true);
    expect(phone().getAttribute('data-screen')).toBe('horario');
  });

  it('cada bloque tiene título y texto, y su pantalla para móvil', () => {
    render(<FeatureShowcaseSection />);
    for (const b of PURPOSE_BLOCKS) {
      expect(screen.getByRole('heading', { level: 3, name: b.title })).toBeTruthy();
      expect(screen.getByText(b.body)).toBeTruthy();
    }
  });
});
