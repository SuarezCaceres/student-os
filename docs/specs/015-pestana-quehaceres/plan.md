# Plan · 015 · Pestaña «Quehaceres», pendientes primero y resueltos aparte

> Estado: **aprobado** por el humano el 2026-12-05 (incluido el uso de agentes en paralelo) e implementado en `feat/014-quehaceres-deslizables`
> Spec aprobada por el humano el 2026-12-05 con mis elecciones 🧭 por defecto (gráfica abierta arriba, sin animación de salida, «Cumplidos» plegada y «No cumplidos» que se abre sola, pestaña en segundo lugar).
> Solo presentación y navegación: **sin cambios de contrato, sync, API, migraciones ni dependencias**.

## Enfoque
1. **Pestaña nueva.** `NavTab` suma `'chores'` y `navTabs.ts` la coloca tras «Resumen» (icono `ListChecks`). Las dos barras ya se construyen desde `visibleNavTabs`, así que aparece en ambas; con 7 pestañas la barra inferior pasa a **solo iconos bajo 420 px** (hoy 360) y la superior colapsa las etiquetas inactivas bajo 1280 px si 1024 px no cabe (se mide, no se supone).
2. **`ChoresCard.tsx` se queda con su nombre** y pasa a ser el contenido de la pestaña (los tests que ya la usan no tienen que cambiar de importación). Orden de arriba abajo: encabezado (título, «Editar», contador) → **gráfica «Tu semana» siempre abierta** → mensaje y barra de meta → «Hoy no puedo» → **«Pendientes»** → secciones **«Cumplidos hoy (N)»** y **«No cumplidos (N)»** → «Ver historial».
3. **La tarjeta deslizable pasa a ser solo de pendientes.** `ChoreSwipeCard` pierde sus estados «cumplido» y «no cumplido» (color verde/gris, motivos, «Deshacer»): una tarjeta que se resuelve sale de la lista y se vuelve **una fila** en la sección que le toca. Como la lista se deriva de `summary.items` filtrando `state === 'pending'` y ya viene ordenada por `order`, «los siguientes suben» y «Deshacer devuelve a su posición original» salen **gratis**, sin lógica nueva ni cambios en `utils/chores.ts`.
4. **Los motivos viven en la fila de «No cumplidos»**, fuera de la zona deslizable. Eso también debería evitar el problema abierto de la prueba táctil 9l (el toque sobre un chip justo después de arrastrar no producía `click`): el chip ya no comparte superficie con el gesto. Si persiste, se investiga en esa fase y no se da por resuelto.
5. **Pestaña inicial: función pura** `chooseStartTab({ ready, pendingCount, hard, navigated })` en `utils/startTab.ts` con su prueba; `App.tsx` solo la llama en un efecto de una sola vez. Cualquier cambio de pestaña por la persona marca `navigated` (se envuelve `setActiveTab` en `selectTab`). Añado una regla que la spec no dice y que marco aquí: **en un día difícil («Hoy no puedo») no se salta a Quehaceres** (no se presiona a nadie).
6. **Resumen:** `OverviewBento` deja de recibir `chores` y pierde las clases `order-*`; `StatsHero` sigue entrando por `hero` (moverlo de vuelta a `App.tsx` no compensa el riesgo en un archivo de 2.700 líneas).
7. **Descartado:** reordenar con animación (spec: no), una franja de quehaceres en el Resumen (decisión del humano), renombrar `ChoresCard` (arrastraría cambios en tests ajenos) y `git worktree` por agente (no trae `node_modules` y el pre-commit corre la verificación completa).

## Contratos entre frentes (los fijo yo en la fase 0, antes de repartir)
- `NavTab` incluye `'chores'`; `ChoresCard({ chores: UseChoresResult })` no cambia de firma.
- `ChoreSwipeList({ items: ChoreDayItem[] /* solo pendientes */, colorOf(choreId): string, onResolve(item, next: 'done' | 'skipped'): void, headingId: string })`. No guarda ni anuncia nada: llama a `onResolve` y **mueve el foco** a la siguiente tarjeta pendiente (o al encabezado si no queda ninguna).
- `ChoreResolvedSections({ done: ChoreDayItem[], skipped: ChoreDayItem[], skippedOpen: boolean, onSkippedOpenChange, onUndo(item), onReason(item, reason | undefined) })`.
- `chooseStartTab({ ready, pendingCount, hard, navigated }): 'wait' | 'chores' | 'stay'` (fase 0, en `utils/startTab.ts`): `wait` = aún no cargó, `chores` = abrir la pestaña, `stay` = ya se decidió y no se cambia nada. Los tipos de la lista y las secciones están en `components/dashboard/choreListTypes.ts`.

