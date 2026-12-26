# Spec · 026 · Horario de gym por semana, por mes o fijo

> Estado: **aprobada** por el humano el 2026-12-17, con las decisiones del final
> Dice **qué** y **por qué**, no **cómo**. El cómo va en `plan.md`, después de aprobar esta spec.
> Pedido por el humano el 2026-12-17: arreglar la configuración del horario y poder elegir si el cambio vale solo esa semana o el mes, con un límite claro, porque unas semanas se está más libre que otras.

## Problema
El horario de gym es uno solo y para siempre. Quien tiene una semana más libre (o más cargada) tiene que cambiar su plan fijo y acordarse de deshacerlo después. Además, la configuración actual falla en esto (comprobado leyendo el código):

1. **Todo cambio es permanente.** Guardar crea en Google Calendar una serie semanal sin fecha de fin y corta la anterior. La pantalla no ofrece otra opción.
2. **Cuesta llegar.** Para cambiar una hora hay que pasar por gimnasio, frecuencia, objetivo y peso: el horario es el paso 5 de 5. Solo el aviso de «sesión eliminada del calendario» lleva directo a él.
3. **Un día nuevo puede quedar sin ejercicios.** Al editar, la opción marcada por defecto es «Conservar mis ejercicios»; si añades un día, se programa en el calendario pero su rutina sigue vacía.
4. **Reescribe días que ya pasaron.** Si guardas un jueves, las sesiones de lunes a miércoles de esa semana se borran de Google Calendar y se crean otras en esas mismas fechas pasadas.
5. **No se puede descansar una semana entera.** El mínimo son 2 días.

## Objetivo
Un botón «Configurar horario» abre directamente el horario. Lo primero que se elige es **hasta cuándo vale**, con la fecha exacta a la vista. Al llegar esa fecha, el horario habitual vuelve solo.

| Opción | Vale desde | Vale hasta (si hoy es jueves 17 de diciembre) |
|---|---|---|
| Solo esta semana | hoy | domingo 20 de diciembre |
| Un mes (4 semanas) | hoy | miércoles 13 de enero, y se puede elegir una fecha límite anterior |
| Siempre | hoy | sin límite: cambia el horario habitual |

## Alcance
- **Incluye:**
  - Botón «Configurar horario» en la pestaña Gym, sin pasar por los demás pasos. El asistente completo sigue igual para la primera vez y para «Editar plan».
  - Elegir la vigencia, los días (de 0 a 7), la hora y la duración de cada día.
  - Un resumen antes de guardar: qué cambia, desde cuándo, hasta cuándo y qué pasa después.
  - Un aviso visible en Gym mientras haya un horario temporal: cuál es, cuándo termina, «Editar» y «Volver al habitual».
  - Que asistencia, días pendientes, avisos, calendario de la app y Google Calendar usen el horario vigente en cada fecha.
  - Corregir los cinco problemas de arriba.
- **No incluye:**
  - Preparar por adelantado una semana o un mes que todavía no ha empezado.
  - Tener varios horarios temporales a la vez: guardar uno nuevo sustituye al que esté activo.
  - Comprobar cruces con Google Calendar más allá de la semana actual, que es lo que la app carga hoy. La pantalla lo dirá con claridad cuando la vigencia sea más larga.
  - Cambiar objetivo, peso, IMC o la generación de rutinas.

## Historias de usuario
- Como estudiante con una semana libre, quiero sumar días de entreno solo esa semana para aprovecharla sin tocar mi plan.
- Como estudiante en parciales, quiero entrenar menos, o nada, hasta una fecha para descansar sin que la app me cuente faltas.
- Como estudiante con un horario temporal, quiero ver cuándo termina para no llevarme sorpresas.

