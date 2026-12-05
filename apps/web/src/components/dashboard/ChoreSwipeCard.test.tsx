// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initialData } from '../../data/initialData';
import { useChores } from '../../hooks/useChores';
import type { AppState, ChoreDay } from '../../types';
import { buildChoreSeed, nextStateAfterSwipe } from '../../utils/chores';
import { CHORE_DONE_COLOR, CHORE_PALETTE, CHORE_SKIPPED_COLOR } from '../../utils/choreVisuals';
import { ChoresCard } from './ChoresCard';

// Miercoles 2026-11-25 (hora local). Solo se simula `Date`.
const TODAY = '2026-11-25';
const WIDTH = 300;
const seeded = buildChoreSeed();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 25, 12, 0, 0));
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    width: WIDTH, height: 72, x: 0, y: 0, top: 0, left: 0, right: WIDTH, bottom: 72, toJSON: () => ({}),
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const stateWith = (extra: Partial<AppState> = {}): AppState => ({
  ...initialData,
  chores: seeded.chores,
  choreSettings: seeded.choreSettings,
  choreDays: [],
  ...extra,
});

function Harness({ initial, onState }: { initial: AppState; onState?: (state: AppState) => void }) {
  const [state, setState] = useState<AppState>(initial);
  onState?.(state);
  const chores = useChores(state, setState, { syncReady: true });
  return <ChoresCard chores={chores} />;
}

const cards = () => screen.getAllByTestId('chore-card');
const card = (index: number) => cards()[index];
const surface = (index: number) => within(card(index)).getByTestId('chore-card-surface');
const rgb = (hex: string): string => {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};
const background = (index: number) => surface(index).style.backgroundColor;
const checkbox = (name: string) => screen.getByRole('checkbox', { name }) as HTMLInputElement;
const counter = (done: number, total: number) => screen.getByLabelText(`${done} de ${total} quehaceres completados`);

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

describe('ChoreSwipeCard: aspecto (C1, C2)', () => {
  it('C1: cada quehacer es una tarjeta con icono, nombre y estado, y ninguna pendiente usa el verde', () => {
    render(<Harness initial={stateWith()} />);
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
    render(<Harness initial={stateWith()} />);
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
        initial={stateWith({
          chores: [
            { id: 'a', name: 'Algo muy raro', days: [...seeded.chores[0].days], order: 0 },
            { id: 'b', name: 'Algo muy raro también', days: [...seeded.chores[0].days], order: 1, icon: 'dumbbell' },
          ],
        })}
      />,
    );
    expect(card(0).querySelector('svg.lucide-clipboard-check')).toBeTruthy();
    expect(card(1).querySelector('svg.lucide-dumbbell')).toBeTruthy();
  });

  it('cada tarjeta toma un color distinto de la paleta por su posición, estable al marcar', () => {
    render(<Harness initial={stateWith()} />);
    const before = cards().map((_, index) => background(index));
    expect(new Set(before).size).toBe(5);
    swipeRight(1);
    expect(background(0)).toBe(before[0]);
    expect(background(2)).toBe(before[2]);
  });

  it('el nombre largo se recorta a la vista pero se conserva completo en el título y en la casilla', () => {
    const long = seeded.chores[4].name;
    render(<Harness initial={stateWith()} />);
    expect(screen.getByText(long).getAttribute('title')).toBe(long);
    expect(screen.getByText(long).className).toContain('line-clamp-2');
    expect(checkbox(long)).toBeTruthy();
  });
});

