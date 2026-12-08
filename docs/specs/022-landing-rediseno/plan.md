# Plan · 022 · Rediseño de la landing pública

> Estado: **aprobado** por el humano el 2026-12-07 (incluido el borrado de los archivos que quedaban sin uso).
> Spec: `docs/specs/022-landing-rediseno/spec.md` (aprobada el 2026-12-07).
> Skills al implementar: `frontend-proyecto` (con `frontend-design`, `design-taste-frontend` y `ui-ux-pro-max`) y `pruebas-proyecto`.

## Enfoque
La landing tendrá su **propia paleta**, activada con una clase `landing-theme` que `LandingPage` pone en `<html>` al montarse y quita al desmontarse. Esa clase redefine los tokens que ya usa todo (`--bg`, `--ink`, `--muted`, `--action`, `--line`…) con los valores del diseño. Así, también los popups que se abren por portal en `<body>` (el de módulos y el de Google) se ven con la paleta de la landing, gane el tema claro u oscuro de la app, y la app interna no cambia porque nunca tiene esa clase.

El teléfono del Hero es **HTML dibujado en código**: un marco CSS con 5 pantallas pequeñas de StudentOS y datos ficticios, movidas por un bucle (`useDayLoop`) que sigue el mismo patrón que `useInvoiceLoop` del diseño. Las pantallas se reutilizan en «Para qué sirve».

La aparición al hacer scroll usa `whileInView` de `motion`, que ya está instalado, con `once: true`. Todo va bajo `MotionConfig reducedMotion="user"`.

**Alternativas descartadas:**
- Envolver solo el `div` raíz de la landing con los tokens: no llega a los popups, que se abren por portal.
- Capturas animadas o vídeo en el teléfono: pesan más y no se pueden pausar ni describir con la misma precisión.

## Cambios por área
| Área     | Archivos / módulos | Qué cambia |
|----------|--------------------|------------|
| Backend  | —                  | Nada. |
| Datos    | —                  | Sin migraciones. |
| Contrato | —                  | Sin cambios en `packages/shared`. |
| Estilos  | `src/index.css`    | Bloque `html.landing-theme { … }`: tokens de la paleta del diseño (fondo `#0a0b0d`, tinta `#f2efe8`, texto atenuado `#a9a69e` y `#8d8a83`, acento `#7ee2a8` con `--action-ink: #0a0b0d`, líneas `rgba(242,239,232,…)`), `--font-serif: Georgia, 'Times New Roman', serif` y `color-scheme: dark`. Los grises del diseño por debajo de 4,5:1 (`#6f6c66`, `#7d7a73`) solo se usan en decoración, nunca en texto. |
| Frontend · base | `landing/LandingPage.tsx`, `landing/landingTheme.ts` (nuevo; incluye `useLandingTheme`) | La clase en `<html>` se pone en `useLayoutEffect` para que no haya parpadeo; constantes `EASE`, colores de estado y `alpha()`. |
| Frontend · fondo y movimiento | `landing/chrome/Backdrop.tsx`, `landing/motion/Reveal.tsx` (nuevos) | Rayado de cuaderno, doble margen rojo (solo desde `lg`), dos resplandores, grano SVG y fundido inferior. `Reveal` hace subida y fundido con `whileInView` y `once: true`; con movimiento reducido no anima. |
| Frontend · barra | `landing/LandingNavbar.tsx` (se reescribe) | Logo de StudentOS, 5 enlaces a las anclas y «Continuar con Google». En móvil, menú con `aria-expanded` y `aria-controls`, que se cierra con Esc, al elegir un enlace y al pasar de 768 px. |
| Frontend · Hero | `landing/HeroSection.tsx` (se reescribe), `landing/hero/HeroHeadline.tsx`, `landing/hero/HeroFacts.tsx` (nuevos) | Aviso «Nuevo» (Kanban deslizable, enlaza a `#para-que-sirve`); titular palabra por palabra con «crecer» subrayado; subtítulo; las dos llamadas; tres ventajas y tres datos. Conserva `id="inicio"`. |
| Frontend · teléfono | `landing/phone/` (nuevo): `dayScript.ts`, `useDayLoop.ts`, `PhoneFrame.tsx`, `DayInAppPhone.tsx`, `DayToast.tsx`, `DayProgressChip.tsx`, `screens/{Delivery,Kanban,Chore,Gym,Calendar}Screen.tsx` | `dayScript` guarda los 5 momentos (texto del aviso, color, progreso y duración). `useDayLoop` lleva `{ step, cycle, paused }` y se pausa por botón, por `IntersectionObserver` (fuera de pantalla) y por `visibilitychange`; con movimiento reducido queda fijo en el momento 5. El teléfono lleva `role="img"`, `aria-label`, botón Pausar/Reanudar de 44 px e inclinación con el ratón (solo puntero de ratón y sin movimiento reducido). |
| Frontend · Módulos | `landing/ModulesSection.tsx`, `landing/ModuleCard.tsx`, `landing/ShowcaseImage.tsx`, `landing/modules/ModuleMiniAnimation.tsx` (nuevo) | Mosaico asimétrico de 2 tarjetas por fila desde 768 px (ancha + estrecha, luego estrecha + ancha) y 1 columna por debajo; así se mantiene la regla 2 × 2 de la spec 017. Cada tarjeta lleva una mini animación propia sobre su portada. Las capturas pasan siempre a la versión **oscura** y deja de usarse `useIsDark`. El popup no cambia. |
| Frontend · Problema | `landing/ProblemSection.tsx` (se reescribe), `landing/sections/WeekPile.tsx` (nuevo) | «Tu semana hoy»: 6 pendientes ficticios que empiezan girados y amontonados y se alinean en una lista ordenada por fecha con `useScroll` + `useTransform`. Solo se animan `transform` y `opacity`. Lleva `data-estado="ordenado"` al final para las pruebas. |
| Frontend · Para qué sirve | `landing/FeatureShowcaseSection.tsx` (se reescribe), `landing/sections/useActiveBlock.ts` (nuevo) | 4 bloques de texto (entregas por semanas, Kanban, gym, horario con Google Calendar). Desde `lg`, el teléfono queda fijo (`sticky`) y cambia a la pantalla del bloque visible, reutilizando `phone/screens`. En móvil, cada bloque lleva su pantalla debajo. |
| Frontend · Para quiénes | `landing/AudienceSection.tsx` (se reescribe), `landing/sections/audienceProfiles.ts` (nuevo) | 3 perfiles en pestañas (`tablist` con tabindex móvil, ← →, Inicio y Fin), cada uno con su día de ejemplo (4 horas, 4 acciones en la app). Los textos se reescriben sin promesas falsas. |
| Frontend · Manifiesto | `landing/CreatorStorySection.tsx` (se reescribe) | Carta editorial: cita grande en Georgia, la historia actual condensada y los dos principios («Privado y bajo tu control» y «Cero fricción»), que siguen siendo ciertos: la exportación y el borrado de cuenta existen. |
| Frontend · pie | `landing/LandingFooter.tsx` (se reescribe) | Cierre con titular y «Continuar con Google», navegación, `LegalLinks`, «Subir» y licencia, con `Reveal`. |
| Pruebas E2E | `e2e/11-landing-modulos.spec.ts`, `e2e/15-landing-rediseno.spec.ts` (nuevo), `e2e/support/contrast.ts` (nuevo) | En la 11, el caso de tema claro pasa a esperar la captura **oscura** (cambio de comportamiento pedido en C10, no una prueba debilitada); `contrastOf` se mueve a `support/` para reutilizarlo. |
| Docs | `docs/stack/frontend.md` | Sección «Capturas de la landing»: el Hero ya no usa capturas; se describe el tema propio de la landing. |