## Cambios por área
| Área | Archivos | Qué cambia |
|------|----------|------------|
| Navegación | `components/layout/navTabs.ts`, `TopBar.tsx`, `BottomTabBar.tsx`, `Navbar.tsx` (+ `Navbar.test.tsx`), `index.css` si hace falta el umbral de iconos | Pestaña `chores`, 7/6 pestañas, umbral de solo iconos, colapso de etiquetas |
| App y Resumen | `App.tsx` (render de la pestaña, `selectTab`, efecto de inicio), nuevo `utils/startTab.ts` (+ prueba), `OverviewBento.tsx` (+ `OverviewBento.chores.test.tsx`) | Quitar `chores` del Resumen; abrir la pestaña inicial una vez |
| Lista de pendientes | `ChoreSwipeCard.tsx`, `ChoreSwipeList.tsx` (+ `ChoreSwipeCard.test.tsx`) | Solo pendientes, gesto y botones, foco y sin estados resueltos |
| Vista y secciones | `ChoresCard.tsx`, nuevo `ChoreResolvedSections.tsx`, `ChoresChart.tsx` (si hace falta quitar su cabecera duplicada) (+ `ChoresCard.test.tsx`) | Orden de la pestaña, gráfica abierta, estado vacío, anuncios `aria-live`, apertura de «No cumplidos» |
| E2E | `e2e/support/harness.ts` (`TabName` y `openTab`), `07-quehaceres`, `08-navegacion-glass`, `09-quehaceres-deslizables` | Abrir la pestaña primero; nuevo recuento; escenario 9 reescrito para la disposición nueva |
| Docs | `docs/specs/014-…`, `docs/features.json`, `docs/TASKS.md`, `docs/PROGRESS.md` | Marcar qué criterios de la 014 reemplaza la 015, estados y bitácora |
| Datos, contrato, sync, dependencias | — | **Ninguno** |

## Pruebas
| Criterio | Tipo | Dónde |
|----------|------|-------|
| C1 | Unitaria: 7 pestañas con gym y 6 sin gym en las dos barras, «Quehaceres» segunda, `aria-current`. E2E: botones ≥ 44×44 | `Navbar.test.tsx`, `e2e/08` |
| C2 | Unitaria: el Resumen no contiene la tarjeta ni `chore-card`. E2E: abrir el Resumen no muestra quehaceres | `OverviewBento.chores.test.tsx`, `e2e/07` |
| C3 | Unitaria: la gráfica está antes que la lista y sin botón para abrirla. E2E con posiciones (`boundingBox`) | `ChoresCard.test.tsx`, `e2e/09` |
| C4 | Unitaria: tras `onResolve('done')` desaparece, los demás suben y aparece en «Cumplidos». E2E con arrastre real y comparación de posiciones | `ChoresCard.test.tsx`, `e2e/09` |
| C5 | Unitaria y E2E: a la izquierda sale de la lista, no suma, aparece en «No cumplidos», sin `role="dialog"` ni `confirm` | ídem |
| C6 | Unitaria: elegir y quitar motivo en la fila; E2E: la altura y la posición de la lista de pendientes no cambian (`boundingBox` antes y después) | ídem |
| C7 | Unitaria: contadores, `aria-expanded`, «Cumplidos» plegada, «No cumplidos» se abre sola y se pliega | `ChoresCard.test.tsx` |
| C8 | Unitaria: «Deshacer» devuelve a su posición original desde las dos secciones, nunca en dos estados | ídem |
| C9 | Unitaria: arrastre corto no cambia nada (ya existe, se mantiene) | `ChoreSwipeCard.test.tsx` |
| C10 | Unitaria: teclado, anuncio `aria-live` («… pasó a Cumplidos hoy») y foco a la siguiente pendiente o al encabezado | `ChoreSwipeCard.test.tsx`, `ChoresCard.test.tsx` |
| C11 | Unitaria: sin pendientes hay mensaje amable sin vocabulario de fallo y las secciones siguen ahí | `ChoresCard.test.tsx` |
| C12 | Unitaria de `chooseStartTab` (pendientes, todo resuelto, sin quehaceres, día difícil, ya navegó, no cargado) y de `App` (una sola vez). E2E: cuenta con pendientes entra en Quehaceres; con todo resuelto, en Resumen | `startTab.test.ts`, `e2e/09` |
| C13 | E2E de 320 a 1440 px con 7 pestañas: sin desborde, etiquetas sin recortar, ≥ 44 px, último contenido sobre la barra inferior | `e2e/08`, `e2e/09` |
| C14 | Verificación: `git diff` sin `packages/shared`, `src/sync`, `apps/api` ni `package*.json`; la suite de lógica de quehaceres (`utils/chores.test.ts`, `useChores.test.tsx`) pasa **sin modificarla** | `check.sh` |
| C15 | E2E con `reducedMotion: 'reduce'`: sin transición de `transform` al resolver y al abrir secciones | `e2e/09` |

