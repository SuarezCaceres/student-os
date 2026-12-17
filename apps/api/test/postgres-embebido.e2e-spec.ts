import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer, type AddressInfo } from 'node:net';
import { join } from 'node:path';

/**
 * M7: con el puerto IPv4 ocupado, el hijo anunciaba «ready» porque Postgres si escuchaba en ::1, y las pruebas (que usan
 * 127.0.0.1) fallaban despues con P1001. Ahora debe fallar el arranque, con el motivo.
 */
describe('arranque del Postgres embebido', () => {
  it('no anuncia «ready» si 127.0.0.1 esta ocupado, y dice por que', async () => {
    const blocker = createServer((socket) => socket.destroy());
    blocker.listen(0, '127.0.0.1'); // puerto libre elegido por el sistema: no choca con las otras suites
    await once(blocker, 'listening');
    const { port } = blocker.address() as AddressInfo;

    const child = spawn(process.execPath, [join(__dirname, 'helpers', 'public-pg-server.mjs'), String(port), 'x_test'], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
      child.stdin.end(); // solo llega aqui si anuncia «ready»: se apaga para no dejarlo huerfano
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    try {
      const [code] = (await once(child, 'close')) as [number | null];
      expect(stdout).toBe('');
      expect(stderr).toContain(`el puerto ${port} de 127.0.0.1 esta ocupado`);
      expect(code).toBe(1);
    } finally {
      blocker.close();
    }
  }, 60_000);
});
