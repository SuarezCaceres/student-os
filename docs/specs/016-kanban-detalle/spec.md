# Spec · 016 · Tarjeta de Kanban con prioridad, estado y asignados editables

> Estado: **aprobada** por el humano el 2026-12-05
> Dice **qué** y **por qué**, no **cómo**. El cómo va en `plan.md`, después de aprobar esta spec.
> Origen: imagen de referencia que aportó el humano (tarjeta «Design System»): progreso en píldora, subtareas en árbol, filas «Prioridad» y «Estado» con desplegable, chips de personas y menú «⋯».
> Decisiones del humano (2026-12-05): el estado se cambia con un **desplegable de los 3 estados actuales** (sin columna «En revisión»); la prioridad pasa a **4 niveles** (se añade «Urgente»); los asignados son **etiquetas de persona** de texto libre, sin cuentas ni avatares reales.
> Las decisiones marcadas con 🧭 son **elecciones del agente**; revísalas, son fáciles de cambiar antes de implementar.

## Problema
En la tarjeta del tablero Kanban la prioridad es una insignia fija y el estado solo se cambia con flechas o arrastrando. Para cambiar la prioridad hay que borrar y recrear la tarea. No hay forma de anotar con quién se hace una tarea (trabajos en grupo de la universidad). El progreso de subtareas es un texto con una barra y el botón de borrar está suelto en la esquina de cada tarjeta.

## Objetivo
Cada tarjeta se parece a la referencia: muestra el progreso en una píldora, las subtareas en árbol, una fila «Prioridad» y otra «Estado» **editables con un desplegable**, las personas asignadas como chips y un menú «⋯» con las acciones. Se puede cambiar prioridad y estado sin salir del tablero.

## Alcance
- **Incluye:**
  - Prioridad con **4 niveles**: Baja, Media, Alta y **Urgente** (insignia roja, más intensa que Alta).
  - En la tarjeta, fila **«Prioridad»** con un desplegable para cambiarla.
  - En la tarjeta, fila **«Estado»** con un desplegable con los 3 estados actuales (Por hacer, En progreso, Completado). Equivale a las flechas y a arrastrar.
  - **Progreso en píldora** («3 de 4 · 75%») y **subtareas en árbol** con líneas de conexión.
  - **Asignados**: lista de nombres de texto libre por tarea, mostrados como chips, con campo para añadir y botón para quitar. 🧭 máximo 10 por tarea y 30 caracteres por nombre.
  - **Menú «⋯»** en la tarjeta con «Eliminar», que sustituye al botón suelto de la esquina.
  - «Urgente» ordenada **antes que «Alta»** y con su insignia en el **Resumen**.
  - «Urgente» disponible en el **filtro de prioridad** del tablero y en el **selector de prioridad de «Añadir rápido»**; la búsqueda del tablero también encuentra por nombre de asignado.
- **No incluye:**
  - Columna o estado «En revisión» (decisión del humano).
  - Cuentas, invitaciones, avatares con foto o notificaciones a otras personas: un asignado es solo texto.
  - Icono por tarea (el hexágono de la referencia) 🧭 queda fuera; se puede pedir en otra spec.
  - Cambiar el motor de sync, el API (más allá de que acepte los valores nuevos), migraciones de BD o dependencias.
  - Reordenar tarjetas ni cambiar la lógica de confeti, drag and drop o filtros por categoría.

## Historias de usuario
- Como estudiante, quiero cambiar la prioridad de una tarea desde su tarjeta, para no tener que recrearla cuando cambia la urgencia.
- Como estudiante, quiero marcar una tarea como **Urgente**, para distinguir lo que vence ya de lo que solo es importante.
- Como estudiante, quiero cambiar el estado desde un desplegable, para hacerlo con un toque en el móvil sin arrastrar.
- Como estudiante, quiero anotar quién colabora en una tarea de grupo, para recordar con quién la hago.
- Como estudiante, quiero ver de un vistazo cuántas subtareas llevo, para saber cuánto me falta.

