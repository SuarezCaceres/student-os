# Plan · 023 · Pruebas en GitHub, prueba de carga y controles de calidad

> Estado: **aprobado** por el humano el 2026-12-10 (con las tres decisiones: excepciones de Prisma con caducidad, `@axe-core/playwright` y los ajustes de GitHub con `gh`).
> Spec: `docs/specs/023-pruebas-ci-y-calidad/spec.md` (aprobada el 2026-12-10).

## Enfoque
Todo vive en GitHub Actions. Hay un workflow por momento, para que cada uno sea fácil de leer y de exigir como check:

| Workflow | Cuándo corre | Qué hace |
|---|---|---|
| `ci.yml` (existe; se amplía) | PR y push a `develop` y `main` | Lo de hoy (web, API y `shared`: compilación, lint y unitarias), más **Integración**, **Migraciones** y **Auditoría** |
| `e2e.yml` (nuevo) | PR a `main`, cada noche sobre `develop` y a mano | Las E2E en **4 máquinas** (`--shard=i/4`), un informe HTML unido y el aviso nocturno |
| `calidad.yml` (nuevo) | PR a `main` y a mano | Lighthouse sobre la landing compilada |
| `codeql.yml` (nuevo) | PR a `main` y cada semana | Análisis de seguridad del código |
| `humo.yml` (nuevo) | Cuando Vercel termina un despliegue de **producción**, y a mano | `scripts/verificar-produccion.mjs` contra producción (solo lecturas) |
| `carga.yml` (nuevo) | Solo a mano | Levanta el stack simulado y lanza k6 con 10, 25 y 50 usuarios |
| `.github/dependabot.yml` (nuevo) | Cada semana | PR agrupados hacia `develop` |

Comprobaciones previas que sostienen el plan:
- **Repartir las E2E es seguro:** cada archivo E2E usa sus propios usuarios (`userKey('s4')`, `userKey('s9-movil')`…) y cada máquina levanta su propio stack, así que las 4 máquinas no comparten base de datos. Se reparten por archivo.
- **Linux sirve:** `embedded-postgres` trae binarios `linux-x64` en el `package-lock`, y las máquinas Linux de GitHub traen Chrome. En Linux no hay reserva de puertos, así que el CI usa los puertos por defecto, sin `E2E_PORT_OFFSET`.
- **Sesiones para la carga:** el arnés ya entrega sesiones válidas por HTTP (`GET /session` en el puerto de control 54343). k6 las pide al empezar.
- **Permisos mínimos:** todos los workflows declaran `permissions: contents: read` y solo amplían lo imprescindible: `issues: write` para el aviso nocturno y `security-events: write` para CodeQL. Ninguno hace push y ninguno usa secretos.

## Decisiones que necesito de ti
1. **Vulnerabilidades de Prisma.** Hoy, `npm audit --omit=dev --audit-level=high` falla con **4 avisos altos**, todos de `prisma@6.19.3`: `@prisma/config`, `deepmerge-ts` y `effect`. Prisma es la herramienta de línea de comandos que genera el cliente y compara migraciones. No corre dentro de la API, pero `npm audit` la cuenta porque `@prisma/client` la declara como dependencia par. Solo la arregla **Prisma 7**, que es un cambio mayor con ruptura.
   - **Propuesta:** el CI falla con cualquier aviso alto o crítico **salvo** esos 4, listados por su identificador en `scripts/auditoria-excepciones.json`. Cada uno lleva su motivo y una **fecha de caducidad** (2027-03-31); pasada esa fecha, el CI vuelve a fallar. Además, abro en `TASKS.md` la tarea «Migrar a Prisma 7». El umbral no baja: cualquier aviso nuevo, aunque sea de Prisma, rompe el CI.
   - **Alternativa:** migrar a Prisma 7 dentro de esta spec. No la recomiendo: toca la generación del cliente y las migraciones, y merece su propia spec.
