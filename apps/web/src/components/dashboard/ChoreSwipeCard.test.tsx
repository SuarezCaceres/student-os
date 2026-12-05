// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Chore } from '../../types';
import { buildChoreSeed, summarizeChoreDay, type ChoreDayItem } from '../../utils/chores';
import { CHORE_DONE_COLOR, CHORE_PALETTE, choreColorAt } from '../../utils/choreVisuals';
import { ChoreSwipeList } from './ChoreSwipeList';
import type { ResolveTarget } from './choreListTypes';

// Miercoles 2026-11-25. Los quehaceres base aplican todos los dias.
const TODAY = '2026-11-25';
const WIDTH = 300;
const seeded = buildChoreSeed();
const LIST_ID = 'pending-list';
const HEADING_ID = 'pending-heading';

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    width: WIDTH, height: 72, x: 0, y: 0, top: 0, left: 0, right: WIDTH, bottom: 72, toJSON: () => ({}),
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Pendientes de hoy tal como los entrega la vista: `summary.items` filtrado por `state === 'pending'`. */
const pendingOf = (chores: Chore[]): ChoreDayItem[] =>
  summarizeChoreDay({ chores, choreDays: [], choreSettings: seeded.choreSettings }, TODAY).items.filter((item) => item.state === 'pending');

/**
 * Arnes que hace de vista: guarda los pendientes en estado local y, al resolver uno, lo quita de la lista y avisa al espia.
 * El color sale de la posicion en la lista COMPLETA de quehaceres, como en la vista real.
 */
function Harness({ chores = seeded.chores, onResolve }: { chores?: Chore[]; onResolve?: (item: ChoreDayItem, next: ResolveTarget) => void }) {
  const [items, setItems] = useState<ChoreDayItem[]>(() => pendingOf(chores));
  const position = new Map(chores.map((chore, index) => [chore.id, index]));
  return (
    <div>
      <h3 id={HEADING_ID} tabIndex={-1}>
        Pendientes
      </h3>
      <ChoreSwipeList
        items={items}
        colorOf={(choreId) => choreColorAt(position.get(choreId) ?? 0)}
        onResolve={(item, next) => {
          onResolve?.(item, next);
          setItems((current) => current.filter((candidate) => candidate.chore.id !== item.chore.id));
        }}
        listId={LIST_ID}
        headingId={HEADING_ID}
      />
    </div>
  );
}

const cards = () => screen.getAllByTestId('chore-card');
const card = (index: number) => cards()[index];
const surface = (index: number) => within(card(index)).getByTestId('chore-card-surface');
const names = () => cards().map((element) => within(element).getByRole('checkbox').getAttribute('aria-label'));
const rgb = (hex: string): string => {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};
const background = (index: number) => surface(index).style.backgroundColor;
const checkbox = (name: string) => screen.getByRole('checkbox', { name }) as HTMLInputElement;
const skipButton = (name: string) => screen.getByRole('button', { name: `No cumplido: ${name}` });
const name = (index: number) => seeded.chores[index].name;

/** Arrastra la tarjeta `index` de `from` a `to` (px) y suelta. */
function swipe(index: number, from: number, to: number, { release = true }: { release?: boolean } = {}) {
  const target = surface(index);
  const base = { pointerId: 1, pointerType: 'touch', button: 0 };
  fireEvent.pointerDown(target, { ...base, clientX: from, clientY: 100 });
  fireEvent.pointerMove(target, { ...base, clientX: (from + to) / 2, clientY: 100 });
  fireEvent.pointerMove(target, { ...base, clientX: to, clientY: 100 });
  if (release) fireEvent.pointerUp(target, { ...base, clientX: to, clientY: 100 });
}
const swipeRight = (index: number) => swipe(index, 20, 180); // 160 px > 105 px
const swipeLeft = (index: number) => swipe(index, 250, 90);

