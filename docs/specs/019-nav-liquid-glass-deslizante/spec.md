# Spec · 019 · Navegación liquid glass deslizante con tarjeta de módulo

> Estado: **en revisión** (2026-12-06, PR a `develop`). Aprobada el 2026-12-06: el humano pidió escribir el plan. Las preguntas abiertas quedan con la propuesta del agente (ver al final) y C5 y C13 se ajustaron al escribir el plan.
> Dice **qué** y **por qué**, no **cómo**. El cómo va en `plan.md`, después de aprobar esta spec.
> Origen: pedido del humano con 3 capturas de referencia: una barra superior cuyo resaltado se desplaza de una opción a otra y despliega un panel con una tarjeta a la derecha, y una barra inferior oscura donde solo la pestaña activa muestra su nombre.
> Parte de la spec 013 (material `.glass`, barras flotantes y menú de perfil), que se mantiene salvo lo que se cambia aquí.

## Problema
Desde la spec 013 la navegación ya es de cristal, pero el resaltado de la pestaña activa **salta** de una a otra: no transmite la sensación de «líquido» que busca el humano. Además, las pestañas no explican qué hace cada sección, lo que es un problema para alguien que entra por primera vez. En móvil, las 7 etiquetas a la vez llenan la barra y se acortan («Quehac.», «Uni»). En tablet (768–1023 px), las pestañas siguen arriba y quedan apretadas, solo con íconos.

## Objetivo
- **Escritorio (1024 px o más):** el resaltado de la pestaña activa es una píldora de cristal que se **desliza con un movimiento elástico** desde la pestaña anterior hasta la nueva. Al pasar el ratón por una pestaña se despliega bajo la barra un **panel de cristal con una tarjeta del módulo**: ícono grande sobre un degradado, el nombre y una frase que explica para qué sirve.
- **Móvil y tablet (menos de 1024 px):** las pestañas van en la barra inferior flotante. Las inactivas muestran **solo el ícono** y la activa **se expande** en una píldora con ícono y nombre. Al tocar otra, la píldora se desliza y se expande hasta ella.

## Decisiones del humano (2026-12-06)
- **Corte:** la barra inferior se usa en móvil y tablet (**menos de 1024 px**). Desde 1024 px se usa la barra superior con la tarjeta. Esto cambia el corte de 768 px de la spec 013 (C1, C2 y C4).
- **Tarjeta:** aparece **al pasar el ratón** (o al enfocar con teclado), no al hacer clic. El clic navega directamente.
- **Fondo de la tarjeta:** **ícono grande sobre un degradado** de color por módulo (sin capturas ni ilustraciones).
- **Efecto:** **desenfoque y resorte**, que funciona igual en todos los navegadores. Sin filtro SVG de refracción.

## Alcance
- **Incluye:**
  - Indicador deslizante de la pestaña activa en la barra superior (desde 1024 px) y en la barra inferior (menos de 1024 px).
  - Panel con la tarjeta del módulo en escritorio, para las 7 pestañas (6 si el gym está desactivado), con los textos de la tabla de abajo.
  - Barra inferior con íconos inactivos y la activa expandida con su nombre.
  - Mover el corte de la barra inferior de 768 a 1024 px, y ajustar la barra superior para que entre 768 y 1023 px no muestre pestañas.
  - Conservar todo lo de la spec 013: puntos de aviso (gym y aprendizaje), objetivos táctiles de 44 px como mínimo, ocultar la barra inferior con el teclado abierto, menú de perfil, área segura, `prefers-reduced-motion` y `prefers-reduced-transparency`.
  - Pruebas unitarias y E2E (incluido ajustar `08-navegacion-glass` y el ayudante `openTab` al nuevo corte).
- **No incluye:**
  - Dependencias nuevas: se usa `motion`, que ya está instalado, junto con Tailwind y `lucide-react`.
  - Filtro SVG de refracción ni librerías de liquid glass.
  - Cambios en el sync, la autenticación, la API o el contrato compartido.
  - Cambiar qué pestañas existen, su orden o el menú de perfil.
  - La barra de la landing pública (`LandingNavbar`).
  - Accesos rápidos o listas de acciones dentro del panel (como el mega-menú de la imagen 1): solo la tarjeta.

