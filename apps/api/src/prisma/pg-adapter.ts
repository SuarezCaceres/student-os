import { PrismaPg } from '@prisma/adapter-pg';

type PoolConfig = Exclude<ConstructorParameters<typeof PrismaPg>[0], string | { query: unknown }>;

/** Limites de la conexion. Sin ellos `pg` espera sin fin y cierra las conexiones inactivas a los 10 s. */
export const POOL_LIMITS = {
  max: 10,
  /** Espera maxima para conseguir una conexion: la cola del grupo mas la conexion con el servidor. */
  connectionTimeoutMillis: 10_000,
  /** Tiempo maximo de una consulta; coincide con el de las transacciones de los repositorios. */
  query_timeout: 30_000,
  idleTimeoutMillis: 300_000,
} as const;

/** Parametros que entendia Prisma 6 o que aqui se resuelven a mano: `pg` no debe recibirlos. */
const OWN_PARAMS = [
  'schema',
  'pgbouncer',
  'connection_limit',
  'pool_timeout',
  'connect_timeout',
  'socket_timeout',
  'statement_cache_size',
  'ssl',
  'sslmode',
  'sslaccept',
  'sslcert',
  'sslkey',
  'sslrootcert',
  'sslidentity',
  'sslpassword',
  'uselibpqcompat',
];

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Fuera de la propia maquina la conexion va siempre cifrada y con el certificado validado, aunque la URL no lo pida:
 * Supabase acepta conexiones sin cifrar y `pg` no avisa. Solo se desactiva con `sslmode=disable` explicito.
 */
function sslFor(url: URL, caCert: string | undefined): PoolConfig['ssl'] {
  const mode = url.searchParams.get('sslmode');
  if (mode === 'disable') return false;
  if (LOCAL_HOSTS.has(url.hostname) && !mode && !caCert) return false;
  return { rejectUnauthorized: true, ...(caCert ? { ca: caCert } : {}) };
}

/**
 * Opciones de la sesion. El adaptador da por hecho que Postgres trabaja en UTC: al leer ignora la zona de cada fecha y
 * al escribir no la envia, asi que con otra zona todas saldrian desplazadas. Un pooler puede rechazar estas opciones:
 * alli manda la zona de la base y la vigila `GET /health/ready`.
 */
function sessionOptions(url: URL, schema: string | undefined): string | undefined {
  // El adaptador solo aplica `schema` a las consultas que genera Prisma; el SQL a mano usa el search_path.
  const isPrivate = schema !== undefined && schema !== 'public';
  if (url.searchParams.get('pgbouncer') === 'true' || url.port === '6543') {
    if (isPrivate) throw new Error('Un esquema privado necesita la conexion directa (puerto 5432), no el pooler');
    return undefined;
  }
  return isPrivate ? `-c timezone=UTC -c search_path="${schema}"` : '-c timezone=UTC';
}

export interface PgSettings {
  pool: PoolConfig;
  /** Esquema de Postgres distinto de `public` (pruebas y desarrollo). */
  schema: string | undefined;
}

/** Traduce la URL de conexion de Prisma a la configuracion de `pg`. */
export function pgSettings(databaseUrl: string, caCert?: string): PgSettings {
  const url = new URL(databaseUrl);
  const schema = url.searchParams.get('schema') || undefined;
  if (schema && !/^[a-z_][a-z0-9_]*$/i.test(schema)) throw new Error('El parametro schema de DATABASE_URL no es valido');
  const limit = Number(url.searchParams.get('connection_limit'));
  const ssl = sslFor(url, caCert);
  const options = sessionOptions(url, schema);
  for (const param of OWN_PARAMS) url.searchParams.delete(param);

  return {
    schema,
    pool: {
      ...POOL_LIMITS,
      ...(Number.isInteger(limit) && limit > 0 ? { max: limit } : {}),
      connectionString: url.toString(),
      keepAlive: true,
      ssl,
      ...(options ? { options } : {}),
    },
  };
}

export function createPgAdapter(databaseUrl: string, caCert?: string): PrismaPg {
  const { pool, schema } = pgSettings(databaseUrl, caCert);
  return new PrismaPg(pool, { schema });
}
