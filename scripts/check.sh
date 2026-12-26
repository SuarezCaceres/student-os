#!/usr/bin/env bash
# Sensor principal del harness: lint + tipos + pruebas.
# Uso:  ./scripts/check.sh            → verificación completa
#       ./scripts/check.sh --commit   → solo lint y tipos (lo usa el hook pre-commit)
#       ./scripts/check.sh --rapido   → todo menos las E2E (opcional: GitHub lo repite en cada PR)
# Sale con código distinto de 0 si algo falla.
set -uo pipefail
cd "$(dirname "$0")/.."

# ── RELLENAR según el stack (la skill init-stack lo completa) ──────────────
# Monorepo npm workspaces: shared (@student-os/shared), api (@student-os/api), web (@student-os/web).
# Comandos verificados el 2026-11-23. Deben coincidir con docs/stack/*.md y la tabla de AGENTS.md.
LINT_CMD="npm run lint"
TYPECHECK_CMD="npm run typecheck -w @student-os/shared && npm run typecheck -w @student-os/api && npm exec -w @student-os/web -- tsc -b"
TEST_UNIT_CMD="npm test && npm run test:scripts"
TEST_INT_CMD="npm run test:e2e -w @student-os/api"      # API contra Postgres embebido (embedded-postgres)
TEST_E2E_CMD="npm run test:e2e -w @student-os/web"      # Playwright contra Supabase/Google simulados (~2 min)
# ──────────────────────────────────────────────────────────────────────────

MODO="${1:-}"
case "$MODO" in
  ""|--rapido|--commit) ;;
  *) echo "Uso: ./scripts/check.sh [--commit|--rapido]"; exit 2 ;;
esac

fallos=0
sin_configurar=0

run() {
  local nombre="$1" cmd="$2"
  if [ -z "$cmd" ]; then
    echo "⚠ $nombre: sin configurar (rellena scripts/check.sh)"
    sin_configurar=$((sin_configurar + 1))
    return
  fi
  echo "▶ $nombre: $cmd"
  if eval "$cmd"; then
    echo "✔ $nombre"
  else
    echo "✘ $nombre FALLÓ"
    fallos=$((fallos + 1))
  fi
}

run "Lint"        "$LINT_CMD"
run "Tipos"       "$TYPECHECK_CMD"
if [ "$MODO" != "--commit" ]; then
  run "Unitarias"   "$TEST_UNIT_CMD"
  run "Integración" "$TEST_INT_CMD"
fi
if [ -z "$MODO" ]; then
  run "E2E" "$TEST_E2E_CMD"
fi

echo "────────────────────────"
if [ "$fallos" -gt 0 ]; then
  echo "✘ $fallos verificación(es) fallaron. No está terminado."
  exit 1
fi
if [ "$sin_configurar" -gt 0 ]; then
  echo "⚠ Pasa, pero hay $sin_configurar verificación(es) sin configurar."
else
  [ "$MODO" = "--commit" ] && echo "✔ Lint y tipos pasan (las pruebas corren en GitHub, en el PR)." || echo "✔ Todo pasa."
fi