2. **Dependencia nueva:** `@axe-core/playwright` (`^4.11`), solo de desarrollo, en `apps/web`. Lighthouse (`@lhci/cli`) y k6 **no** se añaden al proyecto: los descargan los workflows al ejecutarse.
3. **Ajustes de GitHub que hago yo con `gh`** (con tu aprobación de este plan):
   - Crear la variable de repositorio `PROD_WEB_URL = https://student-os-mocha-iota.vercel.app`. No es un secreto: es la URL pública. La usa la prueba de humo junto a `PROD_API_URL`, que ya existe.
   - **Al final**, cuando los checks nuevos ya hayan corrido una vez, actualizar la protección de ramas: `develop` exige los checks de C1 y `main` exige además los de C2, C9 y C10. Lo demás de la protección no cambia (PR obligatorio, `enforce_admins`, sin *force push*). No activo «la rama debe estar al día», para no obligarte a actualizar ramas a cada rato.
   - Dependabot y CodeQL se activan solos con sus archivos; no hay que tocar ajustes.

## Cambios por área
| Área | Archivos | Qué cambia |
|---|---|---|
| CI rápido | `.github/workflows/ci.yml` | Tres jobs nuevos con nombre estable (los nombres son los que exige la protección): **«Integración (API + Postgres)»**, que compila `shared`, genera Prisma y ejecuta `npm run test:e2e -w @student-os/api`; **«Migraciones (esquema = migraciones)»**, con un Postgres de servicio como base temporal y `prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema --shadow-database-url … --exit-code`; y **«Auditoría (dependencias de producción)»**, que ejecuta `node scripts/auditoria-prod.mjs`. Caché de npm igual que hoy. |
| Auditoría | `scripts/auditoria-prod.mjs`, `scripts/auditoria-excepciones.json`, `scripts/auditoria-prod.test.mjs` | Ejecuta `npm audit --omit=dev --json`, se queda con los avisos altos y críticos, descuenta las excepciones vigentes y sale con código 1 si queda alguno o si una excepción caducó. Imprime cada aviso con paquete, severidad y enlace. Lleva pruebas con `node --test` y respuestas de ejemplo. |
| E2E | `.github/workflows/e2e.yml` | Matriz de 4 *shards*. Cada uno ejecuta `npx playwright test --shard=i/4 --reporter=blob`. Un job final une los informes (`playwright merge-reports`) y los sube como artefacto con las trazas de los fallos. El check exigible es **«E2E (completas)»**, que solo pasa si pasan los 4. |
| Aviso nocturno | `e2e.yml` (job `aviso`) | Solo en la ejecución programada (`schedule`, 06:00 UTC, la 1:00 en Perú). Si falla, abre o comenta un issue con la etiqueta `e2e-nocturna` y el enlace a la ejecución. Si pasa, cierra el issue abierto con un comentario. Usa `gh` con `GITHUB_TOKEN` y `issues: write`. |
| Playwright | `apps/web/playwright.config.ts` | Con `CI=true`: `forbidOnly`, informe `blob` y **`retries: 0`**, igual que hoy. No se añaden reintentos, porque esconderían pruebas intermitentes como la 09c. |
| Accesibilidad | `apps/web/e2e/16-accesibilidad.spec.ts` (nuevo), `apps/web/package.json` | axe (`@axe-core/playwright`) en la landing y en resumen, Kanban, Universidad, gym, horario, quehaceres y aprendizaje, en claro y en oscuro, con datos sembrados. Falla con infracciones `serious` o `critical` y lista cada una con su selector. Lo que encuentre se corrige en el componente, nunca desactivando reglas. |
| Lighthouse | `.github/workflows/calidad.yml`, `lighthouserc.json` (raíz) | Compila la web y la sirve con `vite preview`. Ejecuta `npx @lhci/cli@0.15 autorun` 3 veces en móvil sobre `/`, toma la mediana y la compara con los umbrales: accesibilidad ≥ 0,95, buenas prácticas ≥ 0,90, SEO ≥ 0,90 y rendimiento ≥ **línea base − 5 = 0,60**. Línea base medida el 2026-12-10 (mediana de 3, móvil simulado): rendimiento 65, accesibilidad 100, buenas prácticas 100, SEO 92 → 100 tras añadir `robots.txt` (el servidor devolvía la página en su lugar). El rendimiento bajo viene de FCP 4,3 s y LCP 7,6 s: queda como mejora futura fuera de esta spec. El informe queda como artefacto. |
| Seguridad | `.github/dependabot.yml`, `.github/workflows/codeql.yml` | Dependabot para `npm` (raíz) y `github-actions`, semanal, con `target-branch: develop`, menores y parches agrupados, mayores por separado y como mucho 5 PR abiertos. CodeQL con `javascript-typescript` y la configuración por defecto. |
| Humo | `.github/workflows/humo.yml`, `scripts/verificar-produccion.mjs` (+ su prueba en `apps/api/test/public.e2e-spec.ts`) | Se dispara con el evento `status` cuando el contexto «Vercel» pasa a `success` en un commit de `main`, y también a mano. Ejecuta `node scripts/verificar-produccion.mjs --api $PROD_API_URL --web $PROD_WEB_URL`. Al script se le añaden dos comprobaciones: `/legal/privacidad.html` y `/legal/terminos.html` responden 200. Ya comprobaba `/health`, `/health/ready`, 401 sin token, CORS y la web. Tras un despliegue manual de la API en Render, se lanza a mano. |
| Carga | `apps/api/test/carga/sync.k6.js` (nuevo), `apps/api/test/carga/guardia.mjs` (nuevo, con `scripts/carga-guardia.test.mjs`), `.github/workflows/carga.yml` | **Guion de k6:** en `setup()` pide 50 sesiones al arnés y siembra 40 tareas por usuario. Cada usuario virtual repite un ciclo realista: `GET /sync/pull` con su cursor, `POST /sync/push` con 1 a 5 cambios válidos según `SyncRecordSchema` y una pausa de 1 a 3 s. *Cambio sobre lo previsto:* en vez de `ramping-vus` con mesetas etiquetadas, un escenario `constant-vus` por nivel (10, 25 y 50) uno tras otro, porque k6 solo separa métricas por escenario de forma fiable; y cada usuario envía su propia IP en `X-Forwarded-For` (la API confía en el primer proxy, como en Render) para que el límite global de 120 peticiones/minuto por IP se aplique como en producción en lugar de bloquear a todos desde una sola IP. **Workflow:** entrada opcional (duración de cada escalón), arranca `apps/api/test/e2e-harness/stack.mjs`, espera `/ready`, instala k6 con `grafana/setup-k6-action` y escribe el informe (p50, p95 y p99 por escalón, errores y umbrales) en el resumen de la ejecución y como artefacto JSON. Se niega a correr si la URL de la API no es `localhost`. Umbrales iniciales: errores < 1 % y p95 < 1 s por escalón. **Ajustados tras la primera medición** (2026-12-11, 1 cambio por push; 50 usuarios: 15,7 peticiones/s, p50 4 ms, p95 11 ms, p99 80 ms, 0 % de errores): errores < 1 %, p95 < 250 ms (total, pull y push) y p99 < 500 ms por escalón. La guardia no usa `URL` porque el motor de k6 no la tiene. |
| Docs | `docs/rules/testing.md` (aprobado por la spec, C12), `docs/stack/ci.md` (nuevo), `docs/decisions/0010-pruebas-por-momento-en-ci.md` (nuevo), `AGENTS.md` (una línea en el mapa) | Qué corre en cada momento, cómo lanzar la carga y leer su informe, qué hacer cuando falla la nocturna y por qué las E2E no corren en cada PR a `develop`. Más `features.json`, `TASKS.md` y `PROGRESS.md`. |
| Datos | — | Sin migraciones. |
| Contrato | — | Sin cambios en `shared` ni en el sync. |

