# Spec · 024 · NestJS 12 con TypeScript 6 en la API

> Estado: **aprobada** (2026-12-17), con las recomendaciones de P1 a P3.
> Dice **qué** y **por qué**, no **cómo**. El cómo va en `plan.md`, después de aprobar esta spec.
> **Orden recomendado:** primero la [025 (Prisma 7)](../025-prisma-7/spec.md) y después esta. El motivo está en «Qué conviene hacer antes».

## Problema
- La API usa NestJS 11 y TypeScript 5.9. NestJS 12 ya es la versión principal (`latest` = 12.7.2), y la 11 queda en la etiqueta `legacy`. **No es urgente:** la 11 sigue recibiendo parches (11.2.14 salió el 2026-12-16).
- No se puede subir por partes. `@nestjs/schematics` 12 exige TypeScript 6, así que hay que cambiar a la vez todos los `@nestjs/*` y TypeScript. Por eso el PR #52 no puede pasar.
- **El cambio arrastra la versión de Node.** NestJS 12 se publica solo como módulos ESM. La API puede seguir en CommonJS y arrancar con Node 22, pero **Jest solo puede cargar esos paquetes con Node 24.9 o posterior** [1][2]. El CI, Render y `.nvmrc` usan Node 22, que deja de tener soporte el **2027-04-30** [3].

## Objetivo
Que la API corra con NestJS 12, TypeScript 6 y una versión de Node con soporte, sin que el estudiante note nada: mismas rutas, respuestas, límites y sincronización.

## Lo comprobado
| Tema | Resultado |
|------|-----------|
| Paquetes `@nestjs/*` | Hay 8. `common`, `core`, `platform-express` y `testing` tienen 12.7.2; `cli` 12.0.15, `schematics` 12.0.17 y `config` 12.1.1. **`throttler` no tiene versión 12**, pero la 6.8.0 instalada ya admite Nest 12. |
| `nestjs-pino` | La 4.6.1 actual solo admite hasta Nest 11. Hace falta la **5.3.2**, que admite 11 y 12, `pino` 10 y `pino-http` 11 (ya instalados). |
| Jest | Hay que pasar de 29 a **30.4 o posterior** [4]. Jest 29.7 falla al cargar un paquete solo ESM, incluso con Node 26 (probado). `ts-jest` 29.4.15 admite Jest 30 y TypeScript menor que 7. |
| Instalación en seco | Con TypeScript 5.9, npm la rechaza (`ERESOLVE`). Con TypeScript 6 se resuelve, pero **deja Nest 11 y Nest 12 instalados a la vez**; tras `npm dedupe` queda solo el 12. |
| TypeScript 6 en la API | Con el `tsconfig` actual da dos errores: `moduleResolution: node` y `baseUrl` están obsoletos. Sin `baseUrl` y con `moduleResolution: bundler`, el código actual **pasa los tipos sin tocar nada más** (probado con Nest 11). |
| TypeScript en `shared` y la web | `shared` ya usa 6.0.3. La web usa 7.0.2 y no cambia: cada paquete tiene su propia versión. La API no puede ir a la 7 porque `ts-jest` pide una menor que 7 y TypeScript 7.0 no trae la API que usan estas herramientas [5]. |
| Validación | La API no usa `class-validator` ni Joi: valida con zod y una función propia. El cambio de `validationSchema` de `@nestjs/config` no le afecta. |

## Alcance
- **Incluye:**
  - Los `@nestjs/*` a la 12 (salvo `throttler`), `nestjs-pino` 5, TypeScript 6 y Jest 30 en `apps/api`.
  - Node 24 en `.nvmrc`, `render.yaml`, `engines` y `@types/node` de la API, y por tanto en el CI.
  - Los ajustes de `tsconfig` que pide TypeScript 6, sin silenciar avisos con `ignoreDeprecations`.
  - Actualizar `docs/stack/backend.md` y cerrar los PR #52 y #53.
- **No incluye:**
  - Pasar la API a ESM ni cambiar Jest por Vitest.
  - Cambiar rutas, el contrato o la base de datos. **No hay migraciones de BD.**
  - Cambiar TypeScript en la web o en `shared`.
  - Prisma 7 (spec 025).

## Historias de usuario
- Como responsable del producto, quiero que la API use versiones con soporte, para recibir correcciones de seguridad sin una migración de urgencia.
- Como estudiante, quiero que mis datos y mi sesión sigan igual después del cambio.

## Criterios de aceptación
- **C1:** Dado el `package-lock.json` nuevo, cuando se listan los `@nestjs/*`, entonces `common`, `core`, `platform-express`, `testing`, `config`, `cli` y `schematics` están en la 12, no queda ninguna copia de la 11 y `npm ci` termina sin `--force` ni `--legacy-peer-deps`.
- **C2:** Dada la API, cuando se ejecutan la compilación y los tipos, entonces pasan con TypeScript 6, sin `ignoreDeprecations`, y la web y `shared` conservan su versión.
- **C3:** Dado el repositorio, cuando se comparan `.nvmrc`, `render.yaml`, `engines` y el CI, entonces todos piden Node 24 y una prueba falla si dejan de coincidir.
- **C4:** Dadas las pruebas unitarias y de integración de la API, cuando corren en el CI con Node 24, entonces pasan todas, sin borrar ni desactivar ninguna.
- **C5:** Dada la API compilada, cuando arranca con `npm run start` (como en Render), entonces `GET /health` y `GET /health/ready` responden 200 y una ruta protegida sin token responde 401.
- **C6:** Dada una petición con JSON mal formado, otra de más de 1 MB y otra que supera el límite de uso, entonces responden 400, 413 y 429 con el mismo formato que hoy y `Retry-After` en la última.
- **C7:** Dada una petición con cabecera `Authorization` y con `?code=` en la URL, cuando se registra, entonces el log no contiene el token ni el código.
- **C8:** Dado un usuario con Google vinculado, cuando borra su cuenta, entonces se ejecuta el borrado de Google antes que el de sus datos, como hoy.
- **C9:** Dada la promoción a `main`, cuando corren las E2E, entonces pasan todas sin excluir ninguna.