**Pruebas que cambian porque la interfaz cambió (se adaptan, no se borran ni se debilitan):** `Navbar.test` (6/5 → 7/6), `08` (conteo y anchos), `OverviewBento.chores.test` (ahora afirma lo contrario), `07` (abrir la pestaña antes de buscar la tarjeta) y `ChoresCard.test`. De esta última se **retiran** los casos de «destacada» y «plegada al cargar» del PR #28 y los del botón «Ver tu semana»/«Ver quehaceres»: prueban comportamientos que la spec 015 elimina a propósito (C3, C11). Lo digo aquí para que quede a la vista.

## Pasos y reparto entre agentes
Los agentes **no ven esta conversación**: cada uno recibe un encargo autocontenido (archivos que puede tocar, contrato de arriba, criterios, comandos). Trabajan en **la misma copia del repo, en archivos disjuntos, sin hacer commit**; ejecutan solo sus pruebas (`npx vitest run <archivos>`) y `oxlint` de sus archivos, y **no** el `tsc` global (verían ficheros a medias de otro frente) ni `check.sh`. Los commits, la integración y la verificación completa son míos.

0. **Fase 0, yo (secuencial):** `'chores'` en `NavTab` y `navTabs.ts`, firmas de los contratos con cuerpos mínimos, y `startTab.ts` con su prueba. Commit. Deja el repo en verde para que los tres frentes arranquen de la misma base.
1. **Fase 1, tres agentes en paralelo** (cada uno solo toca lo suyo):
   - **A · Navegación y Resumen:** barras, umbrales de solo iconos, `App.tsx` (render, `selectTab`, efecto de inicio), `OverviewBento` y sus pruebas, `harness.ts`. Criterios C1, C2, C12, C13 (parte unitaria).
   - **B · Lista de pendientes:** `ChoreSwipeCard`, `ChoreSwipeList` (solo pendientes, foco) y su prueba, que pasa a probar el componente con un arnés propio en vez de renderizar `ChoresCard`. Criterios C4 a C6 del gesto, C9 y C10 (foco).
   - **C · Vista y secciones:** `ChoresCard`, `ChoreResolvedSections`, estado vacío, `aria-live`, apertura de «No cumplidos», y `ChoresCard.test`. Criterios C3, C5 a C8, C10 (anuncio), C11.
2. **Fase 2, yo:** integrar, `tsc` + `oxlint` + toda la batería unitaria, arreglar costuras entre frentes, commit por frente.
3. **Fase 3, un agente D (o yo) para E2E:** adaptar `07` y `08` (si A no terminó todo) y **reescribir `09`** para la disposición nueva, con capturas móvil/escritorio. Incluye volver a comprobar la prueba táctil del chip de motivo.
4. **Fase 4, yo:** `./scripts/check.sh` completo (`E2E_PORT_OFFSET=800`), skill `revisor` como revisión independiente, `features.json` (`pasa` solo donde hay prueba), nota en la spec 014 de lo que reemplaza la 015, `TASKS.md`, `PROGRESS.md`, subir la rama y abrir **un solo PR** con la 014 y la 015. El merge es tuyo; el API debe desplegarse antes que la web (por la 014).

## Riesgos
- **7 pestañas en 320 px:** cada una queda en ~40 px de ancho útil, por debajo de los 44 px exigidos si solo se cuenta el icono. Se prueba con `boundingBox`; si no cabe, la barra baja a 6 visibles más «Más» o se reduce el relleno lateral. Lo decido con la medición, no antes.
- **Etiqueta «Quehaceres» en la barra inferior:** es la más larga; con solo iconos bajo 420 px el problema se limita a 420–768 px. Plan B: etiqueta corta «Quehac.».
- **Barra superior con 7 etiquetas a 1024 px:** se mide en `08`; plan B, colapsar etiquetas inactivas hasta 1280 px.
- **Cambio brusco de pestaña al cargar:** la app se ve en «Resumen» y salta a «Quehaceres» cuando termina la sincronización. Es el caso 🧭 de la spec; si molesta, se retrasa el primer pintado hasta que carguen los quehaceres.
- **Foco al desaparecer una tarjeta:** el elemento enfocado se desmonta y el foco cae en `body`. Es el riesgo de accesibilidad principal; tiene prueba propia (C10).
- **Tres agentes sobre la misma copia:** sin conflictos de archivo por diseño, pero un agente puede ver ficheros a medias de otro. Por eso cada uno ejecuta solo sus pruebas y no el `tsc` global; si alguno necesita tocar un archivo ajeno, se detiene y me lo dice.
- **Pruebas reescritas:** al rehacer `ChoreSwipeCard.test` y `ChoresCard.test` se puede perder cobertura sin querer. En la fase 2 comparo la lista de casos antes y después y no doy por buena ninguna reducción sin justificarla.
- **Prueba 9l sin resolver:** puede reaparecer en la fase 3 (ver «Enfoque», punto 4).
