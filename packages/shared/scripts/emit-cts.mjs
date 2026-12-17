// Copia los dist/*.d.ts de cada entrada a .d.cts para la condicion `require` de `exports`.
import { copyFileSync } from 'node:fs';
for (const entry of ['index', 'googleScopes']) {
  copyFileSync(new URL(`../dist/${entry}.d.ts`, import.meta.url), new URL(`../dist/${entry}.d.cts`, import.meta.url));
}
