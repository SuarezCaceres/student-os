# Spec · 027 · Gym: cada semana empieza limpia y los cambios de una semana no se quedan

> Estado: **borrador**, pendiente de que el humano la apruebe
> Dice **qué** y **por qué**, no **cómo**. El cómo irá en `plan.md`, después de aprobar esta spec.
> Los criterios están escritos suponiendo la opción recomendada de cada pregunta abierta. Si eliges otra, se corrigen antes del plan.

## Problema
El plan de gym es semanal, pero la app guarda dentro de la rutina cosas que solo son de una semana. Eso causa dos fallos:

1. **Las series marcadas no se reinician nunca** (comprobado en la app el 2026-12-18). Una rutina completada un viernes sale «2/2 series · 100%» siete días después. Como parece completa, ese viernes no cuenta como falta ni genera aviso de calendario, aunque no hayas ido.
2. **«Mover solo esta semana» cambia el plan para siempre** (comprobado ejecutando la función, no en la app). El día original queda sin ejercicios, con el nombre «Sesión reprogramada al jueves», y nada lo deshace. La semana siguiente:
   - el día vaciado ya no cuenta como falta, porque no tiene ejercicios;
   - el día de destino tiene la rutina, pero no figura como día de entreno;
   - si el destino guardaba ejercicios de cuando era día de entreno, **se han perdido**, con sus pesos y récords.

«Correr semana» tiene el mismo fallo en varios días a la vez. Además, solo anota el primer cambio. Ejemplo con lunes, miércoles y viernes: al pasar el lunes al miércoles, la rutina del miércoles va al jueves, pero ese jueves no figura como día de entreno y no cuenta como falta si no vas.

## Objetivo
- Las series marcadas pertenecen a la fecha en que se entrena. Cada semana empieza a cero y la anterior se puede consultar.
- Mover una sesión o correr la semana vale solo esa semana. El lunes siguiente vuelve el horario habitual, sin hacer nada.
- Quien ya perdió la rutina de un día por este fallo puede recuperarla cuando sea posible.

## Alcance
- **Incluye:**
  - Las series marcadas por fecha en todas las pantallas que las usan: Gym, el resumen, la cabecera de estadísticas, las faltas pendientes y los avisos de sesiones sin hora en el calendario.
  - Consultar la semana anterior en Gym, sin poder editarla.
  - «Mover solo esta semana» y «Correr semana», desde el aviso del calendario y desde el registro de faltas.
  - Sesiones que cruzan la medianoche y app que sigue abierta al cambiar de día o de semana.
  - El paso de los datos actuales a los nuevos, una sola vez.
  - Recuperar rutinas vaciadas por una reprogramación pasada.
- **No incluye:**
  - Cambiar cómo se calcula la racha. Hoy es un contador que sube al terminar una sesión y no depende de las series.
  - Recuperar las series de semanas anteriores a esta versión: se guardaron sin fecha.
  - Gráficos o estadísticas de varias semanas.
  - Cambiar un día fijo por otro o quitarlo: son cambios permanentes a propósito.
  - Cambiar la duración o el funcionamiento de los horarios temporales de la spec 026.

## Historias de usuario
- Como estudiante que entrena cada semana, quiero encontrar mis series sin marcar para registrar el entreno de hoy, no el de la semana pasada.
- Como estudiante que faltó un día, quiero que la app lo note aunque la semana pasada sí fuera.
- Como estudiante con un parcial, quiero mover una sesión solo esta semana sin perder mi rutina de ese día.
- Como estudiante que entrena, quiero ver qué hice la semana pasada para saber por dónde seguir.

## Criterios de aceptación
Cada criterio debe poder comprobarse con una prueba. Se copian a `docs/features.json`.

**Series por fecha**
- **C1:** Dada una rutina con todas sus series marcadas un viernes, cuando llega el viernes siguiente, entonces sale con 0 series marcadas y se puede volver a marcar.
- **C2:** Dada una semana anterior con series marcadas, cuando el usuario la consulta en Gym, entonces ve qué series marcó cada día, con su fecha, y no puede modificarlas.
- **C3:** Dada una fecha con series marcadas, cuando se mira en Gym, en el resumen y en la cabecera de estadísticas, entonces las tres muestran las mismas series, también con un horario temporal o una rutina prestada (spec 026).
- **C4:** Dado un día de entreno completado la semana pasada, cuando esta semana pasa sin entrenarlo, entonces aparece como falta pendiente y, si no tiene sesión en el calendario, en el aviso; si se marcan todas sus series de esta semana, no aparece.
- **C5:** Dado un miércoles, cuando el usuario abre el lunes de esa semana y marca una serie, entonces queda guardada en la fecha de ese lunes y ninguna otra fecha cambia.
- **C6:** Dada una sesión iniciada a las 23:30, cuando son las 00:10, aunque sea el paso de domingo a lunes o se recargue la app, entonces la sesión sigue accesible, sus series y su cierre se guardan en la fecha en que empezó y no cuenta como falta.
- **C7:** Dada la app abierta desde el domingo, cuando el usuario vuelve a ella el lunes sin recargar, entonces ve la semana nueva, con sus fechas y sin series marcadas.

