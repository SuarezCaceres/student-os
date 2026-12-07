# Spec · 020 · Rediseño de Aprendizaje: semana por fecha de inicio y tarjetas en la pantalla principal

> Estado: **aprobada** por el humano el 2026-12-07; implementada, en revisión
> Rama: `feat/020-aprendizaje-rediseno` (se renumeró de 019 a 020: `develop` ya tenía otra spec 019). PR hacia `develop`.

## Problema
1. La app siempre dice «Semana 1»: `currentAcademicWeek` solo se lee, **no existe ninguna pantalla que lo cambie** y nunca avanza. El humano está en la semana 17.
2. El «16» está fijo en la línea de tiempo de Aprendizaje, en Universidad y en «Agregar»; el semestre real tiene 18 semanas.
3. La pantalla principal de Aprendizaje la ocupan la cuadrícula de semanas (2 filas en móvil), los prompts Feynman y un cuadro de texto de 340 px; las tarjetas de la spec 018 quedaron escondidas dentro del pop-up.

## Objetivo
La semana actual se calcula sola a partir de la **fecha de inicio del semestre** (18 semanas). La pantalla principal de Aprendizaje es compacta: selector de semana en una fila, la **«Nota de la semana»** como primera tarjeta, las tarjetas de fuentes de la semana con filtro por categoría, y una tarjeta **«+»** para agregar otra.

## Alcance
- **Incluye:**
  - Campo opcional `semesterStartDate` (fecha ISO `AAAA-MM-DD`) en el perfil; semana = `floor(días desde el inicio / 7) + 1`, acotada a 1–18. Se sincroniza entre dispositivos. `currentAcademicWeek` se sigue guardando (derivada), así que barra superior, Resumen y Universidad no cambian.
  - Control para elegir la fecha en Aprendizaje, y aviso con acción cuando no hay fecha.
  - Semestre fijo de **18 semanas** (constante única) en Aprendizaje, Universidad y «Agregar».
  - Línea de tiempo en **una fila** con desplazamiento horizontal y botón «Ir a la semana actual».
  - Tarjeta «Nota de la semana» (vista previa de 3 líneas; al tocarla abre el editor con los prompts Feynman).
  - Tarjetas de fuentes en la pantalla principal con chips de categoría, estado vacío con acción y tarjeta «+» (reutiliza `AddSourceForm`).
  - El pop-up «Consolidar y Guardar» conserva energía, conceptos y guardar; **pierde** la pestaña de fuentes.
- **No incluye:**
  - Un ajuste «duración del semestre» (fijo en 18) ni edición manual de la semana actual.
  - Notas múltiples con título (la nota sigue siendo una por semana, `WeeklyReflection.learnings`).
  - Cambios en `LearningResource` / `WeeklyReflection`, API, base de datos o dependencias.
- **Zonas protegidas tocadas (autorizado por el humano el 2026-12-06):** `apps/web/src/sync/adapters/profile.ts` y `packages/shared/src/profile.ts`, solo de forma **aditiva**.

## Historias de usuario
- Como estudiante en la semana 17, quiero decir cuándo empezó mi semestre para que la app sepa en qué semana estoy y avance sola.
- Como estudiante, quiero ver mis tarjetas y mi nota de la semana nada más entrar, sin un cuadro de texto gigante.
- Como estudiante, quiero un «+» para agregar una fuente nueva sin abrir un pop-up de guardado.

## Criterios de aceptación
- **C1:** Dada una fecha de inicio, la semana actual es `floor(días/7)+1`, y se muestra igual en barra superior, Resumen, Universidad y Aprendizaje.
- **C2:** Antes de la fecha de inicio la semana es 1; pasadas 18 semanas es 18.
- **C3:** La semana se recalcula al abrir la app y al volver a ella otro día, sin recargar.
- **C4:** En Aprendizaje se puede elegir la fecha (campo con etiqueta visible); al guardar se recalcula todo y llega a otro dispositivo.
- **C5:** Sin fecha, Aprendizaje muestra un aviso con el botón «Configurar» y no cambia la semana guardada.
- **C6:** La línea de tiempo muestra las semanas 1–18 en una fila desplazable, con la elegida visible y objetivos de ≥ 44 px; la página no se desplaza de lado de 320 a 1440 px.
- **C7:** Mirando otra semana aparece «Ir a la semana actual» y la lleva a ella.
- **C8:** Los selectores de semana de Universidad y «Agregar» ofrecen 1–18.
- **C9:** «Nota de la semana» es la primera tarjeta; muestra 3 líneas; al tocarla se abre el editor con los prompts Feynman, y guardar conserva el texto.
- **C10:** Las fuentes de la semana aparecen como tarjetas en la pantalla principal con chips de categoría; sin fuentes hay mensaje y acción.
- **C11:** La tarjeta «+» abre el formulario corto y la fuente nueva aparece como tarjeta.
- **C12:** El pop-up de guardado ya no contiene fuentes y «Guardar semana» sigue funcionando.
- **C13:** El contrato es aditivo: cuentas y dispositivos sin la fecha siguen funcionando; el adaptador tiene pruebas de ida, vuelta e idempotencia.
- **C14:** Contraste ≥ 4,5:1, teclado completo y sin animación con movimiento reducido.
- **C15:** Sin dependencias, migraciones ni cambios en API.

## Casos límite y errores
- Fecha futura: semana 1 y aviso «tu semestre empieza el …».
- Fecha inválida o vacía: no se guarda y se explica el motivo junto al campo.
- Dos dispositivos con fechas distintas: gana la última edición (regla del perfil).
- Semana > 18 en datos antiguos (p. ej. 20): se conserva el dato, pero la línea de tiempo muestra hasta `max(18, semana con datos)`.

## Preguntas abiertas
- **Semanas especiales:** hoy «Parcial» es la semana 8 y «Final» la 16. Con 18 semanas, ¿el final pasa a la 18? Se dejó en 8 y 16 (sin respuesta del humano); es un cambio de una línea en `WeekBar.tsx`.
- **Cuentas ya existentes:** el humano pondrá su fecha de inicio a mano la primera vez (no se infiere de la semana guardada).
