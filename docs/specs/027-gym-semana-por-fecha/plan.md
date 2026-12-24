# Plan · 027 · Gym: cada semana empieza limpia y los cambios de una semana no se quedan

> Estado: **aprobado** por el humano el 2026-12-24, con las cinco opciones recomendadas
> Spec: [`spec.md`](./spec.md), aprobada el 2026-12-23. Dice **cómo** se implementa.
> Las rutas sin prefijo son de `apps/web/src/`. Las líneas citadas son de `develop` en el commit 7360553.

## Enfoque
- **Las series se guardan en la asistencia de cada fecha** (`attendanceLogs`), con un campo opcional nuevo, `sets`. Ya se sincroniza un registro por fecha, así que dos fechas nunca se pisan.
- **Mover y correr la semana se guardan como un horario de una semana**, en los `scheduleOverrides` de la spec 026, con un id reconocible (`cambio-semana-…`). Las rutinas guardadas no se tocan nunca más y el lunes vuelve el horario habitual sin hacer nada.
- **La pantalla de Gym se guía por fecha**, no por nombre de día. Así puede mostrar la semana anterior y la sesión que cruza la medianoche.
- **No hace falta** tocar `sync/`, migrar la base de datos ni añadir dependencias.

**Descartado:**
- Ampliar `completedByDate` del perfil: es un registro único, dos dispositivos se pisarían (C16) y crecería hacia los 64 KB (C18).
- Un campo nuevo para los movimientos: una versión anterior de la web lo borraría al guardar el perfil, y habría que duplicar la publicación en Google.
- Guardar el movimiento solo en la asistencia: cabe una por fecha, y al correr la semana un mismo día puede recibir una sesión y ceder la suya.

## Decisiones del humano (2026-12-24)
La spec no las cubría o el código la contradice. Aprobó la opción recomendada en las cinco.

1. **Pestañas con la versión anterior.** La spec dice que la convivencia «se resuelve al recargar», y no es así. Si una pestaña vieja sigue abierta mientras entrenas en otro dispositivo ya actualizado, no recibe esas series, y recargarla no las trae. Si además edita ese día, las borra para todos.
   - **Recomendado:** aceptarlo y documentarlo. Solo pasa en los días del despliegue, y cerrar sesión y volver a entrar lo trae todo, si nadie editó ese día.
   - *Alternativa:* forzar una nueva descarga. Obliga a tocar el motor de sync, zona protegida.
2. **Domingo sin terminar.** Hoy las faltas solo miran la semana actual: un domingo a medias no se pregunta el lunes.
   - **Recomendado:** mantenerlo. Saldrá en la semana anterior como «Sin terminar».
   - *Alternativa:* preguntarlo el lunes. Hay que rehacer la reprogramación, que solo trabaja con la semana actual.
3. **Sesión original que ya pasó, en Google Calendar.** Si el miércoles mueves el entreno del lunes, su evento sigue en el lunes.
   - **Recomendado:** quitarlo, para que no salga dos veces esa semana (C12). Es una excepción a la regla de la 026 de no tocar días pasados.
   - *Alternativa:* dejarlo, y la sesión se verá en los dos días.
4. **Hasta dónde se corre la semana.** Ejemplo con lunes, miércoles y domingo, pasando el lunes al miércoles. El miércoles va al jueves y ahí ya hay hueco.
   - **Recomendado:** mover solo lo que choca. El domingo se queda en domingo.
   - *Alternativa:* juntar todas las sesiones, que es lo que anuncia hoy la app: el domingo pasaría al viernes.
5. **Hora de las sesiones desplazadas.** La spec no la fija.
   - **Recomendado:** la hora habitual del día de destino, si se entrena ese día; si no, la que tenía la sesión, si está libre; y si no, el primer hueco libre.
   - *Alternativa:* conservar siempre la hora original y avisar si choca.

