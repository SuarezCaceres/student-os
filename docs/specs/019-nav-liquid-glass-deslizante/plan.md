# Plan · 019 · Navegación liquid glass deslizante con tarjeta de módulo

> Estado: **aprobado** (2026-12-06, el humano delegó: «haz lo que creas mejor»). Rama `feat/019-nav-liquid-glass-deslizante` desde `origin/develop` (ADR 0009), en el worktree `student-os-019`.
> Spec: `docs/specs/019-nav-liquid-glass-deslizante/spec.md`. Solo toca el frontend (`apps/web`).

## Enfoque
- **Deslizamiento con `motion`** (ya declarado en `package.json`, ^15, pero en `develop` ningún archivo lo importa todavía). Para que pese lo mínimo, las barras usan `LazyMotion` con los componentes ligeros `m.*` y cargan `domMax` (necesario para `layout`/`layoutId`) con un `import()` dinámico, en un trozo aparte. Mientras carga, el indicador se pinta en su sitio sin animar. Las dos barras pintan su indicador como un `motion.span` con un `layoutId` propio (`nav-top-indicator` y `nav-bottom-indicator`). Al cambiar la pestaña activa, `motion` anima desde la caja anterior hasta la nueva con un resorte suave (`type: 'spring', stiffness ≈ 420, damping ≈ 34`, con un rebote leve). En la barra inferior los botones también llevan `layout`, para que la expansión de la activa y la contracción de la anterior se animen a la vez que el indicador.
- **Movimiento reducido:** las barras se envuelven en `<MotionConfig reducedMotion="user">`. Con `prefers-reduced-motion: reduce`, `motion` desactiva las animaciones de transform y de layout, y el indicador salta a su sitio (C11). El panel solo anima la opacidad.
- **Escritorio:** un componente nuevo, `DesktopNavTabs`, sustituye a `SegmentedControl` **solo en la barra superior** (el control sigue en Kanban, Calendario, Universidad y Agregar rápido). Mantiene la misma semántica (`nav` «Navegación principal» > `tablist` «Vistas principales» > `tab` con `aria-selected`), así que `openTab` y las E2E existentes no cambian de selector. También mantiene el colapso de las etiquetas inactivas bajo 1280 px de la spec 015.
- **Panel con la tarjeta:** el hook `useHoverIntent` abre el panel tras 250 ms sobre una pestaña y lo cierra 150 ms después de salir de la barra y del panel. Solo funciona con `(hover: hover) and (pointer: fine)` y desde 1024 px (C9). Un enfoque con teclado (`:focus-visible`) lo abre sin esperar. El panel va en el mismo `header` (posición absoluta bajo la píldora), se desplaza en `x` hasta centrarse en la pestaña señalada y queda acotado a los bordes de la ventana.
- **Accesibilidad del panel:** la frase de cada pestaña existe siempre como texto oculto (`sr-only`) enlazado con `aria-describedby`, así que el lector la oye aunque el panel no esté abierto (C8). El panel visible es una ayuda visual: lleva `aria-hidden="true"` y su botón «Ir a…» va con `tabIndex={-1}`, porque con teclado la propia pestaña ya navega. Así el panel nunca roba el foco ni duplica anuncios.
- **Tarjeta:** el texto (título, frase y botón) va sobre el cristal del panel y, a la derecha, una tesela con el degradado del módulo y su ícono grande de `lucide-react`, como en la imagen 1. Los degradados son tokens CSS por módulo, en claro y oscuro (`--mod-<id>-from` y `--mod-<id>-to`).
- **Corte a 1024 px:** la barra inferior pasa de `md:hidden` a `lg:hidden`, las pestañas superiores de `md:flex` a `lg:flex`, y los desplazamientos que dependen de la barra inferior (`md:pb-*`, `md:bottom-6`) pasan a `lg:`.
- **Barra inferior:** pasa de rejilla a `flex`. Las inactivas usan `flex-1` con un mínimo de 44 px y la activa `flex-none`, con la etiqueta según el ancho: solo ícono bajo 390 px, `shortLabel` de 390 a 419 y `label` desde 420. Cálculo a 390 px con 7 pestañas: 390 − 16 de márgenes − 8 de relleno − 6 × 44 = 102 px para la activa, y tras ícono, hueco y relleno (46) quedan 56 px de etiqueta («Resumen» mide unos 50 y «Aprender», unos 48). Desde 420 px quedan 86 px («Aprendizaje» mide unos 66).

**Alternativa descartada:** medir con `ref` y animar `left`/`width` con transiciones CSS. Funciona en la barra de arriba, pero en la de abajo la pestaña destino cambia de ancho mientras el indicador se mueve, y habría que rehacer a mano lo que `layout` de `motion` ya resuelve (FLIP). Descartado también el filtro SVG de refracción (decisión del humano).

**Convención que cambia:** `docs/stack/frontend.md` dice que `motion` se usa «solo en `components/landing/`». Con este plan pasa a usarse también en `components/layout/`. Lo actualizo en el paso 1. No es una dependencia nueva, pero lo marco para que lo apruebes.

