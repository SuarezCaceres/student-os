// Prueba de carga del sync (spec 023, C5). Se ejecuta con k6 en GitHub (workflow «Carga»), contra la API real
// levantada por el arnés E2E (Postgres embebido + Supabase y Google falsos). NUNCA contra producción: la guardia
// de abajo aborta si API_URL o CONTROL_URL no son de esta máquina.
//
// Tres escalones seguidos de estudiantes simultáneos (10, 25 y 50), cada uno de ESCALON (60 s por defecto). Cada
// estudiante virtual tiene su propia sesión, sus propios datos sembrados y su propia IP (X-Forwarded-For: la API
// confía en el primer proxy, como en Render), así que se respeta el límite real de 120 peticiones/minuto por IP.
// En cada vuelta hace lo que hace la app: un pull incremental con su cursor y un push de 1 a 5 cambios, con una pausa
// de 1 a 3 s entre vueltas.
//
// Uso local (con el arnés levantado):  k6 run -e API_URL=http://localhost:3100 -e CONTROL_URL=http://127.0.0.1:54343 apps/api/test/carga/sync.k6.js

import http from 'k6/http';
import { check, sleep } from 'k6';
import { urlLocalPermitida } from './guardia.mjs';

const API = __ENV.API_URL || 'http://localhost:3100';
const CONTROL = __ENV.CONTROL_URL || 'http://127.0.0.1:54343';
if (!urlLocalPermitida(API) || !urlLocalPermitida(CONTROL)) {
  throw new Error('La prueba de carga solo puede apuntar a esta máquina (localhost), nunca a producción.');
}

const ESCALON = __ENV.ESCALON || '60s';
const PAUSA_ENTRE_ESCALONES = 5; // segundos
const NIVELES = [10, 25, 50];
const USUARIOS = Math.max(...NIVELES);
const TAREAS_SEMBRADAS = 40;
const RUN = Date.now().toString(36);

function segundos(duracion) {
  const m = /^(\d+)(s|m)$/.exec(duracion);
  if (!m) throw new Error(`ESCALON debe ser como 60s o 2m (recibido: ${duracion})`);
  return Number(m[1]) * (m[2] === 'm' ? 60 : 1);
}

// Un escenario por nivel, uno detrás de otro, para medir cada nivel por separado.
// Umbrales ajustados con la primera medición en GitHub (2026-12-11, 50 estudiantes: p95 11 ms, p99 80 ms,
// 0 % de errores): dejan ~15× de margen para la variación entre máquinas y fallan ante una regresión seria.
const scenarios = {};
const thresholds = { checks: ['rate>0.99'] };
let inicio = 0;
for (const n of NIVELES) {
  const nombre = `u${n}`;
  scenarios[nombre] = { executor: 'constant-vus', vus: n, duration: ESCALON, startTime: `${inicio}s`, gracefulStop: '10s' };
  thresholds[`http_req_failed{scenario:${nombre}}`] = ['rate<0.01'];
  thresholds[`http_req_duration{scenario:${nombre}}`] = ['p(95)<250', 'p(99)<500'];
  thresholds[`http_reqs{scenario:${nombre}}`] = ['count>0'];
  for (const fase of ['pull', 'push']) thresholds[`http_req_duration{scenario:${nombre},fase:${fase}}`] = ['p(95)<250'];
  inicio += segundos(ESCALON) + PAUSA_ENTRE_ESCALONES;
}

export const options = {
  scenarios,
  thresholds,
  setupTimeout: '120s',
  summaryTrendStats: ['avg', 'med', 'p(95)', 'p(99)', 'max'],
};

const ipDe = (i) => `10.23.${Math.floor(i / 250)}.${(i % 250) + 1}`;

function tarea(i, n, titulo) {
  const id = `carga-${i}-${n}`;
  return {
    id,
    collection: 'kanban',
    data: { id, title: titulo, status: 'todo', category: 'universidad', priority: 'media', createdAt: '2026-11-01' },
    updatedAt: new Date().toISOString(),
    deletedAt: null,
    rev: 0,
  };
}