## Fallos que aparecieron al estudiar el código
| Fallo | Dónde se arregla |
|---|---|
| Al correr la semana, una rutina puede quedar en dos días. Con lunes, miércoles y domingo, la del domingo queda el viernes **y** el domingo; con lunes, jueves y viernes, al pasar el viernes al jueves, la del viernes queda el jueves **y** el sábado | Fase 4 |
| Un segundo movimiento puede duplicar el evento en Google, y un día que ya recibió una sesión se ofrece como «Día libre» | Fase 4 |
| La instantánea de Google no guarda de qué semana es. Al empezar la semana puede dar por borradas o añadidas todas las sesiones (`utils/googleCalendarDiff.ts:62-101`) | Fase 2 |
| El «Respaldo JSON» guardaba las rutinas de la pantalla, no las guardadas | Ya hecho, PR #96 |
| `ExerciseProgressModal.tsx:122` guarda el peso con fecha UTC: en Perú, desde las 19:00, queda con la del día siguiente | Fuera de esta spec; PR aparte |

## Cambios por área
| Área | Archivos / módulos | Qué cambia |
|---|---|---|
| Contrato | `packages/shared/src/gym.ts`, `types/index.ts` | `sets` opcional en `GymAttendanceLogSchema` |
| Backend | Pruebas de `apps/api/test/` | Sin código nuevo: valida con el contrato. **Se despliega antes que la web** |
| Datos | — | Sin migración de base de datos. La conversión de las marcas antiguas ocurre en la web |
| Frontend, lógica | Nuevos: `utils/gymSets.ts`, `gymSessions.ts`, `gymWeekChange.ts`, `gymRecovery.ts`, `gymWeekView.ts`. Cambian: `gymPlan.ts`, `gymAttendance.ts`, `gymScheduleSync.ts`, `academicStats.ts`, `googleCalendarDiff.ts`, `services/gymScheduleGoogle.ts` | Ver «Diseño» |
| Frontend, hooks | Nuevos: `useToday`, `useOpenGymSession`, `useGymLogs`, `useGymReschedule`. Cambia: `useGymSchedule` | Fecha viva, sesión abierta, conversión y movimientos |
| Frontend, pantallas | Nuevos: `components/gym/week/` y `components/gym/recovery/`. Cambian: `App.tsx`, `GymTracker`, `ExerciseCard`, `GymMissFlowCard`, `GymScheduleMismatchBanner`, `GymActiveScheduleBanner`, `OverviewBento`, `StatsHero`, `WeeklyCalendar`, `UniversityView` | Ver «Pantallas» |
| Datos de prueba | `scripts/landing-seed.mjs` | Siembra marcas sin fecha, que ya no se verían |

## Diseño

### Series por fecha
```ts
// packages/shared/src/gym.ts
export const GymSetMarkSchema = z.object({
  exerciseId: z.string(),
  name: z.string(),           // el nombre que tenía ese día
  done: z.array(z.boolean()), // longitud = series previstas ese día
});
// en GymAttendanceLogSchema. Ausente = versión anterior a la 027; [] = ninguna marcada
sets: z.array(GymSetMarkSchema).optional(),
```
- Al marcar una serie se copian todos los ejercicios de la rutina de ese día. Cambiar la rutina después no altera lo hecho.
- Marcar sin pulsar «Iniciar» crea una asistencia `idle`, estado que ya existe en el contrato.
- **Un id por fecha:** los registros nuevos usan `att-<fecha>`; los existentes conservan el suyo. Si dos dispositivos creasen ids distintos, el sync elegiría el estado más avanzado y no la última edición.
- **`resolveGymWeek` rellena `completedSets` según la fecha.** Gym, el resumen, la cabecera, las faltas y el aviso ya parten de esa función, y por eso muestran lo mismo (C3). La lógica actual pasa a `planGymWeek`.
- **Una sola función para «día hecho»**, `isDayDone`, en lugar de las cuatro comprobaciones de hoy. Vale la rutina actual completa o la copia de ese día completa: añadir un ejercicio el miércoles no convierte en falta un lunes hecho.
- **Una sola función para guardar la asistencia**, `saveDayLog`. Iniciar, terminar, registrar falta y mover crean hoy el registro campo a campo (`App.tsx:660, 697, 737, 834`) y perderían las series.
- **Tamaño medido:** 1365 bytes un día de ocho ejercicios de cinco series; unos 426 KB el año de C18, en 312 registros.