## Cambios por área
| Área     | Archivos / módulos | Qué cambia |
|----------|--------------------|------------|
| Backend  | —                  | Nada. |
| Frontend | `components/layout/navTabs.ts` | `NavTabDef` gana `description` (frase de la tarjeta) y `accent` (clave del degradado). Textos de la tabla de la spec. |
| Frontend | `components/layout/DesktopNavTabs.tsx` (nuevo) | Pestañas superiores con el indicador `layoutId`, insignia de gym, colapso de etiquetas bajo 1280 px, `aria-describedby` y eventos de hover y foco para el panel. |
| Frontend | `components/layout/NavHoverPanel.tsx` + `NavModuleCard.tsx` (nuevos) | Panel de cristal bajo la barra, con desplazamiento en `x` acotado a la ventana, y tarjeta con texto, botón «Ir a…» y tesela con degradado e ícono. |
| Frontend | `components/layout/useHoverIntent.ts` (nuevo) | Retardo de apertura (250 ms), gracia de cierre (150 ms), `Escape` y cancelación al desmontar. |
| Frontend | `hooks/useMediaQuery.ts` (nuevo) | Hook genérico de `matchMedia` para `(min-width: 1024px)` y `(hover: hover) and (pointer: fine)`, con escucha de cambios (cierra el panel al cruzar 1024 px). |
| Frontend | `components/layout/BottomTabBar.tsx` | Pasa de rejilla a `flex`, con indicador `layoutId`, botones `layout`, etiqueta por tramos de ancho y `md:hidden` → `lg:hidden`. Conserva los puntos de aviso, `inert` con el teclado abierto y los 44 px. |
| Frontend | `components/layout/TopBar.tsx` | Usa `DesktopNavTabs` y el panel; `hidden md:flex` → `hidden lg:flex`; la marca «StudentOS» se ve entre 768 y 1023 px (ahora que ya no hay pestañas arriba). |
| Frontend | `components/layout/Navbar.tsx` | Envuelve las barras en `MotionConfig reducedMotion="user"`. |
| Frontend | `App.tsx` (3 clases), `components/gym/RestTimerFloating.tsx` (2 clases) | `md:pb-12`, `md:pb-10` y `md:bottom-6` → `lg:`, porque la barra inferior ahora existe hasta 1023 px. Sin otra lógica. |
| Frontend | `index.css` | Tokens `--mod-*-from/to` (claro y oscuro), clase `.glass-indicator` para la píldora activa (con alternativa opaca), y se borra la regla `.nav-tabs-collapse` si queda sin uso. |
| Datos    | —                  | Sin migración. |
| Contrato | —                  | Sin cambios en `packages/shared` ni en endpoints. |
| Docs     | `docs/stack/frontend.md`, spec 013 | `motion` también en `layout/`; nota en la 013 de que el corte de 768 px lo reemplaza la 019. |
| Pruebas  | `e2e/support/harness.ts` | `openTab`: barra superior desde 1024 px (antes 768). |

## Pruebas
| Criterio | Tipo | Dónde |
|----------|------|-------|
| C1 | e2e | `e2e/12-nav-deslizante.spec.ts`: a 1440 px, pulsar otra pestaña y muestrear la caja del indicador con `requestAnimationFrame` durante ~400 ms; debe haber al menos un `x` estrictamente entre el origen y el destino, y terminar alineado (±1 px) con la pestaña de `aria-selected="true"`. Unit: `DesktopNavTabs.test.tsx`, un único indicador y dentro de la activa. |
| C2 | e2e + unit | E2E a 390, 768, 1023 y 1024 px: qué barra es visible. Se actualizan 8b y 8f de `08-navegacion-glass` (768 pasa a ser disposición móvil). |
| C3 | unit + e2e | `Navbar.test.tsx` (barra inferior): las inactivas no tienen etiqueta visible y tienen nombre accesible completo; la activa tiene etiqueta y `aria-current`. |
| C4 | e2e | `12-nav-deslizante`: a 390 px, tocar otra pestaña y muestrear el indicador inferior (posición intermedia); la nueva muestra la etiqueta y la anterior no. |
| C5 | e2e | `12-nav-deslizante` y 8g ampliado: barrido 320–1023 por cada pestaña activa; `scrollWidth ≤ clientWidth` del documento, botones ≥ 44 × 44, etiqueta de la activa con `scrollWidth ≤ clientWidth` y visibilidad según el tramo. |
| C6 | e2e + unit | E2E a 1440 px: `hover` sobre «Kanban»; a 100 ms el panel no existe y a 400 ms se ven título, frase y «Ir a Kanban». Unit `useHoverIntent.test.ts` con temporizadores falsos: no abre antes de 250 ms y una pasada rápida no abre. |
| C7 | e2e | `12-nav-deslizante`: con el panel abierto, `hover` a «Gym» cambia la tarjeta sin cerrar el panel; salir lo cierra; `Escape` lo cierra; clic en «Ir a Kanban» navega y cierra. |
| C8 | unit + e2e | `DesktopNavTabs.test.tsx`: cada pestaña tiene `aria-describedby` con la frase. E2E: enfocar con `Tab`, `Escape` cierra el panel y `document.activeElement` sigue siendo la pestaña. |
| C9 | e2e | Contexto con `hasTouch: true` e `isMobile` a 1280 px: un toque navega y no aparece el panel; a 768 px tampoco. |
| C10 | unit | `Navbar.test.tsx`: sin gym no existe «Gym» en ninguna barra ni su tarjeta; las insignias y puntos se conservan (pruebas actuales adaptadas). |
| C11 | e2e | `12-nav-deslizante` con `reducedMotion: 'reduce'`: ningún muestreo intermedio del indicador (solo origen o destino) en ambas barras, y el panel sin `transform`. Se mantiene 8i. |
| C12 | e2e + unit | 8h ampliado: indicador y panel con fondo opaco y sin `backdrop-filter`. `glassTokens.test.ts`: existe `--glass-solid` para la alternativa. |
| C13 | unit | `glassTokens.test.ts` ampliado: contraste de `--glass-ink` y `--glass-ink-muted` sobre el cristal (ya existe), del ícono blanco o del token de tinta sobre cada `--mod-*-from` y `--mod-*-to` (≥ 3:1) y de la etiqueta activa sobre `.glass-indicator` (≥ 4,5:1), en claro y oscuro. |
| C14 | e2e + revisión | Toda la suite E2E en verde con `openTab` actualizado; en la revisión, `git diff main -- apps/web/package.json apps/web/src/sync` vacío. |

