# Plan · 016 · Tarjeta de Kanban con prioridad, estado y asignados editables

> Estado: **implementado** (revisión); ver «Notas del cierre» en `spec.md`. Aprobado por el humano el 2026-12-05, que delegó las tres preguntas abiertas en el agente («haz lo que creas mejor»)
> Spec aprobada por el humano el 2026-12-05. Este plan dice **cómo**.
> **Migración de BD: no** (el dato viaja como JSON en `/sync`). **Dependencias nuevas: no.** **Contrato compartido: sí, solo aditivo** (`packages/shared/src/kanban.ts`).
> Zonas protegidas: **no se toca** `apps/web/src/sync/` (el adaptador de Kanban recoge las claves del esquema y `assignees` entra solo; solo se añaden **pruebas** en `sync/adapters/__tests__/`) ni el borrado o exportación de cuenta.

## Enfoque
1. **Contrato primero.** `PrioritySchema` suma `'urgente'` y `KanbanItemSchema` suma `assignees: z.array(z.string()).optional()`. Los límites (10 nombres, 30 caracteres) se aplican **en la interfaz**, no en el esquema 🧭: un esquema estricto haría que un registro que se pase del límite se rechace entero en el API y en los otros dispositivos, y subir el límite más adelante rompería a los clientes viejos. `tags` ya sigue esa misma pauta. El tamaño sigue acotado por `MAX_RECORD_DATA_BYTES`.
2. **Tipos web.** `apps/web/src/types/index.ts` duplica `Priority`, `KanbanStatus`, `KanbanChecklistItem` y `KanbanItem` en vez de importarlos del contrato (regla de `docs/rules/frontend.md`). Los sustituyo por reexportaciones desde `@student-os/shared`. Es un cambio pequeño y necesario: sin él, `urgente` y `assignees` habría que declararlos dos veces y se desincronizarían. `tsc` confirma que el resto compila.
3. **La tarjeta se parte en piezas** (hoy `KanbanCard.tsx` ya tiene 300 líneas y la regla pide ~200). La lógica va fuera de los componentes:
   - `utils/kanbanOptions.ts`: opciones y etiquetas de prioridad y estado (hoy `COLUMNS` vive dentro del tablero), una sola fuente para tablero, tarjeta y «Añadir rápido».
   - `utils/kanbanAssignees.ts`: funciones puras `addAssignee` y `removeAssignee` (recortan espacios, rechazan vacío y repetido sin distinguir mayúsculas, aplican los límites) con su prueba.
   - `hooks/usePopover.ts`: estado abierto/cerrado, cierre al pulsar fuera y con Escape devolviendo el foco al botón. Lo usan el desplegable y el menú. **No** se refactoriza `ProfileMenu` para usarlo (queda fuera de alcance).
   - `components/kanban/KanbanFieldSelect.tsx`: desplegable genérico (patrón *listbox*: `aria-haspopup="listbox"`, `aria-expanded`, `role="option"`, `aria-selected`, flechas, Inicio/Fin, Enter, Escape). Una sola implementación para «Prioridad» y «Estado».
   - `components/kanban/KanbanCardMenu.tsx`: botón «⋯» con menú (`role="menu"`, `role="menuitem"`), por ahora solo «Eliminar».
   - `components/kanban/KanbanSubtasks.tsx`: píldora «N de M · P%» y subtareas en árbol.
   - `components/kanban/KanbanAssignees.tsx`: chips, campo para añadir y botón para quitar.
   - `KanbanCard.tsx` queda como composición (~150 líneas).
