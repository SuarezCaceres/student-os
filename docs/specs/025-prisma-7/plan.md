# Plan · 025 · Prisma 7 en la API

> Estado: aprobado (2026-12-17: el humano aprobó la spec con sus recomendaciones y pidió implementarla entera).

## Enfoque
Prisma 7.10.1 con el generador `prisma-client` (CommonJS) y el adaptador `@prisma/adapter-pg`. Todo lo que depende de la
URL de conexión vive en una función, `src/prisma/pg-adapter.ts`, que usan la API y las pruebas: esquema, SSL, límites y
tamaño del grupo de conexiones. La 7.11 aún no ha salido, así que `effect` se fuerza con `overrides` (P1).

## Decisiones
- **SSL:** una base remota se conecta siempre cifrada y con el certificado validado, diga o no `sslmode` la URL. Solo se
  evita en la propia máquina o con `sslmode=disable` explícito. La autoridad de Supabase va en `DATABASE_CA_CERT`.
- **Límites:** 10 conexiones por proceso (o `connection_limit` de la URL), 10 s para conseguir una, 30 s por consulta y
  300 s de inactividad, como con Prisma 6.
- **`?schema=`:** se pasa al adaptador y al `search_path`, porque el sync tiene SQL escrito a mano.
- **`prisma.config.ts`** no exige variables: `prisma generate` funciona en el CI, Render y Vercel sin base de datos.

## Cambios por área
| Área     | Archivos / módulos | Qué cambia |
|----------|--------------------|------------|
| Backend  | `prisma.config.ts`, `src/prisma/`, `src/config/env.schema.ts` | Configuración, adaptador y `DATABASE_CA_CERT` opcional |
| Backend  | `src/{profile,public,sync}/prisma-*.repository.ts` | Solo la importación de Prisma |
| Frontend | `apps/web/e2e/support/harness.ts` | Cliente de la base en las E2E; la app no cambia |
| Datos    | `prisma/schema/base.prisma` | Generador y datasource. **Sin migración** |
| CI       | `ci.yml` | Opciones nuevas de `migrate diff` y pgbouncer para C7 |

## Pruebas
| Criterio | Tipo | Dónde |
|----------|------|-------|
| C1, C2, C5 | script / CI | `package-lock.json`, `npm ci` sin variables, `scripts/auditoria-prod.mjs` |
| C3       | CI   | Job «Migraciones», probado también con un cambio de esquema sin migración |
| C4       | unit + int | Suites de la API |
| C6       | int  | `test/prisma-conexion.e2e-spec.ts` (base que acepta la conexión y no contesta) |
| C7       | int  | `test/prisma-pooler.e2e-spec.ts` con pgbouncer real en modo transacción (en el CI) |
| C8       | unit + int | `src/prisma/pg-adapter.spec.ts` y `test/prisma-conexion.e2e-spec.ts` (Postgres que exige SSL) |
| C9       | carga | Workflow «Carga» en `develop` y en la rama |
| C10      | e2e  | Promoción a `main` |

## Pasos
1. Dependencias, generador, configuración y adaptador.
2. Adaptar pruebas, arnés y CI.
3. Pruebas nuevas (C6, C7 y C8) y comparación de la carga (C9).
4. Documentación y quitar las excepciones de la auditoría.

## Riesgos
- La conexión real con Supabase solo se puede comprobar con un proyecto de Supabase: lo hace el humano antes de desplegar (P4).
