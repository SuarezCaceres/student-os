// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubIntersectionObserver, stubMatchMedia } from './test/landingTestUtils';

const h = vi.hoisted(() => ({ loads: 0, fail: false, idle: null as null | (() => void), reload: vi.fn() }));

vi.mock('../../utils/whenIdle', () => ({
  whenIdle: (task: () => void) => {
    h.idle = task;
    return () => {
      h.idle = null;
    };
  },
}));
vi.mock('../../utils/reloadPage', () => ({ reloadPage: h.reload }));

/** Landing con el módulo de las secciones sin descargar (cada prueba empieza de cero). */
async function renderLanding() {
  const { LandingPage } = await import('./LandingPage');
  return render(<LandingPage />);
}
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
const sections = () => document.getElementById('para-quienes');

describe('useBelowFold: las secciones llegan después del Hero', () => {
  // La primera carga de la landing es la lenta: con el equipo ocupado agotaba el tiempo de la primera prueba.
  beforeAll(async () => {
    await import('./LandingPage');
  }, 30_000);
  beforeEach(() => {
    vi.resetModules();
    stubMatchMedia();
    stubIntersectionObserver();
    Object.assign(h, { loads: 0, fail: false, idle: null });
    h.reload.mockClear();
    vi.doMock('./LandingBelowFold', () => {
      h.loads += 1;
      if (h.fail) throw new Error('sin red');
      return { LandingSections: () => <section id="para-quienes" />, LandingFooter: () => <footer id="pie" /> };
    });
  });
  afterEach(() => {
    cleanup();
    vi.doUnmock('./LandingBelowFold');
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  it('pinta el Hero sin pedirlas y las pide cuando el navegador está libre', async () => {
    await renderLanding();
    await settle();
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    expect(h.loads).toBe(0);

    act(() => h.idle?.());
    await vi.waitFor(() => expect(sections()).toBeTruthy());
    expect(document.getElementById('pie')).toBeTruthy();
  });

  it.each(['scroll', 'hashchange'])('no espera si hay un %s antes', async (event) => {
    await renderLanding();
    fireEvent(window, new Event(event));
    await vi.waitFor(() => expect(sections()).toBeTruthy());
  });

  it('con un ancla en la dirección las pide al momento', async () => {
    window.history.replaceState(null, '', '/#para-quienes');
    await renderLanding();
    await vi.waitFor(() => expect(sections()).toBeTruthy());
  });

  it.each(['reload', 'back_forward'])('al llegar con «%s» las pide al momento, para volver a la misma altura', async (type) => {
    vi.stubGlobal('performance', { ...performance, now: () => Date.now(), getEntriesByType: () => [{ type }] });
    await renderLanding();
    await vi.waitFor(() => expect(sections()).toBeTruthy());
  });

  it('si no se pueden descargar lo explica; sin red, «Reintentar» no recarga la página', async () => {
    h.fail = true;
    await renderLanding();
    act(() => h.idle?.());
    expect((await screen.findByRole('alert')).textContent).toContain('No se pudo cargar el resto de la página');

    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(h.reload).not.toHaveBeenCalled();
  });

  it('con red, si «Reintentar» vuelve a fallar, recarga: puede haberse publicado otra versión', async () => {
    h.fail = true;
    await renderLanding();
    act(() => h.idle?.());
    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    await vi.waitFor(() => expect(h.reload).toHaveBeenCalledTimes(1));
  });
});