4. **Desplegables sin portal.** Se abren con posición absoluta dentro de la tarjeta, que sube a `z-20` mientras haya uno abierto (las tarjetas con `t-card-lift` crean contexto de apilamiento y taparían un desplegable que se salga por abajo). Si se recorta en una columna estrecha o en la última tarjeta, plan B: portal con posición fija, como `ProfileMenu`. Se verifica con captura en la E2E.
5. **Arrastre (C6).** La tarjeta usa `draggable={!popoverAbierto}`: mientras un desplegable o menú está abierto, la tarjeta no se puede arrastrar y no puede moverse de columna por accidente. Se prueba que el atributo cambia y que elegir una opción no dispara el drop.
6. **Estado desde el desplegable (C4).** Reutiliza `onUpdateStatus` (el mismo camino que las flechas y el arrastre). El confeti al completar se lanza en el manejador de la tarjeta, una vez, y elegir el estado actual no llama a nada. Los botones «Empezar», «Terminar» y las flechas **se conservan** (la E2E 04 los usa).
7. **«Urgente» visible por texto y por color (C3).** Insignia con icono (`Flame`) y relleno sólido de `--danger` (clase nueva `t-badge-urgent` en `index.css`), frente al tinte suave de «Alta». El texto del botón de la fila dice «Urgente». Se mide el contraste en claro y en oscuro (≥ 4,5:1) en lugar de suponerlo.
8. **Subtareas plegadas por defecto 🧭.** La píldora es el botón que despliega el árbol (`aria-expanded`), igual que hoy. En la referencia el árbol está siempre visible, pero en una columna de tablero con varias tarjetas eso alarga mucho cada una. Es fácil de cambiar; ver «Preguntas abiertas».
9. **Descartado:** una librería de menús o de *select* (dependencia nueva y pregunta obligatoria; el patrón son ~80 líneas), un campo `assignees` con límites en el esquema (ver punto 1), un estado «En revisión» (decisión del humano), refactorizar `ProfileMenu` (fuera de alcance).

## Cambios por área
| Área | Archivos | Qué cambia |
|------|----------|------------|
| Contrato | `packages/shared/src/kanban.ts`, `packages/shared/test/` | `urgente` en la prioridad y `assignees` opcional. Aditivo y compatible hacia atrás. Hay que recompilar (`npm run build -w @student-os/shared`): web y API consumen `dist/` |
| Sync (solo pruebas) | `apps/web/src/sync/adapters/__tests__/kanban.test.ts` | Casos nuevos; **sin tocar** `adapters/kanban.ts` |
| API (solo pruebas) | `apps/api/src/sync/sync.service.spec.ts` (o `sync-logic.spec.ts`) | Acepta `urgente` y `assignees`, conserva una tarea antigua, descarta claves no declaradas. Sin cambios de código |
| Tipos web | `apps/web/src/types/index.ts` | Reexporta `Priority`, `KanbanStatus`, `KanbanChecklistItem` y `KanbanItem` del contrato |
| Lógica | `utils/kanbanOptions.ts`, `utils/kanbanAssignees.ts` (+ pruebas), `hooks/usePopover.ts` (+ prueba) | Opciones únicas, reglas de asignados y comportamiento de los desplegables |
| Tarjeta | `components/kanban/KanbanCard.tsx`, nuevos `KanbanFieldSelect.tsx`, `KanbanCardMenu.tsx`, `KanbanSubtasks.tsx`, `KanbanAssignees.tsx` (+ pruebas) | Filas Prioridad y Estado, menú «⋯», píldora y árbol, chips de personas |
| Tablero | `components/kanban/KanbanBoard.tsx` | Usa `kanbanOptions`; filtro con «Urgente»; búsqueda también por asignado; insignia `urgente` |
| Añadir rápido | `components/quick-add/QuickAddModal.tsx` (+ prueba nueva `QuickAddModal.kanban.test.tsx`) | Opción «Urgente» en el selector (el valor por defecto sigue siendo «Alta») |
| Estilos | `apps/web/src/index.css` | `t-badge-urgent` y líneas del árbol de subtareas |
| Resumen | `components/dashboard/OverviewBento.tsx` (+ prueba nueva `OverviewBento.kanban.test.tsx`) | `PRIORITY_META` suma `urgente` con `rank: -1` (antes que «Alta») y la insignia `t-badge-urgent`. Lo detectó `tsc` en el paso 1: la prioridad **sí** se usaba fuera del tablero |
| App | `App.tsx` | **Sin cambios** previstos: `handleUpdateKanbanItem` y `handleUpdateKanbanStatus` ya cubren todo |
| E2E | `e2e/04-two-devices.spec.ts` (línea 198), nuevo `e2e/10-kanban-detalle.spec.ts` | 04: abrir «⋯» antes de «Eliminar». 10: escenario nuevo con dos dispositivos y capturas |
| Docs | `docs/features.json`, `docs/TASKS.md`, `docs/PROGRESS.md`, `docs/stack/backend.md` (nota de despliegue) | Estados y bitácora; orden de despliegue |
| Datos / migraciones / dependencias | — | **Ninguno** |

