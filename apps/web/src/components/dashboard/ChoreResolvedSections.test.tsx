// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Chore, ChoreHardReason } from '../../types';
import type { ChoreDayItem } from '../../utils/chores';
import { ChoreResolvedSections } from './ChoreResolvedSections';
import type { ChoreResolvedSectionsProps } from './choreListTypes';

afterEach(cleanup);

const chore = (id: string, name: string, extra: Partial<Chore> = {}): Chore => ({ id, name, days: [], order: 0, ...extra });
const doneItem = (id: string, name: string): ChoreDayItem => ({ chore: chore(id, name), done: true, state: 'done' });
const skippedItem = (id: string, name: string, skipReason?: ChoreHardReason): ChoreDayItem => ({
  chore: chore(id, name),
  done: false,
  state: 'skipped',
  ...(skipReason ? { skipReason } : {}),
});

const DONE = [doneItem('a', 'Tender la cama'), doneItem('b', 'Ducharme')];
const SKIPPED = [skippedItem('c', 'Pasear al perro', 'cansado'), skippedItem('d', 'Barrer')];

function setup(props: Partial<ChoreResolvedSectionsProps> = {}) {
  const handlers = { onSkippedOpenChange: vi.fn(), onUndo: vi.fn(), onReason: vi.fn() };
  const view = render(<ChoreResolvedSections done={DONE} skipped={SKIPPED} skippedOpen={false} {...handlers} {...props} />);
  return { ...handlers, ...view };
}

