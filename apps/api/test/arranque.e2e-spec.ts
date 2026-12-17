import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { startJwksServer, type JwksServer } from './helpers/jwks-server';
import { startSyncPg, type SyncPg } from './helpers/sync-pg';
import { TEST_PORTS } from './ports.cjs';

/**
 * La API COMPILADA arrancada como en Render (`node dist/main.js`, NODE_ENV=production) sobre un Postgres real. Las demas
 * suites la montan dentro de Jest y no verian un fallo de compilacion, de carga de modulos o de logs (spec 024, C5 a C7).
 * Usa los puertos del arnes E2E, que nunca corre a la vez que esta suite.
 */
jest.setTimeout(180_000);

const API_ROOT = join(__dirname, '..');
const BASE = `http://127.0.0.1:${TEST_PORTS.api}`;

describe('API compilada y arrancada como en produccion', () => {
  let pg: SyncPg;
  let jwks: JwksServer;
  let api: ChildProcess;
  let log = '';

  beforeAll(async () => {
    const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    execFileSync(npm, ['run', 'build'], { cwd: API_ROOT, stdio: 'pipe', shell: process.platform === 'win32' });
    [pg, jwks] = await Promise.all([
      startSyncPg({ port: TEST_PORTS.pg, database: 'arranque_test', schema: 'public' }),
      startJwksServer(),
    ]);
    api = spawn(process.execPath, ['dist/main.js'], {
      cwd: API_ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        NODE_ENV: 'production',
        PORT: String(TEST_PORTS.api),
        DATABASE_URL: pg.url,
        DIRECT_URL: pg.url,
        SUPABASE_URL: jwks.url,
        WEB_ORIGINS: 'http://localhost:5173',
      },
    });
    for (const stream of [api.stdout, api.stderr]) stream?.on('data', (chunk: Buffer) => (log += chunk.toString()));
    await waitForApi();
  });

  afterAll(async () => {
    if (api && api.exitCode === null) {
      const closed = new Promise((resolve) => api.once('exit', resolve));
      api.kill();
      await closed;
    }
    await jwks?.close();
    await pg?.stop();
  });

  async function waitForApi(): Promise<void> {
    for (let attempt = 0; attempt < 300; attempt += 1) {
      if (api.exitCode !== null) throw new Error(`La API termino al arrancar:\n${log}`);
      const ok = await fetch(`${BASE}/health`).then((res) => res.ok, () => false);
      if (ok) return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`La API no respondio:\n${log}`);
  }

  const push = (body: string) =>
    fetch(`${BASE}/sync/push`, { method: 'POST', headers: { 'content-type': 'application/json' }, body });

  it('el comando de arranque es el de Render', () => {
    expect(JSON.parse(readFileSync(join(API_ROOT, 'package.json'), 'utf8')).scripts.start).toBe('node dist/main.js');
  });

  it('C5: salud y base responden 200, y una ruta protegida sin token 401', async () => {
    expect((await fetch(`${BASE}/health`)).status).toBe(200);
    const ready = await fetch(`${BASE}/health/ready`);
    expect([ready.status, await ready.json()]).toEqual([200, { status: 'ok', db: 'ok' }]);
    expect((await fetch(`${BASE}/sync/pull`)).status).toBe(401);
  });

  it('C6: JSON mal formado 400 y cuerpo de mas de 1 MB 413, con el formato de error de siempre', async () => {
    // Sin `requestId`: el cuerpo se lee antes de que el logger lo asigne.
    const malformed = await push('{"changes": [');
    expect([malformed.status, await malformed.json()]).toEqual([
      400,
      { statusCode: 400, error: 'BAD_REQUEST', message: expect.any(String) },
    ]);
    const huge = await push(JSON.stringify({ changes: 'x'.repeat(1_100_000) }));
    expect([huge.status, await huge.json()]).toEqual([
      413,
      { statusCode: 413, error: 'PAYLOAD_TOO_LARGE', message: expect.any(String) },
    ]);
  });

  it('C7: los logs no contienen ni el token ni el codigo de Google', async () => {
    const before = log.length;
    await fetch(`${BASE}/google/callback?code=CODIGO-SECRETO&state=ESTADO-SECRETO`, {
      headers: { authorization: 'Bearer TOKEN-SECRETO' },
      redirect: 'manual',
    });
    for (let i = 0; i < 100 && !log.slice(before).includes('/google/callback'); i += 1) await new Promise((r) => setTimeout(r, 50));
    expect(log.slice(before)).toContain('/google/callback');
    expect(log).not.toContain('SECRETO');
  });

  it('C6: al superar el limite de uso responde 429 con Retry-After', async () => {
    const responses = await Promise.all(Array.from({ length: 140 }, () => fetch(`${BASE}/auth/me`)));
    const limited = responses.find((res) => res.status === 429);
    expect(Number(limited?.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(await limited?.json()).toEqual({
      statusCode: 429,
      error: 'TOO_MANY_REQUESTS',
      message: expect.any(String),
      requestId: expect.any(String),
    });
  });
});
