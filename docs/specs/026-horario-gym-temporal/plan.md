# Plan · 026 · Horario de gym por semana, por mes o fijo

> Estado: **aprobado** por el humano el 2026-12-17
> Dice **cómo** se implementa la spec aprobada el 2026-12-17.

## Cambios respecto al plan aprobado (2026-12-17)
- **`scheduleOverrides` es una lista, no un campo único (`scheduleOverride`).** Al sustituir un horario temporal hay que conservar la parte ya pasada del anterior (sus días y series marcadas) para no reescribir días pasados (C10). Sigue rigiendo como mucho uno a la vez: la lista no se solapa y se poda sola.
- **Campo nuevo `habitualSlots`** con las horas del horario habitual. En los días que tapa un temporal, Google ya no muestra la hora habitual, y sin este campo no se podría restaurar.
- **`resolveGymPlan` se llama `resolveGymWeek`** y resuelve la semana entera (perfil, rutinas y qué temporal rige cada día). Los bloques del calendario de la app salen de `resolveGymBlocks`.
- **Pruebas en archivos con otro nombre:** Google en `services/gymScheduleGoogle.test.ts` (no `googleCalendar.overrides.test.ts`) y la integración en `apps/api/test/helpers/sync-scenarios.ts`.
- **C13 sin prueba en `sync/adapters/__tests__/`:** es zona protegida y no hizo falta. Lo cubren `packages/shared/test/gym.test.ts`, `gymPlan.test.ts` y la E2E 17, que siembra un perfil sin los campos nuevos.
- **El Google simulado de las E2E** (`apps/api/test/e2e-harness/fake-google.mjs`) también aprendió `EXDATE`, no solo el de integración.
- **Arreglos de accesibilidad que aparecieron por el camino:** el tema oscuro no aplicaba `color-scheme: dark`, así que radios y selectores de fecha nativos salían en claro; y las pestañas de días de Gym decían «Lun» en el móvil con el nombre accesible «Lunes: …» (axe, WCAG 2.5.3). Ahora muestran el nombre completo.
- **Pruebas de C3, C4 y C6** en `utils/gymPlan.test.ts`, no en `gymAttendance.test.ts` ni `gymScheduleSync.test.ts`.

### Revisión independiente (skill `revisor`, 2026-12-17)
Corregido: «Volver al habitual» o sustituir un temporal ya no deja sesiones temporales en Google cuando no quedan sesiones habituales que recuperar (bloqueante, con prueba); no se puede abrir otra edición mientras Google procesa la anterior; una sesión movida desde un temporal se sigue viendo y marcando tras volver al habitual; el asistente «Editar plan» con «Conservar mis ejercicios» ya no deja días nuevos vacíos (problema 3 de la spec); un reintento tardío no crea ni excluye sesiones en fechas pasadas; «Reintentar» sin Google vinculado ya no dice que está publicado.
Sin corregir entonces y resuelto después en los PR #79, #80 y #81: en «Siempre», añadir un día que ya pasó esta semana mueve `configuredAt` y oculta las faltas pendientes anteriores de esa semana; tras unos dos años de temporales, `EXDATE` se recorta a las 100 más recientes; un perfil antiguo vinculado a Google puede guardar `habitualSlots` incompleto si la semana de Google aún no se había cargado.

## Enfoque
El horario habitual (`gymProfile.selectedDays`, rutinas y series de Google) no se toca al crear uno temporal. El temporal es un campo opcional nuevo del perfil, `scheduleOverride`, con fecha de inicio y de fin. Una función pura, `resolveGymPlan(perfil, rutinas, fecha)`, decide qué horario rige en cada fecha, y todas las pantallas le preguntan a ella. Al pasar la fecha límite no hay que ejecutar nada: la función vuelve a devolver el habitual (C4).

En Google Calendar, las series habituales **no se cortan**: se les añaden excepciones (`EXDATE`) en las fechas del periodo y se crean series temporales que terminan en la fecha límite (`UNTIL`). «Volver al habitual» quita esas excepciones desde hoy y recorta las temporales.

Alternativas descartadas:
- *Cortar la serie habitual y crear otra que empiece después:* si falla a medias, el usuario pierde su horario.
- *Borrar una a una las sesiones del periodo:* son hasta 24 llamadas a Google y no se pueden restaurar con facilidad.
- *Un tipo de registro de sync nuevo:* obliga a tocar `apps/web/src/sync/`, zona protegida, sin necesidad.

