# Spec · 013 · Navegación «liquid glass» y diseño móvil

> Estado: **implementada, en revisión** (aprobada por el humano el 2026-12-05) (con las elecciones 🧭 y las propuestas de «Preguntas abiertas» aceptadas)
> Dice **qué** y **por qué**, no **cómo**. El cómo va en `plan.md`, después de aprobar esta spec.
> Origen: pedido del humano con una captura de referencia (barra superior flotante en forma de píldora y barra inferior flotante con la pestaña activa resaltada).
> Las decisiones marcadas con 🧭 son **elecciones del agente**; revísalas, son fáciles de cambiar antes de implementar.

## Problema
La navegación actual es una barra superior pegada al borde, con una línea inferior, y una barra inferior fija de seis pestañas en móvil. Se ve plana y «de plantilla», no tiene el aspecto de app móvil moderna que el humano quiere, y en móvil hay acciones que no se pueden alcanzar: el tema, la sesión y **cerrar sesión** viven en un bloque que solo se muestra desde 1024 px (`hidden lg:flex`).

## Objetivo
La navegación pasa a ser de **cristal líquido** (translúcida, con desenfoque del contenido que pasa por debajo, borde fino y brillo interior), **flotante** y con forma de píldora, como la captura:
- Arriba, una píldora con la marca y la acción principal.
- En pantallas pequeñas, abajo, una píldora flotante con las pestañas y la activa resaltada.
- Al reducir la ventana, la app **cambia sola a la disposición móvil**. Todo lo que hoy se pierde en móvil (tema, restaurar datos, portal, cerrar sesión) queda accesible en un **menú de perfil**.

## Alcance
- **Incluye:**
  - Un **material de cristal** reutilizable como tokens CSS (claro y oscuro) en `index.css`, con degradado a fondo opaco cuando no hay soporte de `backdrop-filter` o el usuario pide menos transparencia.
  - Barra superior flotante (píldora) en todos los tamaños. En escritorio conserva el control segmentado de pestañas; en móvil solo marca + botón «+» (sin el texto «Agregar», que aparece desde 640 px) + avatar.
  - Barra inferior flotante (píldora) en móvil con las mismas pestañas de hoy (5 si el gym está desactivado, 6 si no), indicador de pestaña activa, puntos de aviso (semana de aprendizaje, alertas de gym) y objetivos táctiles de al menos 44 px.
  - **Menú de perfil** (hoja de cristal) con: tema claro/oscuro, restaurar datos de ejemplo (con su confirmación actual), portal y cerrar sesión; muestra nombre y correo.
  - Márgenes de la página para que el contenido no quede tapado por las barras flotantes, incluida el área segura (`safe-area-inset-bottom`).
  - Soporte de `prefers-reduced-motion` y `prefers-reduced-transparency`.
  - Pruebas unitarias y E2E en viewport móvil y de escritorio.
- **No incluye:**
  - Cristal en tarjetas (`.t-card`), modales, tablas, Kanban o gráficas (decisión del humano: **solo navegación**). Pueden ser una spec posterior.
  - La barra de la landing pública (`LandingNavbar`).
  - Dependencias nuevas: se usa lo ya instalado (Tailwind v4, `lucide-react`, `clsx`). Sin librería de liquid glass y 🧭 sin filtro SVG de refracción (solo funciona bien en Chromium y pesa en móviles modestos).
  - Cambios en el sync, la autenticación, la API o el contrato compartido.
  - Cambiar qué pestañas existen o su orden.

## Historias de usuario
- Como estudiante en el móvil, quiero una barra inferior flotante con mis secciones al alcance del pulgar, para moverme rápido.
- Como estudiante, quiero que la app se vea igual de bien cuando reduzco la ventana del navegador, para no tener dos experiencias distintas.
- Como estudiante en el móvil, quiero cambiar el tema y cerrar sesión desde un menú, porque hoy no puedo.
- Como estudiante con sensibilidad al movimiento o a la transparencia, quiero que la app respete mis ajustes del sistema para poder leerla sin esfuerzo.

