import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const { BASE_PORTS } = createRequire(import.meta.url)('../apps/api/test/ports.cjs');

// Rango del que Linux saca los puertos de las conexiones salientes (net.ipv4.ip_local_port_range).
const enRangoEfimero = (p) => p >= 32768 && p <= 60999;

function puertosReservados(workflow) {
  const texto = readFileSync(new URL(`../.github/workflows/${workflow}`, import.meta.url), 'utf8');
  const lista = /^\s*run: sudo sysctl -w net\.ipv4\.ip_local_reserved_ports=([\d,-]+)\s*$/m.exec(texto)?.[1];
  assert.ok(lista, `${workflow} no reserva los puertos de las pruebas`);
  return new Set(
    lista.split(',').flatMap((tramo) => {
      const [desde, hasta = desde] = tramo.split('-').map(Number);
      return Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i);
    }),
  );
}

for (const workflow of ['ci.yml', 'e2e.yml', 'carga.yml']) {
  test(`${workflow} reserva todos los puertos de prueba que Linux podría ocupar`, () => {
    const reservados = puertosReservados(workflow);
    const faltan = Object.values(BASE_PORTS).filter((p) => enRangoEfimero(p) && !reservados.has(p));
    assert.deepEqual(faltan, []);
  });
}
