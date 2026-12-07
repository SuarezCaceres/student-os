# Spec · 022 · Rediseño de la landing pública

> Estado: **aprobada** por el humano el 2026-12-07 (propuestas 🧭 aceptadas tal cual).
> Dice **qué** y **por qué**, no **cómo**. El cómo va en `plan.md`, después de aprobar esta spec.
> Origen: el humano pegó el código de un Hero de referencia («Ledger»: factura animada, titular serif con palabra subrayada, fondo casi negro con rayado de cuaderno, resplandores y grano) y pidió copiar su estilo, cambiar la factura por el teléfono con la app en movimiento, definir el fondo y hacer que las secciones y el pie aparezcan al bajar.
> Decisiones del humano (2026-12-07): **fondo y paleta del diseño** (solo oscuro); titulares en **Georgia**, como el original; el teléfono muestra **«Un día en la app»**; se conservan **las secciones actuales**, pero **rediseñadas de forma radical**. Plan de acción aprobado («APRUEBO TODO»).
> Las decisiones marcadas con 🧭 son **elecciones del agente**; revísalas, son fáciles de cambiar antes de implementar.
> Guía de diseño: skills `frontend-design`, `design-taste-frontend` (solo landing) y `ui-ux-pro-max` (contraste, foco, 44 px, `prefers-reduced-motion`).

## Problema
La landing actual es correcta pero plana: un Hero con dos capturas estáticas y cinco secciones con la misma estructura de título centrado y tarjetas. No transmite cómo se siente usar StudentOS ni se diferencia de cualquier plantilla. Además, varios textos prometen cosas que la app no hace tal cual (por ejemplo, «cero latencia» o «exportar .ics para sincronizar con Google Calendar», cuando la sincronización con Calendar es directa).

## Objetivo
Una landing con identidad propia, inspirada en el diseño de referencia: fondo casi negro cálido, texto crema y acento menta; un Hero con un teléfono en el que StudentOS **se usa solo** durante un día de ejemplo; y cinco secciones rediseñadas que **aparecen al hacer scroll**, hasta un pie de página que también entra al llegar a él. El acceso sigue siendo solo «Continuar con Google».

## Alcance
- **Incluye:**
  - **Base visual de la landing** (no de la app): fondo `#0a0b0d`, texto crema `#f2efe8` y acento menta `#7ee2a8`, con rayado de cuaderno, doble margen rojo en escritorio, resplandores y grano, como el diseño. Solo modo oscuro: la landing se ve igual tenga el sistema tema claro u oscuro. Los colores secundarios del diseño (ámbar, cielo) solo se usan para estados dentro del teléfono.
  - **Tipografía**: titulares en Georgia (serif del sistema, como el original); cuerpo en Plus Jakarta Sans, que ya se carga 🧭; cifras y etiquetas en JetBrains Mono.
  - **Barra superior** al estilo del diseño: logo de StudentOS, enlaces a las secciones, «Continuar con Google» y menú desplegable en móvil (Esc lo cierra; se cierra al pasar a escritorio).
  - **Hero**: aviso «Nuevo» con lo último publicado 🧭, titular que aparece palabra por palabra con una palabra subrayada a mano en menta, subtítulo, «Continuar con Google · Es gratis», «Ver cómo funciona», tres ventajas con check y una fila de tres datos **verdaderos** sobre la app 🧭 (sin cifras inventadas del diseño original como «2× más rápido»).
  - **Teléfono «Un día en la app»** en lugar de la factura: pantalla de StudentOS **dibujada en código** (no capturas) que recorre en bucle 5 momentos: 1) agregar una entrega, 2) moverla a «En curso» en el Kanban con el gesto de deslizar, 3) marcar un quehacer, 4) registrar una serie del gym, 5) verlo todo en el horario sincronizado con Google Calendar. Lleva un aviso flotante arriba que narra cada momento y una ficha flotante abajo con el progreso del día, como el toast y el chip del diseño. En escritorio se inclina un poco siguiendo al ratón.
  - **Cinco secciones rediseñadas desde cero**, con las mismas anclas para no romper enlaces:
    1. `#conoce-la-app` · **Módulos**: mosaico de tarjetas de distintos tamaños, cada una con una mini animación propia; conserva el popup de pantallas reales de la spec 017.
    2. `#problema` · **«Tu semana hoy»**: pendientes desordenados que se van ordenando mientras bajas.
    3. `#para-que-sirve` · **Para qué sirve**: un teléfono fijo cuya pantalla cambia según el bloque de texto que estás leyendo (en móvil, cada bloque lleva su pantalla debajo).
    4. `#para-quienes` · **Para quiénes**: perfiles en pestañas, cada uno con su día de ejemplo.
    5. `#manifiesto` · **Por qué existe**: la historia del creador como carta editorial, con tipografía grande.
  - **Aparición al hacer scroll**: cada sección y el pie de página entran (subida y fundido) la primera vez que llegan a la pantalla, y no vuelven a ocultarse al subir.
  - **Pie de página** rediseñado: cierre con llamada a la acción, navegación, enlaces legales y «Subir».
  - **Textos reescritos** en español claro y **solo con lo que la app hace hoy** 🧭; se comprueban contra el código al implementarlos.
  - Pruebas unitarias del teléfono animado y de las secciones, y actualización de los E2E de la landing (01 y 11), más un escenario E2E nuevo para el teléfono, el menú móvil y la aparición al hacer scroll.