## Textos de la tarjeta (propuesta, revisar)
| Pestaña | Título | Frase |
|---|---|---|
| Resumen | Resumen | Tu día en una pantalla: racha, entrenamiento, hábitos y entregas próximas. |
| Quehaceres | Quehaceres | Marca tus tareas de casa y cumple tu meta diaria sin agobiarte. |
| Kanban | Kanban | Organiza tus tareas en columnas, con prioridad, subtareas y personas asignadas. |
| Universidad | Universidad | Tus entregas por semana del ciclo, ordenadas por fecha y con avisos. |
| Gym | Gym | Tu rutina de la semana y tus series, marcadas en un toque. |
| Horario | Horario | Clases, estudio y trabajo en tu semana, conectados con Google Calendar. |
| Aprendizaje | Aprendizaje | Lo que aprendiste cada semana y tu reflexión, para no perder el hilo. |

El botón de la tarjeta dice «Ir a <Título>».

## Historias de usuario
- Como estudiante, quiero ver cómo el resaltado se mueve de una sección a otra para saber dónde estoy y sentir la app fluida.
- Como estudiante nuevo en escritorio, quiero que al pasar el ratón por una pestaña se me explique para qué sirve esa sección.
- Como estudiante en el móvil o la tablet, quiero una barra inferior limpia, con solo íconos y el nombre de la sección en la que estoy.
- Como estudiante sensible al movimiento o a la transparencia, quiero que la app respete mis ajustes del sistema.

## Criterios de aceptación
- **C1:** Dado un viewport de 1024 px o más, cuando se pulsa otra pestaña de la barra superior, entonces hay un único indicador de pestaña activa que pasa por posiciones intermedias entre la pestaña anterior y la nueva, y termina alineado con la nueva, que tiene `aria-selected="true"`.
- **C2:** Dado un viewport de menos de 1024 px, cuando se ve la app, entonces se muestra la barra inferior flotante y la barra superior no muestra pestañas. Desde 1024 px ocurre al revés: la barra superior tiene las pestañas y no hay barra inferior.
- **C3:** Dado un viewport de menos de 1024 px, cuando se ve la barra inferior, entonces las pestañas inactivas muestran solo el ícono (con su nombre completo como nombre accesible) y la activa muestra el ícono y su nombre visible, con `aria-current="page"`.
- **C4:** Dado un viewport de menos de 1024 px, cuando se toca otra pestaña de la barra inferior, entonces la píldora activa pasa por posiciones intermedias hasta la nueva, la nueva muestra su nombre y la anterior lo oculta.
- **C5:** Dados anchos de 320, 360, 389, 390, 419, 420, 768 y 1023 px, cuando se carga el resumen y se activa cada pestaña, entonces no hay desplazamiento horizontal, cada botón mide al menos 44 × 44 px y la etiqueta de la activa nunca se recorta ni lleva puntos suspensivos: bajo 390 px la activa queda resaltada solo con el ícono, de 390 a 419 px muestra la etiqueta corta («Aprender», «Uni», «Quehac.») y desde 420 px el nombre completo. El nombre accesible siempre es el completo. *(Ajustado en el plan: a 380 px seis íconos de 44 px solo dejan unos 50 px para la etiqueta y «Aprendizaje» mide unos 66 px.)*
- **C6:** Dado un viewport de 1024 px o más con un dispositivo que admite hover, cuando el ratón se queda sobre una pestaña al menos 250 ms, entonces aparece bajo la barra un panel de cristal con la tarjeta de esa sección: ícono, degradado, título, frase de la tabla y botón «Ir a <Título>». Si el ratón solo pasa por encima menos de ese tiempo, el panel no aparece.
- **C7:** Dado el panel abierto, cuando el ratón pasa a otra pestaña, entonces la tarjeta cambia a la de esa sección sin cerrarse y el panel se desplaza hasta ella. Cuando el ratón sale de la barra y del panel, o se pulsa `Escape`, el panel se cierra. Al hacer clic en la pestaña o en «Ir a…», se navega y el panel se cierra.
- **C8:** Dado un teclado, cuando se enfoca una pestaña de la barra superior, entonces su frase está asociada como descripción accesible (`aria-describedby`), `Escape` cierra el panel sin mover el foco y el panel nunca roba el foco.
- **C9:** Dado un dispositivo táctil (sin hover) o un viewport de menos de 1024 px, cuando se toca una pestaña, entonces no aparece ningún panel ni tarjeta: se navega directamente.
- **C10:** Dado el gym desactivado, cuando se ven las barras y el panel, entonces no existe «Gym» en ninguna, ni tiene tarjeta. Dados alertas de gym o la semana de aprendizaje pendiente, entonces sus avisos (insignia o punto) se ven en ambas barras, como hoy.
- **C11:** Dado `prefers-reduced-motion: reduce`, cuando se cambia de pestaña o se abre el panel, entonces el indicador salta a su sitio sin pasar por posiciones intermedias y el panel aparece sin desplazamiento (solo opacidad).
- **C12:** Dado `prefers-reduced-transparency: reduce` o un navegador sin `backdrop-filter`, cuando se ven las barras, el indicador y el panel, entonces usan fondo opaco con el mismo contraste.
- **C13:** Dado el tema claro o el oscuro, cuando se mide el contraste, entonces el título, la frase y el botón de la tarjeta (sobre el cristal del panel) y el nombre de la pestaña activa cumplen 4,5:1, y el ícono sobre su degradado, los íconos inactivos y el foco cumplen 3:1. *(Ajustado en el plan: el texto va sobre el cristal y el degradado solo lleva el ícono, para que el contraste no dependa del color.)*
- **C14:** Dado el cambio completo, cuando se revisan `package.json` y `src/sync/`, entonces no hay dependencias nuevas ni cambios en el sync, y las E2E existentes que navegan entre pestañas siguen pasando en móvil, en tablet (768 px) y en escritorio.