**Cambios de una sola semana**
- **C8:** Dada una sesión movida con «Mover solo esta semana», cuando empieza la semana siguiente, entonces el día original y el de destino vuelven a su horario habitual, con los mismos ejercicios, pesos, récords e historial que tenían, más lo registrado al entrenar.
- **C9:** Dada una semana corrida con «Correr semana», cuando se consulta esa semana, entonces cada sesión desplazada aparece en su nueva fecha y cuenta como falta si no se hace; y la semana siguiente rige el orden habitual.
- **C10:** Dado un día libre que conserva ejercicios guardados, cuando se mueve una sesión a ese día, entonces sus ejercicios guardados no se pierden.
- **C11:** Dada una sesión movida, cuando el usuario registra un peso o un récord al entrenarla, entonces queda en su rutina habitual y se ve la semana siguiente.
- **C12:** Dado Google Calendar vinculado, cuando se mueve una sesión o se corre la semana, entonces el calendario muestra esa semana las sesiones en sus nuevas fechas, sin duplicados, y las semanas siguientes las habituales, con sus títulos de siempre.

**Datos que ya existen**
- **C13:** Dado un usuario con series marcadas antes de esta versión, cuando la abre por primera vez, entonces conserva las de los días de esta semana con sesión iniciada o terminada, el resto sale sin marcar, y no cambian sus ejercicios, pesos, récords, historial, asistencia ni racha.
- **C14:** Dado un dispositivo que se actualiza semanas después, o una copia de seguridad antigua que se restaura, cuando se abre la app, entonces sus series antiguas no aparecen como de esta semana ni sustituyen a las ya guardadas por fecha.
- **C15:** Dada una rutina vaciada por un «Mover solo esta semana» pasado, cuya rutina sigue en el día de destino, cuando el usuario abre Gym, entonces se le ofrece devolverla a su día, viendo antes el resultado; si acepta, ese día recupera sus ejercicios, pesos y récords, y si lo rechaza, nada cambia y no se le vuelve a preguntar.

**Sincronización**
- **C16:** Dados dos dispositivos sin conexión que marcan series en fechas distintas, cuando ambos sincronizan, entonces los dos muestran las series de las dos fechas.
- **C17:** Dado un dispositivo con la versión anterior, cuando marca una serie y sincroniza, entonces los dispositivos actualizados conservan las series de las demás fechas y no muestran esa marca en otra semana.
- **C18:** Dado un año de entrenos (seis días por semana, ocho ejercicios de cinco series), cuando se sincroniza, entonces ningún registro supera los 64 KB y las series del año llegan a otro dispositivo.

**Pantalla**
- **C19:** Dadas la consulta de la semana anterior y la recuperación de rutinas, cuando se usan solo con teclado o en un móvil de 360 px, entonces se pueden completar enteras, sin desplazamiento horizontal y sin fallos de axe.

## Casos límite y errores
- **Marcar un día futuro de esta semana:** se permite, como hoy, y cuenta para esa fecha.
- **Series marcadas sin pulsar «Iniciar»:** es posible, por ejemplo desde el resumen. Se guardan en su fecha igual que las demás.
- **Marcar todas las series no es terminar la sesión:** el día deja de contar como falta, pero la asistencia y la racha solo suben al terminarla, como hoy.
- **Cambias la rutina después de entrenar:** si añades, borras o cambias ejercicios, la semana anterior sigue mostrando lo que hiciste, con el nombre que tenía el ejercicio.
- **Regeneras el plan a mitad de semana:** hoy se borra la asistencia de esta semana. Se mantiene, y se borran también sus series; las semanas anteriores no se tocan.
- **Mueves dos veces la misma sesión, o la mueves y luego corres la semana:** rige el último cambio, sin copias ni sesiones perdidas.
- **Moviste una sesión esta semana antes de actualizar la app:** sigue en su día nuevo hasta el domingo. La recuperación de C15 no la adelanta.
- **Mueves una sesión con un horario temporal activo:** funciona como en la spec 026, que ya no toca las rutinas guardadas. «Correr semana» sigue sin ofrecerse en esos días.
- **El día vaciado ya tiene otros ejercicios:** no se ofrece recuperarlo, para no pisar lo nuevo.
- **La misma fecha marcada en dos dispositivos sin conexión:** gana la última edición, como en el resto de la app. Los dos dispositivos acaban mostrando lo mismo.
- **Google falla al mover:** el cambio queda guardado en la app, se avisa y se puede reintentar. El horario habitual de Google no se pierde.
- **Gym desactivado (spec 011):** no se muestra ni se ofrece nada; las series guardadas se conservan.

