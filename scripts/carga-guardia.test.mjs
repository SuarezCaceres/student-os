import assert from 'node:assert/strict';
import { test } from 'node:test';
import { urlLocalPermitida } from '../apps/api/test/carga/guardia.mjs';

test('permite la API y el control del stack local', () => {
  for (const url of ['http://localhost:3100', 'http://127.0.0.1:54343', 'http://[::1]:3100/', 'https://localhost:8443/sync']) {
    assert.equal(urlLocalPermitida(url), true, url);
  }
});

test('rechaza producción y cualquier otro host, aunque se parezca a localhost', () => {
  for (const url of [
    'https://student-os-api.onrender.com',
    'https://student-os-mocha-iota.vercel.app',
    'http://localhost.example.com',
    'http://127.0.0.1.nip.io',
    'http://10.0.0.5:3100',
    'http://0.0.0.0:3100',
    'http://localhost:3100@evil.example',
    'http://localhost:abc',
    'http://[::1',
  ]) {
    assert.equal(urlLocalPermitida(url), false, url);
  }
});

test('no depende de URL (k6 no la tiene)', () => {
  const original = globalThis.URL;
  globalThis.URL = undefined;
  try {
    assert.equal(urlLocalPermitida('http://localhost:3100'), true);
    assert.equal(urlLocalPermitida('https://student-os-api.onrender.com'), false);
  } finally {
    globalThis.URL = original;
  }
});

test('rechaza valores vacíos, otros protocolos y URL con credenciales', () => {
  for (const url of [undefined, '', 'localhost:3100', 'ftp://localhost', 'file:///etc/passwd', 'http://usuario:clave@localhost:3100']) {
    assert.equal(urlLocalPermitida(url), false, String(url));
  }
});
