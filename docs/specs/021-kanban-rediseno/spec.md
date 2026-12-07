# Spec · 021 · Rediseño del tablero Kanban (vistas y gestos)

> Estado: aprobada (2026-12-07)
> Sustituye la presentación del tablero. No cambia los datos: el contrato de la spec 016 (`urgente`, `assignees`, subtareas) sigue igual.

## Problema
El tablero actual se ve plano en el móvil: pestañas y un panel gris casi vacío, sin jerarquía de color, y cambiar el estado de una tarea exige abrir un desplegable o arrastrar. Cuesta ver de un vistazo qué está pendiente, en curso o hecho.

## Objetivo
Un tablero más visible y amigable, en la línea de la referencia (paneles por estado con acento propio, botón «Añadir» grande, tarjetas con relieve, chips de prioridad, barra de progreso y selector de vista), que además permita **cambiar el estado deslizando la tarjeta**.

## Alcance
- **Incluye:**
  - **Selector de vista** con tres modos, recordado por usuario en el dispositivo:
    - **Por estado:** una columna por estado. En móvil, columnas a casi todo el ancho con deslizamiento lateral con imán (`scroll-snap`) y asomo de la siguiente; en escritorio, tres columnas.
    - **Lista:** una sola lista agrupada por estado con secciones plegables y contador.
    - **Compacta:** filas de una línea (título, prioridad, progreso) para ver muchas tareas.
  - Cabecera de cada estado con acento de color propio (Por hacer, En curso, Listo), contador y botón «Añadir» grande y lleno.
  - Tarjeta rediseñada: relieve y radio coherentes, chip de prioridad de color, píldora de progreso, asignados y subtareas ya existentes.
  - **Gesto en la tarjeta:** deslizar a la derecha avanza de estado, a la izquierda retrocede, con fondo de color y etiqueta del estado destino mientras se arrastra. El gesto arriba/abajo desplaza la página y no cambia nada. Todo lo que hace el gesto tiene un botón equivalente (menú «⋯» y desplegable de Estado, ya existentes).
  - Tema oscuro con color, ambos temas legibles (contraste de texto ≥ 4,5:1), objetivos táctiles ≥ 44 px, foco visible y `prefers-reduced-motion` respetado.
- **No incluye:** cambios en el contrato, la API, el motor de sync, nuevos estados o columnas personalizadas, tema claro propio nuevo, vista de calendario o de línea de tiempo, iconos por tarea.

## Historias de usuario
- Como estudiante en el móvil, quiero deslizar una tarea a la derecha para pasarla a «Listo» para no abrir menús.
- Como estudiante, quiero cambiar entre columnas, lista y vista compacta para ver mis tareas como me convenga.
- Como estudiante, quiero distinguir por color y de un vistazo el estado y la prioridad de cada tarea.
- Como persona que usa teclado o lector de pantalla, quiero hacer lo mismo que el gesto con botones.

## Criterios de aceptación
- **C1:** Dado el tablero, cuando se abre, entonces hay un selector con las vistas «Por estado», «Lista» y «Compacta», con la actual marcada, y cambiar de vista conserva las tareas y filtros activos.
- **C2:** Dado que se eligió una vista, cuando se recarga la página, entonces se mantiene esa vista.
- **C3:** Dado un ancho de 390 px en «Por estado», cuando se desliza lateralmente, entonces cada columna encaja a pantalla (imán), se ve el asomo de la siguiente y no hay desborde horizontal de la página.
- **C4:** Dado un ancho de 1024 px o más en «Por estado», entonces se ven las tres columnas a la vez.
- **C5:** Dada una tarjeta en «Por hacer», cuando se desliza a la derecha pasando el umbral, entonces pasa a «En curso»; desde «En curso» pasa a «Listo»; en «Listo» a la derecha no hace nada.
- **C6:** Dada una tarjeta, cuando se desliza a la izquierda pasando el umbral, entonces retrocede un estado; en «Por hacer» no hace nada.
- **C7:** Dado un deslizamiento que no llega al umbral, cuando se suelta, entonces la tarjeta vuelve a su sitio y el estado no cambia.
- **C8:** Mientras se desliza, entonces se ve un fondo de color y el nombre del estado destino.
- **C9:** Dado un deslizamiento vertical, cuando se hace sobre la lista, entonces la página hace scroll y la tarjeta no cambia de estado.
- **C10:** Dado el teclado, cuando se usa el menú «⋯» o el desplegable de Estado, entonces se puede cambiar el estado sin gesto, y el cambio se anuncia a los lectores de pantalla.
- **C11:** Dada la vista «Lista», cuando se pulsa la cabecera de una sección, entonces se pliega y se despliega, y el contador refleja las tareas visibles.
- **C12:** Dada cada cabecera de estado, entonces el botón «Añadir» mide al menos 44 px de alto y crea la tarea en ese estado.
- **C13:** Dado `prefers-reduced-motion`, entonces los gestos funcionan sin animaciones de desplazamiento.
- **C14:** Dado el tema oscuro y el claro, entonces el texto de tarjetas, chips y cabeceras cumple contraste ≥ 4,5:1.
- **C15:** Dado el rediseño completo, cuando se revisan `package.json`, el contrato y las migraciones, entonces no hay dependencias nuevas, ni migraciones, ni cambios en `packages/shared` ni en `apps/web/src/sync/`; las pruebas existentes de Kanban pasan sin debilitarse.
- **C16:** Dado que una tarjeta pasa a «Listo» (gesto, botón o desplegable), entonces aparece «Deshacer» durante 5 s y al pulsarlo vuelve a su estado anterior.

## Casos límite y errores
- Columna vacía: mensaje breve y botón «Añadir» visible, sin panel enorme vacío.
- Tarea con muchas subtareas o asignados: la tarjeta no desborda ni cambia de alto al deslizar.
- Dos dedos o gesto diagonal: gana el eje dominante; nunca cambia estado y hace scroll a la vez.
- Cambio de estado sin red: se aplica localmente y sincroniza como cualquier edición.
- Arrastrar y soltar entre columnas en escritorio sigue funcionando.

## Decisiones (2026-12-07)
- Se conserva el arrastrar y soltar con ratón en escritorio; el gesto de deslizar es solo táctil o lápiz.
- Pasar a «Listo» no pide confirmación; ofrece «Deshacer» durante 5 s.
- La vista «Compacta» también permite deslizar.
- Sin reordenar dentro de la columna: el modelo de datos no guarda el orden y cambiarlo queda fuera de esta spec.
