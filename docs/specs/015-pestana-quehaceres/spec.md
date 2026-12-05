# Spec · 015 · Pestaña «Quehaceres», pendientes primero y resueltos aparte

> Estado: **aprobada** por el humano el 2026-12-05 (con las elecciones 🧭 por defecto)
> Dice **qué** y **por qué**, no **cómo**. El cómo va en `plan.md`, después de aprobar esta spec.
> Origen: comentarios del humano al probar la spec 014 en local: (1) al deslizar un quehacer debe **desaparecer** de la lista y subir el siguiente; (2) los quehaceres deben estar en **la barra de navegación**, en un solo lugar y no dentro de «Resumen»; (3) arriba de esa pantalla debe verse la **gráfica estadística** de la semana; (4) los **no cumplidos** no deben ocupar la interfaz principal, que sirve para ver si hay pendientes.
> **Se apila sobre la spec 014** (rama `feat/014-quehaceres-deslizables`): la 014 define la tarjeta, el icono, el gesto y el motivo; esta cambia **dónde** se ve y **qué** se ve en la lista. Un solo PR al final con las dos.
> Las decisiones marcadas con 🧭 son **elecciones del agente**; revísalas, son fáciles de cambiar antes de implementar.
> Decisiones del humano (2026-12-05): resueltos en **secciones plegadas debajo**; **pestaña nueva** que **sale del Resumen**; al entrar se abre en Quehaceres **mientras falten pendientes**; **spec aparte apilada** sobre la 014.

## Problema
Con la spec 014 los quehaceres ya son tarjetas deslizables, pero:
- Al cumplir o no cumplir una tarjeta **se queda en la lista** (solo cambia de color), así que no se ve de un vistazo qué falta.
- Un no cumplido **abre sus opciones de motivo dentro de la lista**, empujando a los demás quehaceres y estorbando justo lo que esa pantalla debe mostrar: *qué tengo pendiente*.
- Los quehaceres viven **dentro del Resumen**, mezclados con el saludo, las prioridades y otras tarjetas, y la gráfica semanal está escondida detrás de un botón.

## Objetivo
Los quehaceres tienen **su propia pestaña** en la barra de navegación. Arriba se ve **cómo vas en la semana** (gráfica); debajo, **solo lo pendiente**. Al deslizar, la tarjeta **sale de la lista** y las demás suben. Lo cumplido y lo no cumplido quedan **debajo, en secciones plegables**, desde donde se puede deshacer y, en los no cumplidos, elegir el motivo. El Resumen deja de mostrar quehaceres: hay **un solo lugar**.

## Alcance
- **Incluye:**
  - Nueva pestaña **«Quehaceres»** en la barra superior (escritorio) y en la barra inferior (móvil), justo después de «Resumen», con su icono y `aria-current`. Respeta el gym opcional: pestañas 7 con gym y 6 sin gym.
  - La tarjeta de quehaceres **sale del Resumen** y se convierte en el contenido de la pestaña. El Resumen no muestra ninguna tarjeta ni franja de quehaceres.
  - **Gráfica «Tu semana» arriba de la pestaña**, visible sin pulsar nada 🧭 (hoy está tras un botón). Conserva su estado vacío con pocos días.
  - **Lista de pendientes** que solo contiene los quehaceres de hoy sin resolver. Al **deslizar a la derecha** (cumplido) o **a la izquierda** (no cumplido), o al usar sus botones, la tarjeta **sale de la lista** y las de abajo suben. El contador, la barra de meta y los mensajes siguen como en la 012/014.
  - **Dos secciones plegables debajo de la lista**, con su cantidad: **«Cumplidos hoy (N)»** y **«No cumplidos (N)»**. Cada fila es compacta (icono, nombre y «Deshacer»). **Deshacer** devuelve el quehacer a la lista de pendientes, en su posición original (por `order`).
  - **Los motivos del no cumplido se eligen en la sección «No cumplidos»**, nunca sobre la lista de pendientes ni en una ventana emergente. La sección **se abre sola** al marcar un no cumplido (para poder elegir el motivo) y se puede plegar; «Cumplidos hoy» empieza plegada.
  - **Estado vacío amable** cuando no queda nada pendiente («No te queda nada pendiente hoy») en vez de plegar toda la tarjeta.
  - **Pestaña inicial al iniciar sesión:** se abre «Quehaceres» si hoy queda algún quehacer **pendiente**; si no queda ninguno (o no hay quehaceres hoy), se abre «Resumen». Se decide **una sola vez por sesión** y **nunca pisa** una pestaña que la persona ya eligió.
  - Todo lo demás de la tarjeta se conserva en la pestaña: «Hoy no puedo», editor, historial, iconos, colores, gesto, botones equivalentes y `aria-live`.
- **No incluye:**
  - Cambios en el contrato compartido, el sync, el API o las migraciones (todo es presentación y navegación).
  - Cambiar la lógica de metas, niveles, día difícil, gráfica, historial o editor.
  - Animar la salida de la tarjeta o la reordenación de la lista 🧭 (el cambio es inmediato; evita saltos y respeta el movimiento reducido).
  - Una franja resumen de quehaceres dentro del Resumen (decisión del humano: un solo lugar).
  - Reordenar los quehaceres arrastrándolos, ni agruparlos por categoría.
  - Dependencias nuevas.

