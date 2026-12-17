import type { INestApplication } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { copyFileSync, chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, connect, type Server, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { HealthService } from '../src/health/health.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { PrismaProfileRepository } from '../src/profile/prisma-profile.repository';
import { ProfileService } from '../src/profile/profile.service';
import { PrismaSyncRepository } from '../src/sync/prisma-sync.repository';
import { SyncService } from '../src/sync/sync.service';
import { at, kanbanRecord, newUserId } from './helpers/sync-fixtures';
import { startSyncPg, type SyncPg } from './helpers/sync-pg';
import { TEST_PORTS } from './ports.cjs';

/**
 * Conexion de Prisma 7 (adaptador `pg`) con lo que hay en produccion y las demas suites no cubren: una base que no
 * contesta, un pooler en modo transaccion y SSL con una autoridad propia (spec 025, C6 a C8).
 */
jest.setTimeout(180_000);

const DATABASE = 'conexion_test';
const PGBOUNCER = process.env.PGBOUNCER_BIN;

function prismaFor(databaseUrl: string, caCert?: string): PrismaService {
  const values: Record<string, string | undefined> = { DATABASE_URL: databaseUrl, DATABASE_CA_CERT: caCert };
  return new PrismaService({ get: (key: string) => values[key] } as unknown as ConfigService<never, true>);
}

describe('una base que acepta la conexion y no contesta (C6)', () => {
  const sockets = new Set<Socket>();
  let silent: Server;
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    silent = createServer((socket) => {
      sockets.add(socket);
      socket.on('error', () => undefined);
    });
    await new Promise<void>((resolve) => silent.listen(0, '127.0.0.1', resolve));
    url = `postgresql://postgres:SUPER-SECRETO@127.0.0.1:${(silent.address() as { port: number }).port}/db`;
    Object.assign(process.env, { DATABASE_URL: url, DIRECT_URL: url, SUPABASE_URL: 'http://127.0.0.1:1', WEB_ORIGINS: 'http://localhost:5173' });
    const { AppModule } = await import('../src/app.module');
    const { configureApp } = await import('../src/app.setup');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    for (const socket of sockets) socket.destroy();
    await app?.close();
    await new Promise((resolve) => silent.close(resolve));
  });

  it('la API arranca, /health responde 200 y /health/ready responde 503 en unos 5 segundos', async () => {
    await request(app.getHttpServer()).get('/health').expect(200);
    const start = Date.now();
    await request(app.getHttpServer()).get('/health/ready').expect(503);
    expect(Date.now() - start).toBeLessThan(7_000);
  });

  it('una consulta falla a los 10 segundos en vez de esperar sin limite', async () => {
    const prisma = prismaFor(url);
    const start = Date.now();
    await expect(prisma.profile.count()).rejects.toThrow();
    expect(Date.now() - start).toBeLessThan(13_000);
    await prisma.$disconnect();
  });
});

