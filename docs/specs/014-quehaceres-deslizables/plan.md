# Plan · 014 · Quehaceres deslizables con ilustración y motivo

> Estado: **aprobado** por el humano el 2026-12-05 e implementado en `feat/014-quehaceres-deslizables` (apilado con la spec 015, que cambia su disposición: ver `docs/specs/015-pestana-quehaceres/`)
> Spec aprobada por el humano el 2026-12-05 con mis elecciones 🧭 por defecto: umbral del 35 %, solo las cuatro opciones de motivo, dos columnas en escritorio y rama apilada sobre el PR #28.

## Enfoque
Se amplía el contrato de forma **aditiva** y se cambia solo la presentación de «Quehaceres de hoy»; la lógica de metas, niveles, día difícil y gráfica sigue igual.

1. **Contrato (`packages/shared/src/chores.ts`)**: `Chore.icon?` (clave de una lista cerrada de 12 iconos) y `ChoreDay.skipped?` (`{ choreId, name, reason? }`, mismo máximo que `completed`). Ambos opcionales: los datos de hoy siguen siendo válidos (C13). El adaptador de sync valida con estos esquemas, así que `icon` y `skipped` deberían viajar **sin tocar `sync/adapters/calendar.ts`**; una prueba lo demuestra y, si no fuese así, lo aviso antes de editar esa zona protegida.
2. **Lógica pura** en `utils/chores.ts`: `setChoreSkipped` (con motivo opcional), exclusión mutua entre cumplido y no cumplido, y `summarizeChoreDay` pasa a exponer el **estado de cada quehacer** (`pending | done | skipped`) y `pendingCount`. La meta, el nivel y el mensaje siguen usando solo los **cumplidos** (C10). La tarjeta se reduce cuando no queda nada pendiente.
3. **Aspecto** en un módulo nuevo `utils/choreVisuals.ts`: mapa clave → icono de `lucide-react`, icono automático por palabras del nombre (sin acentos ni mayúsculas) y una paleta de 6 colores **sin verde** asignada por posición. Los colores son fondos oscuros con texto blanco (≥ 4.5:1, probado). El color no se guarda.
4. **Gesto** en un hook propio `useSwipe` con eventos de puntero (sin librería): `touch-action: pan-y` para no quitar el scroll vertical, bloqueo de eje tras unos píxeles, captura del puntero, umbral del 35 % del ancho, vuelta a su sitio si no llega, y sin gesto cuando empieza sobre un botón o chip.
5. **UI**: `ChoreSwipeCard` (una tarjeta) dentro de la lista `role="list"` de siempre. **«Cumplido» sigue siendo una casilla nativa** (`role="checkbox"`, nombre = nombre del quehacer) y «No cumplido» es un botón con `aria-pressed`. Así lectores de pantalla y las ~40 pruebas existentes que buscan casillas siguen valiendo, y el gesto es un atajo del mismo control. El motivo son cuatro botones en la propia tarjeta (sin diálogo).
6. **Editor**: selector de icono por quehacer (rejilla de botones con `aria-pressed`) y acción `setIcon` en `useChores`.
7. `ChoresCard.tsx` ya pasa de 200 líneas (regla de componentes): al sacar la lista a `ChoreSwipeList` queda más corto.
- **Alternativas descartadas:** una librería de gestos (dependencia nueva, hay que preguntar y no hace falta); botones nuevos en vez de la casilla nativa (rompe lectores y pruebas); guardar el color elegido (campo más en el contrato sin pedirlo); ilustraciones (spec aparte).