### Por qué los datos del Hero son verdaderos (C3)
- **«7 módulos en una sola app»:** `src/components/layout/navTabs.ts` define Resumen, Quehaceres, Kanban, Universidad, Gym, Horario y Aprendizaje.
- **«1 cuenta: la de Google»:** ADR 0007 y spec 009; es el único acceso.
- **«0 formularios eternos»:** es la promesa del subtítulo actual. Es una afirmación de estilo, no una métrica; la aprobaste en la spec.
- **Ventajas:** «Gratis» ya aparece en el botón actual. «Entras con Google» sale del ADR 0007. «Tu calendario se sincroniza solo» sale de la spec 009 (Calendar vinculado y sincronizado al entrar).

### Archivos que quedarían sin uso: piden tu permiso para borrarlos
`AGENTS.md` pide preguntar antes de borrar archivos que no creé yo. Propongo **borrar**:
- `landing/AnimatedGroup.tsx` y `landing/visuals/DiagnosticComparisonVisual.tsx`, que solo usan el Hero y el Problema actuales.
- `src/hooks/useIsDark.ts`, que solo usa la landing.
- `public/landing/hero-{desktop,mobile}-{dark,light}.jpg` (4 imágenes) y el modo `hero` de `scripts/capture-landing.mjs`.

Se **conservan** las 24 capturas claras de módulos: no se mostrarán, pero el script las sigue generando y la prueba de `modulesShowcase` las comprueba. Quitarlas sería otro cambio.