describe('ChoreSwipeCard: deslizar (C4, C5, C6, C9)', () => {
  it('C4: a la derecha cumple: verde, check, estado «Cumplido» y el contador sube', () => {
    render(<Harness initial={stateWith()} />);
    swipeRight(0);
    expect(card(0).getAttribute('data-state')).toBe('done');
    expect(background(0)).toBe(rgb(CHORE_DONE_COLOR));
    expect(checkbox(seeded.chores[0].name).checked).toBe(true);
    expect(within(card(0)).getByTestId('chore-status').textContent).toBe('Cumplido');
    expect(card(0).querySelectorAll('svg.lucide-check').length).toBeGreaterThanOrEqual(1);
    counter(1, 5);
  });

  it('C5: a la izquierda marca no cumplido: gris, «No cumplido» y los motivos en la propia tarjeta, sin diálogos', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    render(<Harness initial={stateWith()} />);
    swipeLeft(1);
    expect(card(1).getAttribute('data-state')).toBe('skipped');
    expect(background(1)).toBe(rgb(CHORE_SKIPPED_COLOR));
    expect(within(card(1)).getByTestId('chore-status').textContent).toBe('No cumplido');
    const reasons = within(card(1)).getByTestId('chore-reasons');
    expect(within(reasons).getAllByRole('button').map((b) => b.textContent)).toEqual(['Cansado', 'Agobiado', 'Enfermo', 'Otro']);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(confirm).not.toHaveBeenCalled();
    expect(alert).not.toHaveBeenCalled();
    counter(0, 5);
  });

  it('las opciones de motivo no aparecen en una tarjeta pendiente ni cumplida', () => {
    render(<Harness initial={stateWith()} />);
    expect(screen.queryByTestId('chore-reasons')).toBeNull();
    swipeRight(0);
    expect(screen.queryByTestId('chore-reasons')).toBeNull();
  });

  it('C6: un arrastre corto no cambia nada y la tarjeta vuelve a su sitio', () => {
    render(<Harness initial={stateWith()} />);
    swipe(0, 20, 100, { release: false });
    expect(surface(0).style.transform).toBe('translateX(80px)');
    expect(surface(0).getAttribute('data-dragging')).toBe('true');
    fireEvent.pointerUp(surface(0), { pointerId: 1, pointerType: 'touch', button: 0, clientX: 100, clientY: 100 });
    expect(surface(0).style.transform).toBe('translateX(0px)');
    expect(surface(0).getAttribute('data-dragging')).toBe('false');
    expect(card(0).getAttribute('data-state')).toBe('pending');
    counter(0, 5);
  });

  it('la tarjeta sigue al dedo mientras se arrastra y la pista de «cumplido» queda detrás', () => {
    render(<Harness initial={stateWith()} />);
    swipe(0, 20, 150, { release: false });
    expect(surface(0).style.transform).toBe('translateX(130px)');
    expect(card(0).getAttribute('data-armed')).toBe('true');
    expect(within(card(0)).getAllByText('Cumplido').length).toBeGreaterThanOrEqual(1);
  });

  it('C9: deslizar en sentido contrario deshace, y nunca está cumplido y no cumplido a la vez', () => {
    render(<Harness initial={stateWith()} />);
    swipeRight(0);
    expect(card(0).getAttribute('data-state')).toBe('done');
    swipeLeft(0); // cumplido -> pendiente
    expect(card(0).getAttribute('data-state')).toBe('pending');
    swipeLeft(0); // pendiente -> no cumplido
    expect(card(0).getAttribute('data-state')).toBe('skipped');
    swipeRight(0); // no cumplido -> pendiente
    expect(card(0).getAttribute('data-state')).toBe('pending');
    counter(0, 5);
  });

  it('un gesto que repite el sentido en un estado final no cambia nada', () => {
    render(<Harness initial={stateWith({ choreDays: [{ date: TODAY, hard: false, completed: [{ choreId: seeded.chores[0].id, name: seeded.chores[0].name }] }] })} />);
    swipeRight(0);
    expect(card(0).getAttribute('data-state')).toBe('done');
    counter(1, 5);
  });

  it('un gesto que empieza sobre la casilla o un botón no desliza la tarjeta', () => {
    render(<Harness initial={stateWith()} />);
    const target = checkbox(seeded.chores[0].name);
    fireEvent.pointerDown(target, { pointerId: 1, pointerType: 'touch', button: 0, clientX: 20, clientY: 100 });
    fireEvent.pointerMove(target, { pointerId: 1, pointerType: 'touch', clientX: 200, clientY: 100 });
    expect(surface(0).style.transform).toBe('translateX(0px)');
    fireEvent.pointerUp(target, { pointerId: 1, pointerType: 'touch', button: 0, clientX: 200, clientY: 100 });
    expect(card(0).getAttribute('data-state')).toBe('pending');
  });

  it('las reglas del gesto desde cada estado', () => {
    expect(nextStateAfterSwipe('pending', 'right')).toBe('done');
    expect(nextStateAfterSwipe('pending', 'left')).toBe('skipped');
    expect(nextStateAfterSwipe('done', 'left')).toBe('pending');
    expect(nextStateAfterSwipe('skipped', 'right')).toBe('pending');
    expect(nextStateAfterSwipe('done', 'right')).toBe('done');
    expect(nextStateAfterSwipe('skipped', 'left')).toBe('skipped');
  });
});