## Cambios por área
| Área | Archivos | Qué cambia |
|---|---|---|
| Contrato | `packages/shared/src/gym.ts` | `GymScheduleOverrideSchema` y campo opcional `scheduleOverride` en `UserGymProfileSchema`: id, vigencia, inicio, fin, días (hora, duración, rutina que repite), series marcadas por fecha y los ids y excepciones de Google. Solo aditivo (C13) |
| Lógica nueva | `apps/web/src/utils/gymPlan.ts` | `resolveGymPlan`, cálculo de vigencias y fechas escritas en español |
| Lógica actual | `gymAttendance.ts`, `gymScheduleSync.ts` | Faltas, días pendientes y avisos usan el horario vigente en cada fecha (C6) |
| Google | `services/googleCalendar.ts` | Añadir y quitar excepciones; corte de series desde una fecha, y no siempre desde el lunes (C10). El turno de trabajo conserva su comportamiento |
| Pantalla nueva | `components/gym/schedule/` | `GymScheduleModal` y piezas pequeñas: vigencia, días con su rutina y resumen. Reutiliza `GymScheduleStepContent` para las horas |
| Pantalla Gym | `GymTracker.tsx`, `GymProfileCard.tsx`, `GymActiveScheduleBanner.tsx` (nuevo) | Botón «Configurar horario» y aviso del horario temporal. «Editar horario completo» abre también la pantalla nueva |
| Estado | `hooks/useGymSchedule.ts` (nuevo), `App.tsx` | Guardar y revertir viven en el hook; `App.tsx` solo lo conecta. El asistente conserva `scheduleOverride` al guardar |
| Backend | — | Sin código nuevo: el proxy ya admite `EXDATE`. Necesita desplegarse con el contrato nuevo |
| Datos | — | **Sin migración ni dependencias nuevas** |

## Detalles que deciden el comportamiento
- **Días añadidos:** usan los ejercicios de la rutina elegida sin copiarla. Las series marcadas se guardan por fecha en el horario temporal; el peso y los récords que registres al entrenar van a la rutina original.
- **Rutina sugerida:** la que lleva más tiempo sin entrenarse según la asistencia.
- **«Siempre» con un día nuevo:** recibe una copia de la rutina elegida, sin series marcadas (C11). Un día quitado conserva su rutina guardada.
- **Desde cuándo:** hoy, o mañana si la sesión de hoy ya empezó o terminó (C10).
- **Orden al guardar en Google:** primero se crean las sesiones temporales y después se añaden las excepciones. Si algo falla, se avisa y se puede reintentar sin duplicar, porque los ids quedan guardados.
- **Sin Google disponible:** los bloques de gym que se ven se calculan a partir del horario vigente; los guardados no se modifican.

## Pruebas
| Criterio | Tipo | Dónde |
|---|---|---|
| C1, C2, C7 | unit + e2e | `GymScheduleModal.test.tsx`, `GymActiveScheduleBanner.test.tsx`, E2E 17 |
| C3, C4, C6 | unit | `gymPlan.test.ts`, `gymAttendance.test.ts`, `gymScheduleSync.test.ts`; domingo, cambio de mes y de año |
| C5, C11 | unit + e2e | `useGymSchedule.test.tsx`, E2E 17 |
| C8, C9, C10 | unit + e2e | `googleCalendar.overrides.test.ts`; E2E 17 contra el Google simulado, mirando las semanas de dentro y de después del periodo |
| C12 | integración + e2e | `apps/api/test/` (el campo se guarda y vuelve igual) y E2E 17 con dos dispositivos |
| C13 | unit | `packages/shared/test/` y `sync/adapters/__tests__/gym.test.ts`: perfil antiguo sin el campo |
| C14 | e2e | E2E 17: solo teclado, 360 px y axe, en claro y oscuro |

El Google simulado (`apps/api/test/helpers/google-fake.ts`) no entiende `EXDATE`: hay que enseñárselo, o C9 pasaría sin comprobar nada.

## Pasos
Cada paso acaba en un commit con sus pruebas en verde.
1. Contrato: esquema y compatibilidad con perfiles antiguos.
2. `gymPlan.ts`, y asistencia y avisos según el horario vigente.
3. Google: `EXDATE` en el simulador, excepciones y corte desde hoy.
4. `useGymSchedule`: guardar, reintentar y volver al habitual.
5. Pantalla «Configurar horario».
6. Botón, aviso del horario temporal y calendario de la app.
7. E2E `17-horario-gym.spec.ts`.
8. Revisión con `revisor`, documentación y PR a `develop`.

## Riesgos
- **Orden de despliegue:** la API descarta los campos que no conoce. Si la web se publica antes, el horario temporal se perdería al sincronizar. Hay que desplegar primero la API.
- **Una pestaña antigua abierta en otro dispositivo** puede borrar el horario temporal si edita el perfil antes de actualizarse.
- **Sesiones que moviste a mano en Google Calendar** dentro del periodo: la excepción va por la hora original, así que se tratan aparte, con su propia prueba.
- **Cambio de hora:** las excepciones llevan la zona horaria de la serie, no una hora fija en UTC.
- **`App.tsx` es grande y central:** por eso la lógica va en un hook.

## Fuera de este plan
- No encontré código que desmarque las series de una rutina al empezar una semana nueva, aunque un comentario del sync lo da por hecho. No se cambia aquí; queda anotado en `docs/TASKS.md` para comprobarlo.
