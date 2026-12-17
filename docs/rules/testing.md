# Reglas de pruebas

Mandan sobre cualquier skill de pruebas de terceros.

## Qué probar
| Tipo        | Qué cubre                                  | Dónde vive                                  |
|-------------|--------------------------------------------|---------------------------------------------|
| Unitarias   | Funciones, servicios y componentes aislados | Junto al código: web y shared `*.test.ts(x)` (Vitest), api `*.spec.ts` (Jest) |
| Integración | Endpoints del API con Postgres embebido     | `apps/api/test/*.e2e-spec.ts` (+ `helpers/`) — `npm run test:e2e -w @student-os/api` |
| E2E         | Flujos completos de usuario en el navegador, con Supabase y Google simulados | `apps/web/e2e/*.spec.ts` (Playwright) y harness en `apps/api/test/e2e-harness/` — `npm run test:e2e -w @student-os/web` |
| Accesibilidad | axe sobre la landing y las 7 pantallas, en claro y oscuro: ninguna infracción seria ni crítica | `apps/web/e2e/16-accesibilidad.spec.ts` (forma parte de las E2E) |
| Rendimiento | Lighthouse en móvil sobre la landing compilada, con umbrales | `lighthouserc.json` — solo en GitHub (`calidad.yml`) |
| Carga       | Sync con 10, 25 y 50 estudiantes simultáneos contra el stack local (nunca producción) | `apps/api/test/carga/sync.k6.js` — solo en GitHub, a mano (`carga.yml`) |
| Humo        | Producción responde tras desplegar (solo lectura) | `scripts/verificar-produccion.mjs` — `humo.yml` |

> Mapa adaptado al proyecto (decisión del humano, 2026-11-23): se conservan las carpetas existentes en vez de mover las pruebas a `tests/`.

- Cada funcionalidad nueva lleva unitarias para su lógica, al menos una de integración por endpoint nuevo y al menos una E2E por cada criterio de aceptación visible para el usuario.
- Cada bug corregido lleva una prueba que fallaba antes del fix.
- Una pantalla o componente nuevo debe pasar `16-accesibilidad.spec.ts`: si la pantalla es nueva, se añade a su recorrido.

## Dónde corren (spec 023, ADR 0010)
- **En local, antes de cada commit:** `./scripts/check.sh --commit`, solo lint y tipos (lo lanza el hook; decisión del humano, 2026-12-17). `--rapido` (todo menos E2E) y la verificación completa son **opcionales**. Mientras desarrollas, ejecuta solo las pruebas del código que tocas. Si la rama añade o modifica pruebas E2E, ejecuta solo esos archivos en local (`npx playwright test e2e/NN-*.spec.ts` desde `apps/web`). No lances las E2E completas a mano en ramas de trabajo: corren en la promoción a `main` y cada noche.
- **En GitHub, cada PR a `develop`:** compilación, lint, unitarias, integración, migraciones y auditoría de dependencias. Obligatorio para fusionar.
- **En GitHub, PR de promoción a `main`:** además, las E2E completas (con axe) y Lighthouse. Obligatorio para fusionar. CodeQL informa.
- **Cada noche:** las E2E sobre `develop`; si fallan, se abre un issue `e2e-nocturna` que hay que resolver antes de promover.
- Detalle de cada workflow, sus nombres y cómo leer los resultados: `docs/stack/ci.md`.

## Cómo escribirlas
- Estructura AAA: Arrange, Act, Assert. Una idea por prueba.
- Nombres que describan el comportamiento: `rechaza_email_duplicado`, no `test1`.
- Prueba el comportamiento, no la implementación interna.
- Los datos de prueba se crean dentro de la prueba o con fixtures/factories. No dependas del orden de ejecución.
- Sin servicios externos reales: usa mocks o contenedores. Nunca la BD de producción.

## Prohibido
- Borrar, saltar (`skip`) o debilitar una prueba para que pase. Si una prueba está mal, explícalo y pregunta.
- Dar por terminada una tarea sin el CI del PR en verde en GitHub: el commit solo comprueba lint y tipos.
- Escribir pruebas que solo comprueban que «no lanza error».

## Fallos conocidos (`test.fail`)
- Una prueba puede marcarse como fallo conocido (`test.fail` en Playwright, `it.failing`/`test.failing` en Jest o Vitest) **solo si existe un bug con su id en `docs/TASKS.md`**, y el nombre o el motivo de la marca cita ese id (p. ej. `BUG-01`).
- Al corregir el bug, quita la marca en el mismo cambio y mueve la tarea a «Hecho». Si la prueba pasa estando marcada, el runner avisa: no lo ignores.
- Marcar una prueba así no es «saltarla»: la aserción sigue activa y debe describir el comportamiento correcto.

## Pruebas inestables (flaky)
- Si una prueba falla de forma intermitente, no la reintentes hasta que pase: regístrala en `docs/TASKS.md` y avisa.

## Lecciones aprendidas
- 2026-12-11 · La E2E 09c fallaba a veces en CI porque medía la posición de la lista respecto a la ventana, y la página se movía al aparecer arriba el aviso de sincronización → Cuando una prueba comprueba que algo «no se mueve», mide respecto a su contenedor, no a la ventana. La causa se encontró en la captura del informe de GitHub, no reintentando.
- 2026-11-23 · Se informó «lint sin errores» tras ver solo las últimas líneas de la salida (`| tail`), y el lint del API fallaba en el CI → Comprueba siempre el **código de salida** del comando (`echo $?`, `./scripts/check.sh`) y no concluyas a partir de un fragmento de la salida.
