import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .nvmrc, render.yaml, engines y todos los workflows deben pedir la misma versión de Node.
 * Motivo: el CI corría en Node 20 y vitest 5 (que exige Node >= 22.12) rompía su reporter con
 * «Map.groupBy is not a function». Desde la spec 024 el mínimo es 24.9: Jest no carga NestJS 12 (solo ESM) con menos.
 */
const ROOT = join(__dirname, '..', '..', '..', '..');
const read = (...parts: string[]) => readFileSync(join(ROOT, ...parts), 'utf8');
const major = (v: string) => Number(/(\d+)/.exec(v)?.[1]);

describe('versión de Node unificada', () => {
  const nvmMajor = major(read('.nvmrc'));

  it('.nvmrc pide Node 24', () => {
    expect(nvmMajor).toBe(24);
  });

  it('los workflows toman la versión de .nvmrc', () => {
    const dir = ['.github', 'workflows'];
    const versions = readdirSync(join(ROOT, ...dir)).flatMap((file) => [
      ...read(...dir, file).matchAll(/node-version(?:-file)?:\s*(\S+)/g),
    ]);
    expect(versions.length).toBeGreaterThan(0);
    for (const [, value] of versions) expect(value).toBe('.nvmrc');
  });

  it('Render usa la misma versión que .nvmrc', () => {
    expect(major(/key: NODE_VERSION\s+value: "([^"]+)"/.exec(read('render.yaml'))?.[1] ?? '')).toBe(nvmMajor);
  });

  it('engines de la raíz y de la API exigen Node 24.9 o posterior', () => {
    for (const pkg of [['package.json'], ['apps', 'api', 'package.json']]) {
      expect(JSON.parse(read(...pkg)).engines.node).toBe('>=24.9');
    }
  });
});