## Pasos
Cada paso deja `./scripts/check.sh --rapido` en verde y acaba en un commit en `feat/019-nav-liquid-glass-deslizante`.
1. **Base:** `navTabs.ts` con `description` y `accent`; tokens `--mod-*` y `.glass-indicator` en `index.css` con sus pruebas de contraste (C13); `useMediaQuery` y `useHoverIntent` con pruebas unitarias; nota en `docs/stack/frontend.md`.
2. **Corte a 1024 px:** `BottomTabBar` (`lg:hidden`), `TopBar` (`lg:flex` y marca), `App.tsx` y `RestTimerFloating` (`lg:`), `openTab` y la E2E 08 adaptados al nuevo corte (C2). Sin animaciones todavía: así el cambio de disposición se revisa por separado.
3. **Barra inferior nueva:** `flex`, etiqueta por tramos, indicador `layoutId`, botones `layout` y `MotionConfig` en `Navbar` (C3, C4, C5, C10 y C11 abajo), con pruebas unitarias.
4. **Pestañas superiores:** `DesktopNavTabs` con indicador deslizante y `aria-describedby`, sustituyendo a `SegmentedControl` en `TopBar` (C1, C8 y C10 arriba). Se borra `.nav-tabs-collapse` si queda sin uso.
5. **Panel y tarjeta:** `NavHoverPanel` y `NavModuleCard` conectados a `useHoverIntent` (C6, C7 y C9).
6. **E2E** `12-nav-deslizante.spec.ts` y ampliación de 8g y 8h (C1 a C12), con capturas en `docs/qa/evidence/12-*.jpg` a 390, 768 y 1440 px, en claro y oscuro.
7. **Cierre:** `./scripts/check.sh` completo, revisión con la skill `revisor`, `pasa: true` solo donde haya prueba en verde, nota en la spec 013, `TASKS.md`, `PROGRESS.md` y PR.

## Riesgos
- **Pruebas de animación inestables:** muestrear posiciones intermedias depende del tiempo. Para reducirlo, se muestrea en `requestAnimationFrame` dentro de la página, se exige un solo punto intermedio y el CI corre sin `reducedMotion`. Si fallara de forma intermitente, se registra en `TASKS.md` según `docs/rules/testing.md` (sin reintentar hasta que pase).
- **`layoutId` y `inert`:** con el teclado abierto la barra inferior se traslada fuera de la pantalla; hay que comprobar que `motion` no anime el indicador desde una caja desplazada al volver. Se cubre con la prueba unitaria actual de ocultado más una comprobación visual en el paso 3.
- **Tablet entre 768 y 1023 px:** pierde las pestañas de arriba y gana la barra inferior; los componentes que asumían «barra inferior solo bajo 768» (el aviso flotante de `App.tsx` y `RestTimerFloating`) se cambian en el paso 2. Puede haber otros desplazamientos visuales; se revisa con capturas a 768 y 1023 px en el paso 2.
- **Colapso de etiquetas en escritorio (1024–1279):** el indicador cambia de ancho cuando la etiqueta aparece o desaparece; `layout` lo anima, pero hay que verificar que no haya saltos en la primera carga (el indicador no debe animarse al montar: `initial={false}`).
- **Conflicto con la 017:** la 017 (sin commitear, de otra sesión) también toca `TopBar.tsx` (botón «+» solo ícono en móvil) y `08-navegacion-glass`. La que llegue segunda a `develop` resuelve el conflicto; es pequeño (dos líneas).
