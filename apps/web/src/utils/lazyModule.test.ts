import { describe, expect, it, vi } from 'vitest';
import { createLazyModule } from './lazyModule';

describe('createLazyModule', () => {
  it('no descarga nada hasta que se pide', () => {
    const importer = vi.fn(async () => 'kanban');
    const module = createLazyModule(importer);
    expect(importer).not.toHaveBeenCalled();
    expect(module.get()).toBeUndefined();
  });

  it('descarga una sola vez aunque se pida a la vez y después', async () => {
    const importer = vi.fn(async () => 'kanban');
    const module = createLazyModule(importer);
    await Promise.all([module.load(), module.load()]);
    await module.load();
    expect(importer).toHaveBeenCalledTimes(1);
    expect(module.get()).toBe('kanban');
  });

  it('un fallo no se recuerda: el siguiente intento vuelve a descargar', async () => {
    const importer = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error('sin red')).mockResolvedValueOnce('kanban');
    const module = createLazyModule(importer);
    await expect(module.load()).rejects.toThrow('sin red');
    expect(module.get()).toBeUndefined();
    await expect(module.load()).resolves.toBe('kanban');
  });

  it('avisa a quien escucha cuando ya se puede leer, y no a quien dejó de escuchar', async () => {
    const module = createLazyModule(async () => 'kanban');
    const seen: Array<string | undefined> = [];
    const gone = vi.fn();
    module.subscribe(() => seen.push(module.get()));
    module.subscribe(gone)();
    await module.load();
    expect(seen).toEqual(['kanban']);
    expect(gone).not.toHaveBeenCalled();
  });
});
