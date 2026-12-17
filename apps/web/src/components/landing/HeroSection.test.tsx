// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HeroSection } from './HeroSection';
import { HERO_FACTS, HERO_PERKS } from './hero/heroContent';
import { HEADLINE } from './hero/HeroHeadline';
import { stubIntersectionObserver, stubMatchMedia } from './test/landingTestUtils';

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

describe('HeroSection (spec 022, C3)', () => {
  it('muestra el titular, el subtítulo y las dos llamadas; «Ver cómo funciona» lleva a #conoce-la-app', () => {
    const onOpenAuth = vi.fn();
    render(<HeroSection onOpenAuth={onOpenAuth} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent?.replace(/\s+/g, ' ').trim()).toBe(HEADLINE);
    expect(screen.getByText(/entregas por semanas, tu Kanban, tu gym y tus quehaceres/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Continuar con Google · Es gratis/ }));
    expect(onOpenAuth).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Ver cómo funciona' }).getAttribute('href')).toBe('#conoce-la-app');
  });

  it('muestra las tres ventajas y los tres datos', () => {
    render(<HeroSection onOpenAuth={() => undefined} />);
    const perks = screen.getByRole('list', { name: 'Ventajas' });
    expect([...perks.querySelectorAll('li')].map((li) => li.textContent)).toEqual([...HERO_PERKS]);
    const facts = [...document.querySelectorAll('dl > div')].map((d) => `${d.querySelector('dd')?.textContent} ${d.querySelector('dt')?.textContent}`);
    expect(facts).toEqual(HERO_FACTS.map((f) => `${f.value} ${f.label}`));
    expect(facts).toEqual(['7 módulos en una sola app', '1 cuenta: la de Google', '0 formularios eternos']);
  });

  it('subraya «crecer.» y el aviso «Nuevo» enlaza a «Para qué sirve»', () => {
    render(<HeroSection onOpenAuth={() => undefined} />);
    expect(screen.getByRole('heading', { level: 1 }).querySelector('em')?.textContent).toBe('crecer.');
    expect(screen.getByRole('link', { name: /Nuevo/ }).getAttribute('href')).toBe('#para-que-sirve');
  });

  it('C6: con movimiento reducido las palabras del titular no se desenfocan', () => {
    reduce.value = true;
    render(<HeroSection onOpenAuth={() => undefined} />);
    for (const span of screen.getByRole('heading', { level: 1 }).querySelectorAll(':scope > span')) {
      expect((span as HTMLElement).style.filter ?? '').not.toContain('blur');
    }
  });
});