## Cambios por área
| Área | Archivos / módulos | Qué cambia |
|------|--------------------|------------|
| Contrato (shared) | `packages/shared/src/chores.ts` (+ prueba en `packages/shared`) | `CHORE_ICON_KEYS`, `ChoreIconSchema`, `Chore.icon?`, `ChoreSkippedSchema`, `ChoreDay.skipped?`. Solo aditivo |
| Frontend · sync | `apps/web/src/sync/adapters/calendar.ts` | **Sin cambios previstos** (prueba nueva en `__tests__` que lo demuestra). Si hiciera falta, se pregunta antes |
| Frontend · lógica | `utils/chores.ts`, nuevo `utils/choreVisuals.ts`, `hooks/useChores.ts` | `setChoreSkipped`, estado por quehacer, `pendingCount`, `closeChoreDay` con `skipped`, acciones `setSkipped`, `setSkipReason`, `setIcon` |
| Frontend · gesto | nuevo `hooks/useSwipe.ts` | Eventos de puntero, umbral, eje, reduced-motion |
| Frontend · UI | nuevos `ChoreSwipeCard.tsx`, `ChoreSwipeList.tsx`, `ChoreIconPicker.tsx`; `ChoresCard.tsx`, `ChoresEditor.tsx`, `ChoresHistory.tsx`; `index.css` (tokens `--chore-*` y una clase de transición) | Tarjetas, motivo en línea, selector de icono, historial con «No cumplido · motivo» |
| Datos | — | **Sin migración.** Campos opcionales dentro de la colección `calendar` ya existente |
| Dependencias | — | **Ninguna nueva** (`lucide-react` ya está instalada) |
| Zonas protegidas | contrato y adaptador de sync | Cambio aditivo aprobado con la spec; no se toca el motor (`engine.ts`, `syncStore.ts`) ni el borrado/exportación de cuenta |
| Despliegue | API y web | **API primero**, luego la web (como en la 012), por si el servidor viejo descarta `skipped` o `icon` |

## Pruebas
| Criterio | Tipo | Dónde |
|----------|------|-------|
| C1 | Unitaria: cada quehacer es una tarjeta con icono y nombre; ningún color de la paleta es verde y el contraste con texto blanco ≥ 4.5:1 | `ChoreSwipeCard.test.tsx`, `choreVisuals.test.ts` |
| C2 | Unitaria: los cinco quehaceres base mapean a su icono; un nombre sin coincidencia da el genérico; acentos y mayúsculas no importan | `choreVisuals.test.ts` |
| C3 | Unitaria: elegir icono en el editor lo guarda; un quehacer sin `icon` usa el automático. Integración del sync: `icon` viaja en el registro `chore` | `ChoresEditor.test.tsx`, `sync/__tests__` |
| C4 | Unitaria con eventos de puntero: pasar el umbral a la derecha cumple (verde, check, contador +1). E2E con arrastre real | `ChoreSwipeCard.test.tsx`, `e2e/09-…` |
| C5 | Unitaria + E2E: a la izquierda → gris, «No cumplido» y los cuatro motivos en la tarjeta; no aparece `role="dialog"` ni se dispara `window.confirm` | ídem |
| C6 | Unitaria: un arrastre corto no cambia el estado y la tarjeta vuelve a `translateX(0)` | `ChoreSwipeCard.test.tsx` |
| C7 | Unitaria: elegir motivo, elegirlo de nuevo lo quita, sin motivo queda no cumplido | `utils/chores.test.ts`, `ChoreSwipeCard.test.tsx` |
| C8 | Unitaria: casilla y botón «No cumplido» hacen lo mismo que el gesto, con teclado (Espacio/Enter), y hay una región `aria-live` que anuncia el cambio | `ChoreSwipeCard.test.tsx` |
| C9 | Unitaria: deshacer por gesto contrario o botón vuelve a pendiente; nunca en `completed` y `skipped` a la vez | `utils/chores.test.ts` |
| C10 | Unitaria: un no cumplido no suma al contador, al nivel ni al mensaje, no hay texto de fallo y `pendingCount` baja; con todo resuelto la tarjeta se reduce | `utils/chores.test.ts`, `ChoresCard.test.tsx` |
| C11 | Unitaria: el historial muestra no cumplidos con nombre y motivo, sin lenguaje de fallo; `computeWeekdayStats` da lo mismo con y sin `skipped` | `ChoresHistory.test.tsx`, `utils/chores.test.ts` |
| C12 | E2E con dos dispositivos: lo marcado y el motivo llegan al otro; otro usuario no lo ve | `e2e/09-…` |
| C13 | Unitaria y de contrato: datos viejos (sin `icon` ni `skipped`) se parsean y se muestran como hoy; las ~40 pruebas existentes de quehaceres pasan sin cambios | `packages/shared`, suite actual |
| C14 | E2E con `reducedMotion: 'reduce'`: la transición computada de la tarjeta no anima `transform` | `e2e/09-…` |
| C15 | E2E de 320 a 1440 px: sin desplazamiento horizontal, botones ≥ 44×44, y un arrastre vertical con toque (CDP) desplaza la página sin cambiar el quehacer | `e2e/09-…` |
| C16 | Verificación: `git diff` sin `package*.json` y con cambios solo aditivos en `chores.ts`; `./scripts/check.sh` completo | `check.sh` |

