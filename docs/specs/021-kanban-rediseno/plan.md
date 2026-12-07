# Plan · 021 · Rediseño del tablero Kanban

> Estado: aprobado (2026-12-07)

## Enfoque
Solo presentación en `apps/web`. `KanbanBoard` conserva filtros, alta y arrastre, y delega cada vista en un componente propio. El gesto reutiliza `useSwipe` (spec 014), sin librerías. El color por estado sale de tokens CSS definidos para ambos temas.

## Cambios por área
| Área | Archivos | Qué cambia |
|------|----------|------------|
| Frontend | `components/kanban/KanbanBoard.tsx` | Selector de vista, filtros, «Deshacer»; delega las vistas |
| Frontend | `components/kanban/views/{StatusView,ListView,CompactView}.tsx` (nuevos) | Una vista por archivo |
| Frontend | `components/kanban/KanbanColumnHeader.tsx` (nuevo) | Acento, contador y «Añadir» grande (abre el campo de título) |
| Frontend | `components/kanban/KanbanSwipeable.tsx` (nuevo) | Envuelve tarjeta o fila: gesto, fondo de color y estado destino |
| Frontend | `components/kanban/KanbanCard.tsx`, `KanbanBadges.tsx` | Nuevo aspecto, chips de color |
| Frontend | `components/kanban/UndoToast.tsx` (nuevo) | «Deshacer» 5 s, con `role="status"` |
| Frontend | `hooks/useKanbanView.ts` (nuevo) | Vista elegida en `localStorage` (preferencia del dispositivo, fuera del sync) |
| Frontend | `hooks/useSwipe.ts` | Opción para ignorar el ratón (por defecto igual que ahora: Quehaceres no cambia) |
| Frontend | `index.css` | Tokens de acento por estado, claro y oscuro |
| Backend, datos, contrato, sync | ninguno | Sin migración ni dependencias |

## Detalles que condicionan el diseño
- **Dos gestos laterales en móvil:** la tarjeta usa `touch-action: pan-y`, así que deslizar sobre ella cambia su estado. El cambio de columna se hace deslizando la cabecera o el espacio libre, o con las pestañas, que siguen como indicador y se actualizan al hacer scroll.
- **Ratón:** arrastrar y soltar como hoy; el gesto solo responde a dedo o lápiz.
- **Pantalla táctil:** se desactiva `draggable` con puntero grueso, para que la pulsación larga no compita con el gesto.
- **Límites:** a la derecha en «Listo» y a la izquierda en «Por hacer» la tarjeta apenas se mueve y no cambia nada.
- **Un solo camino para cambiar estado:** gesto, botones, desplegable y arrastre pasan por una función del tablero, que lanza confeti, «Deshacer» y el anuncio accesible.

## Pruebas
| Criterio | Tipo | Dónde |
|----------|------|-------|
| C1, C2, C11, C12 | unit | `KanbanBoard.test.tsx`, `useKanbanView.test.ts` |
| C3, C4 | e2e | `14-kanban-rediseno.spec.ts` (320, 390, 768, 1024 px) |
| C5–C8 | unit + e2e | `KanbanSwipeable.test.tsx`, E2E 14 con toque |
| C9, C13 | e2e | E2E 14 (scroll vertical, movimiento reducido) |
| C10, C16 | unit + e2e | `KanbanBoard.test.tsx`, E2E 14 |
| C14 | e2e | E2E 14, contraste en claro y oscuro |
| C15 | revisión | `git diff` y las pruebas actuales (incluida la E2E 10) |

## Pasos
Cada paso deja el proyecto en verde y acaba en un commit.
1. Docs de spec y plan; tokens de color, cabecera de columna y nuevo aspecto de la tarjeta.
2. Selector de vista, `useKanbanView` y la vista «Por estado» con imán.
3. Vistas «Lista» y «Compacta».
4. Gesto (`useSwipe`, `KanbanSwipeable`) en las tres vistas.
5. «Deshacer» y anuncio accesible.
6. E2E 14, capturas a 320, 390, 768, 1024 y 1440 px, y regenerar las capturas del Kanban de la landing.
7. Revisión con `revisor`, `check.sh` completo, cierre de docs y PR a `develop`.

## Riesgos
- El gesto en un móvil real puede sentirse distinto que en Playwright: hay que probarlo a mano.
- Las pruebas actuales de Kanban buscan el campo de alta siempre visible; si el botón «Añadir» lo oculta habría que cambiarlas. Para no debilitarlas, el campo se mantiene visible junto al botón si el cambio las rompe.
- La landing muestra capturas del tablero antiguo hasta regenerarlas (paso 6).

## Notas del cierre (2026-12-07)
- Las vistas quedaron en `KanbanStatusView` y `KanbanListView` (esta última cubre «Lista» y «Compacta»), sin carpeta `views/`.
- C14 obligó a oscurecer en claro el texto de los chips dentro del tablero (`.k-board`); los estilos globales no cambian.
- `scripts/capture-landing.mjs` ya fallaba al navegar en móvil (barra nueva); se corrigió para regenerar la portada.
- La E2E 14 suelta el dedo quieto: con un gesto instantáneo, Chromium se tragaba el toque siguiente. Falta confirmar en un móvil real que «Deshacer» responde al primer toque.
- En «Lista» las tarjetas conservan el asa de arrastre aunque ahí no hay columnas donde soltarlas (menor, pendiente).
