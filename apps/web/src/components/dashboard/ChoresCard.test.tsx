// @vitest-environment jsdom
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initialData } from '../../test/fixtures/initialData';
import { useChores } from '../../hooks/useChores';
import type { AppState, Chore, ChoreDay } from '../../types';
import { ALL_DAYS, buildChoreSeed } from '../../utils/chores';
import { CHORE_PALETTE, choreColorAt } from '../../utils/choreVisuals';
import { ChoresCard } from './ChoresCard';

// Miercoles 2026-11-25 a mediodia (hora local). Solo se simula `Date`: los temporizadores reales no estorban.
const TODAY = '2026-11-25';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 25, 12, 0, 0));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const seeded = buildChoreSeed();

const stateWith = (extra: Partial<AppState> = {}): AppState => ({
  ...initialData,
  chores: seeded.chores,
  choreSettings: seeded.choreSettings,
  choreDays: [],
  ...extra,
});

/** Usa el hook REAL con un estado de prueba: asi se prueba lo que ve el usuario, no un doble. */
function Harness({ initial, onState }: { initial: AppState; onState?: (state: AppState) => void }) {
  const [state, setState] = useState<AppState>(initial);
  onState?.(state);
  const chores = useChores(state, setState, { syncReady: true });
  return <ChoresCard chores={chores} />;
}

const checkbox = (name: string) => screen.getByRole('checkbox', { name }) as HTMLInputElement;
const counter = (done: number, total: number) => screen.getByLabelText(`${done} de ${total} quehaceres completados`);
const doneDay = (count: number): ChoreDay => ({
  date: TODAY,
  hard: false,
  completed: seeded.chores.slice(0, count).map((chore) => ({ choreId: chore.id, name: chore.name })),
});
const pastDone = (date: string, count: number): ChoreDay => ({
  date,
  hard: false,
  completed: seeded.chores.slice(0, count).map((chore) => ({ choreId: chore.id, name: chore.name })),
});
const manyChores = (count: number): Chore[] =>
  Array.from({ length: count }, (_, index) => ({ id: `extra-${index}`, name: `Extra ${index + 1}`, days: [...ALL_DAYS], order: index }));

describe('ChoresCard: lista de hoy', () => {
  it('C1: un usuario nuevo ve los cinco quehaceres base sin marcar y el contador en 0/5', () => {
    // Sin ajustes guardados: el hook siembra la lista base.
    render(<Harness initial={{ ...initialData, chores: undefined, choreDays: undefined, choreSettings: undefined }} />);
    expect(screen.getByRole('heading', { name: 'Quehaceres' })).toBeTruthy();
    const list = screen.getByRole('list', { name: 'Quehaceres de hoy' });
    const boxes = within(list).getAllByRole('checkbox') as HTMLInputElement[];
    expect(boxes).toHaveLength(5);
    expect(boxes.every((box) => !box.checked)).toBe(true);
    expect(checkbox('Tender la cama')).toBeTruthy();
    expect(checkbox('Avanzar en mis proyectos personales de inteligencia artificial')).toBeTruthy();
    expect(counter(0, 5).textContent).toBe('0/5');
  });

  it('muestra un esqueleto mientras la lista base aun no esta lista', () => {
    function NotReady() {
      const [state, setState] = useState<AppState>({ ...initialData, chores: undefined, choreSettings: undefined });
      const chores = useChores(state, setState, { syncReady: false });
      return <ChoresCard chores={chores} />;
    }
    render(<NotReady />);
    expect(screen.getByTestId('chores-skeleton').getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('el contador se anuncia como imagen con nombre accesible (un span sin rol no anuncia su aria-label)', () => {
    render(<Harness initial={stateWith()} />);
    expect(screen.getByRole('img', { name: '0 de 5 quehaceres completados' }).textContent).toBe('0/5');
  });

  it('C3: solo lista los quehaceres que aplican al dia de hoy', () => {
    const chores: Chore[] = [
      { id: 'a', name: 'Todos los dias', days: [...ALL_DAYS], order: 0 },
      { id: 'b', name: 'Solo miércoles', days: ['Miércoles'], order: 1 },
      { id: 'c', name: 'Solo sábado', days: ['Sábado'], order: 2 },
    ];
    render(<Harness initial={stateWith({ chores })} />);
    expect(checkbox('Todos los dias')).toBeTruthy();
    expect(checkbox('Solo miércoles')).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'Solo sábado' })).toBeNull();
    expect(counter(0, 2)).toBeTruthy();
  });

  it('C4: marcar sube el contador y deshacer lo baja; un quehacer cuenta una sola vez', () => {
    render(<Harness initial={stateWith()} />);
    fireEvent.click(checkbox('Ducharme'));
    expect(screen.queryByRole('checkbox', { name: 'Ducharme' })).toBeNull(); // sale de la lista de pendientes
    expect(counter(1, 5).textContent).toBe('1/5');
    fireEvent.click(checkbox('Tender la cama'));
    expect(counter(2, 5)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cumplidos hoy (2)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer: Ducharme' }));
    expect(checkbox('Ducharme').checked).toBe(false);
    expect(counter(1, 5)).toBeTruthy();
  });

  it('C4: el estado guardado no duplica el quehacer al marcarlo', () => {
    let latest: AppState | undefined;
    render(<Harness initial={stateWith()} onState={(state) => (latest = state)} />);
    fireEvent.click(checkbox('Ducharme'));
    const today = latest?.choreDays?.find((day) => day.date === TODAY);
    expect(today?.completed.filter((entry) => entry.choreId === 'chore-base-3')).toHaveLength(1);
  });

  it('las casillas se pueden marcar con el teclado (son checkbox nativos con etiqueta)', () => {
    render(<Harness initial={stateWith()} />);
    const box = checkbox('Pasear al perro');
    box.focus();
    expect(document.activeElement).toBe(box);
    fireEvent.click(box); // la barra espaciadora sobre un checkbox nativo dispara el click
    expect(counter(1, 5)).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'Pasear al perro' })).toBeNull();
  });
});