describe('ChoreSwipeCard: aspecto (014 C1, C2)', () => {
  it('C1: cada quehacer es una tarjeta con icono y nombre, y ninguna usa el verde', () => {
    render(<Harness />);
    expect(cards()).toHaveLength(5);
    cards().forEach((element, index) => {
      expect(element.getAttribute('data-state')).toBe('pending');
      expect(element.querySelector('svg.lucide')).toBeTruthy();
      expect(element.textContent).toContain(seeded.chores[index].name);
      expect(CHORE_PALETTE.map(rgb)).toContain(background(index));
      expect(background(index)).not.toBe(rgb(CHORE_DONE_COLOR));
    });
  });

  it('C2: los cinco base tienen el icono de su tema', () => {
    render(<Harness />);
    const iconOf = (index: number) => card(index).querySelector('span[aria-hidden="true"] svg.lucide')?.getAttribute('class') ?? '';
    expect(iconOf(0)).toContain('lucide-bed-double');
    expect(iconOf(1)).toContain('lucide-dog');
    expect(iconOf(2)).toContain('lucide-shower-head');
    expect(iconOf(3)).toContain('lucide-sparkles');
    expect(iconOf(4)).toContain('lucide-bot');
  });

  it('un quehacer propio sin coincidencia lleva el icono genérico y uno con icono elegido, el suyo', () => {
    render(
      <Harness
        chores={[
          { id: 'a', name: 'Algo muy raro', days: [...seeded.chores[0].days], order: 0 },
          { id: 'b', name: 'Algo muy raro también', days: [...seeded.chores[0].days], order: 1, icon: 'dumbbell' },
        ]}
      />,
    );
    expect(card(0).querySelector('svg.lucide-clipboard-check')).toBeTruthy();
    expect(card(1).querySelector('svg.lucide-dumbbell')).toBeTruthy();
  });

  it('cada tarjeta toma un color distinto de la paleta por su posición, estable al resolver otra', () => {
    render(<Harness />);
    const before = cards().map((_, index) => background(index));
    expect(new Set(before).size).toBe(5);
    swipeRight(1);
    expect(cards()).toHaveLength(4);
    expect([background(0), background(1), background(2), background(3)]).toEqual([before[0], before[2], before[3], before[4]]);
  });

  it('el nombre largo se recorta a la vista pero se conserva completo en el título y en la casilla', () => {
    const long = name(4);
    render(<Harness />);
    expect(screen.getByText(long).getAttribute('title')).toBe(long);
    expect(screen.getByText(long).className).toContain('line-clamp-2');
    expect(checkbox(long)).toBeTruthy();
  });

  it('la tarjeta es solo de pendientes: sin estado de texto, motivos ni «Deshacer»', () => {
    render(<Harness />);
    expect(screen.queryByTestId('chore-status')).toBeNull();
    expect(screen.queryByTestId('chore-reasons')).toBeNull();
    expect(screen.queryByRole('button', { name: /Deshacer/ })).toBeNull();
    for (const element of cards()) expect(element.getAttribute('data-state')).toBe('pending');
  });
});

describe('ChoreSwipeList: lista de pendientes (spec 015)', () => {
  it('sin pendientes no pinta la lista (la vista pinta el estado vacío)', () => {
    const { container } = render(<Harness chores={[]} />);
    expect(container.querySelector('ul')).toBeNull();
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.queryAllByTestId('chore-card')).toHaveLength(0);
  });

  it('pinta un <ul> con el id y el nombre accesible pedidos, y una tarjeta por pendiente', () => {
    render(<Harness />);
    const list = screen.getByRole('list', { name: 'Quehaceres de hoy' });
    expect(list.id).toBe(LIST_ID);
    expect(list.className).toContain('grid-cols-1');
    expect(list.className).toContain('lg:grid-cols-2');
    expect(list.className).toContain('gap-2.5');
    expect(within(list).getAllByTestId('chore-card')).toHaveLength(5);
  });

  it('C4: al resolver una tarjeta sale de la lista y las demás suben', () => {
    render(<Harness />);
    swipeRight(0);
    expect(names()).toEqual([name(1), name(2), name(3), name(4)]);
    swipeLeft(1);
    expect(names()).toEqual([name(1), name(3), name(4)]);
  });

  it('al resolver la última la lista desaparece del todo', () => {
    render(<Harness chores={seeded.chores.slice(0, 1)} />);
    swipeRight(0);
    expect(screen.queryByRole('list')).toBeNull();
  });
});

