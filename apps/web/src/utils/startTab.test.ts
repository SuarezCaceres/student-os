import { describe, expect, it } from 'vitest';
import { chooseStartTab, type StartTabInput } from './startTab';

const base: StartTabInput = { ready: true, pendingCount: 3, hard: false, navigated: false };

describe('chooseStartTab (spec 015, C12)', () => {
  it('con quehaceres pendientes abre «Quehaceres»', () => {
    expect(chooseStartTab(base)).toBe('chores');
    expect(chooseStartTab({ ...base, pendingCount: 1 })).toBe('chores');
  });

  it('con todo resuelto o sin quehaceres hoy se queda en «Resumen»', () => {
    expect(chooseStartTab({ ...base, pendingCount: 0 })).toBe('stay');
    expect(chooseStartTab({ ...base, pendingCount: -1 })).toBe('stay');
  });

  it('mientras los quehaceres no han cargado espera, aunque haya pendientes (sin conexion no bloquea nada)', () => {
    expect(chooseStartTab({ ...base, ready: false })).toBe('wait');
    expect(chooseStartTab({ ...base, ready: false, pendingCount: 0 })).toBe('wait');
  });

  it('si la persona ya eligio otra pestana no se la cambia', () => {
    expect(chooseStartTab({ ...base, navigated: true })).toBe('stay');
  });

  it('en un dia dificil no se empuja a los quehaceres', () => {
    expect(chooseStartTab({ ...base, hard: true })).toBe('stay');
  });

  it('haber navegado manda sobre cualquier otra condicion, pero no antes de cargar', () => {
    expect(chooseStartTab({ ready: true, pendingCount: 5, hard: false, navigated: true })).toBe('stay');
    expect(chooseStartTab({ ready: false, pendingCount: 5, hard: false, navigated: true })).toBe('wait');
  });
});