## Casos límite y errores
- **Dos versiones de Nest a la vez:** la API podría compilar y fallar al arrancar. C1 lo impide.
- **Orden de arranque y apagado:** Nest 12 llama a `onModuleInit` y `onModuleDestroy` por niveles [1]. La API registra ahí el borrado de Google y cierra Prisma. C5 y C8 lo cubren.
- **Errores HTTP:** Nest 12 rehace cómo el adaptador traduce los errores [1]. C6 lo cubre.
- **Una prueba de la web puede fallar con Node 24:** `leaderAndBadge.test.ts` supone que Node no trae `navigator.locks`, y existe desde Node 24.5 [6]. Ya falla con Node 26. **Está en la zona protegida de sync**: corregir la prueba necesita tu permiso (P2).

## Riesgos y cómo volver atrás
- **Riesgo medio:** cambian a la vez el framework, el compilador, las pruebas y Node. Para acotarlo, el plan debe subir Node en un PR propio y Nest en otro.
- **Vuelta atrás en el código:** revertir el PR. No hay cambios en la base, así que no hay datos que recuperar.
- **Vuelta atrás en producción:** «Rollback» en Render reutiliza el build anterior y sus variables, sin recompilar [7]. Cuántos builds guarda depende del plan; hay que comprobarlo antes de desplegar.

## Impacto en producción
- Render compila la API desde `main` y solo cuando tú lo lanzas (`autoDeploy: false`). Fusionar no cambia nada por sí solo.
- `NODE_VERSION` pasa de 22 a 24. Si está puesta a mano en el panel de Render, cámbiala allí también: manda sobre `.nvmrc` [8].
- La web no cambia, pero Vercel ejecuta `npm ci` en todo el monorepo: comprueba que su versión de Node cumpla los `engines` nuevos.
- Tras desplegar, lanza a mano la prueba de humo (`humo.yml`).

## Qué conviene hacer antes
**Primero Prisma 7 (025).** Prisma 6 ya no tiene soporte y sus excepciones de seguridad caducan el 2027-03-31; NestJS 11 sigue recibiendo parches. Además, Prisma 7 funciona con Node 22, NestJS 11 y TypeScript 5.9. La instalación en seco se resuelve en ambos órdenes: nada obliga a hacerlas juntas, y por separado es más fácil saber qué falló. Conviene cerrar esta antes del **2027-04-30**, cuando Node 22 se queda sin soporte.

## Preguntas abiertas
- **P1 · ¿Subimos a Node 24 o cambiamos Jest por Vitest?** Recomendación: **Node 24**. Hay que dejar Node 22 de todos modos, y Vitest obliga a rehacer las pruebas de la API.
- **P2 · ¿Permites corregir `leaderAndBadge.test.ts`?** Recomendación: **sí**, solo la prueba (que simule la ausencia de `navigator.locks`), sin tocar el motor de sync.
- **P3 · ¿Apruebas los cambios de dependencias del alcance?** Recomendación: **sí**. No se añade ninguna nueva; todas son subidas de versión.

## Sin comprobar
- Que la API arranque y pase sus pruebas con NestJS 12: solo se probaron la instalación en seco y los tipos con Nest 11.
- Si Jest 30 necesita `--experimental-vm-modules` para cargar Nest 12. La documentación de Jest no lo aclara en ese apartado [2].
- Hasta cuándo tendrá soporte NestJS 11: su página de soporte no da fecha [9].
- Qué versión de Node hay configurada en los paneles de Render y Vercel (no se consultaron).

## Fuentes
Consultadas el 2026-12-17. Las versiones y compatibilidades salen de `npm view`.
1. Guía de migración de NestJS 12: https://docs.nestjs.com/migration-guide
2. Jest y módulos ESM: https://jestjs.io/docs/ecmascript-modules
3. Calendario de Node: https://raw.githubusercontent.com/nodejs/Release/main/schedule.json
4. Cambios de Jest (30.4.0): https://raw.githubusercontent.com/jestjs/jest/main/CHANGELOG.md
5. TypeScript 7.0: https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/ · TypeScript 6.0: https://www.typescriptlang.org/docs/handbook/release-notes/typescript-6-0.html
6. `navigator.locks` en Node 24: https://nodejs.org/docs/latest-v24.x/api/globals.html
7. Rollback en Render: https://render.com/docs/rollbacks
8. Versión de Node en Render: https://render.com/docs/node-version
9. Soporte de NestJS: https://docs.nestjs.com/support-policy
