# Plan · 017 · Tarjetas de módulos en la landing con popup de pantallas

> Estado: **aprobado** por el humano el 2026-12-05 junto con `spec.md`. Este plan dice **cómo**.
> **Migración de BD: no.** **Dependencias nuevas: no** (`motion` ya está instalada desde el Hero). **Contrato compartido: no.**
> Zonas protegidas: **no se toca** `apps/web/src/sync/` ni el borrado o exportación de cuenta. Solo frontend y un script de capturas.

## Enfoque
1. **Datos separados de la vista.** `components/landing/modules/modulesShowcase.ts` define los 4 módulos: id, título, resumen y 3 pasos (título, descripción, 3 puntos, nombre base de la imagen). Los componentes solo pintan; cambiar un texto no toca JSX. Una prueba comprueba que cada módulo tiene 3 pasos y cada paso 3 puntos (C2).
2. **Componentes** (cada uno por debajo de ~150 líneas):
   - `ModulesSection.tsx`: encabezado y rejilla; guarda qué módulo está abierto.
   - `ModuleCard.tsx`: portada (`loading="lazy"`, con ancho y alto para no mover el diseño), título y botón «+» de 44 px con `aria-haspopup="dialog"` y nombre «Ver {módulo}».
   - `ModuleDialog.tsx`: `role="dialog"` + `aria-modal` + `aria-labelledby`; overlay; paso actual; flechas, puntos (`role="tablist"` de 3 puntos o botones con `aria-current`), contador en `aria-live="polite"`, botón «×».
   - `useDialogFocus.ts`: foco atrapado, Esc, devolución del foco al «+», bloqueo del scroll del fondo. Se copia el patrón probado de `AuthModal`; **no** se refactoriza `AuthModal` (fuera de alcance).
   - `ShowcaseImage.tsx`: elige la captura por **tema** (reutiliza el observador de la clase `dark` del Hero, que se extrae a `hooks/useIsDark.ts` y se usa en ambos) y por **ancho** (`matchMedia('(min-width: 768px)')`): PC o `Iphone15Pro` (ya existe).
3. **Animación.** Entrada del popup 200 ms con `ease-out` (fundido + ligera subida); salida 120 ms, más rápida que la entrada; cambio de paso con fundido cruzado corto. Con `useReducedMotion()` no hay desplazamiento ni escala. Se usa `AnimatePresence` de `motion` y se fija el estado final directamente (sin depender de `transitionend`).
4. **Capturas reproducibles.** El script que ya usé para el Hero pasa de scratch a `scripts/capture-landing.mjs` (usa el stack E2E y datos ficticios). Genera, para cada una de las **12 pantallas** (4 módulos × 3), una captura de PC (1440 × 900) y otra de teléfono (390 × 844 a escala 2), en claro y oscuro: **48 JPEG** en `apps/web/public/landing/modules/` (≈ 4 MB en el repositorio 🧭, calidad 80). El visitante solo descarga las del tema y el ancho que usa, y solo al abrir el popup. Se reemplazan también las del Hero por el mismo script.
5. **Datos de ejemplo.** Se amplía el sembrado por la API de sync con Gym (perfil, rutina, asistencia), Horario (bloques semanales y turno de trabajo; los eventos de Google Calendar vienen del Google falso del arnés) y Quehaceres (lista, historial). Todo ficticio (C11).
6. **Pantallas propuestas** (se confirman al verlas capturadas 🧭):
   - **Resumen:** panel de hoy con racha · entregas por vencer · hábitos del día.
   - **Gym:** rutina del día · registro de series · asistencia.
   - **Horario:** semana con bloques · Google Calendar sincronizado · turnos de trabajo.
   - **Quehaceres:** lista deslizable · historial · editor.
7. **Ubicación.** `LandingPage.tsx` monta `<ModulesSection />` justo tras `<HeroSection />`, con `id="conoce-la-app"`. El botón secundario del Hero apunta ahí si el humano lo aprueba (pregunta abierta).
8. **Descartado:** una librería de modales o de carrusel (dependencia nueva), un interruptor PC/móvil (decisión del humano), vídeo o demo interactiva, capturas en un solo tema (se verían mal en el otro).