## Pasos
Cada paso deja el proyecto en verde (`./scripts/check.sh --rapido`) y acaba en un commit en `feat/014-quehaceres-deslizables`.
1. **Contrato:** `icon` y `skipped` en `chores.ts` + pruebas de `packages/shared` (datos viejos válidos, límites, motivo inválido rechazado) + prueba de sync que demuestra que viajan sin tocar el adaptador (C3, C12, C13, C16).
2. **Lógica:** `setChoreSkipped`, exclusión mutua, estado por quehacer, `pendingCount`, `closeChoreDay` y `dropIfEmpty` con `skipped`; acciones en `useChores` (C7, C9, C10, C11).
3. **Aspecto:** `choreVisuals.ts` (iconos, automático por nombre, paleta sin verde) + tokens y contraste (C1, C2).
4. **Gesto:** `useSwipe` con pruebas de eje, umbral, vuelta y botones/chips que no inician gesto (C4 a C6, C14).
5. **Tarjeta y lista:** `ChoreSwipeCard`/`ChoreSwipeList` con casilla nativa, «No cumplido», motivos en línea, `aria-live` y reducción cuando no hay pendientes; `ChoresCard` los usa (C1, C4 a C10, C14).
6. **Editor e historial:** selector de icono y «No cumplido · motivo» en el historial (C3, C11).
7. **E2E `09-quehaceres-deslizables`:** arrastre real con ratón y toque (CDP), sin diálogos, dos dispositivos, anchos de 320 a 1440 px y reduced-motion; capturas en `docs/qa/evidence` (C4, C5, C12, C14, C15).
8. **Cierre:** `./scripts/check.sh` completo, skill `revisor`, `features.json` (`pasa` solo donde hay prueba), `TASKS.md`, `PROGRESS.md`, subir la rama y abrir el PR (apilado sobre el #28 si sigue sin fusionar). El merge es del humano; **API antes que web**.

## Riesgos
- **Gesto de «atrás» de Safari/iOS:** deslizar desde el borde izquierdo de la pantalla vuelve a la página anterior. Las tarjetas tienen margen lateral y el gesto empieza dentro de ellas; se prueba en un móvil real con la preview.
- **Scroll vertical secuestrado:** `touch-action: pan-y` y bloqueo de eje evitan que un arrastre en diagonal marque un quehacer sin querer. Hay prueba con toque real (CDP), pero la sensación solo se confirma en un móvil.
- **Colores sobre el tema claro y oscuro:** los fondos son oscuros con texto blanco en ambos temas; se comprueba el contraste y se revisan capturas de los dos.
- **`ChoresCard.tsx` y `ChoresEditor.tsx`:** la tarjeta ya supera las 200 líneas; la extracción de la lista es parte del plan, no un añadido.
- **Servidor viejo:** si descartara `skipped`, un dispositivo perdería motivos al volver a bajar; por eso el API se despliega primero.
- **Rama apilada:** toca `ChoresCard.tsx` como el PR #28. Si el #28 se fusiona antes, hay que incorporar `main` en esta rama (previsible, sin cambios de lógica).
- **jsdom no implementa la captura de puntero:** las pruebas unitarias simulan los eventos y el comportamiento real se cubre en el E2E.
