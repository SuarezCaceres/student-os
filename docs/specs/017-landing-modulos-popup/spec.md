# Spec · 017 · Tarjetas de módulos en la landing con popup de pantallas

> Estado: **aprobada** por el humano el 2026-12-05 (rejilla 2 × 2, el botón del Hero apunta a la sección nueva, pantallas propuestas confirmadas)
> Dice **qué** y **por qué**, no **cómo**. El cómo va en `plan.md`, después de aprobar esta spec.
> Origen: imagen de referencia del humano (tres tarjetas con imagen, título abajo a la izquierda y botón «+» circular abajo a la derecha). Al pulsar el «+» se despliega un popup que explica cada interfaz importante de la app con sus capturas.
> Decisiones del humano (2026-12-05): sección **nueva tras el Hero**; cuatro tarjetas: **Resumen, Gym, Horario y Quehaceres** (Kanban lo enseña el Hero; Universidad queda fuera); el popup recorre **3 pantallas por módulo** con **flechas y puntos**, cada una con captura, descripción y **3 puntos clave**; las capturas son **PC en escritorio y teléfono en móvil**, sin interruptor.
> Las decisiones marcadas con 🧭 son **elecciones del agente**; revísalas, son fáciles de cambiar antes de implementar.
> Guía de diseño: skill `ui-ux-pro-max` (foco visible y atrapado en el modal, objetivos táctiles de 44 px, animación con salida más rápida que la entrada, `prefers-reduced-motion`, espacio reservado para imágenes).

## Problema
La landing enseña la app en el Hero (Resumen y Kanban) y en un bento con maquetas dibujadas, pero un visitante no puede ver cómo son de verdad las demás pantallas (Gym, Horario, Quehaceres) antes de entrar con Google. Sin ver el producto cuesta decidir si merece la pena iniciar sesión.

## Objetivo
Una sección nueva, justo después del Hero, con una tarjeta por módulo. Cada tarjeta tiene un botón «+» que abre un popup con un recorrido de 3 pantallas reales de ese módulo, explicadas en pocas palabras.

## Alcance
- **Incluye:**
  - Sección «Conoce la app» con **4 tarjetas**: Resumen, Gym, Horario y Quehaceres. Cada una muestra una captura de portada, el nombre del módulo y un botón «+» circular.
  - **Popup** por módulo con **3 pasos**. Cada paso: captura, título, descripción corta y **3 puntos clave**. Navegación con flechas, puntos indicadores y teclado (← →), con contador «1 de 3».
  - **Capturas reales** de la app con datos de ejemplo inventados, en **modo claro y oscuro**, en formato **PC** (pantallas grandes) y **teléfono con marco de iPhone** (pantallas pequeñas).
  - Accesibilidad del popup: diálogo modal con foco atrapado y devuelto al «+» que lo abrió, cierre con Esc, con el botón «×» y pulsando fuera.
  - Pruebas unitarias del popup y un escenario E2E nuevo.
- **No incluye:**
  - Tarjetas de Kanban ni de Universidad (decisión del humano).
  - Interruptor PC/móvil dentro del popup, mini demos interactivas ni vídeo.
  - Cambiar las pantallas de la app: solo se **fotografían**.
  - Nuevas dependencias, migraciones de BD, el motor de sync ni el borrado o exportación de cuenta.
  - Quitar o reescribir la sección «¿Para qué está hecho StudentOS?» (queda tal cual).

## Historias de usuario
- Como visitante, quiero ver capturas reales de cada módulo antes de iniciar sesión, para saber qué voy a obtener.
- Como visitante en móvil, quiero ver las pantallas en un teléfono, para imaginarme usando la app en mi mano.
- Como visitante que usa teclado o lector de pantalla, quiero abrir, recorrer y cerrar el popup sin ratón, para no quedarme atrapado.

## Criterios de aceptación
Cada criterio debe poder comprobarse con una prueba. Se copian a `docs/features.json`.
- **C1:** Dado un visitante sin sesión, cuando mira la landing, entonces justo después del Hero hay una sección con **4 tarjetas** (Resumen, Gym, Horario, Quehaceres), cada una con captura, nombre y un botón «+».
- **C2:** Dado el botón «+» de una tarjeta, cuando se pulsa, entonces se abre un **diálogo modal** con el paso 1 de 3: captura, título, descripción y exactamente **3 puntos clave**, y el diálogo está nombrado con el módulo.
- **C3:** Dado el popup abierto, cuando se usan las flechas, los puntos o las teclas ← →, entonces cambia el paso, el contador dice «N de 3», en el primer paso no se puede retroceder y en el último no se puede avanzar.
- **C4:** Dado el popup abierto, cuando se pulsa Esc, el botón «×» o fuera del diálogo, entonces se cierra y el foco vuelve al «+» que lo abrió. Mientras está abierto, Tab no sale del diálogo y la página de fondo no se desplaza.
- **C5:** Dado cada botón «+», entonces mide al menos 44 × 44 px, tiene nombre accesible propio («Ver Resumen», «Ver Gym»…), indica que abre un diálogo y muestra anillo de foco visible.
- **C6:** Dado un viewport de 768 px o más, entonces las capturas del popup son de **PC**; con menos de 768 px son de **teléfono dentro del marco de iPhone**. En ambos casos la captura sigue el tema activo (claro u oscuro) y solo se descarga al abrir el popup (la portada de las tarjetas se carga de forma diferida).
- **C7:** Dado `prefers-reduced-motion`, entonces el popup y las tarjetas no animan desplazamiento ni escala.
- **C8:** Dado cualquier ancho de 320 a 1536 px, entonces no hay desborde horizontal; la rejilla es de 2 columnas (2 × 2) desde 768 px y de 1 columna por debajo (decisión del humano, 2026-12-05), y el popup cabe en la altura de la pantalla con desplazamiento interno si hace falta.
- **C9:** Dado el texto de las tarjetas y del popup, entonces cumple contraste 4,5:1 en claro y en oscuro y no hay errores de consola.
- **C10:** Dada la landing, entonces siguen sin existir «Demo», «Crear cuenta» ni «Iniciar sesión», y «Continuar con Google» sigue siendo el único acceso (los E2E 01 y 02 siguen pasando).
- **C11:** Dadas las capturas, entonces solo contienen datos ficticios: ni nombres, correos ni datos reales de personas.

## Preguntas abiertas (resueltas)
- 🧭 «Ver cómo funciona» del Hero hoy lleva a `#para-que-sirve`. Propongo que lleve a la sección nueva (`#conoce-la-app`), que queda justo debajo. ¿Lo cambio?
- 🧭 Los textos (descripción y 3 puntos de cada pantalla) los redacto yo en español, claros y sin jerga; los revisas al ver el resultado.
- 🧭 Con 4 tarjetas, en escritorio la rejilla queda **2 × 2** (más grandes y con mejor captura) en vez de 3 + 1. ¿Prefieres 4 en una sola fila?