## Criterios de aceptación
Cada criterio debe poder comprobarse con una prueba. Se copian a `docs/features.json`.
- **C1:** Dado un usuario con perfil de gym, cuando pulsa «Configurar horario» en la pestaña Gym, entonces se abre directamente el horario, sin pasar por los pasos de gimnasio, objetivo ni peso.
- **C2:** Dada la pantalla de horario, cuando el usuario elige «Solo esta semana», «Un mes» o «Siempre», entonces ve la fecha exacta de inicio y de fin (o «sin límite») antes de guardar.
- **C3:** Dada la opción «Un mes», cuando se abre, entonces la fecha límite es la de cuatro semanas contando hoy (28 días); si el usuario la cambia, se acepta cualquier fecha desde hoy hasta esa y se rechaza el resto con un mensaje junto al campo.
- **C4:** Dado un horario temporal guardado, cuando pasa su fecha límite, entonces vuelve a regir el horario habitual con sus días y horas, sin que el usuario haga nada.
- **C5:** Dado un horario temporal con más días que el habitual, cuando se guarda, entonces cada día añadido tiene la rutina que el usuario eligió entre las suyas, y sus rutinas habituales, pesos y récords no cambian.
- **C6:** Dado un horario temporal con menos días, o con ninguno, cuando pasan los días quitados, entonces no cuentan como falta ni generan avisos.
- **C7:** Dado un horario temporal activo, cuando el usuario abre Gym, entonces ve cuál es, la fecha en que termina y los botones «Editar» y «Volver al habitual».
- **C8:** Dado un horario temporal activo, cuando el usuario pulsa «Volver al habitual» y confirma, entonces el horario habitual rige desde hoy, en la app y en Google Calendar.
- **C9:** Dado Google Calendar vinculado, cuando se guarda un horario temporal, entonces sus sesiones solo existen dentro de la vigencia y las sesiones habituales siguen en el calendario después de la fecha límite.
- **C10:** Dado un cambio de horario a mitad de semana, con cualquier vigencia, cuando se guarda, entonces las sesiones y asistencias de los días ya pasados no se modifican, ni en la app ni en Google Calendar.
- **C11:** Dada la opción «Siempre» con un día nuevo, cuando se guarda conservando los ejercicios, entonces ese día no queda sin rutina.
- **C12:** Dado un horario temporal guardado en un dispositivo, cuando el usuario entra en otro, entonces ve el mismo horario y la misma fecha límite.
- **C13:** Dado un usuario con datos de gym anteriores a este cambio, cuando abre la app, entonces su horario sigue igual que antes.
- **C14:** Dada la pantalla de horario, cuando se usa solo con teclado o en un móvil de 360 px, entonces se puede completar entera, sin desplazamiento horizontal y sin fallos de axe.

## Diseño (pautas de `ui-ux-pro-max`)
- La vigencia va primero, como grupo de opciones con las tres fechas a la vista. La fecha límite editable solo aparece con «Un mes».
- Fechas escritas («domingo 20 de diciembre»), nunca `2026-12-20` como hoy.
- Etiqueta visible en cada campo, error junto al campo y resumen de errores que recibe el foco.
- Botones de al menos 44 px con 8 px de separación. El estado se indica con texto e icono, no solo con color.
- El botón de guardar dice lo que hará: «Guardar solo para esta semana», «Guardar hasta el 13 de enero» o «Guardar como horario habitual».
- Se mantienen los colores, tipografía y componentes actuales de la app.

## Casos límite y errores
- **Hoy es domingo:** «Solo esta semana» vale únicamente hoy, y la pantalla lo dice.
- **El periodo cruza de mes o de año:** la fecha límite se muestra con el año cuando no es el actual.
- **La semana cruza de mes:** «Solo esta semana» llega hasta el domingo aunque sea del mes siguiente.
- **Ya entrenaste hoy:** la sesión de hoy no se toca; el cambio empieza a notarse mañana.
- **Sesión de Google caducada o fallo al guardar:** el horario se guarda en la app, se avisa de que falta publicarlo en Google Calendar y se puede reintentar.
- **Google falla a medias:** se indica qué sesiones no se guardaron y el horario habitual no se pierde.
- **Cambias el horario habitual con uno temporal activo:** el temporal sigue hasta su fecha límite y después rige el nuevo habitual.
- **Gym desactivado (spec 011):** no se muestra ni se publica nada; al reactivar, se aplica el horario que esté vigente.

## Decisiones del humano (2026-12-17)
- **Rutina de los días añadidos:** el usuario elige cuál de sus rutinas repite, con una sugerida.
- **Duración de la opción mensual:** cuatro semanas desde hoy, no hasta fin de mes. Por eso se llama «Un mes (4 semanas)».
- **Cruces con Google Calendar:** solo se comprueban en la semana actual.

## Preguntas abiertas
- Ninguna.
