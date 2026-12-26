# ADR 0010 · Cada prueba corre en GitHub en el momento que le toca

- **Fecha:** 2026-12-11
- **Estado:** aceptada (decisión del humano, spec 023)

## Contexto
Hasta la spec 023, GitHub solo ejecutaba compilación, lint y unitarias. Las 171 pruebas de integración (Postgres) y
las 116 E2E (Playwright) corrían únicamente en la máquina de quien hacía el commit, y `develop` y `main` dejaban
fusionar con el CI en rojo. No había ambiente de pruebas: las vistas previas de Vercel no tienen Supabase ni API, y
desde la spec 009 entrar a la app exige la API. El humano trabaja en varias secciones a la vez sobre `develop` y no
quiere esperar ~10 minutos de E2E en cada PR.

## Decisión
Cada tipo de prueba corre en GitHub en un momento fijo, y los checks que importan son obligatorios para fusionar:
- **Cada PR a `develop`:** compilación, lint, unitarias, integración, control de migraciones y auditoría de
  dependencias de producción (~2 min).
- **PR de promoción `develop → main`:** además, las E2E completas repartidas en 4 máquinas (con axe), Lighthouse y CodeQL.
- **Cada noche sobre `develop`:** las E2E completas, con un issue automático si fallan.
- **Tras desplegar producción:** una prueba de humo de solo lectura.
- **A mano:** la prueba de carga con k6 contra una API temporal levantada en la máquina de GitHub.

No se crea un staging con su propio Supabase y su propia API: las vistas previas siguen siendo solo visuales.

## Alternativas consideradas
- **E2E en cada PR a `develop`:** descartada por el humano; con varias ramas en paralelo, 6-10 minutos por PR frenan
  más de lo que protegen. La ejecución nocturna acota el retraso a un día.
- **E2E solo en la promoción, sin nocturna:** descartada; un fallo se descubriría al promover, mezclado con el trabajo
  de varias secciones.
- **Staging completo (segundo Supabase + API en Render):** descartado por ahora por mantenimiento. Sin él, la carga
  mide el código y no los límites de los planes gratuitos, y el sync y Calendar con cuentas reales solo se prueban en
  producción.
- **Carga contra producción:** descartada; podría degradar el servicio a usuarios reales y llenar la base de datos.
- **Reintentos automáticos en las E2E:** descartados; esconden pruebas inestables en vez de arreglarlas.

## Consecuencias
- Un PR a `develop` no puede romper integración, migraciones ni dependencias sin que se vea; uno a `main` tampoco
  puede romper un flujo de usuario, la accesibilidad o el rendimiento de la landing.
- Un fallo de E2E puede llegar a `develop` y descubrirse esa noche (issue `e2e-nocturna`): se arregla antes de promover.
- Los nombres de los jobs son contrato con la protección de ramas: renombrarlos exige actualizarla (`docs/stack/ci.md`).
- Las excepciones de la auditoría caducan (`scripts/auditoria-excepciones.json`); al caducar, el CI vuelve a fallar.
- **Verificación en local (decisión del humano, 2026-12-11):** lo obligatorio pasa a ser `./scripts/check.sh --rapido` (lo lanza el hook en cada commit) más el CI del PR en verde. `./scripts/check.sh` completo, con E2E, queda opcional para depurar; las E2E que añada o toque una rama sí se ejecutan en local, porque en los PR a `develop` GitHub no las corre.
- **Actualización (decisión del humano, 2026-12-17):** para avanzar más rápido, el hook de cada commit ejecuta solo lint y tipos (`./scripts/check.sh --commit`). Unitarias e integración corren en el CI de cada PR a `develop` (~1,3 min, obligatorio) y las E2E solo en la promoción a `main` y cada noche. A cambio, una prueba rota se ve al abrir el PR y no al commitear. `npm test` de la API deja de repetir la integración, que tiene su propio comando y su propio check.
- Detalle operativo y cómo leer cada resultado: `docs/stack/ci.md`.
