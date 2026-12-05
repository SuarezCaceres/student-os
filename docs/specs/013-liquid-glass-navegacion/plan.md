# Plan · 013 · Navegación «liquid glass» y diseño móvil

> Estado: **aprobado** por el humano el 2026-12-05 e implementado en `feat/013-liquid-glass-navegacion`
> Spec aprobada por el humano el 2026-12-05, con las elecciones del agente aceptadas: corte en 768 px, insignia «Semana N» y «Portal» dentro del menú de perfil.

## Enfoque
Todo es CSS y componentes de presentación; no hay dependencias, migraciones ni cambios de contrato.
1. **Material de cristal como tokens** en `index.css` (`--glass-*`, claro y oscuro) y una clase `.glass` en `@layer components`. El desenfoque usa `backdrop-filter: blur() saturate()`. Un bloque `@supports not` y otro `@media (prefers-reduced-transparency: reduce)` lo sustituyen por un fondo opaco.
2. **`Navbar.tsx` se parte** (hoy 326 líneas, la regla pide dividir pasado de ~200): `Navbar.tsx` queda como orquestador, y salen `TopBar`, `BottomTabBar`, `ProfileMenu` y `navTabs.ts` (definición única de las pestañas, hoy duplicada para escritorio y móvil). La API pública (`NavbarProps`) **no cambia**, así que `App.tsx` casi no se toca.
3. **Menú de perfil** como popover de disclosure (`aria-expanded`, `aria-controls`), no como `role="dialog"`: así no choca con los diálogos de la app ni con `getByRole('dialog')` de los E2E. Cierra con `Escape`, al pulsar fuera o al elegir una acción, y devuelve el foco al avatar.
4. **Barras flotantes sin tapar contenido:** la barra superior es `sticky` dentro del flujo (reserva su propio espacio, así que el primer contenido no queda tapado); la inferior es `fixed` y `main` y el `footer` reservan `--bottom-bar-h` + área segura.
5. **Descartado:** filtro SVG de refracción (solo Chromium y pesado en móviles modestos) y librerías de liquid glass (spec). Sin ADR: no cambia la arquitectura.

## Cambios por área
| Área | Archivos / módulos | Qué cambia |
|------|--------------------|------------|
| Frontend (estilos) | `apps/web/src/index.css` | Tokens `--glass-bg/-border/-highlight/-shadow/-blur`, `--top-bar-h`, `--bottom-bar-h`; clase `.glass`; fallbacks opacos; `prefers-reduced-motion` para las transiciones nuevas |
| Frontend (layout) | `components/layout/Navbar.tsx` (reducido), nuevos `TopBar.tsx`, `BottomTabBar.tsx`, `ProfileMenu.tsx`, `navTabs.ts`, `useHideOnTextFocus.ts` | Píldora superior, píldora inferior, menú de perfil, pestañas en un solo sitio, ocultar la barra inferior mientras se escribe en móvil |
| Frontend (página) | `App.tsx` (2 clases: `pb-28` del `main` y `pb-24` del `footer`) | Márgenes inferiores en función de `--bottom-bar-h`. Nada del `AppState` ni del sync |
| Pruebas | `Navbar.test.tsx`, nuevos `ProfileMenu.test.tsx`, `glassTokens.test.ts`; `e2e/08-navegacion-glass.spec.ts`; `e2e/support/harness.ts`, `02-login.spec.ts`, `06-cerrar-sesion.spec.ts` | Ver tabla de pruebas. Los E2E existentes que buscan «Cerrar sesión» a la vista se adaptan con un ayudante `logout(page)` que abre el menú de perfil (cambio de interfaz, no se borra ni se desactiva nada) |
| Datos | — | Sin migración |
| Contrato | — | Sin cambios (`packages/shared` intacto) |
| Dependencias | — | **Ninguna nueva** |
| Zonas protegidas | — | No se toca `src/sync/`, `SyncProvider`, borrado/exportación de cuenta ni claves de Google. El menú solo llama al `onLogout` que ya existe |

