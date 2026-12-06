# Plan · 018 · Tarjetas de Aprendizaje con iconos 3D

> Estado: **implementado, en revisión** (el humano dio la orden de empezar el 2026-12-06). Este plan dice **cómo**; la spec (`spec.md`, aprobada) dice qué.
> **Migración de BD: no.** **Dependencias nuevas: no.** **Contrato compartido: no.**
> Zonas protegidas: **no se toca** `apps/web/src/sync/` ni el borrado o exportación de cuenta. Solo frontend y archivos estáticos.

## Enfoque
1. **Datos separados de la vista.** `components/learning/cards/cardCatalog.ts` define, para cada `ResourceCategory` y cada `ResourceType`: icono (nombre de archivo), emoji de respaldo, y para cada categoría su fondo y color de texto (paleta de la spec: Claude rojo, Gemini azul, el resto gris oscuro alternando `#141414`/`#262626`). `RESOURCE_CATEGORIES` y `RESOURCE_TYPE_LABEL` se mueven aquí (o se reexportan para no romper importaciones). Una prueba comprueba que no falta ninguna categoría ni tipo (C1, C3).
2. **Componentes** (cada uno < ~150 líneas, ver `docs/rules/frontend.md`):
   - `useTiltOnHover.ts`: hook con `onPointerMove`, `onPointerLeave`, `onFocus`, `onBlur`. Calcula la posición relativa del cursor y escribe solo variables CSS (`--tilt-x`, `--tilt-y`, `--lift`) con `requestAnimationFrame`, **sin estado de React** (cero re-renders mientras se mueve el cursor). Devuelve inerte si `matchMedia('(prefers-reduced-motion: reduce)')` o `(hover: none)` (C6, C7).
   - `LearningCard.tsx`: tarjeta base compartida (fondo, título a 2 líneas, texto inferior opcional «Ver más →» / «Abrir →», icono grande recortado abajo a la derecha). Un solo componente para categoría y para fuente; cambia el contenido que recibe.
   - `CategoryCard.tsx`: `<button>` que activa el filtro de categoría; muestra el contador.
   - `SourceCard.tsx`: `<a target="_blank" rel="noopener noreferrer">` si hay URL, `<div>` si no (C4). El botón de eliminar es un hermano (no anidado dentro del enlace), con `z-index` por encima y `stopPropagation` (C5).
   - `CardIcon.tsx`: `<img>` con `loading="lazy"`, `width`/`height` fijos, `alt=""` (decorativo; el nombre accesible lo da el título) y `onError` que cae al emoji (caso límite).
   - `SourcesPanel.tsx`: toda la pestaña «Fuentes»: vista de categorías, vista de fuentes de una categoría, botón «Volver», filtro «Todas», formulario de «+ Nueva Fuente» existente y estado vacío (C10). Sale de `LearningView.tsx` (que hoy tiene 1143 líneas) para adelgazarlo, **sin cambiar la lógica** de añadir/eliminar, que sigue en `LearningView` y llega por props.
3. **Efecto «agarrar».** Solo `transform` y `box-shadow`/`filter: drop-shadow` (no provocan relayout). Al interactuar: la tarjeta sube ~2 px; el icono pasa de `scale(1)` a `scale(1.25)` con `rotateX/rotateY` hasta ±12° según el cursor, `translateZ`, y su sombra se hace más larga. Transición de entrada 150 ms y de salida 250 ms con `ease-out`; el padre lleva `perspective` y `overflow: hidden` para que el icono quede recortado por el borde, como en la referencia. Foco con teclado (`:focus-visible`) activa el mismo estado elevado sin inclinación (C8). En táctil o con movimiento reducido solo hay un cambio de opacidad/anillo al pulsar (C7).
4. **Iconos.** Se descargan de `microsoft/fluentui-emoji` (carpeta `assets/<nombre>/3D/`, PNG) los 8 de categoría (🤖💎⚡🎬📱🎓🎙️📚) y los 7 de tipo (YouTube → ▶️ «play button», TikTok → 🎵, Instagram → 📸, documentación → 📖, artículo → 📰, libro → 📕, apunte → 📝). Se convierten a **WebP** de 256 px (2 a 6 KB c/u; ≈ 52 KB en total) y se guardan en `apps/web/public/learning/` con `LICENSE-fluentui-emoji.txt` (MIT) y un `README` con el origen. Un script `scripts/fetch-learning-icons.py` (Python con Pillow, porque el repo no trae `sharp`) lo hace reproducible. Antes de descargar, **pasa por la auditoría `skill-inspector`**: no aplica (no es una skill, es un recurso estático), pero se muestra el origen y la licencia para tu visto bueno.
5. **Accesibilidad.** Contraste ≥ 4.5:1 (se verifica con una prueba que calcula la razón entre `bg` y `ink` de cada categoría en el catálogo, C9); anillo de foco visible; nombre accesible «Categoría Claude, 3 fuentes» y «Abrir {título} (se abre en nueva pestaña)»; objetivos táctiles ≥ 44 px.
6. **Descartado:** `framer-motion`/`react-tilt`/`vanilla-tilt` (dependencia nueva; `motion` ya está pero un hook de ~40 líneas basta y evita re-renders), iconos en `lucide` (planos, no 3D), mover las tarjetas fuera del pop-up (fuera de alcance), guardar el color en los datos del usuario (cambiaría el contrato).