## Casos límite y errores
- **Pestaña de la derecha (Aprendizaje):** el panel no se sale de la pantalla; se alinea para quedar dentro del ancho disponible.
- **Redimensionar la ventana con el panel abierto o cruzando 1024 px:** el panel se cierra y el indicador se recoloca en la pestaña activa sin animación extraña.
- **Cambio de pestaña desde fuera de la barra** (por ejemplo, el logo lleva a Resumen o el menú de perfil abre Aprendizaje): el indicador se desliza igual.
- **Primera carga:** el indicador aparece directamente en la pestaña activa, sin deslizarse desde otra.
- **Teclado virtual abierto en móvil:** la barra inferior se sigue ocultando (spec 013).
- **Clics rápidos seguidos:** el indicador va a la última pestaña pulsada sin quedarse a medio camino.
- **Tablet en horizontal (1024 px o más):** recibe la barra de escritorio, pero sin hover no muestra el panel (C9).
- **Gym desactivado:** con 6 pestañas el reparto de espacio de la barra inferior se recalcula y la activa tiene más espacio.

## Preguntas abiertas (resueltas por defecto con la propuesta del agente, se pueden cambiar)
- **Textos:** los de la tabla.
- **Degradado:** un tono distinto por sección, sobrio (dos variantes cercanas del mismo color), definido como tokens en claro y oscuro.
- **Rama:** `feat/019-nav-liquid-glass-deslizante` desde `origin/develop` (ADR 0009), en un worktree propio para no mezclarse con la 017, que sigue sin commitear en otra sesión.

## Notas del cierre (2026-12-06)
- **Pruebas:** E2E `12-nav-deslizante` (12a a 12k, más 12a2 para los clics rápidos y el logo), `08-navegacion-glass` adaptada al corte de 1024 px, y unitarias en `Navbar.test.tsx`, `DesktopNavTabs.test.tsx`, `useHoverIntent.test.ts`, `useMediaQuery.test.ts` y `glassTokens.test.ts` (C10 y C13).
- **Fuera de la navegación:** la prueba de C5 destapó dos desbordes horizontales a 320 px que ya existían: la fila del día seleccionado en Horario (`CalendarTimelineGrid.tsx`) y las acciones del encabezado de Aprendizaje (`LearningView.tsx`). Ahora pasan a una segunda línea.
- **Sin cubrir por prueba automática:** el aspecto en Safari/iOS real (desenfoque y resorte) y la rotación de tablet. Quedan para la prueba en un dispositivo real.
- **Conflicto previsto:** la spec 017 (landing, sin commitear en otra carpeta) también toca `TopBar.tsx` y la E2E 08. La que llegue segunda a `develop` resuelve un conflicto pequeño.
