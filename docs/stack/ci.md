# CI y controles de calidad (GitHub Actions)

Qué se ejecuta en GitHub, cuándo y cómo leer cada resultado. La decisión de fondo está en el ADR 0010 y la spec en
`docs/specs/023-pruebas-ci-y-calidad/`. El repositorio es público, así que los minutos de Actions son gratis.

## Qué corre y cuándo

| Momento | Workflow | Checks (nombre exacto) | Tiempo aprox. |
|---|---|---|---|
| Cada PR a `develop` o `main` y cada push a ellas | `ci.yml` | `Web (build, lint, test)`, `API (build, lint, test)`, `Shared (build, lint, test)`, `Integración (API + Postgres)`, `Migraciones (esquema = migraciones)`, `Auditoría (dependencias de producción)` | ~2 min |
| PR de promoción `develop → main` | `e2e.yml` | `E2E shard 1/4` … `4/4` y el resumen `E2E (completas)` (incluye axe, escenario 16) | ~6 min |
| PR de promoción `develop → main` | `calidad.yml` | `Lighthouse (landing, móvil)` | ~4 min |
| PR de promoción `develop → main`, cada lunes y a mano | `codeql.yml` | `CodeQL (JavaScript/TypeScript)` | ~3 min |
| Cada noche (06:00 UTC) sobre `develop` | `e2e.yml` | Las E2E completas y `Aviso nocturno` | ~6 min |
| Tras cada despliegue de producción de Vercel (estado «Vercel» en éxito de un commit de `main`) y a mano | `humo.yml` | `Humo en producción` | < 1 min |
| Solo a mano | `carga.yml` | `Carga (k6, 10/25/50 estudiantes)` | ~5 min |
| Cada lunes | `.github/dependabot.yml` | PR de Dependabot hacia `develop` | — |

**Checks obligatorios para fusionar:** en `develop`, los seis de `ci.yml`. En `main`, esos seis más `E2E (completas)` y
`Lighthouse (landing, móvil)`. CodeQL informa en la pestaña *Security* pero no bloquea. Si se renombra un job, hay que
actualizar la protección de ramas con el nombre nuevo, o el PR se quedará esperando un check que ya no existe.

## Cómo leer cada uno

- **Integración:** las mismas pruebas que `npm run test:e2e -w @student-os/api`, con Postgres embebido.
- **Migraciones:** `prisma migrate diff` entre `apps/api/prisma/migrations` y el esquema (`apps/api/prisma/schema/`) sobre
  un Postgres desechable. Si falla, el log dice qué tabla y columna difieren: crea la migración (requiere aprobación
  del humano) o revierte el cambio del esquema.
- **Auditoría:** `node scripts/auditoria-prod.mjs` falla con cualquier aviso alto o crítico de dependencias de
  producción salvo las excepciones de `scripts/auditoria-excepciones.json`. Cada excepción lleva motivo y fecha de
  caducidad; al caducar, el CI vuelve a fallar. Hoy solo están las dos de la cadena de `prisma` (tarea «Migrar a Prisma 7»).
- **E2E:** cuatro máquinas en paralelo. El artefacto `informe-e2e` es el informe HTML unido; si una parte falla,
  `fallos-shard-N` trae las capturas (las del fallo y, en `evidencia/`, las de `evidence()`), las trazas y el log del
  stack. No hay reintentos: una prueba que falla a veces se investiga (ver «Pruebas inestables» en
  `docs/rules/testing.md`).
- **Aviso nocturno:** si la E2E de la noche falla, abre (o comenta) un issue con la etiqueta `e2e-nocturna`; cuando vuelve
  a pasar, lo cierra solo. Se puede probar a mano con *Run workflow* y las casillas `probar_aviso` y `simular_fallo`.
- **Lighthouse:** compila la web, la sirve con `vite preview` (sin nube) y la mide tres veces en móvil. Umbrales en
  `lighthouserc.json` (mediana): rendimiento ≥ 0,70, accesibilidad ≥ 0,95, buenas prácticas ≥ 0,90 y SEO ≥ 0,90. Línea
  base (2026-12-17, en local): 76 / 100 / 100 / 100; antes, 65. El informe queda como artefacto `informe-lighthouse`; no se sube a ningún servicio.
- **Humo:** `scripts/verificar-produccion.mjs` contra `vars.PROD_API_URL` y `vars.PROD_WEB_URL` (variables públicas del
  repo). Solo GET sin credenciales: salud, base de datos, ruta protegida (401), CORS, la web y las dos páginas legales.
  Si falla tras un despliegue, mira primero si Render estaba dormido (el timeout es de 90 s) y repítelo a mano.
  GitHub lanza este workflow con cada estado de cualquier commit (también las vistas previas de Vercel): las
  ejecuciones que no son de `main` aparecen como **omitidas** en Actions, y es normal.
- **Carga:** levanta en la máquina de GitHub el stack de pruebas (API real + Postgres embebido + Supabase y Google
  falsos) y lanza `apps/api/test/carga/sync.k6.js`: 10, 25 y 50 estudiantes, cada uno con su sesión, sus datos y su IP,
  haciendo pull incremental y push de 1 a 5 cambios. El resumen del job trae p50/p95/p99 y errores por nivel. Umbrales:
  errores < 1 %, p95 < 250 ms y p99 < 500 ms. Mide el **código**, no los planes gratuitos de Render y Supabase. Nunca
  apunta a producción: `guardia.mjs` aborta si la URL no es `localhost`.

## Reglas

- **Qué es «terminado»:** `./scripts/check.sh --commit` (lint y tipos) en verde en local y el CI del PR en verde en GitHub. `--rapido` y la verificación completa en local son opcionales; las E2E nuevas o modificadas de la rama sí se ejecutan en local (ver ADR 0010).
- **Las E2E completas no se lanzan a mano en ramas de trabajo** (~6 min): corren en la promoción a `main` y cada noche. `workflow_dispatch` queda para diagnosticar un fallo.

- Ningún workflow hace `git push` ni usa secretos de producción; ninguno escribe en producción.
- Los workflows nuevos que tengan `workflow_dispatch` solo se pueden lanzar a mano cuando ya están en `develop` (la
  rama por defecto). Para validarlos antes, un disparador temporal en su PR, que se quita antes de fusionar.
- En local, las E2E de un archivo: `E2E_PORT_OFFSET=2000 npx playwright test e2e/NN-*.spec.ts` desde `apps/web`.
- Puertos de las pruebas (`apps/api/test/ports.cjs`): en GitHub se reservan con `ip_local_reserved_ports` para que Linux
  no los reparta a otras conexiones. En Windows el sistema reserva rangos que **cambian al reiniciar**; si Postgres
  embebido no arranca, míralos con `netsh interface ipv4 show excludedportrange protocol=tcp` y elige un
  `E2E_PORT_OFFSET` que los evite (0, 2000…).