## Historias de usuario
- Como estudiante, quiero abrir **una pestaña** donde se vea solo lo que me falta, para saber de un vistazo si tengo pendientes.
- Como estudiante, quiero que al deslizar un quehacer **desaparezca** y el siguiente suba, para ir resolviéndolos como una pila.
- Como estudiante, quiero que lo que no cumplí **no estorbe** la lista, pero poder poner el motivo y deshacerlo.
- Como estudiante, quiero ver **cómo voy en la semana** arriba, sin buscar un botón.
- Como estudiante, quiero que al entrar la app me lleve a mis quehaceres **solo si me faltan**, y si no, al Resumen.

## Criterios de aceptación
Cada criterio debe poder comprobarse con una prueba. Se copian a `docs/features.json`.
- **C1:** Dada la barra de navegación, cuando se ve la app con el gym activado, entonces hay 7 pestañas (6 sin gym) y «Quehaceres» está justo después de «Resumen» en las dos barras (superior y móvil), con `aria-current="page"` cuando está activa y un objetivo táctil de al menos 44 × 44 px.
- **C2:** Dado el Resumen, cuando se ve, entonces no contiene la tarjeta de quehaceres, ninguna franja de quehaceres ni sus tarjetas deslizables (los quehaceres solo existen en su pestaña).
- **C3:** Dada la pestaña «Quehaceres», cuando se abre, entonces se ve arriba la gráfica «Tu semana» (o su estado vacío con pocos días) **sin pulsar ningún botón**, por encima de la lista de pendientes.
- **C4:** Dados varios quehaceres pendientes, cuando se desliza el primero a la derecha pasando el umbral, entonces **desaparece de la lista de pendientes**, el segundo pasa a ser el primero y el tercero el segundo, el contador sube y el quehacer aparece en «Cumplidos hoy».
- **C5:** Dado un quehacer pendiente, cuando se desliza a la izquierda pasando el umbral, entonces **desaparece de la lista de pendientes**, los siguientes suben, no sube el contador, y aparece en «No cumplidos» con las opciones de motivo, **sin ningún diálogo** (no hay `role="dialog"` nuevo).
- **C6:** Dado un quehacer no cumplido, cuando se elige su motivo en la sección «No cumplidos», entonces se guarda; elegirlo de nuevo lo quita; y **la lista de pendientes no cambia de tamaño ni de posición** por ello.
- **C7:** Dadas las secciones «Cumplidos hoy» y «No cumplidos», cuando se ve la pestaña, entonces cada una muestra su cantidad, son botones plegables (`aria-expanded`), «Cumplidos hoy» empieza plegada, y «No cumplidos» **se abre sola** al marcar un no cumplido y se puede volver a plegar.
- **C8:** Dado un quehacer en cualquiera de las dos secciones, cuando se pulsa «Deshacer», entonces vuelve a la lista de pendientes **en su posición original** y deja de estar cumplido o no cumplido (nunca en los dos a la vez).
- **C9:** Dado un deslizamiento que no llega al umbral, cuando se suelta, entonces la tarjeta vuelve a su sitio y la lista no cambia.
- **C10:** Dados los botones «Cumplido» (casilla) y «No cumplido» de cada tarjeta pendiente, cuando se usan con teclado o lector de pantalla, entonces el resultado es idéntico al del gesto, el foco pasa a un lugar lógico (la siguiente tarjeta pendiente, o el encabezado de la lista si no queda ninguna) y el cambio se anuncia en una región `aria-live` («… pasó a Cumplidos hoy»).
- **C11:** Dado que no queda ningún quehacer pendiente hoy, cuando se ve la pestaña, entonces se muestra un mensaje amable en lugar de la lista, sin lenguaje de fallo, y las secciones siguen disponibles.
- **C12:** Dado el inicio de sesión, cuando los quehaceres terminan de cargar y la persona aún no ha cambiado de pestaña, entonces se abre «Quehaceres» si hay al menos un pendiente hoy y «Resumen» si no; esto ocurre **una sola vez por sesión**, y si la persona ya eligió otra pestaña no se cambia.
- **C13:** Dados anchos de 320 a 1440 px, cuando se ve la pestaña y la barra inferior con 7 pestañas, entonces no hay desplazamiento horizontal, ningún control queda recortado, los botones miden al menos 44 × 44 px y el último contenido queda por encima de la barra inferior.
- **C14:** Dado el cambio completo, cuando se revisan el contrato, el sync y `package.json`, entonces no hay cambios en ellos, y la lógica de metas, día difícil, historial, editor y gráfica se comporta como antes (las pruebas existentes de esa lógica pasan sin debilitarse).
- **C15:** Dado `prefers-reduced-motion: reduce`, cuando se resuelve un quehacer o se abren las secciones, entonces no hay animaciones de movimiento.

