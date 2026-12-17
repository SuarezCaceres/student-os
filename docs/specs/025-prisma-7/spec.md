# Spec · 025 · Prisma 7 en la API

> Estado: **aprobada** (2026-12-17), con las recomendaciones de P1 a P4.
> Dice **qué** y **por qué**, no **cómo**. El cómo va en `plan.md`, después de aprobar esta spec.
> **Orden recomendado:** esta spec antes que la [024 (NestJS 12)](../024-nestjs-12-typescript-6/spec.md).

## Problema
- **Prisma 6 ya no tiene soporte:** los parches de seguridad terminaron el **2026-11-19** [1]. La API usa la 6.19.3 para acceder a todos los datos de los estudiantes.
- **El CI se pondrá en rojo el 2027-04-01.** Dos avisos altos (`deepmerge-ts` y `effect`) están aceptados en `scripts/auditoria-excepciones.json` solo hasta el 2027-03-31.
- **Subir a Prisma 7 no basta para quitarlos,** al contrario de lo que dicen esa excepción y `docs/TASKS.md`. La 7.10.1 corrige `deepmerge-ts`, pero fija `effect` 3.20.0, y el aviso afecta hasta la 3.22.0 [2]. Además mete `cross-spawn` 7.0.6 en las dependencias de producción, con un aviso crítico y dos altos. Los dos casos tienen arreglo (ver «Lo comprobado»).

## Objetivo
Que la API use una versión de Prisma con soporte y sin avisos altos ni críticos, sin cambiar la base de datos ni nada de lo que ve el estudiante.

## Lo comprobado
| Tema | Resultado |
|------|-----------|
| Compatibilidad | Prisma 7.10.1 admite Node 22.12 y TypeScript 5.4 o posterior. Se instala en seco con NestJS 11 y también con NestJS 12. |
| Versión que se instala | `npm install prisma` trae hoy la **8.0.0-rc.43**, que no lee `schema.prisma` [1]. Hay que fijar la 7 en `prisma`, `@prisma/client` y el adaptador. |
| Avisos de seguridad | Con `effect` forzado a `^3.22.1` (`overrides`) y `cross-spawn` actualizado a 7.1.2, la auditoría **pasa sin ninguna excepción** (probado en seco). La versión de desarrollo 7.11 ya trae `effect` 3.22.1. |
| Conexión (*driver adapter*) | Ahora es obligatorio [3]. Para Postgres se añade **`@prisma/adapter-pg`**, que usa la librería `pg`. Desaparece `datasourceUrl`, que hoy usan `PrismaService` y el arnés E2E de la web. |
| `prisma.config.ts` | Sustituye a `url` y `directUrl` del esquema [3]. `directUrl` ya no existe: la URL de ese archivo es la que usa la línea de comandos [4]. |
| `.env` | Prisma ya no lo carga solo [3]. La API no se ve afectada, porque lo carga `ConfigModule`; sí los comandos `prisma` lanzados a mano. |
| Generador | `prisma-client-js` está obsoleto. El nuevo, `prisma-client`, escribe el cliente en una carpeta del proyecto y admite CommonJS con `moduleFormat = "cjs"` [5][6]. |
| Comandos | `db push` pierde `--skip-generate` (lo usan 4 archivos de pruebas). `migrate diff` pierde `--shadow-database-url` y usa `--to-schema` en vez de `--to-schema-datamodel` (control de migraciones del CI) [7]. |
| Semillas y *middleware* | El repositorio no usa ninguno de los dos. |

### `DATABASE_URL` y `DIRECT_URL` con Supabase
- **No cambian ni de nombre ni de valor previsto.** La API sigue usando `DATABASE_URL` (pooler, puerto 6543) y los comandos de Prisma usan `DIRECT_URL` (puerto 5432), como recomienda Supabase cuando hay dos URL [8].
- `npm ci` ejecuta `prisma generate` en el CI, en Render y en Vercel. Si la configuración exige la variable con `env()`, **fallará donde no exista** [4]. Debe poder generarse sin base de datos.

### ¿Hay migración de base de datos?
**No se espera ninguna.** La guía no la pide y el esquema de datos no cambia. C3 lo comprueba; si Prisma detectara diferencias, el trabajo se detiene y se te consulta.

