# Plan · 024 · NestJS 12 con TypeScript 6 en la API

> Estado: aprobado (2026-12-17: el humano aprobó la spec con sus recomendaciones y pidió implementarla entera).

## Enfoque
Dos PR para saber qué falla si algo falla: primero Node 24 en todas partes y después NestJS 12, TypeScript 6 y Jest 30
juntos, porque se exigen entre sí. La API sigue compilando a CommonJS; Node 24 carga con `require` los paquetes ESM de Nest.

## Cambios por área
| Área     | Archivos / módulos | Qué cambia |
|----------|--------------------|------------|
| Node     | `.nvmrc`, `render.yaml`, `engines`, `@types/node` | De 22 a 24 |
| Backend  | `apps/api/package.json`, `tsconfig*.json`, configuración de Jest | Versiones y opciones que pide TypeScript 6 |
| Backend  | `apps/api/src` | Solo lo que obligue Nest 12 |
| Frontend | — | No cambia |
| Datos    | — | Sin migración |

## Pruebas
| Criterio | Tipo | Dónde |
|----------|------|-------|
| C1, C2   | CI   | `npm ci`, `npm ls`, compilación y tipos |
| C3       | unit | `src/config/node-version.spec.ts` |
| C4       | unit + int | Suites de la API en el CI con Node 24 |
| C5       | int  | API compilada y arrancada con `npm run start` |
| C6, C7, C8 | int | `test/app.e2e-spec.ts` y `test/public.e2e-spec.ts` |
| C9       | e2e  | Promoción a `main` |

## Pasos
1. PR de Node 24.
2. PR de NestJS 12, TypeScript 6 y Jest 30, con las pruebas que falten de C5 a C8.

## Riesgos
- Si Jest no carga Nest 12 sin opciones experimentales, se usa la mínima necesaria y se documenta.