describe('ChoreSwipeCard: motivo (C7)', () => {
  const skipFirst = () => {
    render(<Harness initial={stateWith()} />);
    swipeLeft(0);
  };
  const reason = (name: string) => within(card(0)).getByRole('button', { name });

  it('elegir un motivo lo marca y lo muestra en el estado; elegir otro lo cambia', () => {
    skipFirst();
    expect(reason('Cansado').getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(reason('Cansado'));
    expect(reason('Cansado').getAttribute('aria-pressed')).toBe('true');
    expect(within(card(0)).getByTestId('chore-status').textContent).toBe('No cumplido · cansado');
    fireEvent.click(reason('Enfermo'));
    expect(reason('Cansado').getAttribute('aria-pressed')).toBe('false');
    expect(reason('Enfermo').getAttribute('aria-pressed')).toBe('true');
  });

  it('elegir el mismo motivo otra vez lo quita y queda no cumplido sin motivo', () => {
    skipFirst();
    fireEvent.click(reason('Otro'));
    fireEvent.click(reason('Otro'));
    expect(reason('Otro').getAttribute('aria-pressed')).toBe('false');
    expect(within(card(0)).getByTestId('chore-status').textContent).toBe('No cumplido');
    expect(card(0).getAttribute('data-state')).toBe('skipped');
  });

  it('los motivos son un grupo con nombre y cada botón mide al menos 44 px de alto', () => {
    skipFirst();
    const group = within(card(0)).getByRole('group');
    expect(group.getAttribute('aria-labelledby')).toBeTruthy();
    expect(document.getElementById(group.getAttribute('aria-labelledby')!)?.textContent).toMatch(/opcional/i);
    for (const button of within(group).getAllByRole('button')) expect(button.className).toContain('min-h-[44px]');
  });

  it('el motivo se guarda en el historial de hoy con el nombre copiado', () => {
    let latest: AppState | undefined;
    render(<Harness initial={stateWith()} onState={(state) => (latest = state)} />);
    swipeLeft(0);
    fireEvent.click(reason('Agobiado'));
    const day = latest?.choreDays?.find((d: ChoreDay) => d.date === TODAY);
    expect(day?.skipped).toEqual([{ choreId: seeded.chores[0].id, name: seeded.chores[0].name, reason: 'agobiado' }]);
    expect(day?.completed).toEqual([]);
  });
});

describe('ChoreSwipeCard: botones y lector de pantalla (C8, C9)', () => {
  it('C8: la casilla y el botón «No cumplido» hacen lo mismo que los gestos', () => {
    render(<Harness initial={stateWith()} />);
    fireEvent.click(checkbox(seeded.chores[0].name));
    expect(card(0).getAttribute('data-state')).toBe('done');
    expect(background(0)).toBe(rgb(CHORE_DONE_COLOR));
    fireEvent.click(screen.getByRole('button', { name: `No cumplido: ${seeded.chores[1].name}` }));
    expect(card(1).getAttribute('data-state')).toBe('skipped');
    expect(background(1)).toBe(rgb(CHORE_SKIPPED_COLOR));
    counter(1, 5);
  });

  it('el botón «No cumplido» solo existe en un quehacer pendiente y «Deshacer» solo en uno resuelto', () => {
    render(<Harness initial={stateWith()} />);
    expect(screen.getAllByRole('button', { name: /^No cumplido: / })).toHaveLength(5);
    expect(screen.queryByRole('button', { name: /^Deshacer: / })).toBeNull();
    fireEvent.click(checkbox(seeded.chores[0].name));
    swipeLeft(1);
    expect(screen.getAllByRole('button', { name: /^No cumplido: / })).toHaveLength(3);
    expect(screen.getAllByRole('button', { name: /^Deshacer: / })).toHaveLength(2);
  });

  it('C9: «Deshacer» devuelve a pendiente un cumplido y un no cumplido', () => {
    render(<Harness initial={stateWith()} />);
    fireEvent.click(checkbox(seeded.chores[0].name));
    swipeLeft(1);
    fireEvent.click(screen.getByRole('button', { name: `Deshacer: ${seeded.chores[0].name}` }));
    fireEvent.click(screen.getByRole('button', { name: `Deshacer: ${seeded.chores[1].name}` }));
    expect(cards().map((c) => c.getAttribute('data-state'))).toEqual(['pending', 'pending', 'pending', 'pending', 'pending']);
    counter(0, 5);
  });

  it('desmarcar la casilla de un cumplido lo deja pendiente', () => {
    render(<Harness initial={stateWith()} />);
    fireEvent.click(checkbox(seeded.chores[0].name));
    fireEvent.click(checkbox(seeded.chores[0].name));
    expect(card(0).getAttribute('data-state')).toBe('pending');
  });

  it('marcar la casilla de un no cumplido lo pasa a cumplido y lo saca de no cumplidos', () => {
    let latest: AppState | undefined;
    render(<Harness initial={stateWith()} onState={(state) => (latest = state)} />);
    swipeLeft(0);
    fireEvent.click(checkbox(seeded.chores[0].name));
    expect(card(0).getAttribute('data-state')).toBe('done');
    const day = latest?.choreDays?.find((d: ChoreDay) => d.date === TODAY);
    expect(day?.skipped).toBeUndefined();
    expect(day?.completed).toHaveLength(1);
  });

  it('cada cambio se anuncia en una región aria-live, también el hecho con un gesto', () => {
    render(<Harness initial={stateWith()} />);
    const live = screen.getByTestId('chores-announcement');
    expect(live.getAttribute('aria-live')).toBe('polite');
    swipeRight(0);
    expect(live.textContent).toBe('Tender la cama: cumplido');
    swipeLeft(1);
    expect(live.textContent).toBe('Pasear al perro: no cumplido');
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer: Pasear al perro' }));
    expect(live.textContent).toBe('Pasear al perro: de nuevo pendiente');
  });
});

describe('ChoreSwipeCard: meta y tarjeta (C10)', () => {
  const day = (completed: number, skipped: number): ChoreDay => ({
    date: TODAY,
    hard: false,
    completed: seeded.chores.slice(0, completed).map((c) => ({ choreId: c.id, name: c.name })),
    ...(skipped > 0 ? { skipped: seeded.chores.slice(completed, completed + skipped).map((c) => ({ choreId: c.id, name: c.name })) } : {}),
  });

  it('un no cumplido no suma al contador, ni al progreso, ni habla de fallo', () => {
    render(<Harness initial={stateWith()} />);
    swipeRight(0);
    swipeRight(1);
    swipeLeft(2);
    counter(2, 5);
    expect(screen.getByTestId('chores-message').textContent).toBe('Llevas 2 de 4');
    expect(screen.getByTestId('chores-card').textContent).not.toMatch(/fall|incumpl|perdi|mal\b|castig/i);
  });

  it('con todo resuelto al cargar (cumplidos y no cumplidos) la tarjeta se reduce y la lista queda plegada', () => {
    render(<Harness initial={stateWith({ choreDays: [day(4, 1)] })} />);
    expect(screen.getByTestId('chores-card').getAttribute('data-featured')).toBe('false');
    expect(screen.queryByRole('list', { name: 'Quehaceres de hoy' })).toBeNull();
    expect(screen.getByTestId('chores-message').textContent).toBe('Listo por hoy. Lo que no pudiste, mañana será otro día.');
    fireEvent.click(screen.getByRole('button', { name: 'Ver quehaceres' }));
    expect(cards().map((c) => c.getAttribute('data-state'))).toEqual(['done', 'done', 'done', 'done', 'skipped']);
  });

  it('al resolver el último pendiente la lista no se pliega sola (se puede poner el motivo)', () => {
    render(<Harness initial={stateWith({ choreDays: [day(4, 0)] })} />);
    swipeLeft(4);
    expect(screen.getByRole('list', { name: 'Quehaceres de hoy' })).toBeTruthy();
    expect(within(card(4)).getByTestId('chore-reasons')).toBeTruthy();
    expect(screen.getByTestId('chores-card').getAttribute('data-featured')).toBe('false');
  });

  it('un día difícil no cambia lo que se puede marcar', () => {
    render(<Harness initial={stateWith({ choreDays: [{ date: TODAY, hard: true, reason: 'cansado', completed: [] }] })} />);
    swipeLeft(0);
    expect(card(0).getAttribute('data-state')).toBe('skipped');
    expect(screen.getByTestId('chores-message').textContent).toContain('día difícil y está bien');
  });
});

describe('ChoreSwipeCard: datos anteriores (C13)', () => {
  it('un quehacer sin icono y un día sin `skipped` se ven como antes', () => {
    render(
      <Harness
        initial={stateWith({
          chores: [{ id: 'old', name: 'Tender la cama', days: [...seeded.chores[0].days], order: 0 }],
          choreDays: [{ date: TODAY, hard: false, completed: [{ choreId: 'old', name: 'Tender la cama' }] }],
        })}
      />,
    );
    // Todo cumplido: la tarjeta se reduce y la lista llega plegada, como antes de la 014.
    fireEvent.click(screen.getByRole('button', { name: 'Ver quehaceres' }));
    expect(card(0).getAttribute('data-state')).toBe('done');
    expect(card(0).querySelector('svg.lucide-bed-double')).toBeTruthy();
  });
});