## Alcance
- **Incluye:**
  - `prisma` y `@prisma/client` a la 7, y `@prisma/adapter-pg` como dependencia nueva.
  - El generador nuevo, `prisma.config.ts` y `PrismaService` con el adaptador, con tiempos de espera y tamaño del grupo de conexiones explícitos.
  - Adaptar las pruebas de integración, el arnés E2E y el control de migraciones del CI.
  - Quitar las dos excepciones de `scripts/auditoria-excepciones.json` y cerrar el PR #54.
  - Actualizar `docs/stack/backend.md` y `docs/stack/ci.md`.
- **No incluye:**
  - Prisma 8, que aún no es definitiva.
  - Cambiar tablas, RLS o migraciones, ni automatizar su aplicación (sigue siendo manual).
  - Cambiar consultas, salvo lo imprescindible para que se comporten igual.
  - NestJS 12, TypeScript 6 o Node 24 (spec 024).

## Historias de usuario
- Como responsable del producto, quiero que el acceso a los datos reciba parches de seguridad, para no exponer a los estudiantes.
- Como estudiante, quiero que mis tareas, mi calendario y la sincronización sigan igual después del cambio.

## Criterios de aceptación
- **C1:** Dado el `package-lock.json` nuevo, cuando se listan `prisma`, `@prisma/client` y `@prisma/adapter-pg`, entonces los tres tienen la misma versión 7 y no queda ningún paquete de Prisma 6 ni 8 como dependencia directa.
- **C2:** Dado un entorno sin `DATABASE_URL` ni `DIRECT_URL`, cuando se ejecuta `npm ci`, entonces el cliente de Prisma se genera sin errores.
- **C3:** Dadas las migraciones actuales sin modificar, cuando corre el control de migraciones del CI, entonces no encuentra diferencias con el esquema, y sigue fallando si se cambia el esquema sin migración.
- **C4:** Dadas las pruebas unitarias y de integración de la API contra Postgres real, cuando corren, entonces pasan todas, sin borrar ni desactivar ninguna, incluidas las de sincronización, exportación y borrado de cuenta, y RLS.
- **C5:** Dada la auditoría de producción, cuando se ejecuta sin las excepciones de `effect` y `deepmerge-ts`, entonces no hay avisos altos ni críticos.
- **C6:** Dada una base que no responde, cuando la API arranca, entonces `GET /health` responde 200, `GET /health/ready` responde 503 en unos 5 segundos y ninguna petición queda esperando sin límite.
- **C7:** Dada la API conectada a un pooler en modo transacción, cuando varios usuarios leen y escriben a la vez con el sync, entonces no hay errores de conexión ni de sentencias preparadas y no se pierden registros.
- **C8:** Dada una base que exige SSL con una autoridad propia, cuando la API se conecta con el certificado configurado, entonces funciona; con un certificado que no es de confianza, la conexión se rechaza y la URL no aparece en los logs.
- **C9:** Dada la prueba de carga de la spec 023 antes y después del cambio, cuando se comparan sus informes, entonces los umbrales se cumplen y la tasa de errores no sube.
- **C10:** Dada la promoción a `main`, cuando corren las E2E, entonces pasan todas sin excluir ninguna.

## Casos límite y errores
- **SSL:** el cliente nuevo valida el certificado y rechaza los que Prisma 6 ignoraba (`P1010`) [3]. Con `sslmode=require` en la URL, `pg` también lo valida [9], y Supabase usa su propia autoridad [10]. **Es el fallo más probable al desplegar.** No se debe resolver desactivando la validación.
- **Sin SSL por descuido:** Supabase acepta por defecto conexiones sin cifrar [10]. Hay que comprobar que la conexión de producción va cifrada.
- **Esperas sin límite:** el límite de conexión pasa de 5 segundos a ninguno, y las conexiones inactivas se cierran a los 10 segundos en vez de a los 300 [11]. Hay que fijar los valores.
- **`?schema=` en la URL:** el adaptador no lo lee, y las consultas SQL a mano no usan su opción `schema` [12]. Las pruebas usan esquemas privados y el sync tiene SQL a mano: sin adaptarlas, buscarían las tablas en `public`. Producción usa `public`.
- **Código protegido:** cambiar de generador modifica la importación de Prisma en `prisma-account.repository.ts` (borrado y exportación de cuenta). Necesita tu permiso (P3).