### Marcas anteriores a esta versión (C13, C14)
- `withLegacySets` convierte una asistencia solo si es de esta semana, está en curso o terminada, no tiene `sets`, y ninguna asistencia de semanas anteriores los tiene. **La señal de «ya convertido» es el propio `sets`**: una marca en el perfil la borraría la versión anterior.
- Se muestra al instante y se **guarda después de la primera sincronización**, para no pisar series más nuevas de otro dispositivo.
- El `completedSets` antiguo ni se lee ni se vacía. Vaciarlo reescribiría todas las rutinas y podría pisar pesos editados en otro dispositivo.
- Restaurar una copia antigua conserva las series ya guardadas por fecha (`restoreKeepingSets`).

### Fecha viva y sesión que cruza la medianoche (C6, C7)
- `useToday` se actualiza a medianoche y al volver a la pestaña. Sustituye a las fechas que hoy se calculan una sola vez al abrir: `App.tsx:141`, `GymTracker.tsx:202-205`, `WeeklyCalendar.tsx:105` y `UniversityView.tsx:51`.
- La sesión en curso ya se guarda (`in_progress` y `startedAt`); no hace falta estado nuevo. `useOpenGymSession` devuelve la que tenga menos de seis horas. El límite solo cuenta cuando ya cambió el día: una sesión de hoy sigue abierta todo el día, como ahora.
- Si hay dos abiertas, manda la que empezó más tarde y ninguna cuenta como falta.
- El peso registrado se guarda con la fecha de la sesión, no con la de hoy.
- Al cambiar de semana se descarta la instantánea de Google de la anterior.

### Mover y correr la semana (C8 a C11)
```ts
{ id: 'cambio-semana-<ms>', scope: 'week',
  startDate,  // hoy, o mañana si la sesión de hoy ya empezó o terminó
  endDate,    // domingo de esta semana
  days: [{ day, startTime, endTime, sourceDay }], // todas las sesiones que quedan
  google }
```
- Un campo o un `scope` nuevos no sirven: la versión anterior borraría el primero y rechazaría el perfil entero por el segundo.
- **Mover dos veces, o mover y correr:** se parte de la semana tal como quedó, se cierra el cambio anterior y se crea otro.
- **Lo que se ofrece es lo que se aplica:** `moveSessions` calcula las opciones, el resumen y el resultado. Sustituye a `computeShiftAssignments` y a `applyRoutineReschedule`, que se eliminan.
- La asistencia `rescheduled` se mantiene solo en el día de origen, y solo si queda libre: sirve para el motivo, la racha y los textos. Si llega una sesión a ese día, pasa a `idle` y conserva sus series.
- Un cambio de semana no se anuncia como «Horario temporal» ni ofrece «Volver al habitual».
- **Con un horario temporal activo** se mantiene el funcionamiento de la 026: solo asistencia, y no se ofrece correr.
- **Pesos y récords (C11):** ya se guardan en la rutina original cuando es prestada. Falta la prueba.

### Google Calendar (C12)
- Se reutiliza el flujo de la 026: crear primero, excluir después con `EXDATE`, anotar los ids y reintentar. La serie habitual nunca se corta.
- Las sesiones que siguen en su día y a su hora no se tocan (`keepDays`).
- Mientras Google procesa un cambio no se acepta otro.
- Son unas 15 peticiones por semana corrida, dentro de los topes de nuestra API. No comprobé las cuotas de Google.

### Recuperar rutinas vaciadas (C15)
Se ofrece solo si se cumple **todo**: el día de origen es de entreno, está vacío y conserva el nombre «Sesión reprogramada al …»; la cadena de días lleva a una rutina con ejercicios; el último registro de ese movimiento coincide; ningún otro día termina en el mismo destino, y el destino no es día de entreno. Esto último distingue «Mover» de «Correr», que dejan la misma marca.
- **No se ofrece** si el movimiento es de esta semana, si el gym está desactivado, o mientras haya un horario temporal o un cambio de semana vigente: se ofrece al terminar.
- Al aceptar se vuelve a comprobar. El día de origen recupera nombre, ejercicios, pesos y récords, y el de destino pasa a descanso.
- El rechazo se guarda en `dismissedGymScheduleAlerts`, que ya se une entre dispositivos. Una versión anterior que guarde el plan de gym sí lo borraría y se volvería a preguntar.