## Pruebas
No existe hoy ninguna prueba del tablero ni de la tarjeta de Kanban: las escribo yo, con Vitest y Testing Library junto al código.

| Criterio | Tipo | Dónde |
|----------|------|-------|
| C1 | Unitaria del esquema: `urgente` y `assignees` válidos; una tarea antigua sigue válida y **no gana la clave** `assignees` al pasar por el esquema. Adaptador: `select` de una tarea antigua no añade claves, `apply` de un registro idéntico devuelve **el mismo estado**, `apply` con `urgente` lo acepta y con una prioridad inválida lo ignora. API: `validateRecordData` acepta ambos y descarta claves no declaradas | `packages/shared/test/kanban.test.ts`, `sync/adapters/__tests__/kanban.test.ts`, `apps/api/src/sync/*.spec.ts` |
| C2 | Unitaria: elegir un nivel llama a `onUpdateItem` con esa prioridad y la insignia se actualiza. E2E: el cambio llega al segundo dispositivo | `KanbanCard.test.tsx`, `e2e/10` |
| C3 | Unitaria: «Urgente» tiene texto, icono y clase distintos de «Alta». E2E: contraste calculado en claro y oscuro | `KanbanCard.test.tsx`, `e2e/10` |
| C4 | Unitaria: elegir otro estado llama a `onUpdateStatus`, el confeti se lanza una vez al completar, y elegir el actual no llama a nada. E2E: la tarjeta cambia de columna | `KanbanCard.test.tsx`, `KanbanBoard.test.tsx`, `e2e/10` |
| C5 | Unitaria: Enter/Espacio abren, flechas, Inicio y Fin recorren, Enter elige, Escape cierra y devuelve el foco, clic fuera cierra, atributos `aria-*` y etiqueta con el valor actual. E2E: `boundingBox` ≥ 44 × 44 | `KanbanFieldSelect.test.tsx`, `usePopover.test.tsx`, `e2e/10` |
| C6 | Unitaria: con un desplegable abierto la tarjeta tiene `draggable="false"` y elegir una opción no mueve la tarjeta. E2E: no cambia de columna | `KanbanCard.test.tsx`, `e2e/10` |
| C7 | Unitaria: con subtareas, píldora «N de M» y porcentaje, árbol al desplegar; sin subtareas, «Agregar subtareas» y sin píldora | `KanbanCard.test.tsx` |
| C8 | Unitaria de las funciones puras (recorte, vacío, repetido sin mayúsculas, 10 nombres, 30 caracteres) y del componente (añadir, quitar, campo desactivado con aviso en el máximo). E2E: llegan a otro dispositivo | `kanbanAssignees.test.ts`, `KanbanCard.test.tsx`, `e2e/10` |
| C9 | Unitaria: «⋯» abre el menú, «Eliminar» llama a `onDeleteItem`, teclado como en C5, y no queda el botón suelto. E2E 04 adaptado | `KanbanCard.test.tsx`, `e2e/04` |
| C10 | Unitaria: el filtro de prioridad incluye «Urgente» y solo deja urgentes, la búsqueda encuentra por asignado, «Añadir rápido» ofrece «Urgente», y el Resumen pone las urgentes primero con su insignia | `KanbanBoard.test.tsx`, `QuickAddModal.kanban.test.tsx`, `OverviewBento.kanban.test.tsx` |
| C11 | E2E de 320 a 1440 px con asignados y nombres de 30 caracteres: sin desplazamiento horizontal ni recortes, controles ≥ 44 × 44; capturas móvil y escritorio | `e2e/10` |
| C12 | Verificación: `git diff main` sin `package*.json` ni `apps/api/prisma/`; `adapters/kanban.ts` y el motor de sync **sin modificar**; las pruebas existentes de Kanban y sync pasan sin cambios | `check.sh` y `git diff` |

**Pruebas existentes que cambian porque la interfaz cambió** (se adaptan, no se borran ni se debilitan): solo `e2e/04-two-devices.spec.ts:198`, donde «Eliminar tarea: …» pasa a estar dentro del menú «⋯». Las líneas 126 y 184 siguen valiendo porque «Empezar» y el `h3` del título se conservan.

