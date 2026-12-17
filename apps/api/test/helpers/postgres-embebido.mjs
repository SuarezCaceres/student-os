// Arranque del Postgres embebido de las pruebas: lo comparten los `*-pg-server.mjs` y el arnes E2E (stack.mjs).
//
// `embedded-postgres` da el servidor por listo al leer «ready to accept connections» en su log y despues se conecta a
// `localhost`. Por defecto Postgres escucha en ::1 y en 127.0.0.1, y arranca aunque solo consiga UNA de las dos. Si el
// puerto IPv4 estaba ocupado (p. ej. por una conexion saliente: en Windows los puertos 49152-65535 se reparten al
// azar), se anunciaba «listo» por ::1 y las pruebas, que usan 127.0.0.1, fallaban con P1001. Por eso aqui:
//   - Postgres escucha SOLO en 127.0.0.1: si no lo consigue, no arranca;
//   - «listo» significa que una conexion real a 127.0.0.1 ha respondido desde la base de las pruebas.
// Sin reintentos: despues del «ready» de Postgres, una conexion rechazada es un fallo real.
//
// Recibe la clase EmbeddedPostgres como parametro (no la importa) para poder probarse sin dependencias instaladas
// (scripts/postgres-embebido.test.mjs).

export const PG_HOST = '127.0.0.1';
const LIMITE_MS = 60_000;

/** Explica por que no arranco Postgres a partir de su log (siempre en ingles: initdb usa lc-messages=C). */
export function explicarFalloArranque(log, port) {
  const detalle = `Log de Postgres:\n${log.trim() || '(vacio)'}`;
  const bind = /could not bind .*/.exec(log)?.[0];
  if (bind && /permission denied/i.test(bind)) {
    return (
      `el sistema no permite abrir el puerto ${port} en ${PG_HOST}. En Windows suele ser un rango reservado, que cambia ` +
      'al reiniciar: miralo con `netsh interface ipv4 show excludedportrange protocol=tcp` y elige un E2E_PORT_OFFSET ' +
      `que lo evite. ${detalle}`
    );
  }
  if (bind) {
    return (
      `el puerto ${port} de ${PG_HOST} esta ocupado por otro proceso o por una conexion saliente del equipo. Cierra el ` +
      `proceso que lo usa o cambia E2E_PORT_OFFSET. ${detalle}`
    );
  }
  return `Postgres termino o no respondio al arrancar en el puerto ${port}. ${detalle}`;
}

async function conLimite(promesa, ms, mensaje) {
  let temporizador;
  const limite = new Promise((_, reject) => {
    temporizador = setTimeout(() => reject(new Error(mensaje)), ms);
  });
  try {
    return await Promise.race([promesa, limite]);
  } finally {
    clearTimeout(temporizador);
  }
}

/**
 * Prepara un Postgres embebido desechable. `arrancar(base)` crea la base y solo termina cuando acepta conexiones en
 * 127.0.0.1; si no puede, lanza un error que dice por que. `detener()` no hace nada si el servidor ya no vive.
 */
export function crearPostgres(EmbeddedPostgres, { databaseDir, password, port, limiteMs = LIMITE_MS }) {
  let log = '';
  const pg = new EmbeddedPostgres({
    databaseDir,
    user: 'postgres',
    password,
    port,
    persistent: false,
    // Como Supabase: UTF8. Sin esto, en Windows initdb hereda WIN1252 y rechaza emojis y otros caracteres.
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    postgresFlags: ['-c', `listen_addresses=${PG_HOST}`],
    onLog: (mensaje) => {
      log += mensaje;
    },
    onError: () => {},
  });

  const consultar = async (database, sql) => {
    const client = pg.getPgClient(database, PG_HOST);
    const consulta = (async () => {
      await client.connect();
      await client.query(sql(client));
      await client.end();
    })();
    await conLimite(
      consulta,
      limiteMs,
      `Postgres dijo estar listo, pero ${PG_HOST}:${port} (base "${database}") no respondio en ${limiteMs} ms`,
    );
  };

  return {
    async arrancar(database) {
      await pg.initialise();
      log = ''; // fuera el ruido de initdb: solo interesa el log del servidor
      try {
        await conLimite(pg.start(), limiteMs, 'sin respuesta');
      } catch {
        // embedded-postgres rechaza sin motivo (undefined): el motivo esta en el log.
        throw new Error(explicarFalloArranque(log, port));
      }
      await consultar('postgres', (client) => `CREATE DATABASE ${client.escapeIdentifier(database)}`);
      await consultar(database, () => 'SELECT 1');
    },
    async detener() {
      // `stop()` espera el evento `exit`: si el proceso ya termino, no llegaria nunca.
      const proceso = pg.process;
      if (proceso && proceso.exitCode === null && proceso.signalCode === null) await pg.stop();
    },
  };
}
