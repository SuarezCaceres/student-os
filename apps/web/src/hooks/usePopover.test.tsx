// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePopover } from './usePopover';

afterEach(() => cleanup());

function Harness({ onOpenChange }: { onOpenChange?: (open: boolean) => void }) {
  const { open, setOpen, triggerRef, panelRef } = usePopover(onOpenChange);
  return (
    <div>
      <button ref={triggerRef} type="button" onClick={() => setOpen(!open)}>
        abrir
      </button>
      {open && (
        <div ref={panelRef}>
          <button type="button">dentro</button>
        </div>
      )}
      <button type="button">fuera</button>
    </div>
  );
}

describe('usePopover (spec 016, C5)', () => {
  it('empieza cerrado y avisa de cada cambio', () => {
    const onOpenChange = vi.fn();
    render(<Harness onOpenChange={onOpenChange} />);
    expect(screen.queryByText('dentro')).toBeNull();
    fireEvent.click(screen.getByText('abrir'));
    expect(screen.getByText('dentro')).toBeTruthy();
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
  });

  it('Escape cierra y devuelve el foco al botón', () => {
    render(<Harness />);
    const trigger = screen.getByText('abrir');
    fireEvent.click(trigger);
    screen.getByText('dentro').focus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByText('dentro')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('pulsar fuera cierra sin robar el foco; pulsar dentro no cierra', () => {
    const onOpenChange = vi.fn();
    render(<Harness onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('abrir'));
    fireEvent.pointerDown(screen.getByText('dentro'));
    expect(screen.getByText('dentro')).toBeTruthy();
    fireEvent.pointerDown(screen.getByText('fuera'));
    expect(screen.queryByText('dentro')).toBeNull();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(document.activeElement).not.toBe(screen.getByText('abrir'));
  });

  it('pulsar el propio botón no lo cierra por «fuera» (lo gestiona su clic)', () => {
    render(<Harness />);
    fireEvent.click(screen.getByText('abrir'));
    fireEvent.pointerDown(screen.getByText('abrir'));
    expect(screen.getByText('dentro')).toBeTruthy();
  });

  it('al desmontarse abierto avisa de que se cerró (la tarjeta vuelve a ser arrastrable)', () => {
    const onOpenChange = vi.fn();
    const { result, unmount } = renderHook(() => usePopover(onOpenChange));
    act(() => result.current.setOpen(true));
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    unmount();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });
});