describe('ChoreSwipeCard: deslizar (015 C4, C5, C9)', () => {
  it('C4: a la derecha pasando el umbral avisa «cumplido» con ese quehacer', () => {
    const onResolve = vi.fn();
    render(<Harness onResolve={onResolve} />);
    swipeRight(0);
    expect(onResolve).toHaveBeenCalledTimes(1);
    expect(onResolve.mock.calls[0][0].chore.id).toBe(seeded.chores[0].id);
    expect(onResolve.mock.calls[0][1]).toBe('done');
  });

  it('C5: a la izquierda pasando el umbral avisa «no cumplido», sin diálogos', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const onResolve = vi.fn();
    render(<Harness onResolve={onResolve} />);
    swipeLeft(1);
    expect(onResolve).toHaveBeenCalledTimes(1);
    expect(onResolve.mock.calls[0][0].chore.id).toBe(seeded.chores[1].id);
    expect(onResolve.mock.calls[0][1]).toBe('skipped');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(confirm).not.toHaveBeenCalled();
    expect(alert).not.toHaveBeenCalled();
  });

  it('C9: un arrastre corto no avisa y la tarjeta vuelve a su sitio', () => {
    const onResolve = vi.fn();
    render(<Harness onResolve={onResolve} />);
    swipe(0, 20, 100, { release: false });
    expect(surface(0).style.transform).toBe('translateX(80px)');
    expect(surface(0).getAttribute('data-dragging')).toBe('true');
    fireEvent.pointerUp(surface(0), { pointerId: 1, pointerType: 'touch', button: 0, clientX: 100, clientY: 100 });
    expect(surface(0).style.transform).toBe('translateX(0px)');
    expect(surface(0).getAttribute('data-dragging')).toBe('false');
    expect(onResolve).not.toHaveBeenCalled();
    expect(cards()).toHaveLength(5);
  });

  it('cancelar el gesto a mitad de camino tampoco avisa', () => {
    const onResolve = vi.fn();
    render(<Harness onResolve={onResolve} />);
    swipe(0, 20, 200, { release: false });
    fireEvent.pointerCancel(surface(0), { pointerId: 1, pointerType: 'touch', clientX: 200, clientY: 100 });
    expect(surface(0).style.transform).toBe('translateX(0px)');
    expect(onResolve).not.toHaveBeenCalled();
  });

  it('la tarjeta sigue al dedo mientras se arrastra y la pista queda detrás (verde «Cumplido» y gris «No cumplido»)', () => {
    render(<Harness />);
    swipe(0, 20, 150, { release: false });
    expect(surface(0).style.transform).toBe('translateX(130px)');
    expect(card(0).getAttribute('data-armed')).toBe('true');
    expect(within(card(0)).getAllByText('Cumplido').length).toBeGreaterThanOrEqual(1);
    expect(within(card(0)).getAllByText('No cumplido').length).toBeGreaterThanOrEqual(1);
  });

  it('antes del umbral la tarjeta no está «armada»', () => {
    render(<Harness />);
    swipe(0, 20, 60, { release: false });
    expect(card(0).getAttribute('data-armed')).toBe('false');
  });

  it('un gesto que empieza sobre la casilla o un botón no desliza la tarjeta', () => {
    const onResolve = vi.fn();
    render(<Harness onResolve={onResolve} />);
    for (const target of [checkbox(name(0)), skipButton(name(0))]) {
      fireEvent.pointerDown(target, { pointerId: 1, pointerType: 'touch', button: 0, clientX: 20, clientY: 100 });
      fireEvent.pointerMove(target, { pointerId: 1, pointerType: 'touch', clientX: 200, clientY: 100 });
      expect(surface(0).style.transform).toBe('translateX(0px)');
      fireEvent.pointerUp(target, { pointerId: 1, pointerType: 'touch', button: 0, clientX: 200, clientY: 100 });
    }
    expect(onResolve).not.toHaveBeenCalled();
    expect(cards()).toHaveLength(5);
  });
});

describe('ChoreSwipeCard: botones y teclado (015 C4, C5, C10)', () => {
  it('la casilla «Cumplido» y el botón «No cumplido» hacen lo mismo que los gestos', () => {
    const onResolve = vi.fn();
    render(<Harness onResolve={onResolve} />);
    fireEvent.click(checkbox(name(0)));
    fireEvent.click(skipButton(name(1)));
    expect(onResolve.mock.calls.map(([item, next]) => [item.chore.id, next])).toEqual([
      [seeded.chores[0].id, 'done'],
      [seeded.chores[1].id, 'skipped'],
    ]);
    expect(names()).toEqual([name(2), name(3), name(4)]);
  });

  it('cada tarjeta ofrece una casilla (con el nombre del quehacer) y un botón «No cumplido», nativos y enfocables', () => {
    render(<Harness />);
    expect(screen.getAllByRole('checkbox')).toHaveLength(5);
    expect(screen.getAllByRole('button', { name: /^No cumplido: / })).toHaveLength(5);
    // Nativos: Espacio activa la casilla y Espacio o Enter el botón sin codigo propio de teclado.
    for (const control of [...screen.getAllByRole('checkbox'), ...screen.getAllByRole('button')]) {
      expect(control.getAttribute('tabindex')).not.toBe('-1');
    }
    for (const button of screen.getAllByRole('button')) expect(button.getAttribute('type')).toBe('button');
    for (const box of screen.getAllByRole('checkbox')) expect((box as HTMLInputElement).type).toBe('checkbox');
  });

  it('resolver con la casilla o el botón no abre diálogos', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<Harness />);
    fireEvent.click(checkbox(name(0)));
    fireEvent.click(skipButton(name(1)));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(confirm).not.toHaveBeenCalled();
  });

  it('el gesto y los botones son objetivos táctiles de 44 px (casilla encima de un círculo visible)', () => {
    render(<Harness />);
    const button = skipButton(name(0));
    expect(button.className).toContain('w-11');
    expect(button.className).toContain('h-11');
    const box = checkbox(name(0));
    const label = box.closest('label')!;
    expect(label.className).toContain('w-11');
    expect(label.className).toContain('h-11');
    expect(box.className).toContain('opacity-0');
    expect(box.className).toContain('absolute');
    expect(box.className).toContain('inset-0');
    expect(label.querySelector('span[aria-hidden="true"]')).toBeTruthy();
  });
});