## Pantallas
- **Semana anterior (C2):** el botón «Ver semana anterior», en la línea de asistencia, cambia a «Volver a esta semana». Título con el rango de fechas, insignia «Solo consulta» y un panel propio sin botones de edición.
- **Marcar un día pasado de esta semana (C5):** hoy ese día solo muestra el formulario de falta. Se añade «Sí entrené: marcar mis series».
- **Sesión de anoche (C6):** se abre sola, con «Sesión en curso · empezó el domingo 22 de noviembre». Si miras otro día, un aviso ofrece «Volver a la sesión».
- **Mover y correr:** «Vale solo esta semana. El lunes 23 de noviembre vuelve tu horario habitual». Al correr se enumeran los cambios: «Lunes → Miércoles · Miércoles → Jueves».
- **Recuperación (C15):** un aviso en Gym, sin abrir ventanas solo. «Ver cómo quedaría» muestra el antes y el después; «Devolver al lunes» y «Dejarlo como está». Escape lo deja para otro momento.
- **Aviso de «Correr semana»:** solo informa de qué día quedó vacío, con «Agregar ejercicios al lunes» y «Entendido».
- `GymTracker.tsx` tiene 1360 líneas: se extraen la cabecera de la semana y las pestañas antes de añadir nada.

## Pruebas
E2E nueva: `apps/web/e2e/18-gym-semana-por-fecha.spec.ts`.

| Criterio | Tipo de prueba (unit / int / e2e) | Dónde |
|---|---|---|
| C1 | unit, e2e | `gymSessions.test.ts`; E2E 18 |
| C2 | unit, e2e | `GymPastDayPanel.test.tsx`; E2E 18 |
| C3 | unit, e2e | `gymSessions.test.ts` y `App.gym.test.tsx`, con las tres pantallas: habitual, temporal y prestada; E2E 18 |
| C4 | unit | `gymAttendance.test.ts`, `gymScheduleSync.test.ts` |
| C5 | unit, e2e | `gymSessions.test.ts`; E2E 18 |
| C6 | unit, e2e | `useOpenGymSession.test.tsx`: 5 h 59 min, 6 h, domingo a lunes, dos sesiones; E2E 18 con recarga |
| C7 | unit, e2e | `useToday.test.tsx`, `googleCalendarDiff.test.ts`; E2E 18 |
| C8 | unit, e2e | `gymWeekChange.test.ts`: rutinas idénticas la semana siguiente; E2E 18 |
| C9 | unit, e2e | `gymWeekChange.test.ts`: las tres combinaciones de días de arriba, y una fecha origen y destino a la vez; E2E 18 |
| C10 | unit, e2e | `gymWeekChange.test.ts`; E2E 18 |
| C11 | unit, e2e | `useGymReschedule.test.tsx`; E2E 18 |
| C12 | unit, e2e | `gymScheduleGoogle.test.ts`: sin duplicados, fallo y reintento, segundo movimiento; E2E 18 con el Google simulado |
| C13, C14 | unit, e2e (C13) | `gymSessions.test.ts`, `useGymLogs.test.tsx`; E2E 18 |
| C15 | unit, e2e | `gymRecovery.test.ts`, `GymRecoveryNotice.test.tsx`; E2E 18: aceptar, rechazar y otro dispositivo |
| C16 | unit, e2e | `gymSets.sync.test.ts`, con el motor real y un servidor simulado; E2E 18 |
| C17 | unit | `gymSets.sync.test.ts`, con un cliente que descarta `sets` |
| C18 | unit, int | `gymSets.sync.test.ts`; `apps/api/test/helpers/sync-scenarios.ts` |
| C19 | e2e | E2E 18, en claro y oscuro: teclado, 360 px, 44 px y axe |

**Fechas simuladas:** semanas fijas ya pasadas, para no depender del día en que corren las pruebas. En Vitest hay que anular `Temporal`; en Playwright, el ayudante de reloj comprobará que la página ve la fecha simulada antes de seguir.

**Pruebas actuales que cambian,** porque fijan que las series viven en la rutina, que es el fallo 1:
- `gymPlan.test.ts`: los casos que comparan la rutina sin copiar y los de series prestadas.
- `e2e/04-two-devices.spec.ts:147`: busca `"completedSets":[true` y pasará a buscar la marca en su fecha.

## Pasos
Cinco PR hacia `develop`, en orden. Cada uno deja el proyecto en verde. Los que tocan `App.tsx` y `GymTracker.tsx` van uno detrás de otro; dentro de cada fase, la lógica pura y los componentes sueltos sí se pueden repartir entre agentes.