## Pasos
Cada paso deja el proyecto en verde (`./scripts/check.sh --rapido`) y acaba en un commit. Trabajo solo, sin subagentes.

0. **Docs y rama:** commit de `spec.md`, `plan.md` y `features.json` (estado `plan`).
1. **Contrato y tipos** (C1, C12): `kanban.ts` del contrato, pruebas del esquema, recompilar `shared`, reexportar los tipos en `types/index.ts`, pruebas del adaptador y del API. Cierra con `tsc` de los tres paquetes.
2. **Lógica pura** (C8): `kanbanOptions.ts`, `kanbanAssignees.ts` y sus pruebas.
3. **Desplegable y menú** (C5, C6): `usePopover`, `KanbanFieldSelect`, `KanbanCardMenu` y sus pruebas, aún sin usarlos en la tarjeta.
4. **Tarjeta** (C2 a C4, C6, C9): filas «Prioridad» y «Estado», menú «⋯», `t-badge-urgent`, `draggable` condicionado. Adapta la E2E 04. `KanbanCard.test.tsx`.
5. **Subtareas y asignados** (C7, C8): `KanbanSubtasks` y `KanbanAssignees`, estilos del árbol, casos de la tarjeta.
6. **Tablero y «Añadir rápido»** (C10): filtro, búsqueda, `kanbanOptions` en las columnas, `QuickAddModal`, `KanbanBoard.test.tsx` y `QuickAddModal.kanban.test.tsx`.
7. **E2E y adaptación visual** (C2 a C6, C11): `e2e/10-kanban-detalle.spec.ts` con dos dispositivos y capturas en `docs/qa/evidence/`; ajuste de desbordes y contraste.
8. **Cierre:** `./scripts/check.sh` completo, skill `revisor`, `features.json` (`pasa: true` solo donde hay prueba), nota de despliegue en `docs/stack/backend.md`, `TASKS.md`, `PROGRESS.md`, PR hacia `main` con enlace a la spec y a los criterios. El merge es tuyo.

## Riesgos
- **Orden de despliegue (API antes que web).** Un API viejo rechaza `urgente` (400) y **descarta `assignees` en silencio** (el esquema saneado quita las claves no declaradas). Si la web nueva sale primero, una tarea marcada «Urgente» no se sincroniza y los asignados se pierden al otro lado. Se despliega primero el API y después la web; se anota en `docs/stack/backend.md`.
- **Cliente viejo abierto con la web antigua.** Ignora los registros con `urgente` (los trata como inválidos) y, si edita esa misma tarea, **sube la versión sin `assignees`** y gana la última edición (ADR 0003). Es un riesgo acotado: app de un solo usuario y Vercel actualiza al recargar; se anota, no se mitiga con código en el motor protegido.
- **Desplegable recortado o tapado** por la tarjeta de abajo o por el borde de la columna. Se revisa con captura (última tarjeta, columna estrecha, 320 px); plan B: portal con posición fija.
- **`touch` y arrastre.** En móvil, el HTML5 *drag and drop* apenas arrastra, pero el menú abierto con `draggable=false` evita gestos accidentales. Se comprueba en la E2E móvil.
- **Chips con nombres de 30 caracteres en 320 px.** Se cortan con puntos suspensivos y `title`; el botón de quitar mantiene 44 × 44 con relleno negativo para no ensanchar el chip. Tiene caso propio en C11.
- **Contraste de «Urgente»** en modo oscuro (`--danger` es `#f87171`, más claro que en modo claro). Se mide; si no llega a 4,5:1 se usa texto oscuro sobre el relleno en ese modo.
- **Reexportar los tipos del contrato** puede destapar diferencias entre los tipos locales y los del esquema (por ejemplo, `Category`). Lo detecta `tsc` en el paso 1; si algo no encaja se detiene el paso y se explica antes de seguir.
- **Tarjeta más alta.** Dos filas nuevas más los chips alargan cada tarjeta. Se vigila en las capturas; las filas son compactas y los asignados no ocupan línea si no hay ninguno.

## Preguntas abiertas (resueltas, delegadas por el humano el 2026-12-05)
- **Subtareas plegadas por defecto:** sí; la píldora las despliega.
- **Eliminar sin confirmación** desde el menú «⋯»: sí, igual que hoy.
- **Reexportar los tipos web desde el contrato** dentro de este PR: sí.