## Casos límite y errores
- **Pestaña inicial sin conexión o con la API caída:** los quehaceres no cargan; se queda en «Resumen» sin esperar indefinidamente (la pestaña «Quehaceres» muestra su estado de carga y el aviso sin conexión de la 012).
- **Cambio de día con la app abierta:** los resueltos de ayer ya no cuentan; la lista de hoy vuelve a ser de pendientes (como hoy con la medianoche). No se cambia de pestaña por esto.
- **Todo resuelto al cargar:** la pestaña inicial es «Resumen» (C12); si se abre «Quehaceres», se ve el mensaje amable y las secciones con sus cantidades.
- **Marcar el último pendiente:** la lista queda vacía y se muestra el mensaje amable; si fue un no cumplido, su sección ya está abierta para poner el motivo.
- **Día difícil («Hoy no puedo»):** sigue su comportamiento actual; las tarjetas siguen usables.
- **Gym desactivado:** la barra tiene 6 pestañas (con «Quehaceres») y nada cambia en el comportamiento del gym.
- **Muchos quehaceres (máx. 30):** las secciones plegadas mantienen la pantalla corta; cada fila resuelta es compacta.
- **Quehacer borrado o renombrado mientras está resuelto:** la fila de la sección muestra el nombre guardado en el historial del día; «Deshacer» no se ofrece si el quehacer ya no existe 🧭.
- **Pestañas en el móvil:** con 7 pestañas, la barra inferior pasa a solo iconos antes que antes (por debajo de 420 px 🧭); el nombre sigue disponible para lectores de pantalla.
- **Enlaces o estado previo:** la pestaña activa no se guarda entre sesiones (como hoy); no hay URL propia por pestaña.

## Datos y contrato
Ninguno: sin campos nuevos, sin sync, sin migración, sin dependencias. Se reutiliza el estado de la 014 (`completed`, `skipped`, `reason`).

## Impacto en pruebas existentes
Algunas pruebas de la 012, la 013 y la PR de quehaceres destacados asumen que la tarjeta vive en el Resumen o está «destacada»: `OverviewBento.chores.test.tsx`, el escenario E2E `07-quehaceres` (7a a 7j, que ahora deben abrir la pestaña primero y cuyo 7j «arriba del resumen» deja de aplicar), `Navbar.test.tsx` (6/5 pestañas pasan a 7/6) y `08-navegacion-glass` (conteo de pestañas y anchos). Se **adaptan** porque la interfaz cambió; ninguna se borra ni se desactiva, y si alguna aserción deja de tener sentido lo señalo en vez de relajarla.

## Preguntas abiertas
- 🧭 **Nombre e icono de la pestaña:** «Quehaceres» con un icono de lista de verificación; en la barra inferior, etiqueta corta.
- 🧭 **Gráfica visible por defecto:** «Tu semana» siempre arriba. Si prefieres que empiece plegada con un botón, se cambia.
- 🧭 **Sin animación de salida:** la tarjeta desaparece al instante al soltarla. Una salida deslizante corta es posible si se siente brusca.
- 🧭 **Cumplidos plegados por defecto:** solo «No cumplidos» se abre al marcar uno.
- 🧭 **Posición de la pestaña:** justo después de «Resumen» (segunda).
- **Pestaña inicial mientras cargan los quehaceres:** se queda en «Resumen» y salta una vez a «Quehaceres» si hay pendientes (puede verse un cambio breve). La alternativa es esperar a que carguen antes de mostrar nada.

## Notas del cierre (2026-12-05)
- **Regla añadida en el plan, no pedida en la spec:** con un día difícil («Hoy no puedo») la app **no** salta a «Quehaceres» al iniciar sesión (no se presiona a nadie). Cubierta por `chooseStartTab` y `useStartTab`.
- **La pestaña inicial espera a la primera sincronización** (`hasSynced`): con la caché local el estado de hoy puede estar desactualizado (p. ej. todo ya resuelto en otro dispositivo). Sin red no se decide y la app se queda en «Resumen».
- **Caso límite NO implementado:** «quehacer borrado o renombrado mientras está resuelto». Hoy la fila resuelta de un quehacer **borrado** o que ya no aplica hoy desaparece de «Cumplidos hoy» (y de «No cumplidos»), aunque el contador sí lo cuenta (comportamiento heredado de las specs 012 y 014). Implementarlo exige exponer esas filas desde `summarizeChoreDay` (campo nuevo) y ocultarles «Deshacer». Queda como tarea de seguimiento a decisión del humano.
- **Criterios de la spec 014 que esta spec reemplaza a propósito:** C4 (tarjeta verde con check), C5 (tarjeta gris con motivos en la misma tarjeta) y C9 (deslizar en sentido contrario para deshacer). Siguen en `pasa: false` en `features.json` porque su texto ya no describe el producto; los cubren C4, C5, C6 y C8 de esta spec.
- **Menor:** «una sola vez» vale por carga de página: cerrar sesión y volver a entrar sin recargar conserva la pestaña anterior.