## Criterios de aceptación
Cada criterio debe poder comprobarse con una prueba. Se copian a `docs/features.json`.
- **C1:** Dado un viewport móvil (menos de 768 px), cuando se ve cualquier pestaña, entonces la barra superior es una píldora separada de los bordes de la pantalla que muestra la marca y el botón «+» de agregar, y no muestra directamente los iconos de tema, restaurar ni cerrar sesión.
- **C2:** Dado un viewport móvil, cuando se ve cualquier pestaña, entonces la navegación inferior es una píldora flotante (no pegada a los bordes) con una pestaña por sección, la activa con `aria-current="page"` y resaltada, y cada botón de al menos 44 × 44 px.
- **C3:** Dado el gym activado, cuando se ve la barra inferior, entonces hay 6 pestañas; con el gym desactivado hay 5 y no existe «Gym» en ninguna barra (se mantiene el comportamiento de la spec 011).
- **C4:** Dado un viewport de escritorio (768 px o más), cuando se ve la app, entonces la barra superior es una píldora flotante con las pestañas segmentadas y no se muestra la barra inferior.
- **C5:** Dado cualquier viewport con sesión iniciada, cuando se pulsa el avatar, entonces se abre el menú de perfil con nombre, correo, cambiar tema, restaurar datos, portal y cerrar sesión; se cierra con `Escape` o al pulsar fuera, y devuelve el foco al avatar.
- **C6:** Dado el menú de perfil abierto, cuando se elige «Cerrar sesión», entonces arranca el mismo flujo de cierre que hoy (guardado previo y confirmación si hay cambios sin subir) sin tocar el motor de sync.
- **C7:** Dado cualquier viewport, cuando se hace scroll hasta el final de la página, entonces el último contenido queda por encima de la barra inferior (incluida el área segura) y el primer contenido no queda tapado por la barra superior.
- **C8:** Dado un navegador sin `backdrop-filter` o con `prefers-reduced-transparency: reduce`, cuando se ven las barras y el menú, entonces usan un fondo opaco con el mismo contraste.
- **C9:** Dado el tema claro o el oscuro, cuando se mide el contraste de texto e iconos de las barras sobre el peor fondo posible (fondo de página claro y oscuro, y una tarjeta), entonces cumple al menos 4.5:1 para texto y 3:1 para iconos y foco.
- **C10:** Dado `prefers-reduced-motion: reduce`, cuando se cambia de pestaña o se abre el menú, entonces no hay animaciones de movimiento (solo cambios instantáneos o de opacidad).
- **C11:** Dados anchos de 320, 360, 390, 768, 1024 y 1440 px, cuando se carga el resumen, entonces no hay desplazamiento horizontal y ningún control de navegación queda recortado.
- **C12:** Dado el cambio completo, cuando se revisan `package.json` y `src/sync/`, entonces no hay dependencias nuevas ni cambios en el motor de sync, y las pruebas E2E existentes (con su ayudante `openTab` en móvil y escritorio) siguen pasando.

## Casos límite y errores
- Sin sesión (landing): no se muestra la navegación de la app; la landing no cambia.
- Nombre muy largo o sin avatar: se recorta con puntos suspensivos y se usa la inicial como avatar.
- Pestañas con aviso (gym con alertas, semana de aprendizaje pendiente): el punto de aviso se ve sobre el cristal con contraste suficiente.
- Teclado virtual abierto en móvil: la barra inferior no debe tapar el campo que se edita 🧭 (se oculta mientras hay un campo con foco en móvil).
- Pantalla muy estrecha con 6 pestañas: las etiquetas se acortan («Uni», «Aprender», como hoy) y, **bajo 360 px, la barra inferior pasa a solo iconos** (el nombre sigue disponible para lectores de pantalla), porque seis etiquetas no caben sin recortarse. Nunca se desbordan.
- Entre 768 y 1023 px las pestañas inactivas de la barra superior muestran solo el icono y la activa conserva su etiqueta; desde 1024 px se ven todas (ajuste hecho tras la preview de 768 px, donde las etiquetas completas quedaban cortadas).
- Rotación a horizontal en móvil: la píldora inferior no ocupa más del ancho disponible ni tapa contenido de forma permanente.
- Hoja del menú abierta y cambio de tamaño de ventana: se cierra o se recoloca sin quedar fuera de pantalla.

## Decisiones tomadas (antes «Preguntas abiertas»)
- **Punto de corte:** se mantiene en 768 px. Si en la vista previa la barra de escritorio queda justa entre 768 y 1023 px, se ajusta. **Reemplazado por la spec 019 (2026-12-06):** la barra inferior cubre móvil y tablet (menos de 1024 px) y las pestañas superiores empiezan en 1024 px; C1, C2, C4 y C11 se leen con ese corte.
- **Insignia «Semana N»:** va dentro del menú de perfil (y se conserva la de escritorio ancho).
- **«Portal»:** se queda en el menú de perfil.
- **Vista previa:** el PR generará una URL de preview en Vercel para probarlo en el móvil. Producción no se toca.