## Pruebas
| Criterio | Tipo | Dónde / evidencia |
|---|---|---|
| C1 | CI | Ejecución de `ci.yml` en el PR de esta rama hacia `develop`, con los 6 jobs en verde y su duración (≤ 10 min por job). |
| C2 | CI | Ejecución de `e2e.yml` sobre esta rama (ver «Validar antes de fusionar»): 4 *shards* en verde, el total de pruebas igual al de la suite local y el informe unido como artefacto. |
| C3 | CI | Ejecución a mano con la entrada `simular_fallo=true` (marca el job como fallido después de las pruebas): se abre el issue. Una segunda ejecución normal lo cierra. Quedan los enlaces a ambas. |
| C4 | Config | Salida de `gh api …/branches/{develop,main}/protection` con los contextos exigidos, más un PR de prueba con un fallo forzado que GitHub no deja fusionar. |
| C5 | CI | Ejecución de `carga.yml` con el informe de los tres escalones. La guarda contra URLs que no son `localhost` se prueba con `node --test`. |
| C6 | unit + CI | Prueba del script con las dos comprobaciones legales nuevas (en verde y en rojo) en `public.e2e-spec.ts`, y una ejecución a mano de `humo.yml` contra producción en verde. |
| C7 | unit + CI | `scripts/auditoria-prod.test.mjs`: falla con un aviso alto nuevo, pasa con una excepción vigente y falla con una caducada. Job «Auditoría» en verde. Dependabot sin errores de configuración en *Insights → Dependency graph*. |
| C8 | CI | Ejecución de `codeql.yml` completada y resultados visibles en *Security → Code scanning*. |
| C9 | CI | Job de Lighthouse en verde con el informe y las cuatro puntuaciones por encima del umbral. |
| C10 | e2e | `16-accesibilidad.spec.ts` en verde, en local y en el CI. |
| C11 | CI | Job «Migraciones» en verde. Prueba negativa: un commit temporal en la rama que añade un campo al esquema sin migración pone el job en rojo con la diferencia. Se revierte en el commit siguiente y quedan los enlaces. |
| C12 | revisión | Docs actualizadas y revisadas con la skill `revisor`. |
| C13 | revisión + CI | Una búsqueda en `.github/workflows` confirma que no hay `git push`, `secrets.` de producción ni métodos de escritura contra `PROD_*`. El humo solo hace `GET`, y la carga se niega a correr fuera de `localhost`. |

