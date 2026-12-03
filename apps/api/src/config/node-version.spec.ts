import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * El CI, .nvmrc y engines deben coincidir con lo que exigen las herramientas.
 * Motivo: el CI corría en Node 20 y vitest 5 (que exige Node >= 22.12) rompía su reporter con
 * «Map.groupBy is not a function». El código del repo no usa Map.groupBy: lo usa vitest por dentro.
 */
const ROOT = join(__dirname, '..', '..', '..', '..');
const read = (...parts: string[]) => readFileSync(join(ROOT, ...parts), 'utf8');
const major = (v: string) => Number(/(\d+)/.exec(v)?.[1]);

describe('versión de Node unificada', () => {
  const nvmMajor = major(read('.nvmrc'));

  it('.nvmrc es al menos Node 22 (vitest 5 lo exige)', () => {
    expect(nvmMajor).toBeGreaterThanOrEqual(22);
  });

  it('el CI toma la versión de .nvmrc y no fija una antigua', () => {
    const ci = read('.github', 'workflows', 'ci.yml');
    const versions = [...ci.matchAll(/node-version(-file)?:\s*(\S+)/g)];
    expect(versions.length).toBeGreaterThan(0);
    for (const [, isFile, value] of versions) {
      if (isFile) expect(value).toBe('.nvmrc');
      else expect(major(value)).toBe(nvmMajor);
    }
  });

  it('engines de la raíz y de la API exigen al menos Node 22', () => {
    for (const pkg of [['package.json'], ['apps', 'api', 'package.json']]) {
      const engines = JSON.parse(read(...pkg)).engines.node as string;
      expect(major(engines)).toBeGreaterThanOrEqual(22);
    }
  });
});
