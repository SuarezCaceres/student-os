// Pruebas de scripts/auditoria-prod.mjs (spec 023, C7). Se ejecutan con `npm run test:scripts` (node --test).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { avisosGraves, evaluar, ghsaDe } from './auditoria-prod.mjs';

/** Informe con la misma forma que `npm audit --json` (v2): avisos propios como objetos y heredados como cadenas. */
function informe(...avisos) {
  const vulnerabilities = {};
  for (const { paquete, ghsa, severidad = 'high' } of avisos) {
    vulnerabilities[paquete] = {
      name: paquete,
      severity: severidad,
      via: [{ source: 1, title: `fallo en ${paquete}`, url: `https://github.com/advisories/${ghsa}`, severity: severidad, range: '<9.9.9' }],
    };
  }
  // Un paquete que solo arrastra el aviso de otro: no debe contarse dos veces.
  vulnerabilities.envoltorio = { name: 'envoltorio', severity: 'high', via: Object.keys(vulnerabilities) };
  return { auditReportVersion: 2, vulnerabilities };
}

const HOY = '2026-12-10';
const excepcion = (paquete, ghsa, caduca = '2027-03-31') => ({ paquete, ghsa, motivo: 'prueba', caduca });

describe('auditoria-prod', () => {
  it('extrae el GHSA de la URL del aviso', () => {
    assert.equal(ghsaDe('https://github.com/advisories/GHSA-ggr8-5vv4-36mx'), 'GHSA-GGR8-5VV4-36MX');
    assert.equal(ghsaDe('sin aviso'), null);
  });

  it('cuenta solo los avisos de origen altos o críticos, no los moderados ni los paquetes que los arrastran', () => {
    const avisos = avisosGraves(informe(
      { paquete: 'a', ghsa: 'GHSA-aaaa-aaaa-aaaa' },
      { paquete: 'b', ghsa: 'GHSA-bbbb-bbbb-bbbb', severidad: 'critical' },
      { paquete: 'c', ghsa: 'GHSA-cccc-cccc-cccc', severidad: 'moderate' },
    ));
    assert.deepEqual(avisos.map((a) => a.paquete).sort(), ['a', 'b']);
  });

  it('falla con un aviso alto nuevo, aunque haya otras excepciones', () => {
    const r = evaluar(informe({ paquete: 'nuevo', ghsa: 'GHSA-nnnn-nnnn-nnnn' }), [excepcion('otro', 'GHSA-oooo-oooo-oooo')], HOY);
    assert.equal(r.fallos.length, 1);
    assert.equal(r.fallos[0].paquete, 'nuevo');
  });

  it('pasa cuando el aviso tiene una excepción vigente para ese mismo paquete', () => {
    const r = evaluar(informe({ paquete: 'effect', ghsa: 'GHSA-7589-6fvf-x4pw' }), [excepcion('effect', 'GHSA-7589-6fvf-x4pw')], HOY);
    assert.deepEqual(r.fallos, []);
    assert.equal(r.aplicadas.length, 1);
  });

  it('una excepción no cubre el mismo aviso en otro paquete', () => {
    const r = evaluar(informe({ paquete: 'otro-paquete', ghsa: 'GHSA-7589-6fvf-x4pw' }), [excepcion('effect', 'GHSA-7589-6fvf-x4pw')], HOY);
    assert.equal(r.fallos.length, 1);
  });

  it('falla cuando la excepción caducó y lo indica', () => {
    const r = evaluar(informe({ paquete: 'effect', ghsa: 'GHSA-7589-6fvf-x4pw' }), [excepcion('effect', 'GHSA-7589-6fvf-x4pw', '2026-12-09')], HOY);
    assert.equal(r.fallos.length, 1);
    assert.equal(r.fallos[0].caducada, true);
    assert.equal(r.caducadas.length, 1);
  });

  it('el día de la caducidad la excepción todavía vale', () => {
    const r = evaluar(informe({ paquete: 'effect', ghsa: 'GHSA-7589-6fvf-x4pw' }), [excepcion('effect', 'GHSA-7589-6fvf-x4pw', HOY)], HOY);
    assert.deepEqual(r.fallos, []);
  });

  it('el archivo de excepciones del repo tiene motivo y caducidad válidos en cada entrada', () => {
    const { excepciones } = JSON.parse(readFileSync(new URL('./auditoria-excepciones.json', import.meta.url), 'utf8'));
    assert.ok(Array.isArray(excepciones)); // vacio es lo deseable
    for (const e of excepciones) {
      assert.match(e.ghsa, /^GHSA-[0-9a-z]{4}-[0-9a-z]{4}-[0-9a-z]{4}$/i);
      assert.ok(e.paquete && e.motivo && e.motivo.length > 20, `${e.ghsa}: falta paquete o motivo`);
      assert.match(e.caduca, /^\d{4}-\d{2}-\d{2}$/);
    }
  });
});
