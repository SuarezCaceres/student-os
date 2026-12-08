// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudienceSection } from './AudienceSection';
import { CreatorStorySection } from './CreatorStorySection';
import { AUDIENCE_PROFILES } from './sections/audienceProfiles';
import { stubIntersectionObserver, stubMatchMedia } from './test/landingTestUtils';

beforeEach(() => {
  stubMatchMedia();
  stubIntersectionObserver();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const tabs = () => screen.getAllByRole('tab');
const selectedTab = () => tabs().find((t) => t.getAttribute('aria-selected') === 'true')!;

describe('AudienceSection: «Para quiénes» en pestañas (spec 022, C11)', () => {
  it('tiene un tablist con una pestaña por perfil, la primera elegida y con su panel', () => {
    render(<AudienceSection />);
    expect(screen.getByRole('tablist', { name: 'Perfiles' })).toBeTruthy();
    expect(tabs().map((t) => t.textContent)).toEqual(AUDIENCE_PROFILES.map((p) => p.tab));
    expect(selectedTab()).toBe(tabs()[0]);
    expect(tabs().map((t) => t.tabIndex)).toEqual([0, -1, -1]);

    const panel = screen.getByRole('tabpanel');
    expect(panel.getAttribute('aria-labelledby')).toBe(tabs()[0].id);
    expect(tabs()[0].getAttribute('aria-controls')).toBe(panel.id);
  });

  it('las flechas, Inicio y Fin cambian de pestaña y la enfocan (con vuelta al principio)', () => {
    render(<AudienceSection />);
    tabs()[0].focus();
    fireEvent.keyDown(tabs()[0], { key: 'ArrowRight' });
    expect(selectedTab()).toBe(tabs()[1]);
    expect(document.activeElement).toBe(tabs()[1]);

    fireEvent.keyDown(tabs()[1], { key: 'End' });
    expect(selectedTab()).toBe(tabs()[2]);
    fireEvent.keyDown(tabs()[2], { key: 'ArrowRight' });
    expect(selectedTab()).toBe(tabs()[0]);
    fireEvent.keyDown(tabs()[0], { key: 'ArrowLeft' });
    expect(selectedTab()).toBe(tabs()[2]);
    fireEvent.keyDown(tabs()[2], { key: 'Home' });
    expect(selectedTab()).toBe(tabs()[0]);
  });

  it('cada perfil muestra su día de ejemplo de 4 momentos', () => {
    render(<AudienceSection />);
    AUDIENCE_PROFILES.forEach((p, i) => {
      fireEvent.click(tabs()[i]);
      const panel = screen.getByRole('tabpanel', { name: p.tab });
      expect(within(panel).getByRole('heading', { level: 3, name: p.title })).toBeTruthy();
      const items = within(panel).getAllByRole('listitem');
      expect(items).toHaveLength(4);
      p.day.forEach((d, j) => expect(items[j].textContent).toContain(d.action));
    });
  });

  it('es la sección #para-quienes y aparece al hacer scroll (C7)', () => {
    const { container } = render(<AudienceSection />);
    expect(container.querySelector('section#para-quienes')?.getAttribute('data-reveal')).toBe('motion');
  });
});

describe('CreatorStorySection: «Por qué existe» (spec 022)', () => {
  it('es la sección #manifiesto con la cita, la carta y los dos principios', () => {
    const { container } = render(<CreatorStorySection />);
    expect(container.querySelector('section#manifiesto')?.getAttribute('data-reveal')).toBe('motion');
    expect(screen.getByRole('heading', { level: 2, name: 'Por qué existe StudentOS' })).toBeTruthy();
    expect(container.querySelector('blockquote')?.textContent).toContain('semanas de la 1 a la 16');
    expect(screen.getByText('Privado y bajo tu control')).toBeTruthy();
    expect(screen.getByText('Cero fricción')).toBeTruthy();
  });
});