## Pruebas
| Criterio | Tipo | Dónde |
|----------|------|-------|
| C1 | e2e | `15a`: el fondo calculado es `rgb(10, 11, 13)` y la familia del `h1` empieza por Georgia; se repite quitando `.dark` de `<html>` y con `colorScheme: 'light'`. |
| C2 | unit + e2e | `LandingPage.test.tsx`: cada «Continuar con Google» abre el modal. Los E2E 01, 02 y 06 sin tocar. |
| C3 | unit | `HeroSection.test.tsx`: textos, ventajas, datos y `href="#conoce-la-app"`. |
| C4 | unit | `phone/DayInAppPhone.test.tsx` con temporizadores falsos (cubre también `useDayLoop`): orden 1→5→1, `cycle` sube, el aviso y la ficha cambian. |
| C5 | unit + e2e | `DayInAppPhone.test.tsx`: `role="img"` y descripción; Pausar/Reanudar; `visibilitychange` e `IntersectionObserver` simulados pausan. `15b`: el botón mide 44 × 44 px. |
| C6 | unit + e2e | Unit con `useReducedMotion` simulado: momento fijo y sin avanzar. `15c` con `reducedMotion: 'reduce'`: el `h1` sin `filter`, secciones y pie con `opacity: 1` sin hacer scroll, `data-estado="ordenado"`. |
| C7 | e2e | `15d`: antes de bajar, el pie y «Para quiénes» tienen `opacity < 1`; al llegar, `1`; al volver arriba siguen en `1`. `goto('/#para-quienes')` la deja visible. |
| C8 | e2e | `15e`: cada enlace de la barra (escritorio y menú móvil) y del pie lleva a su sección. |
| C9 | unit + e2e | `LandingNavbar.test.tsx`: Esc, clic en enlace y `resize`. `15f` a 390 px: `aria-expanded` cambia y el menú se ve. |
| C10 | unit + e2e | `ModulesSection.test.tsx` actualizado (captura oscura). E2E 11 actualizado y pasando completo (11a–11e). |
| C11 | unit + e2e | `AudienceAndStory.test.tsx`: `tablist`, `aria-selected`, ← → Inicio Fin y el día de cada perfil. `15g` con teclado. |
| C12 | unit + e2e | `LandingFooter.test.tsx`: CTA, navegación, enlaces legales y «Subir» llama a `scrollTo`. E2E 01 (enlaces legales) y `15e` («Subir» vuelve arriba). |
| C13 | e2e | `15h`: a 320, 360, 390, 768, 1024, 1280 y 1536 px ningún elemento de la página se sale por la derecha y los botones y enlaces principales miden al menos 44 px de alto. |
| C14 | e2e | `15i`: `contrastOf` en muestras de texto (titular, subtítulo, atenuados, datos, pie, pestañas); foco visible al tabular por la barra, el Hero y el pie; sin errores de consola ni de página. |
| C15 | e2e | E2E 02 (el escenario de volver de Google sin permiso muestra el aviso en la landing), sin tocar. |
| C16 | revisión + e2e | `git diff origin/develop --stat` sin `package.json`, `packages/shared`, `src/sync/` ni migraciones. `LandingPage.test.tsx` comprueba que al desmontar se quita `landing-theme`. Los E2E de la app (02 a 14) pasan. |

## Pasos
Cada paso deja el proyecto en verde (`./scripts/check.sh --rapido`) y acaba en un commit.
1. **Base:** tokens `landing-theme` y `useLandingTheme`, `Backdrop`, `Reveal`, nueva `LandingNavbar` y nuevo `LandingFooter`, con sus unitarias.
2. **Teléfono:** `dayScript`, `useDayLoop`, marco, 5 pantallas, aviso y ficha, con sus unitarias (C4 a C6).
3. **Hero:** titular, datos y montaje del teléfono. Borrado de lo que quede sin uso (si lo apruebas).
4. **Módulos:** mosaico, mini animaciones y capturas oscuras. E2E 11 actualizado.
5. **Problema y Para qué sirve:** `WeekPile` y el teléfono fijo con `useActiveBlock`.
6. **Para quiénes y Manifiesto:** pestañas y carta.
7. **Cierre:** E2E `15-landing-rediseno.spec.ts`, revisión visual en Playwright a 390 y 1440 px (capturas en `docs/qa/evidence`), `./scripts/check.sh` completo, skill `revisor`, docs (`features.json`, `TASKS.md`, `PROGRESS.md`, `stack/frontend.md`) y PR a `develop`.

## Dependencias y migraciones
- **Dependencias nuevas:** ninguna (`motion` y `lucide-react` ya están).
- **Migraciones:** ninguna.

## Riesgos
- **Rendimiento en móviles modestos:** grano SVG, resplandores y animaciones ligadas al scroll. Se anima solo `transform` y `opacity`, el grano es una sola capa estática y el bucle se pausa fuera de pantalla.
- **jsdom no tiene `IntersectionObserver`:** se simula en cada prueba que lo necesite, sin tocar la configuración global.
- **Georgia no está en el Linux del CI:** la prueba lee la familia declarada (`getComputedStyle`), no la fuente pintada.
- **E2E con un bucle en marcha:** las pruebas que miran el teléfono usan el botón de pausa o movimiento reducido para no depender del tiempo.
- **`html.landing-theme` puede quedarse puesto tras iniciar sesión si falla el desmontaje:** lo cubre una unitaria de `LandingPage` (al desmontar se quita la clase).
- **Archivo grande:** las pantallas del teléfono se reparten en archivos pequeños para no pasar de unas 200 líneas por componente.