## Criterios de aceptación
Cada criterio debe poder comprobarse con una prueba. Se copian a `docs/features.json`.
- **C1:** Dado el contrato compartido, cuando se valida una tarea con `priority: 'urgente'` y `assignees` de texto, entonces es válida; y una tarea guardada antes de este cambio (sin `assignees`, con prioridad `baja`, `media` o `alta`) sigue siendo válida y no se modifica al cargarla ni al sincronizarla.
- **C2:** Dada una tarjeta, cuando se abre el desplegable «Prioridad» y se elige un nivel, entonces la tarea se guarda con esa prioridad, la insignia se actualiza y el cambio llega a otro dispositivo tras sincronizar.
- **C3:** Dado el nivel «Urgente», cuando se muestra una tarjeta, entonces su insignia se distingue de la de «Alta» por color y por texto (no solo por color).
- **C4:** Dada una tarjeta, cuando se abre el desplegable «Estado» y se elige otro estado, entonces la tarjeta pasa a la columna correspondiente, igual que con las flechas o al arrastrar; al elegir «Completado» se lanza el confeti una vez, y elegir el estado actual no cambia nada.
- **C5:** Dados los dos desplegables, cuando se usan con teclado o lector de pantalla, entonces se abren con Enter o Espacio, se recorren con las flechas, se eligen con Enter y se cierran con Escape devolviendo el foco al botón; tienen `aria-haspopup`, `aria-expanded` y una etiqueta accesible con el valor actual; se cierran al pulsar fuera; y sus objetivos táctiles miden al menos 44 × 44 px.
- **C6:** Dado un desplegable abierto, cuando se interactúa con él, entonces no inicia el arrastre de la tarjeta ni la mueve de columna por accidente.
- **C7:** Dada una tarea con subtareas, cuando se ve la tarjeta, entonces muestra una píldora con «N de M» y el porcentaje, y las subtareas se ven en árbol; una tarea sin subtareas conserva «Agregar subtareas» y no muestra píldora.
- **C8:** Dada una tarjeta, cuando se escribe un nombre y se confirma, entonces aparece como chip y se guarda; el nombre se recorta de espacios, no se admite vacío ni repetido (sin distinguir mayúsculas) y se respetan los límites de 🧭 10 nombres y 30 caracteres; el botón «quitar» de un chip lo elimina; ambos cambios sincronizan.
- **C9:** Dado el menú «⋯» de una tarjeta, cuando se abre y se elige «Eliminar», entonces la tarea se elimina; el menú es accesible con teclado (mismo comportamiento que en C5), y ya no existe el botón de borrar suelto.
- **C10:** Dado el Resumen, cuando hay tareas urgentes y de otras prioridades en progreso (o sugeridas desde «Por hacer»), entonces las urgentes salen primero y con la insignia «Urgente». Dado el tablero, cuando se filtra por «Urgente» solo se ven tareas urgentes; cuando se busca el nombre de un asignado se encuentran sus tareas; y el selector de «Añadir rápido» ofrece «Urgente».
- **C11:** Dados anchos de 320 a 1440 px, cuando se ve el tablero con tarjetas que tienen asignados, subtareas y nombres largos, entonces no hay desplazamiento horizontal, el texto largo se corta o se divide sin desbordar y los controles miden al menos 44 × 44 px.
- **C12:** Dado el cambio completo, cuando se revisan `package.json` y las migraciones, entonces no hay dependencias nuevas ni migraciones, y el contrato y el adaptador de sync solo cambian de forma aditiva; las pruebas existentes de Kanban y de sync pasan sin debilitarse.
  - **Excepción registrada (2026-12-06):** el commit de cierre `0a5996c` arrastró por error `motion ^15.0.1` en `apps/web/package.json` y `package-lock.json`. Es una dependencia de la landing (spec 017), no de esta spec, y se deja en `main` porque la 017 la va a usar. Ningún código de la 016 la importa.

## Casos límite y errores
- Una tarea con prioridad `urgente` abierta en una versión **anterior** de la web o del API puede rechazarse por el esquema: hay que desplegar web y API a la vez (se anota en el plan y en `docs/stack/backend.md` si procede).
- Un nombre de asignado con solo espacios o ya existente no se añade y no da error ruidoso.
- Un asignado de 30 caracteres sin espacios no debe desbordar la tarjeta en 320 px.
- Si hay 10 asignados, el campo para añadir se desactiva y avisa de que se llegó al máximo.
- Cambiar prioridad o estado mientras la sincronización está en pausa o sin red usa la misma ruta que cualquier otra edición (se encola).
- Elegir «Completado» en una tarea con subtareas pendientes **no** marca las subtareas 🧭 (el estado y las subtareas son independientes, como hoy).
- Con `prefers-reduced-motion`, los desplegables y el menú no animan movimiento.

## Preguntas abiertas
- 🧭 ¿Máximo de 10 asignados y 30 caracteres por nombre? Son límites del agente.
- 🧭 ¿Dejamos el icono por tarea de la referencia fuera de esta spec?
- **Resuelta en el paso 1 (2026-12-05):** la prioridad se usa en el tablero y en el **Resumen** (`OverviewBento` ordena las tareas por prioridad y pinta su insignia). «Urgente» pasa a ir **antes** que «Alta» y con su insignia; ninguna estadística ni aviso depende de ella.

## Notas del cierre (2026-12-05)
- Estado: **revisión**. Los 12 criterios tienen prueba que pasa (ver `docs/features.json`); `./scripts/check.sh` completo pasa.
- **Fuera de lo previsto, decidido durante la implementación:**
  - El **Resumen** también usaba la prioridad (`OverviewBento` ordena las tareas y pinta su insignia): «Urgente» va antes que «Alta» allí también (C10 ampliado).
  - El tablero pasa a **tres columnas desde 1024 px** (antes 768 px). Con las filas nuevas, a 768 px las columnas medían ~200 px y el valor de «Prioridad» quedaba en «U» y las subtareas se partían letra a letra. Entre 768 y 1023 px se usa ahora el selector de columnas del móvil.
  - Las filas «Prioridad» y «Estado» y el pie de la tarjeta **saltan de línea** cuando no caben.
  - `packages/shared/test/fixtures/legacyTypes.fixture.ts` (copia de los tipos antiguos de la web, marcada «no editar») se actualizó con `urgente` y `assignees?`: ampliar un enum hace que el tipo nuevo ya no sea asignable al antiguo, y esa prueba solo debía seguir los cambios aditivos del contrato.
  - Los tipos de Kanban de `apps/web/src/types/index.ts` se reexportan del contrato en vez de duplicarse.
- **Decisiones del humano (delegadas, 2026-12-05):** subtareas plegadas por defecto, eliminar sin confirmación y reexportar los tipos dentro de este PR.
- **Sin hacer (queda fuera de la spec):** icono por tarea; quitar a una persona solo tiene prueba unitaria (la E2E cubre el alta y la recepción en otro dispositivo); la prueba táctil real en un móvil.
