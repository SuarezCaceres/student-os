import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearPostgres, explicarFalloArranque } from '../apps/api/test/helpers/postgres-embebido.mjs';

const OCUPADO = 'LOG:  could not bind IPv4 address "127.0.0.1": Only one usage of each socket address is normally permitted.';
const RESERVADO = 'LOG:  could not bind IPv4 address "127.0.0.1": Permission denied';

/** Doble de embedded-postgres: registra las conexiones y permite simular cómo fallan. */
function falso({ logArranque = '', arranca = true, conectar = async () => {} } = {}) {
  const visto = { opciones: null, conexiones: [], consultas: [], paradas: 0 };
  class EmbeddedPostgres {
    constructor(opciones) {
      visto.opciones = opciones;
    }
    async initialise() {}
    async start() {
      this.process = { exitCode: arranca ? null : 1, signalCode: null };
      visto.opciones.onLog(logArranque);
      if (!arranca) return Promise.reject(undefined); // igual que la librería: rechaza sin motivo
    }
    async stop() {
      visto.paradas++;
    }
    getPgClient(database, host) {
      return {
        connect: () => {
          visto.conexiones.push(`${host}/${database}`);
          return conectar();
        },
        query: async (sql) => visto.consultas.push(sql),
        end: async () => {},
        escapeIdentifier: (id) => `"${id}"`,
      };
    }
  }
  const pg = crearPostgres(EmbeddedPostgres, { databaseDir: 'x', password: 'x', port: 54335, limiteMs: 50 });
  return { pg, visto };
}

test('solo está listo tras conectar a 127.0.0.1 con la base de las pruebas', async () => {
  const { pg, visto } = falso();
  await pg.arrancar('public_test');
  assert.deepEqual(visto.opciones.postgresFlags, ['-c', 'listen_addresses=127.0.0.1']);
  assert.deepEqual(visto.conexiones, ['127.0.0.1/postgres', '127.0.0.1/public_test']);
  assert.deepEqual(visto.consultas, ['CREATE DATABASE "public_test"', 'SELECT 1']);
});

test('si Postgres no arranca, el error dice el motivo y detener() no espera a un proceso muerto', async () => {
  const { pg, visto } = falso({ arranca: false, logArranque: OCUPADO });
  await assert.rejects(pg.arrancar('x'), /puerto 54335 de 127\.0\.0\.1 esta ocupado/);
  assert.deepEqual(visto.conexiones, []);
  await pg.detener();
  assert.equal(visto.paradas, 0);
});

test('una conexión rechazada falla a la primera, sin reintentos', async () => {
  const { pg, visto } = falso({ conectar: async () => { throw new Error('ECONNREFUSED'); } });
  await assert.rejects(pg.arrancar('x'), /ECONNREFUSED/);
  assert.equal(visto.conexiones.length, 1);
  await pg.detener();
  assert.equal(visto.paradas, 1);
});

test('una conexión que no responde agota el límite con un error claro', async () => {
  const { pg } = falso({ conectar: () => new Promise(() => {}) });
  await assert.rejects(pg.arrancar('x'), /127\.0\.0\.1:54335 .* no respondio en 50 ms/);
});

test('un puerto reservado por Windows se explica con el comando para verlo', () => {
  const mensaje = explicarFalloArranque(RESERVADO, 59150);
  assert.match(mensaje, /59150/);
  assert.match(mensaje, /netsh interface ipv4 show excludedportrange protocol=tcp/);
  assert.match(mensaje, /E2E_PORT_OFFSET/);
});

test('un fallo que no es del puerto no culpa al puerto y enseña el log', () => {
  const mensaje = explicarFalloArranque('FATAL:  data directory has wrong ownership', 54335);
  assert.match(mensaje, /wrong ownership/);
  assert.doesNotMatch(mensaje, /netsh|ocupado/);
});
