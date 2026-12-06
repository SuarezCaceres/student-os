# Spec · 018 · Tarjetas de Aprendizaje con iconos 3D

> Estado: **aprobada** por el humano el 2026-12-06 (decisiones de color y texto incluidas)
> Rama prevista: `feat/018-tarjetas-aprendizaje`

## Problema
En Aprendizaje, las fuentes que guardas (videos de YouTube, TikTok, Reels, artículos, apuntes…) se ven como una lista plana de filas dentro del pop-up «Consolidar y Guardar Semana» (pestaña «Fuentes»). Es funcional pero poco atractiva y cuesta distinguir de un vistazo qué es cada cosa.

## Objetivo
La pestaña «Fuentes» del pop-up muestra **tarjetas de color con un icono 3D grande** (estilo de la imagen de referencia: título arriba a la izquierda, «Ver más →» abajo, icono recortado en la esquina inferior derecha). Al pasar el puntero, el icono crece, se inclina siguiendo el cursor y se levanta con sombra, como si se estuviera agarrando.

## Alcance
- **Incluye:**
  - **Tarjetas de categoría** (Claude, Gemini, Skills, Video Gen, Reels, Cursos, Talks, General), cada una con su color, su icono 3D y el contador de fuentes. Al pulsar una, se entra a esa categoría (reutiliza el filtro actual `selectedCategoryFilter`) y hay un botón «Volver» y la opción «Todas».
  - **Tarjetas de fuente**: cada nota/fuente guardada es una tarjeta con icono 3D según su tipo (YouTube, TikTok, Instagram, documentación, artículo, libro, apunte propio). Pulsar la tarjeta abre el enlace en una pestaña nueva (si lo tiene); un botón secundario permite eliminarla.
  - Efecto de hover/foco con inclinación que sigue al cursor, crecimiento del icono, elevación y sombra.
  - Iconos: **Fluent Emoji 3D de Microsoft** (licencia MIT), copiados como archivos PNG/WebP en `apps/web/public/learning/` con su aviso de licencia. Sin dependencias nuevas.
  - Cuadrícula responsiva: 2 columnas en pantallas anchas, 1 en móvil.
  - Modo claro y oscuro; `prefers-reduced-motion` y dispositivos táctiles sin inclinación (solo un toque de escala al pulsar).
- **No incluye:**
  - Cambiar el contrato de datos, el sync (`apps/web/src/sync/`) ni la API: los datos siguen siendo `LearningResource` tal cual.
  - Mover las tarjetas fuera del pop-up (la página principal sigue con el bloc de notas).
  - Editar una fuente existente (hoy solo se añade y se elimina).
  - Migraciones, dependencias nuevas o cambios en borrado/exportación de cuenta.

## Historias de usuario
- Como estudiante, quiero ver mis fuentes guardadas como tarjetas con iconos grandes para reconocer de un vistazo qué es cada una.
- Como estudiante, quiero que el icono reaccione a mi puntero para que la pantalla se sienta viva y táctil.
- Como estudiante, quiero entrar por categoría (Claude, Skills, Cursos…) y ver solo lo de ese tema.

## Criterios de aceptación
- **C1:** Dado que hay fuentes guardadas de varias categorías, cuando abro la pestaña «Fuentes», entonces veo una tarjeta por cada categoría que tenga fuentes, con su icono 3D, su color y el número de fuentes.
- **C2:** Dado que estoy en la vista de categorías, cuando pulso una tarjeta de categoría, entonces veo las tarjetas de fuente de esa categoría, un botón «Volver» y el filtro «Todas» disponible.
- **C3:** Dado que añado una fuente nueva con «+ Nueva Fuente», cuando la guardo, entonces aparece como tarjeta con el icono de su tipo y el contador de su categoría sube en uno.
- **C4:** Dada una tarjeta de fuente con enlace, cuando la pulso, entonces el enlace se abre en una pestaña nueva con `rel="noopener noreferrer"`; si no tiene enlace, la tarjeta no es un enlace.
- **C5:** Dada una tarjeta de fuente, cuando pulso su botón de eliminar, entonces la fuente se elimina de la semana y no se abre el enlace.
- **C6:** Dado un dispositivo con puntero, cuando muevo el cursor sobre una tarjeta, entonces el icono aumenta de tamaño y se inclina según la posición del cursor; al salir vuelve a su posición con una transición suave.
- **C7:** Dado `prefers-reduced-motion: reduce` o un dispositivo táctil, cuando interactúo con la tarjeta, entonces no hay inclinación ni crecimiento animado.
- **C8:** Dado que navego con teclado, cuando una tarjeta recibe el foco, entonces tiene anillo de foco visible y el icono muestra el estado elevado; Enter la activa.
- **C9:** Dados los modos claro y oscuro, entonces el texto de cada tarjeta cumple contraste ≥ 4.5:1 sobre su color de fondo.
- **C10:** Dado que no hay fuentes, entonces se mantiene el mensaje vacío actual (sin tarjetas).
- **C11:** El estado guardado (`WeeklyReflection.resources`) y el sync no cambian: `./scripts/check.sh` pasa sin tocar `apps/web/src/sync/`.

## Casos límite y errores
- Una fuente sin categoría cuenta como «General» (igual que hoy).
- Títulos muy largos se cortan a 2 líneas con puntos suspensivos y mantienen el título completo en `title`/`aria-label`.
- Si una imagen del icono no carga, se muestra el emoji equivalente como respaldo, sin romper el diseño.
- En el pop-up (ancho `2xl`) el icono nunca debe tapar el título ni el botón de eliminar.
- Muchas fuentes (50+): las imágenes cargan en diferido (`loading="lazy"`) y la inclinación no provoca relayout.

## Decisiones del humano (2026-12-06)
- **Paleta «mezcla como la imagen de referencia»:** solo dos categorías con color vivo y el resto en grises oscuros, alternando dos tonos.
  - **Claude:** rojo vivo · **Gemini:** azul vivo.
  - **Skills, Video Gen, Reels, Cursos, Talks, General:** gris oscuro (`#141414` y `#262626` alternados).
  - En modo claro los grises se mantienen oscuros (como en la referencia), así que el texto es siempre claro sobre ellos y oscuro/claro según contraste sobre el rojo y el azul.
- **Tarjeta de fuente:** hereda el color de su categoría.
- **Texto inferior:** «Ver más →» en tarjetas de categoría y «Abrir →» en tarjetas de fuente con enlace; las fuentes sin enlace no llevan texto inferior.

## Preguntas abiertas
- Ninguna por ahora.