- **No incluye:**
  - Cambiar la app interna, su paleta o su tema: el fondo nuevo es solo de la landing.
  - Modo claro de la landing (decisión del humano).
  - Descargar una fuente serif web (decisión del humano: Georgia).
  - Nuevas capturas de pantalla: el teléfono se dibuja en código; el popup de módulos reutiliza las capturas oscuras existentes.
  - Nuevas dependencias, migraciones de BD, cambios en `packages/shared`, el motor de sync, el login o el borrado y la exportación de cuenta.
  - Precios, testimonios o métricas de uso: no existen y no se inventan.

## Historias de usuario
- Como visitante, quiero ver StudentOS funcionando en un teléfono sin tener que entrar, para entender en segundos qué hace por mí.
- Como visitante, quiero que la página me vaya contando la historia a medida que bajo, para no encontrarme un muro de texto.
- Como visitante en móvil, quiero que todo quepa en mi pantalla y que el menú se abra y cierre bien, para navegar con el pulgar.
- Como visitante sensible al movimiento o que usa lector de pantalla, quiero poder pausar o ver sin animaciones y que el teléfono tenga una descripción, para no perderme nada.

## Criterios de aceptación
Cada criterio debe poder comprobarse con una prueba. Se copian a `docs/features.json`.
- **C1:** Dado un visitante sin sesión, cuando abre la landing, entonces el fondo es `#0a0b0d` y el titular principal usa la familia Georgia; con el sistema en tema claro, la landing se ve igual (oscura).
- **C2:** Dada la landing, entonces siguen sin existir «Demo», «Crear cuenta» ni «Iniciar sesión»; todo acceso es «Continuar con Google» y abre el mismo modal (los E2E 01, 02 y 06 siguen pasando sin debilitarse).
- **C3:** Dado el Hero, entonces se ven el titular, el subtítulo, «Continuar con Google», «Ver cómo funciona» (lleva a `#conoce-la-app`), las tres ventajas y los tres datos; ninguna cifra es inventada (cada dato se justifica en `plan.md`).
- **C4:** Dado el teléfono del Hero, cuando pasa el tiempo, entonces recorre en orden los 5 momentos (entrega, Kanban, quehacer, gym, horario) y vuelve a empezar; el aviso flotante y la ficha de progreso cambian con cada momento.
- **C5:** Dado el teléfono, entonces tiene `role="img"` con una descripción del recorrido y un botón «Pausar» / «Reanudar» de al menos 44 × 44 px que detiene y reanuda el bucle; además, el bucle se detiene solo cuando el teléfono sale de la pantalla o la pestaña queda oculta.
- **C6:** Dado `prefers-reduced-motion`, entonces el teléfono muestra un momento fijo sin avanzar ni inclinarse, el titular aparece sin desenfoque, las secciones y el pie se ven sin animar su entrada y «Tu semana hoy» se muestra ya ordenada.
- **C7:** Dada cada una de las 5 secciones y el pie de página, cuando todavía no han llegado a la pantalla están en su estado inicial, y cuando llegan se animan a visibles; tras aparecer no vuelven a ocultarse al subir. Una sección a la que se salta con un enlace de ancla queda visible.
- **C8:** Dadas las anclas `#conoce-la-app`, `#problema`, `#para-que-sirve`, `#para-quienes` y `#manifiesto`, entonces cada enlace de la barra y del pie lleva a su sección.
- **C9:** Dado un ancho menor de 768 px, cuando se pulsa el botón de menú, entonces se abre el menú con los enlaces (el botón indica `aria-expanded`); se cierra con Esc, al elegir un enlace y al ensanchar la ventana a 768 px o más.
- **C10:** Dado el mosaico de módulos, entonces muestra las 4 tarjetas de la spec 017 y su «+» abre el popup con las capturas **oscuras**; los criterios de la spec 017 sobre el popup (3 pasos, teclado, foco, Esc, 44 px) siguen cumpliéndose.
- **C11:** Dada «Para quiénes», entonces los perfiles son pestañas accesibles (`tablist`, flechas ← → para cambiar) y cada una muestra su día de ejemplo.
- **C12:** Dado el pie de página, entonces muestra «Continuar con Google», la navegación, los enlaces a privacidad y términos (exigidos por Google) y «Subir», que lleva al inicio.
- **C13:** Dado cualquier ancho de 320 a 1536 px, entonces no hay desborde horizontal y los botones y enlaces principales miden al menos 44 px de alto.
- **C14:** Dado el texto de la landing, entonces cumple contraste ≥ 4,5:1 sobre su fondo (≥ 3:1 en titulares grandes), el foco es visible en todo elemento interactivo y no hay errores de consola.
- **C15:** Dado el aviso de Calendar no vinculado (spec 009, C9), cuando se vuelve de Google sin el permiso, entonces el aviso sigue apareciendo en la landing nueva.
- **C16:** Dado el rediseño completo, cuando se revisan `package.json`, el contrato y las migraciones, entonces no hay dependencias nuevas, ni migraciones, ni cambios en `packages/shared` ni en `apps/web/src/sync/`, y la app interna no cambia de aspecto.

