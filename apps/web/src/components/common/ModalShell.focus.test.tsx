// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ModalShell } from './ModalShell';

const view = (isOpen: boolean, onClose: () => void = () => undefined) => (
  <>
    <button type="button">Abrir</button>
    <ModalShell isOpen={isOpen} onClose={onClose} title="Agregar">
      <input aria-label="Título" autoFocus />
      <input aria-label="Nota" />
    </ModalShell>
  </>
);

describe('ModalShell: foco', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('al cerrar devuelve el foco a quien la abrió, aunque un campo lleve autoFocus', () => {
    const { rerender } = render(view(false));
    const opener = screen.getByRole('button', { name: 'Abrir' });
    opener.focus();
    rerender(view(true));
    act(() => void vi.runAllTimers());
    expect(document.activeElement).toBe(screen.getByLabelText('Título'));
    rerender(view(false));
    expect(document.activeElement).toBe(opener);
  });

  it('si el padre se vuelve a pintar con la ventana abierta, el foco se queda donde estaba', () => {
    const { rerender } = render(view(true));
    act(() => void vi.runAllTimers());
    const note = screen.getByLabelText('Nota');
    note.focus();
    rerender(view(true, () => undefined));
    act(() => void vi.runAllTimers());
    expect(document.activeElement).toBe(note);
  });

  it('Escape usa siempre el último onClose', () => {
    const first = vi.fn();
    const last = vi.fn();
    const { rerender } = render(view(true, first));
    rerender(view(true, last));
    act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(first).not.toHaveBeenCalled();
    expect(last).toHaveBeenCalledTimes(1);
  });
});