1. **Contrato** (`feat/027-contrato`): `sets`, tipos y prueba de ida y vuelta en la API.
2. **Fecha viva** (`feat/027-fecha-viva`): `useToday`, instantánea de Google con su semana, y extraer la cabecera y las pestañas de `GymTracker` sin cambiar lo que hacen.
3. **Series por fecha** (`feat/027-series`): C1, C3 a C7, C13, C14 y C16 a C18. Lectura y escritura cambian en el mismo commit.
4. **Mover y correr** (`feat/027-mover`): C8 a C12.
   1. `gymWeekChange.ts` con sus pruebas, sin conectar.
   2. Opciones y resumen a partir de `moveSessions`.
   3. `planGymWeek`, bloques y faltas reconocen el cambio de semana.
   4. Google.
   5. `useGymReschedule`, conexión en `App.tsx` y borrado del código viejo.
   6. Convivencia con «Siempre» y con el asistente del plan.
5. **Semana anterior y recuperación** (`feat/027-historial`): C2, C15 y C19, la E2E 18 completa, revisión con la skill `revisor` y cierre de la documentación.

La parte de la E2E 18 que cubre cada criterio entra en el PR de su fase.

**Publicación:** promover a `main` cuando estén los cinco, con la API desplegada antes que la web.

## Riesgos
- **Dos dispositivos sin conexión que cambian el perfil:** gana el último y se puede perder un cambio de semana, igual que en la 026. Ninguna rutina se pierde.
- **Misma fecha editada en un dispositivo desactualizado:** series y asistencia comparten registro, así que su versión gana entera. Está aceptado en la spec, pero hoy no pasa porque van separadas.
- **Primera semana:** si se inicia una sesión en una pestaña antigua, pueden colarse marcas viejas. Es el fallo aceptado en la decisión C.
- **Fallo de Google a medias:** alguna sesión de esa semana puede quedar sin publicar hasta reintentar.
- **Reintento otro día:** si Google falla y se reintenta al día siguiente, puede sobrar o faltar en Google una sesión de un día ya pasado de esa semana. Las semanas siguientes salen bien.
- **Semana del despliegue:** si un registro se creó con la versión anterior y se cambia después en un dispositivo actualizado, otro que se actualice más tarde puede sustituir sus series por las marcas antiguas.
- **E2E con fechas simuladas y Google simulado:** el inicio de sesión calcula caducidades con la hora del navegador. Hay que probarlo al empezar la fase 2.
- **Sin comprobar:** Google, Supabase y Render reales. Todo se probó con servicios simulados.

## Cambios respecto al plan
- **E2E 04, caso 4d:** no estaba previsto. Al borrar un ejercicio, la asistencia de los días en que se entrenó conserva su nombre, así que la prueba comprueba que desaparece de las rutinas y no de todos los datos.
- **«Primer hueco libre» (decisión 5):** es el primero que propone el buscador de huecos de la app, que ordena por conveniencia. No siempre es el más temprano.
- **Hora propuesta para hoy:** si la hora habitual ya pasó, se aplica la siguiente regla de la decisión 5.
- **Horario temporal que termina a mitad de semana:** se puede mover o correr desde el día siguiente a su final.
- **Guardar otro horario encima de un cambio de semana:** «Siempre» respeta la semana cambiada y empieza el lunes. Un horario temporal la sustituye, y una sesión de un día pasado que se queda sin destino vuelve a ser una falta.
- **Peso con la fecha del día siguiente:** el fallo de `ExerciseProgressModal` con la fecha UTC se arregló en la fase 3.
- **Fallo de la 026 corregido en la fase 4:** al guardar otro horario temporal un día ya entrenado, quedaba como publicado en Google sin estarlo.
- **Conversión de marcas anteriores:** solo se convierten registros con el id de la versión anterior, y no se guarda nada si no había marcas. Un dispositivo atrasado recibe los registros sin sus series; al actualizarse los tomaba por antiguos y borraba las de los demás. Lo encontró la revisión.
- **«Sincronizar Gym con Google» tras mover un día pasado:** creaba otra serie semanal de ese día. Ahora comprueba antes la primera semana normal.
- **Botones de 44 px:** se agrandaron tres de la pantalla de faltas. La E2E 18q recorre además mover y correr la semana con teclado, que C19 no exigía.