describe('contra un Postgres real', () => {
  let pg: SyncPg;
  let directUrl: string;
  let dir: string;

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'student-os-conexion-'));
    // `public`, como en produccion.
    pg = await startSyncPg({ port: TEST_PORTS.conexionPg, database: DATABASE, schema: 'public' });
    directUrl = pg.url.split('?')[0];
  });

  afterAll(async () => {
    await pg?.stop();
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  });

  it('las fechas no se desplazan aunque la base trabaje en otra zona horaria', async () => {
    const admin = prismaFor(directUrl);
    await admin.$executeRawUnsafe(`ALTER DATABASE ${DATABASE} SET timezone = 'America/Lima'`);
    await admin.$disconnect();

    const prisma = prismaFor(directUrl);
    const userId = newUserId();
    const lastSyncAt = new Date('2026-11-13T11:50:00.123Z');
    await prisma.userSyncState.create({ data: { userId, seqCounter: 0n, lastSyncAt } });
    expect((await prisma.userSyncState.findUniqueOrThrow({ where: { userId } })).lastSyncAt).toEqual(lastSyncAt);
    const [{ iso }] = await prisma.$queryRaw<{ iso: string }[]>`
      SELECT to_char("lastSyncAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS.MS') AS iso
      FROM "user_sync_state" WHERE "userId" = ${userId}::uuid`;
    expect(iso).toBe('2026-11-13 11:50:00.123');
    expect(await new HealthService(prisma).isDatabaseReady()).toBe(true);

    await prisma.$executeRawUnsafe(`ALTER DATABASE ${DATABASE} SET timezone = 'UTC'`);
    await prisma.$disconnect();
  });

  it('en el CI hay pgbouncer: la prueba del pooler no se puede saltar sin querer', () => {
    if (process.env.CI) expect(PGBOUNCER).toBeTruthy();
  });

  // En local se salta si no hay pgbouncer (no existe para Windows): define PGBOUNCER_BIN para ejecutarla.
  (PGBOUNCER ? describe : describe.skip)('pooler en modo transaccion (C7)', () => {
    let bouncer: ChildProcess;
    let prisma: PrismaService;

    beforeAll(async () => {
      const target = new URL(directUrl);
      const ini = join(dir, 'pgbouncer.ini');
      writeFileSync(
        ini,
        [
          '[databases]',
          `${DATABASE} = host=127.0.0.1 port=${target.port} dbname=${DATABASE} user=postgres password=${target.password}`,
          '[pgbouncer]',
          'listen_addr = 127.0.0.1',
          `listen_port = ${TEST_PORTS.pgbouncer}`,
          'unix_socket_dir =',
          'auth_type = any',
          'pool_mode = transaction',
          // Menos conexiones reales que peticiones a la vez: cada transaccion cambia de conexion.
          'default_pool_size = 3',
        ].join('\n'),
      );
      bouncer = spawn(PGBOUNCER as string, [ini], { stdio: 'ignore' });
      await waitForPort(TEST_PORTS.pgbouncer);
      const pooled = new URL(directUrl);
      pooled.port = String(TEST_PORTS.pgbouncer);
      prisma = prismaFor(`${pooled.toString()}?pgbouncer=true`);
    });

    afterAll(async () => {
      await prisma?.$disconnect();
      bouncer?.kill();
    });

    it('varios usuarios leen y escriben a la vez sin errores ni registros perdidos', async () => {
      const service = new SyncService(
        new PrismaSyncRepository(prisma),
        new ProfileService(new PrismaProfileRepository(prisma)),
        () => new Date(),
      );
      const users = Array.from({ length: 12 }, () => newUserId());
      await Promise.all(
        users.map(async (user) => {
          for (let round = 0; round < 5; round += 1) {
            const changes = Array.from({ length: 10 }, (_, i) => kanbanRecord(`r${round}-${i}`, at(-1)));
            await Promise.all([service.push(user, { changes }), prisma.syncItem.count({ where: { userId: user } })]);
          }
        }),
      );
      for (const user of users) expect(await prisma.syncItem.count({ where: { userId: user } })).toBe(50);
    });
  });

  describe('SSL con una autoridad propia (C8)', () => {
    let ca: string;
    let otherCa: string;

    beforeAll(async () => {
      createCertificates(dir);
      ca = readFileSync(join(dir, 'ca.crt'), 'utf8');
      otherCa = readFileSync(join(dir, 'otra.crt'), 'utf8');

      // Solo esta base exige SSL; Postgres relee los certificados y pg_hba.conf sin reiniciar.
      const admin = prismaFor(directUrl);
      await admin.$executeRawUnsafe('CREATE DATABASE solo_ssl');
      const [{ data_directory: data }] = await admin.$queryRawUnsafe<{ data_directory: string }[]>('SHOW data_directory');
      for (const file of ['server.crt', 'server.key']) copyFileSync(join(dir, file), join(data, file));
      chmodSync(join(data, 'server.key'), 0o600);
      const hba = join(data, 'pg_hba.conf');
      writeFileSync(hba, `hostnossl solo_ssl all all reject\n${readFileSync(hba, 'utf8')}`);
      await admin.$executeRawUnsafe('ALTER SYSTEM SET ssl = on');
      await admin.$executeRawUnsafe('SELECT pg_reload_conf()');
      await admin.$disconnect();
      directUrl = directUrl.replace(`/${DATABASE}`, '/solo_ssl');
    });

    it('con el certificado configurado la conexion funciona y va cifrada', async () => {
      const prisma = prismaFor(directUrl, ca);
      const rows = await prisma.$queryRaw<{ ssl: boolean }[]>`SELECT ssl FROM pg_stat_ssl WHERE pid = pg_backend_pid()`;
      expect(rows).toEqual([{ ssl: true }]);
      await prisma.$disconnect();
    });

    it.each([
      ['una autoridad distinta', () => otherCa, ''],
      ['las autoridades del sistema', () => undefined, '?sslmode=require'],
    ])('con %s la conexion se rechaza y la URL no aparece en los logs', async (_name, cert, query) => {
      const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
      const prisma = prismaFor(`${directUrl}${query}`, cert());
      const error: unknown = await prisma.$queryRaw`SELECT 1`.then(() => null, (e: unknown) => e);
      expect(error).toBeInstanceOf(Error);
      expect(await new HealthService(prisma).isDatabaseReady()).toBe(false);

      const password = new URL(directUrl).password;
      const logged = JSON.stringify([warn.mock.calls, String(error), error]);
      expect(logged).not.toContain(password);
      expect(logged).not.toContain('postgresql://');
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('revisa DATABASE_CA_CERT'));
      warn.mockRestore();
      await prisma.$disconnect();
    });
  });
});