## Riesgos y cómo volver atrás
- **Riesgo medio-alto:** cambia la capa que lee y escribe todos los datos. El mayor riesgo es la conexión real con Supabase, que las pruebas no reproducen del todo.
- **Vuelta atrás en el código:** revertir el PR. Como la base no cambia, Prisma 6 sigue funcionando con los mismos datos.
- **Vuelta atrás en producción:** «Rollback» en Render reutiliza el build anterior y sus variables [13]. Hay que comprobar antes que ese build siga guardado.

## Impacto en producción
- Render compila desde `main` y solo cuando tú lo lanzas (`autoDeploy: false`). No cambia el comando de compilación previsto ni hay que ejecutar nada en Supabase.
- Puede hacer falta **una variable nueva** con el certificado público de Supabase o un ajuste en `DATABASE_URL`. Lo harías tú en el panel, antes de desplegar.
- Despliega en un momento de poco uso, **sin mezclarlo con otros cambios de la API**. Después, lanza la prueba de humo: `/health/ready` confirma la conexión con la base.

## Qué conviene hacer antes
**Esta, antes que la 024.** Prisma 6 ya no recibe parches y hay una fecha límite; NestJS 11 sigue recibiéndolos. Prisma 7 no necesita Node 24, TypeScript 6 ni NestJS 12. Objetivo: tenerla en producción antes del **2027-03-31**.

## Preguntas abiertas
- **P1 · ¿Qué hacemos con el aviso de `effect`?** Recomendación: **esperar a Prisma 7.11 si sale antes de implementar; si no, forzar `effect` con `overrides`** y quitarlo cuando Prisma lo corrija. No conviene alargar la excepción.
- **P2 · ¿Pasamos ya al generador nuevo?** Recomendación: **sí**. El antiguo desaparecerá y así se cambian las importaciones una sola vez.
- **P3 · ¿Apruebas `@prisma/adapter-pg` y el cambio de importación en el código de borrado y exportación de cuenta?** Recomendación: **sí a ambos**. El adaptador es obligatorio y el otro cambio no toca la lógica.
- **P4 · ¿Cómo validamos la conexión real antes de producción?** Recomendación: **que pruebes tú la API en local contra un proyecto de Supabase vacío y temporal**, con el pooler y SSL. No hay *staging* y las pruebas solo lo simulan.

## Sin comprobar
- Que el código funcione con Prisma 7: solo se probaron la instalación en seco y la auditoría.
- El comportamiento con el pooler de Supabase en modo transacción. El adaptador no pone nombre a las sentencias por defecto [12], lo que **hace suponer** que es compatible; C7 lo debe confirmar.
- Que `pgbouncer=true` sea inofensivo para `pg`. Supabase lo mantiene en su ejemplo [8].
- Los valores reales de `DATABASE_URL` y `DIRECT_URL`, y si llevan `sslmode` o `schema` (no se consultó ningún panel ni archivo `.env`).

## Fuentes
Consultadas el 2026-12-17. Las versiones y dependencias salen de `npm view`.
1. Estado de las versiones de Prisma: https://www.prisma.io/docs/orm/release-status.md
2. Avisos: https://github.com/advisories/GHSA-7589-6fvf-x4pw · https://github.com/advisories/GHSA-ggr8-5vv4-36mx · `cross-spawn`: https://github.com/advisories/GHSA-ghv9-86vm-4v8m, https://github.com/advisories/GHSA-m6qr-m48x-3xhh y https://github.com/advisories/GHSA-w3gc-668g-rf8f (estos tres, según `npm audit`)
3. Guía de migración a Prisma 7: https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7
4. `prisma.config.ts`: https://www.prisma.io/docs/orm/reference/prisma-config-reference
5. Generadores: https://www.prisma.io/docs/orm/prisma-schema/overview/generators
6. Prisma 7 en NestJS: https://docs.nestjs.com/recipes/prisma
7. Comandos de Prisma: https://www.prisma.io/docs/orm/reference/prisma-cli-reference
8. Prisma en Supabase: https://supabase.com/docs/guides/database/prisma
9. SSL en `pg`: https://github.com/brianc/node-postgres/blob/master/packages/pg-connection-string/README.md
10. SSL en Supabase: https://supabase.com/docs/guides/platform/ssl-enforcement
11. Grupo de conexiones: https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections/connection-pool
12. Código del adaptador (rama `v7`): https://raw.githubusercontent.com/prisma/orm/v7/packages/adapter-pg/src/pg.ts
13. Rollback en Render: https://render.com/docs/rollbacks