## Qué se puede recuperar de las reprogramaciones pasadas
| Situación | ¿Se recupera? |
|---|---|
| «Mover solo esta semana» a un día vacío | Sí. La rutina está entera en el día de destino, y el día vaciado dice a cuál fue |
| Varios «Mover» encadenados | Sí, mientras la cadena de días no se haya roto con cambios posteriores |
| «Correr semana» | Solo en parte. El primer cambio queda señalado; los demás no. Los ejercicios generados por la app llevan su día de origen en el identificador, pero los añadidos a mano no |
| Ejercicios que tenía el día de destino | No. Se sobrescribieron y no queda copia, salvo en una copia de seguridad que el usuario haya descargado |

Por eso C15 cubre solo «Mover solo esta semana». Para «Correr semana», ver la pregunta F.

## Condiciones que el plan debe respetar
- **Zona protegida:** en principio no hace falta tocar `apps/web/src/sync/`, si las series viajan en un tipo de registro que ya existe. Un tipo nuevo sí obligaría, y necesitaría tu permiso. C16 debe cumplirse sin cambiar las reglas de fusión; si no se puede, se para y se pregunta.
- **Sin migración de base de datos:** el servidor guarda estos datos como JSON. Solo cambia el contrato compartido, y añadiendo campos.
- **La API se despliega antes que la web:** la versión anterior de la API descarta los campos que no conoce, así que las series se perderían al sincronizar.
- **Límite de 64 KB por registro:** con seis ejercicios de cuatro series, un día ocupa unos 316 bytes. Todas las fechas en un solo registro llegarían al límite en unas 41 semanas a cinco días por semana, y ese registro dejaría de sincronizarse. Solo las rutinas tienen recorte automático, y solo de su historial de pesos.
- **Versión anterior en otro dispositivo:** mientras no se actualice, puede borrar las series de una fecha si edita la asistencia de ese mismo día, y su «Mover solo esta semana» sigue vaciando rutinas. No se puede evitar desde la versión nueva; se resuelve al recargar.

## Preguntas abiertas
Ninguna está aprobada. La recomendación es la que suponen los criterios.

- **A. ¿Las series cuentan solo para la fecha en que se entrena?**
  - **Recomendado: sí.** Cada semana empieza limpia y la anterior se puede consultar.
  - *Alternativa:* borrarlas cada lunes. Es más simple, pero se pierde lo hecho, y un dispositivo que lleve días sin abrirse podría devolver las series viejas o borrar las nuevas. Quitaría C2 y cambiaría C6.
- **B. ¿«Mover solo esta semana» y «Correr semana» valen solo esa semana?**
  - **Recomendado: sí, las dos.** Después vuelve el horario habitual.
  - *Alternativa:* que «Correr semana» fije el nuevo orden. Cambiaría C9 y habría que renombrar el botón, porque ahora parece temporal.
- **C. ¿Qué pasa con las series marcadas al publicar esta versión?**
  - **Recomendado:** conservar las de los días de esta semana ya iniciados o terminados y desmarcar el resto. Como las marcas antiguas no tienen fecha, hay dos fallos posibles: si marcaste series esta semana sin iniciar la sesión, se desmarcan; y si iniciaste un día que ya tenía marcas viejas, esas se quedan.
  - *Alternativa:* desmarcar todo. Es más predecible, pero quien actualice a mitad de semana pierde lo marcado. Cambiaría C13.
- **D. ¿Hasta cuándo sigue abierta una sesión que cruza la medianoche?** Hoy, una sesión en curso con series sin marcar sale como falta en cuanto cambia el día.
  - **Recomendado:** seis horas desde que empezó. Después, si no se terminó, se pregunta como cualquier día pendiente.
  - *Alternativa:* sin límite, hasta que se termine. Una sesión olvidada no saldría nunca como falta.
- **E. ¿Cuánto historial se puede consultar?**
  - **Recomendado:** solo la semana anterior, sin editar. Las más antiguas se guardan, pero no se muestran todavía.
  - *Alternativas:* poder ir a cualquier semana guardada, o poder corregir la semana anterior.
- **F. ¿Cómo se recuperan las rutinas que ya se vaciaron?**
  - **Recomendado:** ofrecerlo con confirmación, solo para «Mover solo esta semana». Para «Correr semana», avisar de qué día quedó vacío y dejar que el usuario lo arregle.
  - *Alternativas:* devolverlas sin preguntar, con el riesgo de deshacer un orden que ya le gusta a alguien, o no recuperar nada. Lo segundo quitaría C15.
- **G. Al correr la semana, ¿se mueven también en Google Calendar todas las sesiones desplazadas?** Hoy solo se publica la primera.
  - **Recomendado: sí,** para que el calendario coincida con la app.
  - *Alternativa:* publicar solo la primera y avisar de que el resto se cambia a mano. Reduce el trabajo y cambiaría C12.
