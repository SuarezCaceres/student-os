/** @type {import('jest').Config} */
module.exports = {
  rootDir: '.',
  testEnvironment: 'node',
  moduleFileExtensions: ['js', 'json', 'ts'],
  // Solo unitarios (src). La integracion (test/*.e2e-spec.ts) corre con `npm run test:e2e` (test/jest-e2e.json).
  // testRegex (no testMatch): los globs de micromatch ignoran rutas con carpetas ocultas
  // (p. ej. `.claude/worktrees/...`), y testRegex no tiene ese problema.
  testRegex: 'src/.*\\.spec\\.ts$',
  transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.json' }] },
  clearMocks: true,
};