**Validar antes de fusionar:** GitHub solo deja lanzar a mano workflows que ya están en la rama por defecto (`develop`). Para probar `e2e.yml`, `calidad.yml`, `codeql.yml` y `carga.yml` antes de fusionar, un commit temporal les añade el disparador `pull_request: branches: [develop]`. Así corren en el PR de esta rama. El commit final lo quita y el PR lo dice. La prueba de humo y el aviso nocturno se validan a mano justo después de fusionar en `develop`, y lo anoto en `PROGRESS.md`.

## Pasos
Cada paso termina en un commit con `./scripts/check.sh --rapido` en verde.
1. **CI rápido:** jobs de integración, migraciones y auditoría, el script de auditoría con sus excepciones y pruebas, y la tarea «Migrar a Prisma 7» (C1, C7, C11).
2. **E2E en GitHub:** `e2e.yml` con 4 *shards*, informe unido y aviso nocturno; ajustes de `playwright.config.ts` para el CI (C2, C3).
3. **Accesibilidad y rendimiento:** dependencia de axe, `16-accesibilidad.spec.ts` con las correcciones que pida, medición de la línea base de Lighthouse, `lighthouserc.json` y `calidad.yml` (C9, C10).
4. **Seguridad:** `dependabot.yml` y `codeql.yml` (C7, C8).
5. **Humo:** comprobaciones legales en el script con su prueba, `humo.yml` y la variable `PROD_WEB_URL` (C6).
6. **Carga:** guion de k6, `carga.yml` y una primera medición que ajusta los umbrales (C5).
7. **Cierre:** quitar los disparadores temporales, ADR 0010, `docs/rules/testing.md`, `docs/stack/ci.md`, una línea en `AGENTS.md`, `./scripts/check.sh` completo, skill `revisor`, PR a `develop` y, con los checks ya ejecutados, la protección de ramas (C4, C12, C13). Tras fusionar: validar la prueba de humo y el aviso nocturno.

## Riesgos
- **Pruebas que solo fallan en Linux:** fuentes, tiempos o rutas. Se corrige la causa; si es una prueba intermitente, se arregla la prueba. Nunca se excluye.
- **Duración de las E2E:** en local tardan 31 min en una sola máquina con Windows. Con 4 *shards* en Linux espero de 8 a 12 min por *shard*; si alguno queda muy por encima, se rebalancea.
- **Evento `status` de Vercel:** si Vercel cambia cómo informa a GitHub, la prueba de humo no se dispararía sola. Queda el lanzamiento a mano, y el ping de cada 3 días sigue activo.
- **Dependabot ruidoso:** con agrupación y como mucho 5 PR abiertos. Si molesta, se pasa a mensual.
- **CodeQL o axe con hallazgos previos:** los serios o críticos de axe se corrigen aquí porque C10 los exige. Los de CodeQL se clasifican: los altos se corrigen y el resto pasa a `TASKS.md` como tareas.
- **Protección de ramas:** si un nombre de check cambia más adelante, GitHub esperará para siempre un check que ya no existe. Los nombres quedan fijados en `docs/stack/ci.md`.