describe('ChoresCard: motivacion y meta', () => {
  it('C5: con menos de 5 muestra el progreso hacia la primera meta y la barra avanza', () => {
    render(<Harness initial={stateWith({ choreDays: [doneDay(2)] })} />);
    expect(screen.getByTestId('chores-message').textContent).toBe('Llevas 2 de 5');
    const bar = screen.getByRole('progressbar', { name: 'Progreso hacia la meta de hoy' });
    expect(bar.getAttribute('aria-valuenow')).toBe('40');
  });

  it('C5: al completar 5 ve «¡Eres lo máximo!»', () => {
    render(<Harness initial={stateWith({ chores: [...seeded.chores, ...manyChores(5)], choreDays: [doneDay(4)] })} />);
    expect(screen.getByTestId('chores-message').textContent).toBe('Llevas 4 de 5');
    fireEvent.click(checkbox('Extra 1'));
    expect(screen.getByTestId('chores-message').textContent).toBe('¡Eres lo máximo!');
  });

  it('C5: al completar 10 ve «¡Sigue así!»', () => {
    const state = stateWith({ chores: [...seeded.chores, ...manyChores(5)] });
    const ten: ChoreDay = {
      date: TODAY,
      hard: false,
      completed: state.chores!.slice(0, 9).map((chore) => ({ choreId: chore.id, name: chore.name })),
    };
    render(<Harness initial={{ ...state, choreDays: [ten] }} />);
    expect(screen.getByTestId('chores-message').textContent).toBe('¡Eres lo máximo!');
    fireEvent.click(checkbox('Extra 5'));
    expect(screen.getByTestId('chores-message').textContent).toBe('¡Sigue así!');
  });

  it('C6: muestra los mensajes personalizados de los ajustes guardados', () => {
    const state = stateWith({ choreSettings: { seeded: true, levels: [{ min: 2, message: 'Vas volando' }] }, choreDays: [doneDay(1)] });
    render(<Harness initial={state} />);
    expect(screen.getByTestId('chores-message').textContent).toBe('Llevas 1 de 2');
    fireEvent.click(checkbox('Ducharme'));
    expect(screen.getByTestId('chores-message').textContent).toBe('Vas volando');
  });

  it('C7: con menos de 5 aplicables, completar todos los de hoy da el mensaje de «completaste todos», no de meta lejana', () => {
    const chores: Chore[] = [
      { id: 'a', name: 'Primero', days: [...ALL_DAYS], order: 0 },
      { id: 'b', name: 'Segundo', days: [...ALL_DAYS], order: 1 },
    ];
    render(<Harness initial={stateWith({ chores })} />);
    fireEvent.click(checkbox('Primero'));
    expect(screen.getByTestId('chores-message').textContent).toBe('Llevas 1 de 2');
    fireEvent.click(checkbox('Segundo'));
    expect(screen.getByTestId('chores-message').textContent).toBe('¡Completaste todos los quehaceres de hoy!');
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100');
  });

  it('sin quehaceres hoy no hay barra ni division entre cero y se explica el vacio', () => {
    render(<Harness initial={stateWith({ chores: [{ id: 'x', name: 'Solo sábado', days: ['Sábado'], order: 0 }] })} />);
    expect(screen.getByTestId('chores-message').textContent).toBe('Hoy no tienes quehaceres. Añade uno si quieres.');
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(counter(0, 0).textContent).toBe('0/0');
  });
});