## Casos límite y errores
- **Pestaña en segundo plano o teléfono fuera de pantalla:** el bucle se pausa para no gastar batería y continúa donde iba al volver.
- **Pantallas muy bajas (por ejemplo 360 × 640) o teléfonos de 320 px:** el teléfono se reduce y los avisos flotantes no tapan el titular ni se salen por los lados.
- **Georgia no disponible** (algunos Android): cae en la serif del sistema; el diseño debe aguantar esa sustitución sin desbordar.
- **Salto con ancla** (`/#para-quienes`) o recarga a mitad de página: la sección de destino se ve aunque la animación de entrada no haya llegado a ejecutarse.
- **Animaciones que no se ejecutan** (JS lento, navegador antiguo): el contenido nunca queda oculto de forma permanente.
- **Usuario con sesión:** no ve la landing (comportamiento actual, sin cambios).

## Preguntas abiertas
- 🧭 **Titular:** propongo mantener «Menos caos manual. Más tiempo para crecer.» con **«crecer»** subrayado en menta. ¿Lo mantienes o quieres otro?
- 🧭 **Aviso «Nuevo»:** propongo anunciar el Kanban con gesto de deslizar (spec 021, lo último publicado).
- 🧭 **Tres datos del Hero:** propongo «7 módulos en una sola app», «1 cuenta: la de Google» y «0 formularios eternos». Las ventajas: «Gratis», «Entras con Google» y «Tu calendario se sincroniza solo».
- 🧭 **Cuerpo de texto:** Plus Jakarta Sans (ya cargada) en lugar de la sans del sistema del diseño, para no tocar la carga de fuentes.