/** Crea las sesiones de los 50 estudiantes en el Supabase falso y siembra sus tareas. */
export function setup() {
  const usuarios = [];
  for (let i = 0; i < USUARIOS; i += 1) {
    const s = http.get(`${CONTROL}/session?user=carga-${RUN}-${i}`, { tags: { fase: 'setup' } });
    if (s.status !== 200) throw new Error(`No se pudo crear la sesión ${i}: ${s.status}`);
    const token = s.json('session.access_token');
    const changes = Array.from({ length: TAREAS_SEMBRADAS }, (_, n) => tarea(i, n, `Tarea sembrada ${n}`));
    const p = http.post(`${API}/sync/push`, JSON.stringify({ changes }), {
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'x-forwarded-for': ipDe(i) },
      tags: { fase: 'setup' },
    });
    if (p.status !== 200 && p.status !== 201) throw new Error(`No se pudo sembrar al estudiante ${i}: ${p.status}`);
    usuarios.push(token);
  }
  return { usuarios };
}

let cursor = null; // por estudiante virtual: como la app, cada pull pide solo lo nuevo

export default function (data) {
  const i = (__VU - 1) % USUARIOS;
  const headers = { authorization: `Bearer ${data.usuarios[i]}`, 'x-forwarded-for': ipDe(i) };

  const query = cursor ? `?since=${encodeURIComponent(cursor)}` : '';
  const pull = http.get(`${API}/sync/pull${query}`, { headers, tags: { name: 'GET /sync/pull', fase: 'pull' } });
  const okPull = check(pull, { 'pull 200': (r) => r.status === 200 });
  if (okPull) cursor = pull.json('cursor');

  const cuantos = 1 + Math.floor(Math.random() * 5);
  const changes = Array.from({ length: cuantos }, (_, k) => tarea(i, (__ITER * 5 + k) % TAREAS_SEMBRADAS, `Editada en la vuelta ${__ITER}`));
  const push = http.post(`${API}/sync/push`, JSON.stringify({ changes }), {
    headers: { ...headers, 'content-type': 'application/json' },
    tags: { name: 'POST /sync/push', fase: 'push' },
  });
  check(push, { 'push 2xx': (r) => r.status === 200 || r.status === 201 });

  sleep(1 + Math.random() * 2);
}

const ms = (v) => (v === undefined ? '—' : `${Math.round(v)} ms`);

/** Resumen en Markdown (para el resumen del job y como artefacto) y el JSON completo de k6. */
export function handleSummary(data) {
  const m = data.metrics;
  const filas = NIVELES.map((n) => {
    const d = m[`http_req_duration{scenario:u${n}}`]?.values ?? {};
    const f = m[`http_req_failed{scenario:u${n}}`]?.values ?? {};
    const r = m[`http_reqs{scenario:u${n}}`]?.values ?? {};
    const pull = m[`http_req_duration{scenario:u${n},fase:pull}`]?.values ?? {};
    const push = m[`http_req_duration{scenario:u${n},fase:push}`]?.values ?? {};
    const errores = f.rate === undefined ? '—' : `${(f.rate * 100).toFixed(2)} %`;
    return `| ${n} | ${r.count ?? 0} | ${(r.rate ?? 0).toFixed(1)}/s | ${errores} | ${ms(d.med)} | ${ms(d['p(95)'])} | ${ms(d['p(99)'])} | ${ms(pull['p(95)'])} | ${ms(push['p(95)'])} |`;
  });
  const umbrales = Object.entries(m)
    .flatMap(([nombre, metrica]) => Object.entries(metrica.thresholds ?? {}).map(([regla, t]) => `- ${t.ok ? '✔' : '✘'} \`${nombre}\`: \`${regla}\``))
    .sort();
  const md = [
    `## Prueba de carga del sync (escalones de ${ESCALON})`,
    '',
    '| Estudiantes | Peticiones | Ritmo | Errores | p50 | p95 | p99 | p95 pull | p95 push |',
    '|---|---|---|---|---|---|---|---|---|',
    ...filas,
    '',
    '### Umbrales',
    ...umbrales,
    '',
  ].join('\n');
  return { stdout: `${md}\n`, 'resumen-carga.md': md, 'resumen-carga.json': JSON.stringify(data, null, 2) };
}