async function waitForPort(port: number): Promise<void> {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const open = await new Promise<boolean>((resolve) => {
      const socket = connect(port, '127.0.0.1');
      socket.once('connect', () => (socket.destroy(), resolve(true)));
      socket.once('error', () => resolve(false));
    });
    if (open) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Nada escucha en el puerto ${port}`);
}

/** Dos autoridades y un certificado de servidor firmado por la primera. Se crean en cada ejecucion: nada se versiona. */
function createCertificates(cwd: string): void {
  const candidates = ['openssl', 'C:/Program Files/Git/mingw64/bin/openssl.exe'];
  const bin = candidates.find((name) => {
    try {
      execFileSync(name, ['version'], { stdio: 'ignore' });
      return true;
    } catch {
      return false;
    }
  });
  if (!bin) throw new Error('Hace falta openssl para la prueba de SSL (en Windows viene con Git)');
  // Configuracion propia: la del equipo puede faltar o ser otra.
  const config = join(cwd, 'openssl.cnf');
  writeFileSync(config, '[req]\ndistinguished_name = dn\nx509_extensions = ca\n[dn]\n[ca]\nbasicConstraints = critical, CA:TRUE\n');
  const openssl = (...args: string[]) =>
    execFileSync(bin, args, { cwd, stdio: 'pipe', env: { ...process.env, OPENSSL_CONF: config } });
  for (const name of ['ca', 'otra']) {
    openssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', `${name}.key`, '-out', `${name}.crt`, '-days', '2', '-subj', `/CN=${name}`);
  }
  writeFileSync(join(cwd, 'san.txt'), 'subjectAltName=IP:127.0.0.1,DNS:localhost\n');
  openssl('req', '-newkey', 'rsa:2048', '-nodes', '-keyout', 'server.key', '-out', 'server.csr', '-subj', '/CN=localhost');
  openssl('x509', '-req', '-in', 'server.csr', '-CA', 'ca.crt', '-CAkey', 'ca.key', '-CAcreateserial', '-out', 'server.crt', '-days', '2', '-extfile', 'san.txt');
}
