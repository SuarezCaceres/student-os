// Auditoría de dependencias de producción (spec 023, C7).
//
// Uso:  node scripts/auditoria-prod.mjs
//
// Ejecuta `npm audit --omit=dev --json` y falla (código 1) si hay algún aviso de severidad ALTA o CRÍTICA que no esté
// en `scripts/auditoria-excepciones.json`, o si alguna excepción ya caducó. Las excepciones son por aviso (GHSA) y
// paquete, llevan motivo y fecha de caducidad: no rebajan el umbral, solo aplazan avisos conocidos y justificados.
// Sale con 2 si `npm audit` no devuelve un informe legible.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const SEVERIDADES_QUE_FALLAN = new Set(['high', 'critical']);

/** Identificador GHSA a partir de la URL del aviso (`https://github.com/advisories/GHSA-xxxx-xxxx-xxxx`). */
export function ghsaDe(url) {
  const m = /GHSA-[0-9a-z]{4}-[0-9a-z]{4}-[0-9a-z]{4}/i.exec(url ?? '');
  return m ? m[0].toUpperCase() : null;
}

/**
 * Avisos de origen (no los paquetes que solo los arrastran) con severidad alta o crítica.
 * En el informe v2 de npm, `via` trae objetos para los avisos propios del paquete y cadenas para los heredados.
 */
export function avisosGraves(informe) {
  const avisos = new Map();
  for (const [paquete, vuln] of Object.entries(informe?.vulnerabilities ?? {})) {
    for (const via of vuln.via ?? []) {
      if (typeof via !== 'object' || !SEVERIDADES_QUE_FALLAN.has(via.severity)) continue;
      const ghsa = ghsaDe(via.url) ?? `npm-${via.source}`;
      avisos.set(`${paquete}|${ghsa}`, { paquete, ghsa, severidad: via.severity, titulo: via.title, url: via.url, rango: via.range });
    }
  }
  return [...avisos.values()];
}

/**
 * Compara los avisos graves con las excepciones. `hoy` es una fecha ISO (AAAA-MM-DD).
 * Devuelve los avisos sin excepción vigente, las excepciones aplicadas y las caducadas.
 */
export function evaluar(informe, excepciones, hoy) {
  const vigentes = [];
  const caducadas = [];
  for (const e of excepciones) (e.caduca >= hoy ? vigentes : caducadas).push(e);
  const cubre = (lista, a) => lista.some((e) => e.ghsa.toUpperCase() === a.ghsa && e.paquete === a.paquete);

  const fallos = [];
  const aplicadas = [];
  for (const aviso of avisosGraves(informe)) {
    if (cubre(vigentes, aviso)) aplicadas.push(aviso);
    else fallos.push({ ...aviso, caducada: cubre(caducadas, aviso) });
  }
  return { fallos, aplicadas, caducadas };
}

function ejecutarNpmAudit() {
  try {
    return execFileSync('npm', ['audit', '--omit=dev', '--json'], { cwd: RAIZ, encoding: 'utf8', shell: process.platform === 'win32', maxBuffer: 32 * 1024 * 1024 });
  } catch (error) {
    // npm audit sale con 1 cuando encuentra vulnerabilidades: el informe sigue en stdout.
    if (typeof error.stdout === 'string' && error.stdout.trim().startsWith('{')) return error.stdout;
    throw error;
  }
}

export function principal({ log = console.log, hoy = new Date().toISOString().slice(0, 10) } = {}) {
  let informe;
  try {
    informe = JSON.parse(ejecutarNpmAudit());
  } catch (error) {
    log(`✘ npm audit no devolvió un informe legible: ${error.message}`);
    return 2;
  }
  const excepciones = JSON.parse(readFileSync(join(RAIZ, 'scripts', 'auditoria-excepciones.json'), 'utf8')).excepciones;
  const { fallos, aplicadas, caducadas } = evaluar(informe, excepciones, hoy);

  for (const a of aplicadas) log(`• Excepción vigente: ${a.paquete} ${a.ghsa} (${a.severidad})`);
  for (const e of caducadas) log(`⚠ Excepción caducada el ${e.caduca}: ${e.paquete} ${e.ghsa} — ${e.motivo}`);
  if (fallos.length === 0) {
    log(`✔ Sin avisos altos ni críticos en dependencias de producción (${aplicadas.length} con excepción vigente).`);
    return 0;
  }
  log(`✘ ${fallos.length} aviso(s) alto(s) o crítico(s) en dependencias de producción:`);
  for (const f of fallos) {
    log(`  - [${f.severidad}] ${f.paquete} ${f.rango ?? ''} · ${f.titulo} · ${f.url}${f.caducada ? ' (su excepción caducó)' : ''}`);
  }
  log('Actualiza la dependencia. Si no se puede todavía, añade una excepción justificada y con caducidad en scripts/auditoria-excepciones.json.');
  return 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = principal();
}