## Pruebas
| Criterio | Tipo | Dónde |
|----------|------|-------|
| C1 | E2E móvil: barra superior separada de los bordes, con marca y «Agregar», sin botones de tema/restaurar/salir a la vista | `e2e/08-navegacion-glass.spec.ts` |
| C2 | E2E móvil: píldora inferior con margen a los bordes, `aria-current` en la activa, cada botón ≥ 44×44 (`boundingBox`) | `e2e/08-…` |
| C3 | Unitaria: 6 pestañas con gym y 5 sin gym en ambas barras; ya existe y se amplía | `Navbar.test.tsx` |
| C4 | E2E escritorio: píldora superior con pestañas segmentadas y barra inferior no visible | `e2e/08-…` |
| C5 | Unitaria: abre con el avatar, contenido completo, `Escape`, clic fuera y retorno de foco. E2E: se abre en móvil y escritorio | `ProfileMenu.test.tsx`, `e2e/08-…` |
| C6 | Unitaria: «Cerrar sesión» llama una vez a `onLogout` y cierra el menú. E2E: `06-cerrar-sesion` sigue pasando por el menú | `ProfileMenu.test.tsx`, `e2e/06-…` |
| C7 | E2E: scroll al final y comparación de la caja del último contenido con la de la barra inferior; el primer contenido por debajo de la barra superior | `e2e/08-…` |
| C8 | Unitaria: el CSS declara el fondo opaco en `@supports not (backdrop-filter…)` y en `prefers-reduced-transparency`. E2E: con ese medio emulado por CDP, el fondo computado de las barras es opaco (alfa 1) | `glassTokens.test.ts`, `e2e/08-…` |
| C9 | Unitaria: lee los tokens de `index.css`, mezcla el cristal sobre `--bg`, `--surface`, `--surface-2` y `--action` de cada tema y exige 4.5:1 al texto y 3:1 a iconos y foco | `glassTokens.test.ts` |
| C10 | E2E con `reducedMotion: 'reduce'`: la transición computada de las barras y del menú es 0 s sin `transform` | `e2e/08-…` |
| C11 | E2E a 320, 360, 390, 768, 1024 y 1440 px: `scrollWidth <= clientWidth` y ningún botón de navegación fuera del viewport | `e2e/08-…` |
| C12 | Verificación: `git diff main --stat` sin `package*.json` ni `src/sync/`, y `check.sh` completo (los 14 E2E previos pasan en móvil y escritorio) | `./scripts/check.sh` |

## Pasos
Cada paso deja el proyecto en verde (`./scripts/check.sh --rapido`) y acaba en un commit en `feat/013-liquid-glass-navegacion`.
1. **Tokens de cristal** en `index.css` (claro/oscuro, fallbacks, movimiento reducido) + `glassTokens.test.ts` (C8 y C9 a nivel CSS).
2. **Refactor sin cambio visual:** extraer `navTabs.ts` y partir `Navbar.tsx` en `TopBar`/`BottomTabBar`. Las pruebas actuales de `Navbar` pasan sin tocarlas.
3. **Barra inferior de cristal** (píldora flotante, indicador de pestaña activa, puntos de aviso, ≥ 44 px, área segura, `useHideOnTextFocus`) y márgenes de `main`/`footer` en `App.tsx` (C2, C3, C7).
4. **Barra superior de cristal** (píldora flotante; en móvil marca + «Agregar» + avatar; en escritorio pestañas segmentadas) (C1, C4).
5. **`ProfileMenu`** con tema, restaurar datos (mantiene su `window.confirm`), portal, «Semana N» y cerrar sesión; pruebas unitarias (C5, C6).
6. **E2E:** ayudante `logout(page)` en `harness.ts`, adaptar `02-login` y `06-cerrar-sesion`, y escribir `08-navegacion-glass.spec.ts` (C1, C2, C4, C5, C7, C8, C10, C11). Capturas de móvil y escritorio, claro y oscuro, en `docs/qa/evidence`.
7. **Cierre:** `./scripts/check.sh` completo, skill `revisor`, marcar `pasa` solo donde haya prueba verde, `TASKS.md` y `PROGRESS.md`, subir la rama y abrir el PR (la URL de preview de Vercel sirve para probarlo en el móvil). El merge a `main` es del humano.

## Riesgos
- **Legibilidad sobre contenido variable.** Mitigación: tinte con alfa alto (≥ 70 %), prueba de contraste de C9 y fallback opaco. La refracción real queda fuera: es solo desenfoque y brillo.
- **Rendimiento de `backdrop-filter`** en móviles modestos: solo se aplica a dos píldoras y al menú, nunca a tarjetas ni listas; sin animar el blur.
- **Safari/iOS** exige `-webkit-backdrop-filter`: lo añade el CSS (Tailwind v4 lo emite con autoprefixer, se comprueba en el build).
- **Teclado virtual en móvil:** `useHideOnTextFocus` oculta la barra inferior mientras hay un campo con foco; es el caso límite más fácil de olvidar.
- **320 px con 6 pestañas y la marca:** el nombre «StudentOS» se oculta por debajo de ~380 px (queda el logo) y las etiquetas se acortan como hoy.
- **E2E que cambian de interfaz:** `02-login` y `06-cerrar-sesion` dependen de ver «Cerrar sesión» sin abrir nada. Se adaptan con un solo ayudante; si alguna aserción de esas pruebas deja de tener sentido, lo señalo en vez de relajarla.
- **Entre 768 y 1023 px** la píldora superior con seis pestañas queda justa (ya ocurría). Si se ve mal en la preview, se baja el texto de las pestañas a solo icono en ese rango, o se sube el corte a 1024 px.
- **`App.tsx` tiene 2699 líneas:** el cambio se limita a dos clases de margen inferior.