describe('ChoreSwipeList: foco al resolver (015 C10)', () => {
  const focusBox = (index: number) => {
    const box = checkbox(name(index));
    box.focus();
    expect(document.activeElement).toBe(box);
    return box;
  };

  it('resolver con teclado la primera pasa el foco a la casilla de la que sube a su lugar', () => {
    render(<Harness />);
    fireEvent.click(focusBox(0));
    expect(names()[0]).toBe(name(1));
    expect(document.activeElement).toBe(checkbox(name(1)));
  });

  it('resolver con teclado una del medio pasa el foco a la siguiente', () => {
    render(<Harness />);
    fireEvent.click(focusBox(2));
    expect(document.activeElement).toBe(checkbox(name(3)));
  });

  it('resolver con teclado la última pasa el foco a la anterior', () => {
    render(<Harness />);
    fireEvent.click(focusBox(4));
    expect(names()).toEqual([name(0), name(1), name(2), name(3)]);
    expect(document.activeElement).toBe(checkbox(name(3)));
  });

  it('con el botón «No cumplido» enfocado el foco también pasa a la casilla de la siguiente', () => {
    render(<Harness />);
    const button = skipButton(name(1));
    button.focus();
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    expect(document.activeElement).toBe(checkbox(name(2)));
  });

  it('resolver la única tarjeta con teclado pasa el foco al encabezado de la lista', () => {
    render(<Harness chores={seeded.chores.slice(0, 1)} />);
    fireEvent.click(focusBox(0));
    expect(screen.queryByRole('list')).toBeNull();
    expect(document.activeElement).toBe(document.getElementById(HEADING_ID));
    expect(document.activeElement).not.toBe(document.body);
  });

  it('resolver una tras otra con teclado recorre la lista y termina en el encabezado', () => {
    render(<Harness chores={seeded.chores.slice(0, 3)} />);
    fireEvent.click(focusBox(0));
    expect(document.activeElement).toBe(checkbox(name(1)));
    fireEvent.click(document.activeElement as HTMLElement);
    expect(document.activeElement).toBe(checkbox(name(2)));
    fireEvent.click(document.activeElement as HTMLElement);
    expect(document.activeElement).toBe(document.getElementById(HEADING_ID));
  });

  it('resolver con un gesto no mueve el foco, ni siquiera si la casilla de esa tarjeta lo tenía', () => {
    render(<Harness />);
    expect(document.activeElement).toBe(document.body);
    swipeRight(0);
    expect(document.activeElement).toBe(document.body);
    // Quedan name(1)..name(4). Foco en otra tarjeta: se queda donde está.
    const other = checkbox(name(3));
    other.focus();
    swipeLeft(0); // name(1)
    expect(document.activeElement).toBe(other);
    // Foco en la propia tarjeta que se desliza (p. ej. un dedo tras usar el teclado): tampoco salta a otra casilla.
    checkbox(name(2)).focus();
    swipeRight(0); // name(2)
    expect(screen.getAllByRole('checkbox').some((box) => box === document.activeElement)).toBe(false);
  });

  it('resolver otra tarjeta con teclado no quita el foco de la que lo tiene', () => {
    render(<Harness />);
    const keep = focusBox(3);
    fireEvent.click(checkbox(name(0))); // clic sin foco en esa tarjeta (p. ej. lector de pantalla)
    expect(document.activeElement).toBe(keep);
  });
});
