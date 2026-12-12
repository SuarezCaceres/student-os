import assert from 'node:assert/strict';
import { test } from 'node:test';
import { argsBloqueoVite } from '../apps/api/test/e2e-harness/vite-bloqueo.mjs';

test('Vite 8.4 o posterior recibe --bypass-lock', () => {
  assert.deepEqual(argsBloqueoVite('8.4.0'), ['--bypass-lock']);
  assert.deepEqual(argsBloqueoVite('8.4.1'), ['--bypass-lock']);
  assert.deepEqual(argsBloqueoVite('8.10.2'), ['--bypass-lock']);
  assert.deepEqual(argsBloqueoVite('9.0.0-beta.1'), ['--bypass-lock']);
});

test('Vite anterior a 8.4 no la recibe (la rechaza como opción desconocida)', () => {
  assert.deepEqual(argsBloqueoVite('8.3.8'), []);
  assert.deepEqual(argsBloqueoVite('7.9.0'), []);
});

test('una versión ilegible no añade nada', () => {
  assert.deepEqual(argsBloqueoVite(undefined), []);
  assert.deepEqual(argsBloqueoVite('latest'), []);
});
