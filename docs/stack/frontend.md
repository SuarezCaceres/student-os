# Stack del frontend

> Fase 3 (2026-11-23): despliegue (Vercel + Render + Supabase), mapa de pruebas y pre-commit **confirmados por el humano**; el resto se dedujo del código.

| Aspecto            | Elección                                                        | Versión          |
|--------------------|-----------------------------------------------------------------|------------------|
| Lenguaje           | TypeScript                                                      | ~7.0.2           |
| Framework          | React                                                           | ^19.3            |
| Bundler            | Vite (+ `@vitejs/plugin-react`)                                 | ^8.3             |
| Estilos / UI       | Tailwind CSS v4 (`@tailwindcss/vite`), `clsx`, `tailwind-merge`, `lucide-react`, `canvas-confetti` | ^4.3 |
| Animación          | `motion` (`motion/react`). En la navegación (`components/layout/`, spec 019) se usa con `LazyMotion` + `m.*` y las funciones de `domMax` se cargan con `import()` dinámico en un trozo aparte; siempre bajo `MotionConfig reducedMotion="user"` | ^15.0 |
| Estado             | Estado de la app en un único `AppState` (`useSyncedAppState`: caché en `localStorage` + sync) + `syncStore` | — |
| Persistencia local | `localStorage` + IndexedDB (`idb-keyval`)                        | ^6.3             |
| Cliente HTTP / BD  | `src/services/api.ts` (API propia) y `@supabase/supabase-js` (auth) | ^2.119       |
| Validación         | `zod` + tipos de `@student-os/shared`                           | ^4.6             |
| Linter             | oxlint (`.oxlintrc.json` en la raíz)                            | ^1.90            |
| Pruebas unitarias  | Vitest + Testing Library + jsdom + fake-indexeddb               | ^5.1             |
| Pruebas E2E        | Playwright (`apps/web/e2e`, stack simulado)                     | ^1.65            |
| Gestor de paquetes | npm workspaces (Node >= 22.12; CI, Render y `.nvmrc` en 22)             | npm 11           |
| Despliegue         | Vercel, **Root Directory `apps/web`** (config en `apps/web/vercel.json`) | —       |

## Comandos
Se ejecutan desde la raíz del repo.

| Acción        | Comando                                              |
|---------------|------------------------------------------------------|
| Desarrollo    | `npm run dev:web` (Vite en `http://localhost:5173`)  |
| Build         | `npm run build -w @student-os/web` (`tsc -b && vite build`) |
| Lint          | `npm run lint -w @student-os/web`                    |
| Tipos         | `npm exec -w @student-os/web -- tsc -b`              |
| Pruebas       | `npm run test -w @student-os/web` (Vitest)           |
| E2E           | `npm run test:e2e -w @student-os/web` (levanta el stack simulado, ~2 min; la primera vez: `npx playwright install chromium`) |
| Stack simulado a mano | `npm run e2e:stack -w @student-os/web`       |

Los puertos del E2E (`54340`-`54343`, `3100`, `5293`, `5294`) se desplazan con la variable `E2E_PORT_OFFSET` (p. ej. `E2E_PORT_OFFSET=2000 npm run test:e2e -w @student-os/web`) para correr varias sesiones a la vez; detalle en `docs/stack/backend.md`. No escribas puertos a fuego en las pruebas: importa `PORTS`, `WEB`, `API`… de `e2e/support/harness.ts`.

## Estructura de carpetas en `apps/web/`
```
src/
  components/     UI por módulo: account, auth, calendar, common, dashboard, gym, kanban,
                  landing, layout, learning, legal, quick-add, sync, university
  hooks/          useSyncedAppState
  services/       api.ts, supabase.ts, googleCalendar.ts, googleCloud.ts
  sync/           motor de sincronización: engine, syncStore, cola en IndexedDB, backup,
                  leader, hash; adapters/ (kanban, university, learning, gym, calendar, profile)
  types/  utils/  data/  assets/
e2e/              pruebas Playwright (01-nocloud … 04-two-devices) y support/harness
```
`src/App.tsx` concentra el `AppState` y el cableado: solo se edita con cuidado (ver `docs/project/ARCHITECTURE.md`).

## Skills de terceros instaladas
| Skill                      | Para qué                                   | Fuente |
|----------------------------|--------------------------------------------|--------|
| `ui-ux-pro-max`            | Guías de UI/UX, accesibilidad, responsive y paletas | `.agents/skills/ui-ux-pro-max/` |
| `frontend-design`          | Dirección estética y tipografía en pantallas nuevas | `.agents/skills/frontend-design/` |
| `design-taste-frontend`    | Solo landing y páginas de marketing (`components/landing/`) | `.agents/skills/design-taste-frontend/` |
| `playwright-best-practices`| Técnica de pruebas E2E (vía skill `pruebas-proyecto`) | `.agents/skills/playwright-best-practices/` |

Asignadas en la Fase 5 (2026-11-23) y enlazadas desde `frontend-proyecto` y `pruebas-proyecto`. Si contradicen `docs/rules/frontend.md` o `PRODUCT.md`, gana lo del proyecto.

## Capturas de la landing (Hero y tarjetas de módulos)
Las imágenes de `apps/web/public/landing/` son capturas **reales** de la app con datos ficticios; no se editan a mano.
- **Regenerar** (tras cambiar la interfaz de Resumen, Gym, Horario, Quehaceres o Kanban): levantar el stack E2E (`npm run e2e:stack -w @student-os/web`), ejecutar `node scripts/capture-landing.mjs [hero|modules]` y apagar el stack (`POST http://127.0.0.1:54343/shutdown`). Genera el Hero (4 imágenes) y los módulos (48: 4 módulos × 3 pantallas × PC/teléfono × claro/oscuro, ≈ 4 MB).
- **Datos:** `scripts/landing-seed.mjs` (siembra por la API de sync; las fechas son relativas a hoy). Nunca datos reales.
- **Contenido del popup:** `components/landing/modules/modulesShowcase.ts`; una prueba unitaria comprueba que existen las 48 capturas.
- **Animación de la landing:** librería `motion` (solo en `components/landing/`); respeta `prefers-reduced-motion`.