describe('ChoresCard: «Hoy no puedo»', () => {
  it('C8: marca el dia dificil con tono amable, sin barra de meta ni lenguaje de fallo', () => {
    render(<Harness initial={stateWith()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Hoy no puedo' }));
    expect(screen.getByTestId('chores-message').textContent).toContain('día difícil y está bien');
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Hoy no puedo' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Deshacer' })).toBeTruthy();
    expect(screen.getByTestId('chores-card').textContent).not.toMatch(/incumpl|fall|meta no/i);
  });

  it('permite indicar un motivo opcional y cambiarlo', () => {
    render(<Harness initial={stateWith()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Hoy no puedo' }));
    const group = screen.getByRole('group');
    expect(within(group).getAllByRole('button').map((button) => button.textContent)).toEqual(['Cansado', 'Agobiado', 'Enfermo', 'Otro']);
    fireEvent.click(within(group).getByRole('button', { name: 'Agobiado' }));
    expect(within(group).getByRole('button', { name: 'Agobiado' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(within(group).getByRole('button', { name: 'Enfermo' }));
    expect(within(group).getByRole('button', { name: 'Agobiado' }).getAttribute('aria-pressed')).toBe('false');
    expect(within(group).getByRole('button', { name: 'Enfermo' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('C9: deshacer conserva lo ya marcado y el dia deja de ser dificil', () => {
    let latest: AppState | undefined;
    render(<Harness initial={stateWith({ choreDays: [doneDay(2)] })} onState={(state) => (latest = state)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Hoy no puedo' }));
    expect(counter(2, 5)).toBeTruthy(); // marcar el dia dificil no borra nada
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(screen.getByRole('button', { name: 'Hoy no puedo' })).toBeTruthy();
    expect(counter(2, 5)).toBeTruthy();
    // Lo marcado antes sigue marcado: ya no está entre los pendientes, sino en «Cumplidos hoy».
    expect(screen.getAllByRole('checkbox')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Cumplidos hoy (2)' })).toBeTruthy();
    expect(latest?.choreDays?.find((day) => day.date === TODAY)?.hard).toBe(false);
    expect(screen.getByTestId('chores-message').textContent).toBe('Llevas 2 de 5');
  });

  it('se puede seguir marcando quehaceres en un dia dificil sin cambiar el tono', () => {
    render(<Harness initial={stateWith()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Hoy no puedo' }));
    fireEvent.click(checkbox('Ducharme'));
    expect(counter(1, 5)).toBeTruthy();
    expect(screen.getByTestId('chores-message').textContent).toContain('día difícil y está bien');
    expect(screen.getByRole('button', { name: 'Cumplidos hoy (1)' })).toBeTruthy();
  });
});

describe('ChoresCard: sin sincronización (R2)', () => {
  const OFFLINE_TEXT = 'Sin conexión: tus quehaceres aparecerán cuando se sincronice tu cuenta';

  /** La sincronización se controla desde fuera: `syncReady` empieza en falso y la prueba lo cambia. */
  function Controlled({ syncReady, onState }: { syncReady: boolean; onState?: (state: AppState) => void }) {
    const [state, setState] = useState<AppState>({ ...initialData, chores: undefined, choreDays: undefined, choreSettings: undefined });
    onState?.(state);
    const chores = useChores(state, setState, { syncReady });
    return <ChoresCard chores={chores} />;
  }

  beforeEach(() => {
    vi.useRealTimers();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 25, 12, 0, 0));
  });

  it('pasado un tiempo sin sincronizar cambia el esqueleto por un aviso informativo y no siembra nada', () => {
    let latest: AppState | undefined;
    render(<Controlled syncReady={false} onState={(state) => (latest = state)} />);
    expect(screen.getByTestId('chores-skeleton')).toBeTruthy();
    expect(screen.queryByText(OFFLINE_TEXT)).toBeNull();

    act(() => {
      vi.advanceTimersByTime(8_000);
    });
    const notice = screen.getByText(OFFLINE_TEXT);
    expect(notice.closest('[role="status"]')).toBeTruthy();
    expect(screen.queryByTestId('chores-skeleton')).toBeNull();
    expect(latest?.chores).toBeUndefined();
    expect(latest?.choreSettings).toBeUndefined();
  });

  it('antes del límite sigue mostrando el esqueleto', () => {
    render(<Controlled syncReady={false} />);
    act(() => {
      vi.advanceTimersByTime(7_000);
    });
    expect(screen.getByTestId('chores-skeleton')).toBeTruthy();
  });

  it('cuando la sincronización llega después, vuelve a la lista normal', () => {
    const { rerender } = render(<Controlled syncReady={false} />);
    act(() => {
      vi.advanceTimersByTime(9_000);
    });
    expect(screen.getByText(OFFLINE_TEXT)).toBeTruthy();
    rerender(<Controlled syncReady={true} />);
    expect(screen.queryByText(OFFLINE_TEXT)).toBeNull();
    expect(screen.getAllByRole('checkbox')).toHaveLength(5);
  });
});

describe('ChoresCard: historial', () => {
  const past = (date: string, names: string[], extra: Partial<ChoreDay> = {}): ChoreDay => ({
    date,
    hard: false,
    completed: names.map((name, index) => ({ choreId: `old-${index}`, name })),
    ...extra,
  });
  const historyButton = () => screen.getByRole('button', { name: /historial/i });
  const openHistory = () => fireEvent.click(historyButton());
  const entries = () =>
    within(screen.getByTestId('chores-history'))
      .getAllByRole('listitem')
      .filter((item) => item.hasAttribute('data-date'));

  it('el historial está plegado por defecto y la gráfica «Tu semana» no depende de ningún botón', () => {
    render(<Harness initial={stateWith({ choreDays: [past('2026-11-24', ['Ducharme'])] })} />);
    expect(historyButton().textContent).toContain('Ver historial');
    expect(historyButton().getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('button', { name: /tu semana/i })).toBeNull();
    expect(screen.getByTestId('chores-chart')).toBeTruthy();
    expect(screen.queryByTestId('chores-history')).toBeNull();
  });

  it('al abrirlo muestra los días pasados del más reciente al más antiguo, sin hoy', () => {
    const choreDays = [past('2026-11-20', ['Vieja']), doneDay(2), past('2026-11-24', ['Reciente'])];
    render(<Harness initial={stateWith({ choreDays })} />);
    openHistory();
    expect(historyButton().getAttribute('aria-expanded')).toBe('true');
    expect(historyButton().textContent).toContain('Ocultar historial');
    expect(entries().map((item) => item.getAttribute('data-date'))).toEqual(['2026-11-24', '2026-11-20']);
    // Lo de hoy ya está en la lista de arriba, no se repite aquí.
    expect(within(screen.getByTestId('chores-history')).queryByText('Tender la cama')).toBeNull();
  });

  it('C11: tras renombrar o eliminar un quehacer, el día pasado conserva el nombre con el que se completó', () => {
    const choreDays = [past('2026-11-24', ['Tender la cama', 'Ducharme'])];
    const renamed: Chore[] = [{ id: 'old-0', name: 'Hacer la cama', days: [...ALL_DAYS], order: 0 }];
    render(<Harness initial={stateWith({ choreDays, chores: renamed })} />);
    openHistory();
    const history = screen.getByTestId('chores-history');
    expect(within(history).getByText('Tender la cama')).toBeTruthy(); // nombre antiguo
    expect(within(history).getByText('Ducharme')).toBeTruthy(); // quehacer ya eliminado de la lista
    expect(within(history).queryByText('Hacer la cama')).toBeNull();
  });

  it('un día difícil pasado muestra la etiqueta amable con el motivo', () => {
    render(<Harness initial={stateWith({ choreDays: [past('2026-11-24', [], { hard: true, reason: 'cansado' })] })} />);
    openHistory();
    expect(within(screen.getByTestId('chores-history')).getByText('Día difícil · cansado')).toBeTruthy();
  });

  it('sin días pasados muestra el estado vacío', () => {
    render(<Harness initial={stateWith({ choreDays: [doneDay(1)] })} />);
    openHistory();
    expect(screen.getByText('Aún no hay días anteriores. Aquí verás lo que hiciste cada día.')).toBeTruthy();
  });

  it('«Ver más» amplía el historial y plegarlo lo oculta', () => {
    const choreDays = Array.from({ length: 20 }, (_, index) => past(`2026-11-${String(24 - index).padStart(2, '0')}`, [`N${index}`])).filter(
      (day) => day.date >= '2026-11-01',
    );
    render(<Harness initial={stateWith({ choreDays })} />);
    openHistory();
    expect(entries()).toHaveLength(14);
    fireEvent.click(screen.getByRole('button', { name: 'Ver más' }));
    expect(entries()).toHaveLength(20);
    openHistory();
    expect(screen.queryByTestId('chores-history')).toBeNull();
  });

  it('es solo lectura: no hay casillas en el historial', () => {
    render(<Harness initial={stateWith({ choreDays: [past('2026-11-24', ['Ducharme'])] })} />);
    openHistory();
    expect(within(screen.getByTestId('chores-history')).queryByRole('checkbox')).toBeNull();
  });
});

// --- Spec 015: pestaña «Quehaceres», pendientes primero y resueltos aparte ---------------------------------

const LIST_NAME = 'Quehaceres de hoy';
const NAMES = seeded.chores.map((chore) => chore.name);
const [CAMA, PERRO, DUCHA, LIMPIEZA, PROYECTOS] = NAMES;

const pendingList = () => screen.queryByRole('list', { name: LIST_NAME });
/** Nombres de los quehaceres de la lista de pendientes, en el orden en que se ven. */
const pendingNames = () => screen.queryAllByTestId('chore-card').map((card) => card.querySelector('input[type="checkbox"]')?.getAttribute('aria-label'));
const skipButton = (name: string) => screen.getByRole('button', { name: `No cumplido: ${name}` });
const undoButton = (name: string) => screen.getByRole('button', { name: `Deshacer: ${name}` });
const sectionButton = (title: string, count: number) => screen.getByRole('button', { name: `${title} (${count})` });
const announcement = () => screen.getByTestId('chores-announcement').textContent;
const follows = (first: Element, second: Element) => Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
const rgb = (hex: string): string => {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};
const rowOf = (choreId: string) => screen.getAllByTestId('chore-resolved-row').find((row) => row.getAttribute('data-chore-id') === choreId)!;
const todayRecord = (state: AppState | undefined) => state?.choreDays?.find((day) => day.date === TODAY);

describe('ChoresCard: orden de la pestaña y gráfica siempre visible (spec 015, C3)', () => {
  it('C3: «Tu semana» se ve al abrir, sin pulsar nada, y antes de la lista de pendientes', () => {
    render(<Harness initial={stateWith()} />);
    const chart = screen.getByTestId('chores-chart');
    expect(screen.getByRole('heading', { name: 'Tu semana' })).toBeTruthy();
    expect(pendingList()).not.toBeNull();
    expect(follows(chart, pendingList()!)).toBe(true);
    expect(screen.queryByRole('button', { name: /tu semana/i })).toBeNull();
  });

  it('C3: con pocos días muestra el estado vacío de la gráfica; con historial suficiente, la gráfica y su mejor día', () => {
    const { unmount } = render(<Harness initial={stateWith()} />);
    expect(screen.getByTestId('chores-chart-empty')).toBeTruthy();
    unmount();
    const choreDays = [pastDone('2026-11-16', 2), { date: '2026-11-17', hard: true, completed: [] }, pastDone('2026-11-23', 4), pastDone('2026-11-24', 5)];
    render(<Harness initial={stateWith({ choreDays })} />);
    expect(screen.queryByTestId('chores-chart-empty')).toBeNull();
    expect(screen.getByTestId('chores-best-day').textContent).toBe('Tu mejor día: Martes');
  });

  it('de arriba abajo: encabezado, gráfica, mensaje, barra, «Pendientes», lista, resueltos y botones de pie', () => {
    render(<Harness initial={stateWith({ choreDays: [doneDay(1)] })} />);
    const ordered = [
      screen.getByRole('heading', { name: 'Quehaceres' }),
      screen.getByTestId('chores-chart'),
      screen.getByTestId('chores-message'),
      screen.getByRole('progressbar'),
      screen.getByRole('heading', { name: 'Pendientes' }),
      pendingList()!,
      sectionButton('Cumplidos hoy', 1),
      screen.getByRole('button', { name: 'Hoy no puedo' }),
      screen.getByRole('button', { name: /historial/i }),
    ];
    ordered.slice(1).forEach((element, index) => expect(follows(ordered[index], element)).toBe(true));
  });

  it('el panel de «Hoy no puedo» queda entre la barra de meta y «Pendientes»', () => {
    render(<Harness initial={stateWith()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Hoy no puedo' }));
    expect(follows(screen.getByTestId('chores-message'), screen.getByTestId('chores-hard-panel'))).toBe(true);
    expect(follows(screen.getByTestId('chores-hard-panel'), screen.getByRole('heading', { name: 'Pendientes' }))).toBe(true);
  });

  it('ya no hay tarjeta destacada, plegado automático ni botones «Ver quehaceres» o «Ver tu semana»', () => {
    render(<Harness initial={stateWith({ choreDays: [doneDay(5)] })} />);
    expect(screen.getByTestId('chores-card').hasAttribute('data-featured')).toBe(false);
    expect(screen.queryByRole('button', { name: /(ver|ocultar) (quehaceres|tu semana)/i })).toBeNull();
    // Con todo resuelto sigue la tarjeta completa: encabezado, gráfica y mensaje de ánimo.
    expect(screen.getByTestId('chores-chart')).toBeTruthy();
    expect(screen.getByTestId('chores-message').textContent).toBeTruthy();
  });

  it('sin quehaceres hoy: estado vacío con «Añadir un quehacer», sin «Pendientes» ni secciones, y la gráfica sigue ahí', () => {
    render(<Harness initial={stateWith({ chores: [] })} />);
    expect(screen.getByTestId('chores-empty')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Añadir un quehacer' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Pendientes' })).toBeNull();
    expect(screen.queryByTestId('chores-resolved')).toBeNull();
    expect(screen.getByTestId('chores-chart')).toBeTruthy();
  });

  it('el color de cada tarjeta sale de su posición en la lista completa y no cambia al resolver las anteriores', () => {
    render(<Harness initial={stateWith()} />);
    const surfaceOf = (name: string) =>
      screen.getAllByTestId('chore-card').find((card) => card.textContent?.includes(name))!.querySelector<HTMLElement>('[data-testid="chore-card-surface"]')!;
    const before = surfaceOf(LIMPIEZA).style.backgroundColor;
    expect(before).toBe(rgb(choreColorAt(3)));
    expect(CHORE_PALETTE.map(rgb)).toContain(before);
    fireEvent.click(checkbox(CAMA));
    fireEvent.click(checkbox(PERRO));
    expect(surfaceOf(LIMPIEZA).style.backgroundColor).toBe(before);
  });
});

describe('ChoresCard: resolver sale de la lista y entra en su sección (spec 015, C4 y C5)', () => {
  it('C4: cumplir el primero lo saca de pendientes, el segundo pasa a ser el primero, sube el contador y entra en «Cumplidos hoy (1)»', () => {
    render(<Harness initial={stateWith()} />);
    expect(pendingNames()).toEqual(NAMES);
    fireEvent.click(checkbox(CAMA));
    expect(pendingNames()).toEqual([PERRO, DUCHA, LIMPIEZA, PROYECTOS]);
    expect(counter(1, 5).textContent).toBe('1/5');
    const done = sectionButton('Cumplidos hoy', 1);
    expect(done.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(done);
    expect(within(rowOf('chore-base-1')).getByText(CAMA)).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: CAMA })).toBeNull();
  });

  it('C5: marcar el primero como no cumplido lo saca de pendientes, no sube el contador y aparece en «No cumplidos (1)» con los cuatro motivos, sin diálogo ni confirm', () => {
    const confirm = vi.spyOn(window, 'confirm');
    render(<Harness initial={stateWith()} />);
    fireEvent.click(skipButton(CAMA));
    expect(pendingNames()).toEqual([PERRO, DUCHA, LIMPIEZA, PROYECTOS]);
    expect(counter(0, 5).textContent).toBe('0/5');
    const skipped = sectionButton('No cumplidos', 1);
    expect(skipped.getAttribute('aria-expanded')).toBe('true');
    const row = rowOf('chore-base-1');
    expect(within(row).getByText(CAMA)).toBeTruthy();
    expect(within(within(row).getByRole('group')).getAllByRole('button').map((button) => button.textContent)).toEqual(['Cansado', 'Agobiado', 'Enfermo', 'Otro']);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(confirm).not.toHaveBeenCalled();
    expect(screen.getByTestId('chores-card').textContent).not.toMatch(/incumpl|fallo|perdiste/i);
    confirm.mockRestore();
  });

  it('un quehacer queda guardado como cumplido o como no cumplido, nunca como los dos', () => {
    let latest: AppState | undefined;
    render(<Harness initial={stateWith()} onState={(state) => (latest = state)} />);
    fireEvent.click(checkbox(CAMA));
    fireEvent.click(skipButton(PERRO));
    expect(todayRecord(latest)?.completed.map((entry) => entry.choreId)).toEqual(['chore-base-1']);
    expect(todayRecord(latest)?.skipped?.map((entry) => entry.choreId)).toEqual(['chore-base-2']);
  });

  describe('con un arrastre simulado de punta a punta', () => {
    beforeEach(() => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
        width: 300, height: 72, x: 0, y: 0, top: 0, left: 0, right: 300, bottom: 72, toJSON: () => ({}),
      });
    });
    afterEach(() => vi.restoreAllMocks());

    const swipe = (index: number, from: number, to: number) => {
      const target = within(screen.getAllByTestId('chore-card')[index]).getByTestId('chore-card-surface');
      const base = { pointerId: 1, pointerType: 'touch', button: 0 };
      fireEvent.pointerDown(target, { ...base, clientX: from, clientY: 100 });
      fireEvent.pointerMove(target, { ...base, clientX: (from + to) / 2, clientY: 100 });
      fireEvent.pointerMove(target, { ...base, clientX: to, clientY: 100 });
      fireEvent.pointerUp(target, { ...base, clientX: to, clientY: 100 });
    };

    it('C4: deslizar a la derecha el primero lo cumple y los demás suben', () => {
      render(<Harness initial={stateWith()} />);
      swipe(0, 20, 180); // 160 px > 35 % de 300 px
      expect(pendingNames()).toEqual([PERRO, DUCHA, LIMPIEZA, PROYECTOS]);
      expect(counter(1, 5)).toBeTruthy();
      expect(sectionButton('Cumplidos hoy', 1)).toBeTruthy();
    });

    it('C5: deslizar a la izquierda el primero lo manda a «No cumplidos», que se abre sola, sin diálogo', () => {
      render(<Harness initial={stateWith()} />);
      swipe(0, 250, 90);
      expect(pendingNames()).toEqual([PERRO, DUCHA, LIMPIEZA, PROYECTOS]);
      expect(counter(0, 5)).toBeTruthy();
      expect(sectionButton('No cumplidos', 1).getAttribute('aria-expanded')).toBe('true');
      expect(announcement()).toBe(`${CAMA}: pasó a No cumplidos`);
      expect(document.querySelector('[role="dialog"]')).toBeNull();
    });

    it('un arrastre corto no cambia nada', () => {
      render(<Harness initial={stateWith()} />);
      swipe(0, 20, 60);
      expect(pendingNames()).toEqual(NAMES);
      expect(screen.queryByTestId('chores-resolved')).toBeNull();
    });
  });
});

describe('ChoresCard: motivo del no cumplido en su fila (spec 015, C6)', () => {
  it('C6: elegir un motivo lo guarda y lo muestra; elegirlo de nuevo lo quita', () => {
    let latest: AppState | undefined;
    render(<Harness initial={stateWith()} onState={(state) => (latest = state)} />);
    fireEvent.click(skipButton(CAMA));
    const group = () => within(within(rowOf('chore-base-1')).getByRole('group'));
    expect(group().getByRole('button', { name: 'Cansado' }).getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(group().getByRole('button', { name: 'Cansado' }));
    expect(group().getByRole('button', { name: 'Cansado' }).getAttribute('aria-pressed')).toBe('true');
    expect(within(rowOf('chore-base-1')).getByTestId('chore-skip-reason').textContent).toContain('· cansado');
    expect(todayRecord(latest)?.skipped?.[0]?.reason).toBe('cansado');

    fireEvent.click(group().getByRole('button', { name: 'Enfermo' }));
    expect(group().getByRole('button', { name: 'Cansado' }).getAttribute('aria-pressed')).toBe('false');
    expect(todayRecord(latest)?.skipped?.[0]?.reason).toBe('enfermo');

    fireEvent.click(group().getByRole('button', { name: 'Enfermo' }));
    expect(within(rowOf('chore-base-1')).queryByTestId('chore-skip-reason')).toBeNull();
    expect(todayRecord(latest)?.skipped?.[0]?.reason).toBeUndefined();
    expect(todayRecord(latest)?.skipped?.[0]?.choreId).toBe('chore-base-1'); // sigue no cumplido, solo sin motivo
  });

  it('C6: poner y quitar el motivo no toca la lista de pendientes (mismos nodos, mismo orden)', () => {
    render(<Harness initial={stateWith()} />);
    fireEvent.click(skipButton(CAMA));
    const list = pendingList()!;
    const nodes = Array.from(list.children);
    expect(nodes).toHaveLength(4);
    const group = () => within(within(rowOf('chore-base-1')).getByRole('group'));
    fireEvent.click(group().getByRole('button', { name: 'Agobiado' }));
    expect(pendingList()).toBe(list);
    expect(Array.from(list.children)).toEqual(nodes);
    fireEvent.click(group().getByRole('button', { name: 'Agobiado' }));
    expect(pendingList()).toBe(list);
    expect(Array.from(list.children)).toEqual(nodes);
    expect(pendingNames()).toEqual([PERRO, DUCHA, LIMPIEZA, PROYECTOS]);
  });

  it('los motivos solo se ofrecen en «No cumplidos», nunca en «Cumplidos hoy» ni sobre las tarjetas pendientes', () => {
    render(<Harness initial={stateWith()} />);
    fireEvent.click(checkbox(CAMA));
    fireEvent.click(sectionButton('Cumplidos hoy', 1));
    expect(screen.queryByRole('button', { name: 'Cansado' })).toBeNull();
    fireEvent.click(skipButton(PERRO));
    screen.getAllByTestId('chore-card').forEach((card) => expect(within(card).queryByRole('group')).toBeNull());
    expect(within(rowOf('chore-base-2')).getByRole('button', { name: 'Cansado' })).toBeTruthy();
  });
});

describe('ChoresCard: secciones plegables (spec 015, C7)', () => {
  it('C7: sin resueltos no hay secciones; con resueltos cada una muestra su cantidad y «Cumplidos hoy» empieza plegada', () => {
    render(<Harness initial={stateWith()} />);
    expect(screen.queryByRole('button', { name: /^(Cumplidos hoy|No cumplidos)/ })).toBeNull();
    fireEvent.click(checkbox(CAMA));
    fireEvent.click(checkbox(PERRO));
    fireEvent.click(skipButton(DUCHA));
    const done = sectionButton('Cumplidos hoy', 2);
    expect(done.getAttribute('aria-expanded')).toBe('false');
    expect(done.getAttribute('aria-controls')).toBeTruthy();
    expect(sectionButton('No cumplidos', 1).getAttribute('aria-controls')).toBeTruthy();
    fireEvent.click(done);
    expect(done.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('list', { name: 'Cumplidos hoy' })).toBeTruthy();
  });

  it('C7: «No cumplidos» se abre sola al marcar un no cumplido, se puede plegar y vuelve a abrirse con el siguiente', () => {
    render(<Harness initial={stateWith()} />);
    fireEvent.click(skipButton(CAMA));
    const skipped = () => sectionButton('No cumplidos', 1);
    expect(skipped().getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(skipped());
    expect(skipped().getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('group')).toBeNull(); // plegada: sus motivos no están en el árbol accesible
    fireEvent.click(skipButton(PERRO));
    expect(sectionButton('No cumplidos', 2).getAttribute('aria-expanded')).toBe('true');
  });

  it('marcar algo como cumplido no abre «Cumplidos hoy» ni «No cumplidos»', () => {
    render(<Harness initial={stateWith({ choreDays: [{ date: TODAY, hard: false, completed: [], skipped: [{ choreId: 'chore-base-1', name: CAMA }] }] })} />);
    expect(sectionButton('No cumplidos', 1).getAttribute('aria-expanded')).toBe('false'); // al cargar, plegada
    fireEvent.click(checkbox(PERRO));
    expect(sectionButton('Cumplidos hoy', 1).getAttribute('aria-expanded')).toBe('false');
    expect(sectionButton('No cumplidos', 1).getAttribute('aria-expanded')).toBe('false');
  });
});

describe('ChoresCard: «Deshacer» vuelve a su sitio (spec 015, C8)', () => {
  it('C8: desde cada sección el quehacer vuelve a pendientes en su posición original, aunque se resolvieran en otro orden', () => {
    let latest: AppState | undefined;
    render(<Harness initial={stateWith()} onState={(state) => (latest = state)} />);
    fireEvent.click(checkbox(DUCHA));
    fireEvent.click(skipButton(CAMA));
    fireEvent.click(checkbox(PROYECTOS));
    expect(pendingNames()).toEqual([PERRO, LIMPIEZA]);

    fireEvent.click(sectionButton('Cumplidos hoy', 2));
    fireEvent.click(undoButton(DUCHA));
    expect(pendingNames()).toEqual([PERRO, DUCHA, LIMPIEZA]);
    expect(counter(1, 5)).toBeTruthy();
    expect(screen.queryByRole('button', { name: `Deshacer: ${DUCHA}` })).toBeNull();

    fireEvent.click(undoButton(CAMA)); // «No cumplidos» sigue abierta
    expect(pendingNames()).toEqual([CAMA, PERRO, DUCHA, LIMPIEZA]);
    expect(screen.queryByRole('button', { name: /^No cumplidos/ })).toBeNull(); // sección vacía: no se pinta
    expect(screen.queryByTestId('chores-skipped-section')).toBeNull();

    // Nunca en dos estados a la vez.
    const record = todayRecord(latest);
    expect(record?.completed.map((entry) => entry.choreId)).toEqual(['chore-base-5']);
    expect(record?.skipped ?? []).toEqual([]);
  });

  it('C8: deshacer un no cumplido con motivo lo devuelve a pendiente sin motivo', () => {
    let latest: AppState | undefined;
    render(<Harness initial={stateWith()} onState={(state) => (latest = state)} />);
    fireEvent.click(skipButton(PERRO));
    fireEvent.click(within(within(rowOf('chore-base-2')).getByRole('group')).getByRole('button', { name: 'Cansado' }));
    fireEvent.click(undoButton(PERRO));
    expect(pendingNames()).toEqual(NAMES);
    expect(todayRecord(latest)?.skipped ?? []).toEqual([]);
    fireEvent.click(skipButton(PERRO));
    expect(within(rowOf('chore-base-2')).queryByTestId('chore-skip-reason')).toBeNull();
  });
});

describe('ChoresCard: anuncio aria-live de cada cambio (spec 015, C10)', () => {
  it('C10: la región es educada, solo para lectores de pantalla, y empieza vacía', () => {
    render(<Harness initial={stateWith()} />);
    const region = screen.getByTestId('chores-announcement');
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(region.className).toContain('sr-only');
    expect(region.textContent).toBe('');
  });

  it('C10: anuncia a dónde pasó el quehacer y cuándo vuelve a pendiente', () => {
    render(<Harness initial={stateWith()} />);
    fireEvent.click(checkbox(CAMA));
    expect(announcement()).toBe(`${CAMA}: pasó a Cumplidos hoy`);
    fireEvent.click(skipButton(PERRO));
    expect(announcement()).toBe(`${PERRO}: pasó a No cumplidos`);
    fireEvent.click(sectionButton('Cumplidos hoy', 1));
    fireEvent.click(undoButton(CAMA));
    expect(announcement()).toBe(`${CAMA}: de nuevo pendiente`);
    fireEvent.click(undoButton(PERRO));
    expect(announcement()).toBe(`${PERRO}: de nuevo pendiente`);
  });

  it('C10: al resolver el último pendiente con el teclado, el foco pasa al encabezado «Pendientes»', () => {
    const only: Chore[] = [{ id: 'solo', name: 'Único', days: [...ALL_DAYS], order: 0 }];
    render(<Harness initial={stateWith({ chores: only })} />);
    const box = checkbox('Único');
    box.focus();
    fireEvent.click(box);
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Pendientes' }));
    expect(announcement()).toBe('Único: pasó a Cumplidos hoy');
  });

  it('C10: al deshacer con el foco en «Deshacer», el foco pasa a la casilla del quehacer que vuelve a pendientes', () => {
    render(<Harness initial={stateWith({ choreDays: [doneDay(2)] })} />);
    fireEvent.click(sectionButton('Cumplidos hoy', 2));
    const undo = undoButton(PERRO);
    undo.focus();
    fireEvent.click(undo);
    expect(document.activeElement).toBe(checkbox(PERRO));
  });

  it('C10: al deshacer con el ratón (el foco no estaba en la fila) no se mueve el foco', () => {
    render(<Harness initial={stateWith({ choreDays: [doneDay(2)] })} />);
    fireEvent.click(sectionButton('Cumplidos hoy', 2));
    (document.activeElement as HTMLElement | null)?.blur();
    fireEvent.click(undoButton(PERRO));
    expect(document.activeElement).not.toBe(checkbox(PERRO));
  });
});

describe('ChoresCard: nada pendiente (spec 015, C11)', () => {
  const FAILURE_WORDS = /fallo|fallaste|incumpl|perdiste|fracas/i;

  it('C11: con todo cumplido al cargar hay un mensaje amable, ninguna lista de pendientes y la sección sigue disponible', () => {
    render(<Harness initial={stateWith({ choreDays: [doneDay(5)] })} />);
    expect(screen.getByTestId('chores-nothing-pending').textContent).toBe('No te queda nada pendiente hoy.');
    expect(pendingList()).toBeNull();
    expect(screen.queryByTestId('chore-card')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Pendientes' })).toBeTruthy();
    expect(sectionButton('Cumplidos hoy', 5)).toBeTruthy();
    expect(screen.getByTestId('chores-card').textContent).not.toMatch(FAILURE_WORDS);
    // El mensaje de ánimo y la barra de meta siguen como estaban.
    expect(screen.getByTestId('chores-message').textContent).toBe('¡Eres lo máximo!');
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100');
  });

  it('C11: si lo último que queda es un no cumplido, el mensaje es amable, sin vocabulario de fallo, y sus motivos están a la mano', () => {
    const choreDays: ChoreDay[] = [
      { date: TODAY, hard: false, completed: seeded.chores.slice(0, 4).map((c) => ({ choreId: c.id, name: c.name })) },
    ];
    render(<Harness initial={stateWith({ choreDays })} />);
    fireEvent.click(skipButton(PROYECTOS));
    expect(screen.getByTestId('chores-nothing-pending')).toBeTruthy();
    expect(pendingList()).toBeNull();
    expect(sectionButton('No cumplidos', 1).getAttribute('aria-expanded')).toBe('true');
    expect(within(rowOf('chore-base-5')).getByRole('group')).toBeTruthy();
    expect(screen.getByTestId('chores-message').textContent).not.toMatch(FAILURE_WORDS);
    expect(screen.getByTestId('chores-card').textContent).not.toMatch(FAILURE_WORDS);
  });

  it('C11: deshacer uno con todo resuelto vuelve a mostrar la lista y quita el mensaje', () => {
    render(<Harness initial={stateWith({ choreDays: [doneDay(5)] })} />);
    fireEvent.click(sectionButton('Cumplidos hoy', 5));
    fireEvent.click(undoButton(DUCHA));
    expect(screen.queryByTestId('chores-nothing-pending')).toBeNull();
    expect(pendingNames()).toEqual([DUCHA]);
  });

  it('con pendientes no se muestra el mensaje de «nada pendiente»', () => {
    render(<Harness initial={stateWith()} />);
    expect(screen.queryByTestId('chores-nothing-pending')).toBeNull();
  });
});

describe('ChoresCard: datos de antes de la spec 014 (C14)', () => {
  it('quehaceres sin icono y días sin no cumplidos se ven como siempre: iconos automáticos, solo «Cumplidos hoy»', () => {
    // `seeded.chores` ya no trae `icon` y `doneDay` no trae `skipped`: son datos de antes de la 014.
    expect(seeded.chores.every((chore) => chore.icon === undefined)).toBe(true);
    render(<Harness initial={stateWith({ choreDays: [doneDay(2)] })} />);
    expect(pendingNames()).toEqual([DUCHA, LIMPIEZA, PROYECTOS]);
    const iconOf = (name: string) =>
      screen.getAllByTestId('chore-card').find((card) => card.textContent?.includes(name))?.querySelector('span[aria-hidden="true"] svg.lucide')?.getAttribute('class') ?? '';
    expect(iconOf(DUCHA)).toContain('lucide-shower-head');
    expect(iconOf(PROYECTOS)).toContain('lucide-bot');
    expect(sectionButton('Cumplidos hoy', 2)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^No cumplidos/ })).toBeNull();
    expect(counter(2, 5)).toBeTruthy();
    expect(screen.getByTestId('chores-message').textContent).toBe('Llevas 2 de 5');
  });

  it('las filas resueltas usan el mismo icono que la tarjeta (el elegido o el automático)', () => {
    const chores: Chore[] = [
      { id: 'a', name: 'Algo muy raro', days: [...ALL_DAYS], order: 0 },
      { id: 'b', name: 'Con icono propio', days: [...ALL_DAYS], order: 1, icon: 'dumbbell' },
    ];
    render(<Harness initial={stateWith({ chores })} />);
    fireEvent.click(checkbox('Algo muy raro'));
    fireEvent.click(checkbox('Con icono propio'));
    fireEvent.click(sectionButton('Cumplidos hoy', 2));
    expect(rowOf('a').querySelector('svg.lucide-clipboard-check')).toBeTruthy();
    expect(rowOf('b').querySelector('svg.lucide-dumbbell')).toBeTruthy();
  });
});
