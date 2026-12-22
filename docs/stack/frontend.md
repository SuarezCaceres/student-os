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
| Gestor de paquetes | npm workspaces (Node >= 24.9; CI, Render y `.nvmrc` en 24)             | npm 11           |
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

**Capturas de las E2E (`E2E_EVIDENCIA`):** las que hace `evidence()` van a `apps/web/e2e/.results/evidencia/`, que git ignora y Playwright vacía al empezar cada ejecución. Para actualizar las versionadas de `docs/qa/evidence/` (al cerrar una spec, por ejemplo), pídelo expresamente y solo con el archivo que toque: `E2E_EVIDENCIA=1 npx playwright test e2e/NN-*.spec.ts` desde `apps/web`. Cualquier otro valor equivale a no ponerla.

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
  test/fixtures/  datos de ejemplo que solo usan las pruebas (`initialData`)
e2e/              pruebas Playwright (01-nocloud … 04-two-devices) y support/harness
```
`src/App.tsx` concentra el `AppState` y el cableado: solo se edita con cuidado (ver `docs/project/ARCHITECTURE.md`).

`src/AppRoot.tsx` es la entrada: sin sesión solo descarga la landing; `App.tsx` va en otro archivo que se pide al haber sesión y sigue montada hasta el final del cierre de sesión. Lo que importe la landing no debe arrastrar la app, el motor de sync ni zod (por eso `googleLogin.ts` usa `@student-os/shared/googleScopes`).

`src/appViews.ts` reúne las pestañas y ventanas que van en su propio archivo (`lazyView` y `lazyDialog`, en `utils/lazyComponent.ts`). «Resumen» y «Quehaceres» siguen en el de `App.tsx` porque son las pestañas de entrada. Al entrar, `preloadAppViews` descarga el resto cuando el navegador queda libre, y lo ya descargado se pinta sin pasar por la carga. Una pestaña o ventana grande nueva se añade ahí, también a la lista de precarga; `App.tsx` no debe importar el componente real (los tipos, con `import type`).

## Skills de terceros instaladas
| Skill                      | Para qué                                   | Fuente |
|----------------------------|--------------------------------------------|--------|
| `ui-ux-pro-max`            | Guías de UI/UX, accesibilidad, responsive y paletas | `.agents/skills/ui-ux-pro-max/` |
| `frontend-design`          | Dirección estética y tipografía en pantallas nuevas | `.agents/skills/frontend-design/` |
| `design-taste-frontend`    | Solo landing y páginas de marketing (`components/landing/`) | `.agents/skills/design-taste-frontend/` |
| `playwright-best-practices`| Técnica de pruebas E2E (vía skill `pruebas-proyecto`) | `.agents/skills/playwright-best-practices/` |

Asignadas en la Fase 5 (2026-11-23) y enlazadas desde `frontend-proyecto` y `pruebas-proyecto`. Si contradicen `docs/rules/frontend.md` o `PRODUCT.md`, gana lo del proyecto.

## Landing (spec 022)
- **Tema propio, siempre oscuro:** `LandingPage` pone la clase `landing-theme` en `<html>` mientras se ve (`landingTheme.ts`) y la quita al entrar a la app. Esa clase redefine los tokens (`--bg`, `--ink`, `--action`…) en `src/index.css`, así que también la usan los popups abiertos por portal. Titulares en Georgia (`font-serif`), cuerpo en Plus Jakarta Sans. La app interna nunca tiene esa clase.
- **Teléfono del Hero:** se dibuja en código (`components/landing/phone/`): guion en `dayScript.ts`, bucle en `useDayLoop.ts` (se pausa con botón, fuera de pantalla o con la pestaña oculta) y una pantalla por momento en `phone/screens/`, que reutiliza «Para qué sirve». No usa capturas.
- **Aparición al hacer scroll:** `motion/Reveal.tsx` (`whileInView`, una sola vez); con «reducir movimiento» se pinta sin animar.
- **Animación:** librería `motion`, siempre bajo `MotionConfig reducedMotion="user"`. En pruebas unitarias, jsdom no corre fotogramas: las salidas de `AnimatePresence` no terminan, así que se comprueban atributos (`data-step`, `data-moment`…) y el texto visible lo comprueba el E2E 15.

- **Peso:** las fuentes de Google no bloquean el primer pintado (`index.html`) y el logo de la interfaz es `logo-96.png` (5 KB); `logo.png` (444 KB) es el original, no lo uses en pantallas.
- **Carga por partes:** al abrir solo se descargan la barra, el Hero y el acceso. Las secciones y el pie van en `LandingBelowFold.tsx`, que `useBelowFold.ts` pide cuando la página ha cargado y el navegador está libre, o antes si la persona baja, pulsa un enlace a una sección, recarga o vuelve atrás. Una sección nueva se añade ahí, no en `LandingPage`. `main.tsx` pinta de forma síncrona para que el navegador recupere la altura al recargar o volver atrás.
- **Supabase bajo demanda:** `services/supabase.ts` solo descarga la librería si hay una sesión guardada, al volver de Google (`?code=`), al abrir el acceso o si se entra desde otra pestaña. Quien solo mira la landing no la descarga.

## Capturas de la landing (tarjetas de módulos)
Las imágenes de `apps/web/public/landing/modules/` son capturas **reales** de la app con datos ficticios; no se editan a mano. La landing muestra siempre las oscuras.
- **Regenerar** (tras cambiar la interfaz de Resumen, Gym, Horario o Quehaceres): levantar el stack E2E (`npm run e2e:stack -w @student-os/web`), ejecutar `node scripts/capture-landing.mjs` y apagar el stack (`POST http://127.0.0.1:54343/shutdown`). Genera 48 imágenes (4 módulos × 3 pantallas × PC/teléfono × claro/oscuro, ≈ 4 MB) y las 4 portadas reducidas.
- **Portadas reducidas:** `{modulo}-1-desktop-dark-720.jpg` es la portada de cada tarjeta a 720 px de ancho (≈ 125 KB las cuatro, frente a ≈ 350 KB a 1440 px). `ModuleCard` la usa siempre por debajo de 480 px y, desde ahí, el navegador elige con `srcSet` y `sizes`; si cambia la rejilla de `ModulesSection`, revisa `COVER_SIZES`. Para rehacer solo estas a partir de las capturas existentes, sin stack: `node scripts/capture-landing.mjs --solo-portadas`.
- **Datos:** `scripts/landing-seed.mjs` (siembra por la API de sync; las fechas son relativas a hoy). Nunca datos reales.
- **Contenido del popup:** `components/landing/modules/modulesShowcase.ts`; las pruebas unitarias comprueban que existen las 48 capturas y las 4 portadas reducidas.