## Cambios por área
| Área | Archivos | Qué cambia |
|------|----------|------------|
| Aprendizaje | `components/learning/cards/{cardCatalog.ts,LearningCard.tsx,CategoryCard.tsx,SourceCard.tsx,CardIcon.tsx,SourcesPanel.tsx}` | Tarjetas y panel de fuentes |
| Hooks | `components/learning/cards/useTiltOnHover.ts` | Inclinación sin re-renders |
| Vista | `components/learning/LearningView.tsx` | Sustituye la lista por `<SourcesPanel />` (de 1143 a ~740 líneas); el formulario pasa a `cards/AddSourceForm.tsx` |
| Estilos | `components/learning/cards/learningCards.css` (clases `.learning-card*`) | Tilt, sombra, reduced-motion, hover: none |
| Recursos | `apps/web/public/learning/*.webp`, `LICENSE-fluentui-emoji.txt` | 15 iconos 3D |
| Scripts | `scripts/fetch-learning-icons.py` | Descarga y convierte los iconos |
| Pruebas | `cards/cardCatalog.test.ts`, `cards/SourcesPanel.test.tsx`, `cards/useTiltOnHover.test.tsx`, `e2e/12-tarjetas-aprendizaje.spec.ts` | Ver «Pruebas» |
| Docs | `docs/features.json`, `docs/TASKS.md`, `docs/PROGRESS.md` | Cierre de la spec |

## Pasos (cada uno deja el repo en verde)
1. Crear la rama `feat/018-tarjetas-aprendizaje` desde `main` (la rama actual `feat/016` tiene trabajo ajeno sin commitear que no se toca).
2. `cardCatalog.ts` con categorías, tipos, colores e iconos + su prueba (cobertura completa y contraste).
3. Script y descarga de los 15 iconos 3D; revisión visual a ojo y licencia.
4. `useTiltOnHover` + CSS del efecto + pruebas del hook (movimiento reducido, `hover: none`, vuelve a 0 al salir).
5. `LearningCard`, `CardIcon`, `CategoryCard` y `SourceCard`.
6. `SourcesPanel` (categorías → fuentes → volver) e integración en `LearningView`, sin tocar la lógica de añadir/eliminar.
7. E2E: abrir el pop-up, ver tarjetas de categoría, entrar, abrir enlace, eliminar, hover y teclado; captura en `docs/qa/evidence/`.
8. Revisión con la skill `revisor`, `./scripts/check.sh` completo, cierre de `features.json`, `TASKS.md` y `PROGRESS.md`.

## Pruebas (una por criterio como mínimo)
| Criterio | Prueba |
|----------|--------|
| C1 | Unitaria `SourcesPanel`: con fuentes de 3 categorías, hay 3 tarjetas con su contador |
| C2 | Unitaria: clic en categoría → muestra sus fuentes, «Volver» y «Todas» |
| C3 | Unitaria: añadir una fuente → aparece su tarjeta y el contador sube en 1 |
| C4 | Unitaria: con URL es `<a target="_blank" rel="noopener noreferrer">`; sin URL no es enlace |
| C5 | Unitaria: eliminar quita la fuente y no navega |
| C6, C7 | Unitaria del hook (`--tilt-x/y` cambian con el cursor; inerte con `reduced-motion` y `hover: none`) + E2E con `hover()` |
| C8 | E2E: Tab → anillo de foco y estado elevado; Enter activa |
| C9 | Unitaria `cardCatalog`: razón de contraste ≥ 4.5 para cada categoría |
| C10 | Unitaria: sin fuentes se ve el mensaje vacío y ninguna tarjeta |
| C11 | `git diff --stat` sin `apps/web/src/sync/`; `./scripts/check.sh` verde |

## Riesgos
- **Rendimiento con muchas fuentes:** `loading="lazy"` y solo `transform`; se mide con 60 fuentes en el E2E.
- **Doble interacción** (tarjeta enlace + botón eliminar): se resuelve con hermanos, no anidados (HTML válido y teclado correcto).
- **Calidad de los iconos a 256 px** en pantallas de alta densidad: se prueba a 2×; si se ven blandos, se sube a 384 px.
- **Aspecto en modo claro:** las tarjetas grises oscuras sobre fondo claro contrastan mucho; se revisa en capturas y se ajusta el tono si choca.

## Desviaciones respecto al plan aprobado
- **Worktree.** La rama `feat/016-kanban-detalle` tenía cambios sin commitear en `index.css` que impedían cambiar de rama, así que la rama `feat/018-tarjetas-aprendizaje` se creó desde `main` en un `git worktree` aparte (`../student-os-018`).
- **CSS en archivo propio** (`learningCards.css`) en vez de `index.css`, para no tocar el archivo con trabajo ajeno sin commitear.
- **Script de iconos en Python**, no en Node (no hay `sharp` y no se añaden dependencias).
- **`AddSourceForm.tsx` nuevo:** el formulario «Nueva Fuente» y su autodetección salen de `LearningView` con la misma lógica, para cumplir la regla de ~200 líneas por componente.
- **Arreglo previo al desbordamiento móvil:** el botón «Confirmar y Guardar Semana N» del pie del pop-up medía 232 px en un móvil de 390 px y hacía que todo el pop-up se desplazara de lado. Ahora se ajusta (`min-w-0`, texto en dos líneas). Lo detectó la prueba E2E 12g.

## Preguntas abiertas
- Ninguna por ahora.
