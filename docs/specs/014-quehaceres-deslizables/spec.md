# Spec · 014 · Quehaceres deslizables con ilustración y motivo

> Estado: **aprobada** por el humano el 2026-12-05 (con las elecciones 🧭 y las propuestas de «Preguntas abiertas» por defecto)
> Dice **qué** y **por qué**, no **cómo**. El cómo va en `plan.md`, después de aprobar esta spec.
> Origen: pedido del humano con un diseño de referencia (tarjetas de color con ilustración y contador de progreso) y una interacción de deslizar: derecha = cumplido (verde y check), izquierda = no cumplido (con motivo, sin pop-up).
> Depende de la rama `feat/quehaceres-destacados` (PR #28), que mueve y destaca la misma tarjeta. Si el PR #28 entra primero, esta rama se actualiza sobre `main`.
> Las decisiones marcadas con 🧭 son **elecciones del agente**; revísalas, son fáciles de cambiar antes de implementar.

## Problema
Hoy cada quehacer es una casilla en una lista: funciona, pero es gris, repetitiva y no distingue entre «no lo hice todavía» y «hoy no pude con este». En el móvil, marcar una casilla pequeña es menos natural que un gesto. El humano quiere algo más visual y más rápido, como el diseño que envió.

## Objetivo
Cada quehacer de hoy es una **tarjeta de color con un icono** (cama, perro, ducha…). Se **desliza a la derecha** para cumplirlo (la tarjeta se pone verde con un check) y **a la izquierda** para indicar que no se cumplió (la tarjeta se pone gris y, ahí mismo, se puede elegir un motivo, sin ventanas emergentes). Todo se puede hacer también con botones, para teclado y lectores de pantalla.

## Alcance
- **Incluye:**
  - Cada quehacer de «hoy» se presenta como **tarjeta de color** con **icono** a un lado, el nombre y su estado (pendiente, cumplido, no cumplido), inspirada en el diseño de referencia.
  - **Color automático por una paleta sin verde** 🧭 (azul, índigo, violeta, rosa, naranja, turquesa…): el verde queda reservado para «cumplido». El color de cada quehacer es estable (no cambia entre sesiones) y no se guarda: se deriva del orden.
  - **Icono automático por el nombre** (los cinco base y los propios con palabras conocidas; un icono genérico si no hay coincidencia) y **editable** en el editor de quehaceres con un selector de iconos 🧭 (unas doce opciones de `lucide-react`, ya instalada). El icono elegido se guarda y viaja con el quehacer.
  - **Deslizar a la derecha** → cumplido: la tarjeta se vuelve verde con un check y cuenta para el contador y la meta, como hoy.
  - **Deslizar a la izquierda** → no cumplido: la tarjeta se vuelve gris, dice «No cumplido» y muestra **en la propia tarjeta** opciones rápidas de motivo: **Cansado, Agobiado, Enfermo, Otro** (las mismas de «Hoy no puedo»). El motivo es opcional. **Nunca se abre un diálogo ni un pop-up.**
  - **Gesto con dedo y con ratón** (arrastrar), sin quitarle al dedo el desplazamiento vertical de la página.
  - **Botones «Cumplido» y «No cumplido»** en cada tarjeta, equivalentes a los gestos, usables con teclado y anunciados a lectores de pantalla.
  - **Deshacer** un quehacer resuelto (deslizar en sentido contrario o un botón), volviéndolo a pendiente.
  - **Efecto de «no cumplido»** (decisión del humano): se registra con su motivo; **no cuenta como completado, no cuenta como fallo y no penaliza**. Deja de estar «pendiente»: si todos los quehaceres de hoy están resueltos (cumplidos o no cumplidos) la tarjeta se reduce, como al cumplir la meta (PR #28).
  - **Historial**: los quehaceres no cumplidos aparecen en el historial con su nombre (copiado) y motivo, con tono amable.
  - Guardado por usuario y sincronizado entre dispositivos, como el resto de los quehaceres.
- **No incluye:**
  - Ilustraciones propias (como las del diseño). Se usan iconos; las ilustraciones pueden llegar después con una spec propia.
  - Elegir el color de cada quehacer (el color es automático).
  - Texto libre para el motivo (solo las cuatro opciones; ver «Preguntas abiertas»).
  - Posponer un quehacer no cumplido al día siguiente.
  - Avatares, flecha de volver, buscador y barra inferior del diseño de referencia.
  - Vibración (háptica) o sonidos.
  - Cambiar «Hoy no puedo», la gráfica semanal o los niveles de motivación (siguen como están).
  - Dependencias nuevas: los gestos se implementan con eventos de puntero estándar.

## Historias de usuario
- Como estudiante en el móvil, quiero deslizar un quehacer a la derecha para marcarlo como hecho sin apuntar a una casilla pequeña.
- Como estudiante, quiero deslizar a la izquierda un quehacer que no pude hacer y decir por qué, sin que me salte una ventana.
- Como estudiante, quiero que cada quehacer tenga su icono y su color para reconocerlos de un vistazo.
- Como persona que no usa gestos (teclado, lector de pantalla o ratón), quiero botones para hacer lo mismo.
- Como estudiante, quiero que un quehacer que no pude no se cuente como fallo, para no sentirme mal.

## Criterios de aceptación
Cada criterio debe poder comprobarse con una prueba. Se copian a `docs/features.json`.
- **C1:** Dado un usuario con quehaceres para hoy, cuando ve el resumen, entonces cada quehacer es una tarjeta con su icono, su nombre y su estado, y ninguna tarjeta usa el color verde de «cumplido» en su estado pendiente.
- **C2:** Dados los cinco quehaceres base y uno propio sin coincidencia, cuando se muestran, entonces los base tienen un icono propio de su tema (cama, perro, ducha, limpieza, proyectos) y el propio un icono genérico.
- **C3:** Dado el editor de quehaceres, cuando se elige otro icono para un quehacer, entonces la tarjeta lo muestra y se conserva al recargar y en otro dispositivo; un quehacer guardado antes sin icono sigue funcionando con el automático.
- **C4:** Dado un quehacer pendiente, cuando se desliza a la derecha pasando el umbral (🧭 35 % del ancho de la tarjeta), entonces queda cumplido: la tarjeta se ve verde con un check y el contador sube.
- **C5:** Dado un quehacer pendiente, cuando se desliza a la izquierda pasando el umbral, entonces queda no cumplido: la tarjeta se ve gris con «No cumplido» y las opciones de motivo aparecen en la misma tarjeta, **sin abrir ningún diálogo** (no existe ningún `role="dialog"` nuevo).
- **C6:** Dado un deslizamiento que no llega al umbral, cuando se suelta, entonces la tarjeta vuelve a su sitio y no cambia nada.
- **C7:** Dado un quehacer no cumplido, cuando se elige un motivo, entonces se guarda; elegirlo de nuevo lo quita; y si no se elige ninguno el quehacer queda no cumplido sin motivo.
- **C8:** Dado cualquier quehacer, cuando se usan los botones «Cumplido» y «No cumplido» (teclado o lector de pantalla), entonces el resultado es idéntico al del gesto y el cambio se anuncia en una región `aria-live`.
- **C9:** Dado un quehacer cumplido o no cumplido, cuando se desliza en sentido contrario o se pulsa «Deshacer», entonces vuelve a pendiente; un quehacer nunca está cumplido y no cumplido a la vez.
- **C10:** Dado un quehacer no cumplido, cuando se calcula la meta, entonces no suma al contador ni al nivel, no se muestra ningún texto de fallo o penalización, y deja de contar como pendiente (si todos están resueltos la tarjeta se reduce).
- **C11:** Dado un día pasado con quehaceres no cumplidos, cuando se abre el historial, entonces se ven con su nombre original y su motivo (si lo hubo), sin lenguaje de fallo; la gráfica semanal no cambia por ellos.
- **C12:** Dados dos dispositivos de una cuenta, cuando uno marca cumplido, no cumplido o un motivo, entonces el otro lo ve; y lo marcado por un usuario nunca afecta a otro.
- **C13:** Dados datos existentes sin los campos nuevos (quehaceres sin icono y días sin no cumplidos), cuando se cargan, entonces se leen sin errores y se comportan como hoy.
- **C14:** Dado `prefers-reduced-motion: reduce`, cuando se desliza o se resuelve un quehacer, entonces no hay animación de movimiento (el cambio es inmediato).
- **C15:** Dados anchos de 320 a 1440 px, cuando se ven las tarjetas, entonces no hay desplazamiento horizontal de la página, los botones miden al menos 44 × 44 px y arrastrar en vertical sigue desplazando la página.
- **C16:** Dado el cambio completo, cuando se revisan `package.json` y los esquemas compartidos, entonces no hay dependencias nuevas y los cambios del contrato y del adaptador de sync son solo aditivos.

## Casos límite y errores
- Un gesto empezado sobre un botón o un chip del motivo no desliza la tarjeta.
- Deslizar a la derecha un quehacer ya no cumplido (o a la izquierda uno ya cumplido) lo devuelve a pendiente, no lo salta de un estado al otro 🧭.
- Cambia el día mientras hay una tarjeta no cumplida con los motivos a la vista: el estado de hoy se archiva en el historial y hoy empieza sin marcas (como hoy con los cumplidos).
- Se borra o renombra un quehacer que estaba no cumplido: el historial conserva el nombre original.
- Día difícil («Hoy no puedo») activo: las tarjetas siguen utilizables y los no cumplidos se guardan igual; no cambia el tono del día.
- Sin red o sin sincronizar: se aplica lo ya definido para los quehaceres (esqueleto y aviso informativo, sin sembrar nada en local).
- Un quehacer con un nombre muy largo se recorta con puntos suspensivos y se ve completo en su etiqueta accesible.
- Muchos quehaceres (hasta el máximo de 30): la lista no se hace inmanejable; las tarjetas se compactan en pantallas pequeñas 🧭.
- Navegador sin soporte de eventos de puntero: los botones siguen funcionando.

## Datos y contrato (aditivo, sin migración de base de datos)
Para que esto funcione hay que **añadir campos opcionales** a `packages/shared/src/chores.ts` y a su proyección en el adaptador del sync (`apps/web/src/sync/adapters/calendar.ts`, **zona protegida**, ya modificada de forma aditiva por la spec 012):
- `Chore.icon?`: clave de icono de una lista cerrada (la ausencia significa «automático»).
- `ChoreDay.skipped?`: lista de `{ choreId, name, reason? }` (nombre copiado y motivo opcional), con la misma cota que `completed`.
Sin colección nueva ni migración. Los datos antiguos siguen siendo válidos (campos opcionales). **Hay que desplegar el API antes que la web**, como en la 012, por si el servidor viejo descarta o rechaza campos desconocidos. Requiere aprobación explícita del humano por tocar zona protegida y contrato (pedida con esta spec).

## Preguntas abiertas
- 🧭 **Umbral del gesto:** 35 % del ancho de la tarjeta. Si se siente corto o largo en el móvil se ajusta en la preview.
- 🧭 **Motivos:** las cuatro opciones de «Hoy no puedo». Si quieres escribir tus propias palabras, añadimos una línea de texto como siguiente paso (cambia el contrato: una cadena de texto con límite).
- 🧭 **Vista en escritorio:** las tarjetas se ven en dos columnas como la lista actual, no en una columna larga. ¿Prefieres una sola columna?
- **Ilustraciones:** si más adelante quieres imágenes como las del diseño, ¿las mandas tú o las genero con iconos compuestos? Spec aparte.
- **Orden de entrega:** esta spec se apila sobre el PR #28. ¿Prefieres fusionar el #28 primero y partir después desde `main`?