/** Con la apertura de «No cumplidos» controlada de verdad, como hace la vista. */
function Controlled({ initialOpen = false, ...rest }: Partial<ChoreResolvedSectionsProps> & { initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  return <ChoreResolvedSections done={DONE} skipped={SKIPPED} onUndo={vi.fn()} onReason={vi.fn()} {...rest} skippedOpen={open} onSkippedOpenChange={setOpen} />;
}

const header = (name: string) => screen.getByRole('button', { name });

describe('ChoreResolvedSections: encabezados y cantidades (C7)', () => {
  it('muestra «Cumplidos hoy (N)» y «No cumplidos (N)» como botones con aria-expanded y aria-controls', () => {
    setup();
    const done = header('Cumplidos hoy (2)');
    const skipped = header('No cumplidos (2)');
    for (const button of [done, skipped]) {
      expect(button.getAttribute('aria-expanded')).toBe('false');
      const panel = document.getElementById(button.getAttribute('aria-controls') ?? '');
      expect(panel).toBeTruthy();
    }
  });

  it('una sección con 0 elementos no se pinta', () => {
    const { unmount } = setup({ skipped: [] });
    expect(screen.getByRole('button', { name: 'Cumplidos hoy (2)' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /No cumplidos/ })).toBeNull();
    unmount();
    setup({ done: [] });
    expect(screen.queryByRole('button', { name: /Cumplidos hoy/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'No cumplidos (2)' })).toBeTruthy();
  });

  it('sin nada resuelto no pinta nada', () => {
    const { container } = setup({ done: [], skipped: [] });
    expect(container.textContent).toBe('');
  });

  it('«Cumplidos hoy» empieza plegada, con sus filas fuera del árbol accesible, y se abre y se pliega sola', () => {
    setup();
    expect(screen.queryByRole('button', { name: 'Deshacer: Tender la cama' })).toBeNull();
    fireEvent.click(header('Cumplidos hoy (2)'));
    expect(header('Cumplidos hoy (2)').getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('button', { name: 'Deshacer: Tender la cama' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Deshacer: Ducharme' })).toBeTruthy();
    fireEvent.click(header('Cumplidos hoy (2)'));
    expect(screen.queryByRole('button', { name: 'Deshacer: Tender la cama' })).toBeNull();
  });

  it('«No cumplidos» es controlada por la vista: pide abrirse y se pinta según `skippedOpen`', () => {
    const { onSkippedOpenChange, rerender } = setup();
    fireEvent.click(header('No cumplidos (2)'));
    expect(onSkippedOpenChange).toHaveBeenCalledWith(true);
    expect(header('No cumplidos (2)').getAttribute('aria-expanded')).toBe('false'); // no cambia sola
    rerender(<ChoreResolvedSections done={DONE} skipped={SKIPPED} skippedOpen onSkippedOpenChange={onSkippedOpenChange} onUndo={vi.fn()} onReason={vi.fn()} />);
    expect(header('No cumplidos (2)').getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(header('No cumplidos (2)'));
    expect(onSkippedOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('con apertura controlada de verdad, se abre y se pliega al pulsar el encabezado', () => {
    render(<Controlled />);
    expect(screen.queryByRole('group')).toBeNull();
    fireEvent.click(header('No cumplidos (2)'));
    expect(screen.getAllByRole('group')).toHaveLength(2);
    fireEvent.click(header('No cumplidos (2)'));
    expect(screen.queryByRole('group')).toBeNull();
  });
});

describe('ChoreResolvedSections: filas y «Deshacer» (C8)', () => {
  it('cada fila lleva icono, nombre con título y un botón «Deshacer» de al menos 44 px que avisa con su item', () => {
    const { onUndo } = setup({ skippedOpen: true });
    fireEvent.click(header('Cumplidos hoy (2)'));
    const row = screen.getAllByTestId('chore-resolved-row').find((element) => element.getAttribute('data-chore-id') === 'a')!;
    expect(row.querySelector('svg.lucide')).toBeTruthy();
    const name = within(row).getByText('Tender la cama');
    expect(name.getAttribute('title')).toBe('Tender la cama');
    expect(name.className).toContain('line-clamp-2');
    const undo = within(row).getByRole('button', { name: 'Deshacer: Tender la cama' });
    expect(undo.className).toMatch(/min-h-\[44px\]/);
    expect(undo.className).toMatch(/min-w-\[44px\]/);
    expect(within(undo).getByText('Deshacer').className).toContain('hidden sm:inline');
    fireEvent.click(undo);
    expect(onUndo).toHaveBeenCalledWith(DONE[0]);
  });

  it('«Deshacer» de «No cumplidos» avisa con el item no cumplido', () => {
    const { onUndo } = setup({ skippedOpen: true });
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer: Barrer' }));
    expect(onUndo).toHaveBeenCalledWith(SKIPPED[1]);
  });

  it('un nombre largo se conserva completo en el título', () => {
    const long = 'Avanzar en mis proyectos personales de inteligencia artificial';
    setup({ done: [doneItem('z', long)], skipped: [], });
    fireEvent.click(header('Cumplidos hoy (1)'));
    expect(screen.getByText(long).getAttribute('title')).toBe(long);
  });
});

describe('ChoreResolvedSections: motivo del no cumplido (C5, C6)', () => {
  it('cada fila de «No cumplidos» trae su pregunta y los cuatro motivos, y nunca un diálogo', () => {
    setup({ skippedOpen: true });
    const rows = screen.getAllByTestId('chore-resolved-row').filter((row) => row.getAttribute('data-state') === 'skipped');
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(within(row).getByText('¿Quieres contar por qué? Es opcional.')).toBeTruthy();
      const group = within(row).getByRole('group');
      expect(within(group).getAllByRole('button').map((button) => button.textContent)).toEqual(['Cansado', 'Agobiado', 'Enfermo', 'Otro']);
      within(group)
        .getAllByRole('button')
        .forEach((button) => expect(button.className).toMatch(/min-h-\[44px\]/));
    }
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('las filas de «Cumplidos hoy» no ofrecen motivos', () => {
    setup({ skippedOpen: true });
    fireEvent.click(header('Cumplidos hoy (2)'));
    const rows = screen.getAllByTestId('chore-resolved-row').filter((row) => row.getAttribute('data-state') === 'done');
    for (const row of rows) expect(within(row).queryByRole('group')).toBeNull();
  });

  it('muestra el motivo vigente junto al nombre y lo marca como pulsado', () => {
    setup({ skippedOpen: true });
    const rows = screen.getAllByTestId('chore-resolved-row');
    const dog = rows.find((row) => row.getAttribute('data-chore-id') === 'c')!;
    expect(within(dog).getByTestId('chore-skip-reason').textContent).toContain('· cansado');
    expect(within(dog).getByRole('button', { name: 'Cansado' }).getAttribute('aria-pressed')).toBe('true');
    expect(within(dog).getByRole('button', { name: 'Otro' }).getAttribute('aria-pressed')).toBe('false');
    const sweep = rows.find((row) => row.getAttribute('data-chore-id') === 'd')!;
    expect(within(sweep).queryByTestId('chore-skip-reason')).toBeNull();
  });

  it('elegir un motivo lo pide con su item; elegir el activo lo quita (undefined)', () => {
    const { onReason } = setup({ skippedOpen: true });
    const rows = screen.getAllByTestId('chore-resolved-row');
    const dog = rows.find((row) => row.getAttribute('data-chore-id') === 'c')!;
    const sweep = rows.find((row) => row.getAttribute('data-chore-id') === 'd')!;
    fireEvent.click(within(sweep).getByRole('button', { name: 'Enfermo' }));
    expect(onReason).toHaveBeenLastCalledWith(SKIPPED[1], 'enfermo');
    fireEvent.click(within(dog).getByRole('button', { name: 'Cansado' }));
    expect(onReason).toHaveBeenLastCalledWith(SKIPPED[0], undefined);
    fireEvent.click(within(dog).getByRole('button', { name: 'Agobiado' }));
    expect(onReason).toHaveBeenLastCalledWith(SKIPPED[0], 'agobiado');
  });
});