## Cambios por área
| Área | Archivos | Qué cambia |
|------|----------|------------|
| Landing | `components/landing/ModulesSection.tsx`, `ModuleCard.tsx`, `ModuleDialog.tsx`, `ShowcaseImage.tsx`, `modules/modulesShowcase.ts`, `LandingPage.tsx`, `HeroSection.tsx` (enlace e `useIsDark`) | Sección nueva y popup |
| Hooks | `hooks/useDialogFocus.ts`, `hooks/useIsDark.ts` | Foco del diálogo y tema, reutilizables |
| Recursos | `apps/web/public/landing/modules/*.jpg` (48) | Capturas reales |
| Scripts | `scripts/capture-landing.mjs` | Genera todas las capturas del Hero y de los módulos |
| Pruebas | `components/landing/ModuleDialog.test.tsx`, `modulesShowcase.test.ts`, `e2e/11-landing-modulos.spec.ts` | Ver «Pruebas» |
| Docs | `docs/features.json`, `docs/TASKS.md`, `docs/PROGRESS.md` | Cierre de la spec |

## Pasos (cada uno deja el repo en verde)
1. Extraer `useIsDark` del Hero y crear `useDialogFocus` con sus pruebas.
2. `modulesShowcase.ts` con los textos y su prueba de forma (3 pasos × 3 puntos).
3. Ampliar el sembrado y el script de capturas; generar y **revisar a ojo** las 48 imágenes (datos ficticios, sin datos reales).
4. `ModuleCard` y `ModulesSection` con la rejilla; montar en la landing.
5. `ModuleDialog` con navegación, foco y animación.
6. `ShowcaseImage` (tema y ancho) y marco de iPhone en móvil.
7. E2E `11-landing-modulos.spec.ts`; ajustar los E2E 01 y 02 solo si algo cambia; revisión con la skill `revisor`.
8. Cierre: `features.json`, `TASKS.md`, `PROGRESS.md`.

## Pruebas
| Criterio | Cómo se comprueba |
|----------|-------------------|
| C1 | E2E: 4 tarjetas tras el Hero, cada una con imagen, nombre y «+» |
| C2 | Unitaria: el diálogo tiene `role`, nombre y 3 puntos; E2E: abrir y ver el paso 1 |
| C3 | Unitaria: flechas, puntos y ← → cambian el paso; límites en 1 y 3; contador |
| C4 | E2E: Esc, «×» y clic fuera cierran; el foco vuelve al «+»; Tab no escapa; el fondo no se desplaza |
| C5 | E2E: tamaño ≥ 44 px, nombre accesible, `aria-haspopup`, foco visible |
| C6 | E2E: a 1440 px la imagen es de PC y a 390 px de teléfono con marco; con tema claro y oscuro; no se piden las imágenes del popup antes de abrirlo |
| C7 | E2E con `reducedMotion: 'reduce'`: sin transform animado |
| C8 | E2E de 320 a 1536 px: sin desborde, rejilla esperada, popup dentro de la pantalla |
| C9 | E2E: contraste calculado en claro y oscuro; consola sin errores |
| C10 | E2E 01 y 02 existentes siguen pasando |
| C11 | Revisión manual de las 48 imágenes y búsqueda de textos reales en el sembrado |

## Riesgos
- **Peso del repositorio** (≈ 4 MB de JPEG). Si molesta: bajar la calidad a 70, reducir la escala del teléfono a 1,5 o capturar el modo claro solo para el Hero.
- **Las capturas envejecen** cuando la app cambia: por eso el script queda en `scripts/` y se documenta en `docs/stack/frontend.md`.
- **Pantallas de Horario con Google Calendar** dependen del Google falso del arnés; si no se ve bien, se simula con bloques propios.
- **Foco y scroll del modal** son lo más fácil de romper: cubiertos por E2E (C4).

## Preguntas abiertas
Ninguna: el humano aprobó rejilla 2 × 2, el enlace del Hero a `#conoce-la-app` y las pantallas propuestas.
