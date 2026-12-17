// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentType } from 'react';
import { ModalShell } from '../components/common/ModalShell';
import { lazyDialog, lazyView } from './lazyComponent';
import { reloadPage } from './reloadPage';

vi.mock('./reloadPage', () => ({ reloadPage: vi.fn() }));

interface BoardProps {
  title: string;
}
const Board = ({ title }: BoardProps) => <h2>{title}</h2>;

interface WindowProps {
  isOpen: boolean;
  onClose: () => void;
}
const Window = ({ isOpen, onClose }: WindowProps) => (
  <ModalShell isOpen={isOpen} onClose={onClose} title="Agregar">
    <input aria-label="Título" />
  </ModalShell>
);

/** Descarga que la prueba resuelve o rechaza cuando quiere. */
function deferredImporter<P>() {
  const pending: Array<{ resolve: (c: ComponentType<P>) => void; reject: (e: Error) => void }> = [];
  const importer = vi.fn(() => new Promise<ComponentType<P>>((resolve, reject) => pending.push({ resolve, reject })));
  return { importer, last: () => pending[pending.length - 1] };
}

const setOnline = (online: boolean) => vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);

beforeEach(() => {
  vi.mocked(reloadPage).mockReset();
});
afterEach(() => cleanup());

describe('lazyView', () => {
  it('muestra un estado de carga accesible y luego la pestaña con sus props', async () => {
    const { importer, last } = deferredImporter<BoardProps>();
    const LazyBoard = lazyView('Kanban', importer);
    render(<LazyBoard title="Mi tablero" />);
    expect(screen.getByRole('status').textContent).toContain('Cargando Kanban…');
    await act(async () => last().resolve(Board));
    expect(screen.getByRole('heading', { name: 'Mi tablero' })).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('si ya se precargó, se pinta en el primer render sin pasar por la carga', async () => {
    const LazyBoard = lazyView('Kanban', async () => Board);
    await LazyBoard.preload();
    render(<LazyBoard title="Mi tablero" />);
    expect(screen.getByRole('heading', { name: 'Mi tablero' })).toBeTruthy();
  });

  it('si la descarga falla lo explica, y «Reintentar» la recupera sin recargar', async () => {
    const { importer, last } = deferredImporter<BoardProps>();
    const LazyBoard = lazyView('Kanban', importer);
    render(<LazyBoard title="Mi tablero" />);
    await act(async () => last().reject(new Error('sin red')));
    expect(screen.getByRole('alert').textContent).toContain('No se pudo abrir Kanban');

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(screen.getByRole('status')).toBeTruthy();
    await act(async () => last().resolve(Board));
    expect(screen.getByRole('heading', { name: 'Mi tablero' })).toBeTruthy();
    expect(reloadPage).not.toHaveBeenCalled();
  });

  it('si el reintento falla con red, recarga la página (versión nueva publicada)', async () => {
    setOnline(true);
    const LazyBoard = lazyView<BoardProps>('Kanban', () => Promise.reject(new Error('404')));
    render(<LazyBoard title="Mi tablero" />);
    const retry = await screen.findByRole('button', { name: 'Reintentar' });
    expect(reloadPage).not.toHaveBeenCalled();
    fireEvent.click(retry);
    await waitFor(() => expect(reloadPage).toHaveBeenCalledTimes(1));
  });

  it('si el reintento falla sin red, no recarga: la app abierta sigue funcionando', async () => {
    setOnline(false);
    const LazyBoard = lazyView<BoardProps>('Kanban', () => Promise.reject(new Error('sin red')));
    render(<LazyBoard title="Mi tablero" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(reloadPage).not.toHaveBeenCalled();
  });
});

describe('lazyDialog', () => {
  it('cerrada no pinta ni descarga nada', () => {
    const { importer } = deferredImporter<WindowProps>();
    const LazyWindow = lazyDialog('Agregar rápido', importer);
    const { container } = render(<LazyWindow isOpen={false} onClose={() => undefined} />);
    expect(container.innerHTML).toBe('');
    expect(importer).not.toHaveBeenCalled();
  });

  it('abierta sin precargar avisa sin robar el foco, y al cerrar el foco vuelve a quien la abrió', async () => {
    const { importer, last } = deferredImporter<WindowProps>();
    const LazyWindow = lazyDialog('Agregar rápido', importer);
    const view = (isOpen: boolean) => (
      <>
        <button type="button">Abrir</button>
        <LazyWindow isOpen={isOpen} onClose={() => undefined} />
      </>
    );
    const { rerender } = render(view(false));
    const opener = screen.getByRole('button', { name: 'Abrir' });
    opener.focus();
    rerender(view(true));
    expect(screen.getByRole('status').textContent).toBe('Abriendo «Agregar rápido»…');
    expect(document.activeElement).toBe(opener);

    await act(async () => last().resolve(Window));
    expect(screen.getByRole('dialog', { name: 'Agregar' })).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Título')));

    rerender(view(false));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('si la descarga falla se puede cerrar, y al volver a abrirla lo intenta de nuevo', async () => {
    const { importer, last } = deferredImporter<WindowProps>();
    const LazyWindow = lazyDialog('Agregar rápido', importer);
    const onClose = vi.fn();
    const { rerender } = render(<LazyWindow isOpen onClose={onClose} />);
    await act(async () => last().reject(new Error('sin red')));
    expect(screen.getByRole('dialog', { name: 'No se pudo abrir «Agregar rápido»' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar ventana' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    rerender(<LazyWindow isOpen={false} onClose={onClose} />);
    rerender(<LazyWindow isOpen onClose={onClose} />);
    expect(importer).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('status')).toBeTruthy();
  });
});
