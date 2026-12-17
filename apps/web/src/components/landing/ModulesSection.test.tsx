// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ModulesSection } from './ModulesSection';
import { SHOWCASE_MODULES } from './modules/modulesShowcase';
import { stubIntersectionObserver } from './test/landingTestUtils';

/** jsdom no trae `matchMedia`: se simula el ancho (PC o teléfono) y que NO se pidió reducir movimiento. */
function stubViewport(isDesktop: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width') ? isDesktop : false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    onchange: null,
    dispatchEvent: () => false,
  }));
}

beforeEach(() => {
  stubViewport(true);
  stubIntersectionObserver(); // el mosaico aparece al hacer scroll (spec 022)
  document.documentElement.classList.remove('dark');
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove('dark');
  document.body.style.overflow = '';
});

const openModule = (title: string) => fireEvent.click(screen.getByRole('button', { name: `Ver ${title}` }));
const dialog = () => screen.getByRole('dialog');

describe('ModulesSection: tarjetas (spec 017, C1 y C5)', () => {
  it('C1: muestra 4 tarjetas con nombre y un botón «+» por módulo, y no hay ningún popup abierto', () => {
    render(<ModulesSection />);
    expect(screen.getAllByRole('article')).toHaveLength(4);
    for (const m of SHOWCASE_MODULES) {
      expect(screen.getByRole('heading', { level: 3, name: m.title })).toBeTruthy();
      expect(screen.getByRole('button', { name: `Ver ${m.title}` })).toBeTruthy();
    }
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('C5: cada «+» avisa de que abre un diálogo y tiene objetivo táctil de 44 px', () => {
    render(<ModulesSection />);
    for (const m of SHOWCASE_MODULES) {
      const button = screen.getByRole('button', { name: `Ver ${m.title}` });
      expect(button.getAttribute('aria-haspopup')).toBe('dialog');
      expect(button.className).toContain('h-11');
      expect(button.className).toContain('w-11');
    }
  });

  it('la sección es el destino de «Ver cómo funciona» (#conoce-la-app)', () => {
    const { container } = render(<ModulesSection />);
    expect(container.querySelector('section#conoce-la-app')).not.toBeNull();
  });
});

describe('ModulesSection: popup (spec 017, C2, C3, C4 y C6)', () => {
  it('C2: al pulsar el «+» abre un diálogo modal con el nombre del módulo, la captura, el título, la descripción y 3 puntos', () => {
    render(<ModulesSection />);
    openModule('Gym');
    const dlg = dialog();
    expect(dlg.getAttribute('aria-modal')).toBe('true');
    expect(screen.getByRole('dialog', { name: 'Gym' })).toBe(dlg);
    const step = SHOWCASE_MODULES[1].steps[0];
    expect(within(dlg).getByRole('heading', { level: 3, name: step.title })).toBeTruthy();
    expect(within(dlg).getByText(step.description)).toBeTruthy();
    expect(within(dlg).getAllByRole('listitem')).toHaveLength(3);
    expect(within(dlg).getByAltText(step.alt)).toBeTruthy();
    expect(within(dlg).getByText('Pantalla 1 de 3')).toBeTruthy();
  });

  it('C3: Siguiente, Anterior, los puntos y las teclas ← → cambian de pantalla y respetan los extremos', () => {
    render(<ModulesSection />);
    openModule('Horario');
    const dlg = dialog();
    const steps = SHOWCASE_MODULES[2].steps;
    const next = within(dlg).getByRole('button', { name: /Siguiente/ }) as HTMLButtonElement;
    const prev = within(dlg).getByRole('button', { name: /Anterior/ }) as HTMLButtonElement;

    expect(prev.disabled).toBe(true);
    expect(next.disabled).toBe(false);

    fireEvent.click(next);
    expect(within(dlg).getByText('Pantalla 2 de 3')).toBeTruthy();
    expect(within(dlg).getByRole('heading', { level: 3, name: steps[1].title })).toBeTruthy();

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(within(dlg).getByText('Pantalla 3 de 3')).toBeTruthy();
    expect(next.disabled).toBe(true);
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(within(dlg).getByText('Pantalla 3 de 3')).toBeTruthy();

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(within(dlg).getByText('Pantalla 2 de 3')).toBeTruthy();

    fireEvent.click(within(dlg).getByRole('button', { name: `Pantalla 1: ${steps[0].title}` }));
    expect(within(dlg).getByText('Pantalla 1 de 3')).toBeTruthy();
    expect(prev.disabled).toBe(true);
    expect(within(dlg).getByRole('button', { name: `Pantalla 1: ${steps[0].title}` }).getAttribute('aria-current')).toBe('step');
  });

  it('C4: Esc, el botón «×» y pulsar fuera cierran el popup; pulsar dentro no', async () => {
    render(<ModulesSection />);

    openModule('Resumen');
    fireEvent.mouseDown(dialog());
    fireEvent.click(dialog());
    expect(screen.queryByRole('dialog')).not.toBeNull();

    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    openModule('Resumen');
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cerrar Resumen' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    openModule('Resumen');
    const backdrop = dialog().parentElement as HTMLElement; // el fondo oscuro
    // Pulsar dentro y soltar en el fondo (p. ej. al seleccionar texto) NO cierra.
    fireEvent.mouseDown(dialog());
    fireEvent.click(backdrop);
    expect(screen.queryByRole('dialog')).not.toBeNull();
    // Pulsar y soltar en el fondo sí cierra.
    fireEvent.mouseDown(backdrop);
    fireEvent.click(backdrop);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('C3: con Alt, Ctrl o Cmd las flechas no cambian de pantalla (son atajos del navegador)', () => {
    render(<ModulesSection />);
    openModule('Gym');
    for (const modifier of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }]) {
      fireEvent.keyDown(window, { key: 'ArrowRight', ...modifier });
    }
    expect(within(dialog()).getByText('Pantalla 1 de 3')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(within(dialog()).getByText('Pantalla 2 de 3')).toBeTruthy();
  });

  it('C3: cerrar y volver a abrir el mismo módulo enseguida empieza otra vez en la pantalla 1', async () => {
    render(<ModulesSection />);
    openModule('Gym');
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(within(dialog()).getByText('Pantalla 2 de 3')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    openModule('Gym'); // sin esperar a que termine la animación de salida
    // El panel que se cierra termina de salir y entra uno nuevo que empieza en la pantalla 1.
    await waitFor(() => expect(screen.getByText('Pantalla 1 de 3')).toBeTruthy());
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });

  it('C4: al cerrar, el foco vuelve al «+» que abrió el popup', async () => {
    render(<ModulesSection />);
    const trigger = screen.getByRole('button', { name: 'Ver Quehaceres' });
    trigger.focus();
    fireEvent.click(trigger);
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    // El foco vuelve al limpiarse el efecto, que puede ir un paso por detrás de la salida de la ventana.
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it('C4: Tab no sale del diálogo (del último pasa al primero y Mayús+Tab del primero al último) y el fondo no se desplaza', async () => {
    render(<ModulesSection />);
    openModule('Gym');
    expect(document.body.style.overflow).toBe('hidden');
    const dlg = dialog();
    const close = within(dlg).getByRole('button', { name: 'Cerrar Gym' });
    const buttons = within(dlg).getAllByRole('button').filter((b) => !(b as HTMLButtonElement).disabled);
    const last = buttons[buttons.length - 1];

    last.focus();
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(close);

    close.focus();
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);

    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(document.body.style.overflow).toBe(''));
  });

  it('C6 (017) y C10 (022): en PC la captura es la de escritorio y en teléfono la del marco de iPhone, siempre oscuras aunque la app esté en tema claro', () => {
    // Sin la clase `dark` (tema claro de la app): la landing es siempre oscura, así que la captura también.
    render(<ModulesSection />);
    openModule('Gym');
    expect((within(dialog()).getByAltText(SHOWCASE_MODULES[1].steps[0].alt) as HTMLImageElement).getAttribute('src')).toBe('/landing/modules/gym-1-desktop-dark.jpg');
    cleanup();

    stubViewport(false);
    document.documentElement.classList.add('dark');
    const { container } = render(<ModulesSection />);
    openModule('Gym');
    const phoneImage = dialog().querySelector('svg img') as HTMLImageElement | null;
    expect(phoneImage?.getAttribute('src')).toBe('/landing/modules/gym-1-mobile-dark.jpg');
    expect(container.querySelector('article img')?.getAttribute('src')).toBe('/landing/modules/resumen-1-desktop-dark.jpg');
  });

  it('cada portada ofrece la versión de 720 px para pantallas pequeñas y conserva la de 1440 px', () => {
    const { container } = render(<ModulesSection />);
    const covers = Array.from(container.querySelectorAll('article img'));
    expect(covers).toHaveLength(4);
    covers.forEach((img, i) => {
      const base = `/landing/modules/${SHOWCASE_MODULES[i].id}-1-desktop-dark`;
      expect(img.getAttribute('src')).toBe(`${base}.jpg`);
      expect(img.getAttribute('srcset')).toBe(`${base}-720.jpg 720w, ${base}.jpg 1440w`);
      expect(img.getAttribute('sizes')).toContain('calc(100vw - 40px)');
      const phoneSource = img.parentElement?.querySelector('source');
      expect(phoneSource?.getAttribute('media')).toBe('(max-width: 479px)');
      expect(phoneSource?.getAttribute('srcset')).toBe(`${base}-720.jpg`);
    });
  });

  it('C6: las portadas se cargan de forma diferida y las capturas del popup solo existen con el popup abierto', () => {
    const { container } = render(<ModulesSection />);
    for (const img of Array.from(container.querySelectorAll('article img'))) expect(img.getAttribute('loading')).toBe('lazy');
    expect(document.querySelectorAll('img[src*="/landing/modules/"]')).toHaveLength(4); // solo las 4 portadas
    openModule('Gym');
    expect(document.querySelectorAll('img[src*="/landing/modules/"]').length).toBeGreaterThan(4);
  });
});
