# Tareas

> El agente lee esto al empezar cada sesión y lo actualiza al terminar.
> Las funcionalidades grandes viven en `docs/features.json`; aquí van las tareas concretas.
> Prioridad: **Alto** (bloquea que el producto sea público o que los datos de un usuario estén a salvo), **Medio** (afecta a la calidad o a un flujo, pero hay alternativa) y **Bajo** (limpieza y deuda). Calificada por el agente el 2026-11-23 a partir de lo que pediste; corrígela si no coincide.

## En curso
- [x] **Spec 023 hecha** (PR #48 → `develop`, promovida en #57): todas las pruebas en GitHub, carga con k6, humo tras desplegar, Dependabot, `npm audit`, CodeQL, Lighthouse y axe. 13 de 13 criterios: C6 se cerró al lanzarse solo el humo tras el despliegue de `main` (run 48824869455, 7/7).

## Pendiente

- [ ] **Alto · Copia de la base de producción (humano).** Producción estuvo sin base de datos desde entre el 16 y el 19 de diciembre hasta el 22, cuando `/health/ready` volvió a responder `db: ok`. Lo más probable es que Supabase pausara el proyecto, sin confirmar. En `docs/` no consta ninguna copia: hacer una desde el panel y probar el inicio de sesión.
- [ ] **Alto · El ping cada 3 días puede no evitar la pausa de Supabase.** El último ping correcto fue el 16 de diciembre y el 19 la base ya no respondía; Supabase recomienda unas pocas peticiones al día. Ping diario en el PR #94, falta fusionarlo. Solo el plan Pro elimina la pausa.
- [x] **Alto · La auditoría del CI fallaba en todos los PR** por `mysql2` 3.24.4 (GHSA-f763-mv98-7rv9). Hecho: #93 fusionado, con `overrides` en el `package.json` raíz. Se quita cuando Prisma traiga la 3.25.0 o posterior.
- [ ] **Medio · La E2E 17c fallaba los domingos** (run 50621577090): corregida en el PR #90, falta fusionarlo antes de promover en domingo.
- [ ] **Medio · PR de Dependabot revisados el 2026-12-22 (fusiona el humano).** Fusionar #84, #85, #86, #89 y, tras su rebase, #87. Cerrar #88: `@types/node` 26 no corresponde a Node 24. Ensayo del 2026-12-23 con `mysql2` corregido y #90, #91 y #92: pasan las unitarias, la integración de la API y 38 E2E. El #87 choca con el #85: espera a su rebase. Mirar la primera nocturna después. El `ignore` de los saltos mayores de `@types/node` va en el #95.
- [ ] **Alto · Publicar la spec 026 y sus arreglos: primero la API y después la web.** La API anterior descarta los campos nuevos del horario.
- [x] **Bajo · Restos de la revisión de la spec 026.** Hecho: #79, #80 y #81 fusionados en `develop`.
- [ ] **Alto · Spec 027 programada, falta fusionar y publicar (humano).** Las series del gym cuentan por fecha, y «Mover solo esta semana» y «Correr semana» ya no cambian las rutinas. Cinco PR en orden: #98, #99, #100, #101 y el de `feat/027-historial`. Publicar solo con los cinco dentro, **primero la API y después la web**. Hasta entonces, no mover sesiones a un día que tenga ejercicios guardados.
- [ ] **Bajo · Restos de la revisión de la spec 027.** Si Google falla y se reintenta otro día, puede sobrar o faltar una sesión de un día ya pasado de esa semana. Además, en la semana del despliegue, un dispositivo que se actualice tarde puede sustituir las series de un registro creado con la versión anterior (`plan.md`, «Riesgos»).
- [ ] **Medio · Respaldo JSON con las rutinas equivocadas:** con un horario temporal activo guardaba las rutinas de esa semana, y con el gym desactivado faltaban sus bloques. Corregido en el PR #96, falta fusionarlo.
- [x] **Bajo · El peso guardado desde el detalle del ejercicio usa la fecha UTC** (`ExerciseProgressModal.tsx:122`): en Perú, desde las 19:00, queda con la fecha del día siguiente. Corregido en el PR #100.
- [ ] **Probar en un móvil real lo ya publicado** (specs 016, 017, 020, 021 y 022, todas en `main`): el gesto y «Deshacer» del Kanban (021), la landing nueva y sus textos (022, 017), la prioridad y el estado de las tarjetas (016) y Aprendizaje con tu fecha de inicio del semestre (020). Menor de la 021: quitar el asa de arrastre en la vista «Lista».

### ⭐ Pedidos por el humano (2026-11-23) · van antes que el resto

#### P1 · Poder decir «no voy al gimnasio» sin rellenar nada del gym
Objetivo del humano: que completar la información del gimnasio **no sea obligatorio**. Tiene que haber un botón/opción visible para indicar que no se va al gym (y que la app deje de pedir esos datos).
- **Dónde mirar:** `apps/web/src/components/dashboard/DailyHabitsCard.tsx`, `GymTracker`, `apps/web/src/utils/gym*.ts` (horario, asistencia, sincronización con Calendar) y `apps/web/src/sync/adapters/gym.ts`.
- **Falta:**
  - **Decisión del humano (2026-11-23):** la opción **oculta todo el módulo de gym** (dashboard, calendario y hábitos) y se puede reactivar desde ajustes.
  - [x] Que sin datos de gym no se publiquen bloques de gym en Google Calendar ni se calcule asistencia. **Comprobado el 2026-12-17: E2E 5b y 5f.**
  - [x] Que la elección se guarde por usuario (sync) y se pueda revertir. **Comprobado el 2026-12-17: E2E 5c, 5d y 5e.**
  - [x] Pruebas unitarias y E2E. **Comprobado el 2026-12-17: `05-gym-opcional.spec.ts` y las unitarias de gym.**
- [x] Spec escrita en `docs/specs/011-gym-opcional/spec.md` (rama `feat/011-gym-opcional`, creada desde la 009 porque ambas tocan `App.tsx`). Spec aprobada por delegación (2026-11-24) con las decisiones recomendadas. Plan aprobado (2026-11-24). **Pasos 1 a 8 hechos** (revisión incluida, C5 cubierto); falta el visto bueno del cambio en el sync, la corrida completa de `check.sh` y fusionar después de la 009. ⚠️ **Antes del PR:** el `AGENTS.md` ahora marca `apps/web/src/sync/` como zona protegida y esta rama cambió `sync/adapters/gym.ts` (+34 líneas: proyecta `gymDisabled` como registro `preference`) y su prueba. El cambio es aditivo y está probado, pero hace falta tu visto bueno explícito. Sin migración ni dependencias nuevas; se fusiona después de la 009

#### P2 · Quehaceres cotidianos en la pantalla principal con meta diaria, motivación e historial
Objetivo del humano: en la pantalla principal, una lista de tareas cotidianas (tender la cama, darle de comer al perro, sacarlo a pasear, caminar 15 minutos, ir al mercado…) con una **meta diaria** (ejemplo: 5 quehaceres = «eres lo máximo», 10 = «sigue así») que dé motivación; el resultado de cada día se **guarda en un historial** para ver qué días rindió más o menos; y una opción **«hoy no puedo / estoy agobiado»** que también se registra.
- **Relación con lo existente:** ya hay `DailyHabitsCard` (hábitos diarios, con `localStorage` directo, ver M2). Decidir si los quehaceres lo amplían o son otra tarjeta.
- **Decisiones del humano (2026-11-23):**
  - Quehaceres: **lista base editable** (con ejemplos) **y** el usuario puede crear los suyos.
  - Frecuencia: **cada quehacer elige sus días de la semana** (p. ej. mercado solo el sábado).
  - Meta diaria: **niveles por cantidad**; por defecto 5 = «¡Eres lo máximo!» y 10 = «¡Sigue así!», con umbrales y mensajes editables.
  - «Hoy no puedo / estoy agobiado»: **día de descanso que no penaliza**; se guarda como «día difícil» en el historial, sin contar como fallo, con mensaje amable.
  - Historial: **gráfica semanal** para ver en qué día de la semana se hace más. Todo se guarda por usuario (sync).
- **Falta:** confirmar con el humano la spec antes de implementar.
- [x] Spec 012 aprobada (lista base: tender la cama, pasear al perro, ducharme, limpiar mi cuarto y proyectos de IA) y plan aprobado. **Implementada** en `feat/012-quehaceres-diarios`: contrato, sync, lógica, tarjeta, editor, gráfica semanal, revisión independiente corregida y E2E `07-quehaceres`. **14 de 15 criterios cumplidos; el C11 solo a nivel de datos** (el nombre se guarda en el historial, pero ninguna pantalla muestra días pasados). Decisiones tuyas pendientes: qué cuenta un día sin registro (hoy cuenta 0 en el promedio), si se añade una vista de historial, y si una cuenta sin red debe sembrar la lista base localmente. Toca `apps/web/src/sync/adapters/calendar.ts` (zona protegida, aditivo, incluido en el plan aprobado).

### 🔴 Alto

#### A00 · Flujo de ramas `develop → main` (2026-12-06) · pasos del humano
GitHub ya está configurado: `develop` creada desde `main` (`e295585`) y puesta como rama por defecto, y `main` y `develop` protegidas. Regla en `docs/rules/general.md` («Flujo de ramas») y ADR 0009.
- [x] Revisar y fusionar el PR de `chore/flujo-ramas-develop` hacia `develop` (*merge commit*). **Hecho: PR #32.**
- [x] Primera promoción `develop → main` (PR `merge: promueve develop a main`, *merge commit*) cuando el CI de `develop` esté en verde y la preview de Vercel de `develop` esté revisada. **Hecho: PR #38; después, #45 y #57.**
- [ ] Vercel: confirmar que la rama de producción sigue siendo `main` y, si se quiere una URL fija de staging, asignar un dominio a la rama `develop` (Settings → Domains).
- [x] Rebasar sobre `origin/develop` las ramas locales que nacieron de `main` antes de abrir su PR: `feat/018-tarjetas-aprendizaje` (worktree `student-os-018`). **Ya no aplica: la 018 está en `main` y no quedan ramas ni worktrees locales.**
- [x] El trabajo sin commitear de la landing (módulos, `useDialogFocus`, `useIsDark`, `useIsDesktopWidth`, E2E `11-landing-modulos`) está en la carpeta principal sobre `feat/016-kanban-detalle`, ya fusionada: llevarlo a una rama nueva creada desde `origin/develop`. **Ya no aplica: entró con la 017.**

#### A0 · Fusionar los PRs pendientes a `main` · lo hace el humano (parte 1 hecha el 2026-11-25)
El `AGENTS.md` prohíbe que el agente haga merge a `main`: estos pasos son de la persona.
- [x] **Hecho el 2026-11-25:** #12, #8, #13 y #14 fusionados a `main` con merge commit, sin conflictos (`main` en `ecd9ad5`). Verificación completa de `./scripts/check.sh` sobre `main` con los puertos por defecto: lint, tipos, 368 + 288 + 35 unitarias, 152 de integración y 14 E2E, todo en verde (confirma que `E2E_PORT_OFFSET` con valor 0 no cambia nada).
- [x] **No fusionar #9** (la 009, que ya lleva dentro el gym opcional, los datos por usuario y los quehaceres diarios) hasta que producción (A3) esté lista: sigue en borrador a propósito. Antes de fusionarlo, pasarlo a «Ready for review», incorporar `main` en su rama y confirmar que sus checks están en verde. **Hecho: el #9 se fusionó el 2026-11-27.**
- [x] Borrar las ramas remotas ya fusionadas (`chore/adopt-agent-harness`, `feat/agent-1-university-kanban`, `feat/agent-2-gym-calendar-dashboard`, `feat/student-os-core-hub`, `feat/ui-taste-foundation`, `integration/backend`, y ahora también `chore/puertos-pruebas-configurables`, `docs/prioriza-pendientes`, `docs/spec-007-produccion`, `docs/spec-008-verificacion-google`) y las obsoletas (`feat/011-gym-opcional`, `feat/overview-summary`) **solo con confirmación del humano**. Hacer `git pull` en los worktrees locales desfasados (`student-os-008`, `student-os-011` y el directorio principal). **Hecho: en el remoto solo quedan `main`, `develop` y las de Dependabot.**
- [x] Limpiar lo que dejaron los agentes: un Postgres de pruebas huérfano (procesos 33604 y 36648, puerto 55395; ya no aparecen ocupando puertos) y la carpeta `C:\Users\Sergio Suarez\Projects\student-os-int-009`. **Hecho: la carpeta y los worktrees ya no existen.**
- [x] **Decisiones tomadas el 2026-11-25:** 012: un día sin registro **cuenta como 0** en el promedio (se mantiene), se **añade una vista de historial** (hecha en el PR #17, apilado sobre la 009) y sin red **no se siembra** la lista base. 007: `student-os-prod` **empieza vacía**, **dominio propio**, ping con **GitHub Actions**, el humano tiene **dos o más cuentas de Google**, y se aprueban los criterios C6–C8 (PR #18).
- [ ] Decisiones del humano que siguen abiertas: comprar `studentoshub.io` y configurar su DNS; Q2 (responsable, país, correo) y Q3 (correos de la consola) de la spec 008; Q10 aplazada; y confirmar que sembrar los quehaceres cuente como «cambios sin subir» al cerrar sesión (aserciones 6b y 6d de la E2E `06-cerrar-sesion`).

#### A1 · ⭐ IMPORTANTE · Login con Google para cualquier usuario y Calendar vinculado automáticamente (funcionalidad 009)
Objetivo del humano: que **cualquier persona** entre con su cuenta de Google y que su Google Calendar quede **ya vinculado, sin pulsar ningún botón «Conectar»**.
- **Hoy:** el login usa Supabase Auth con Google (`apps/web/src/services/supabase.ts`). Vincular Calendar es **otro flujo aparte** que exige pulsar «Conectar» en `GoogleCalendarSyncModal` (`POST /google/connect`, PKCE, refresh token cifrado en el servidor). Además la web en producción **no tiene API desplegada**, así que el login con la nube no funciona de verdad todavía.
- **Falta:**
  - [ ] Abrir el login a cualquier cuenta de Google. Hoy está limitado a 100 usuarios de prueba y mostraría «app no verificada». Depende de **A4 (verificación de Google)**.
  - [ ] Configurar el proveedor Google en Supabase de producción (credenciales, URLs de redirección y orígenes autorizados). Depende de **A3 (producción)**.
  - [x] Vincular Calendar en el propio login: pedir los permisos de Calendar en el mismo consentimiento y guardar el refresh token en el servidor al terminar, sin segundo paso. Decisión técnica pendiente (spec 009): Supabase no conserva el refresh token del proveedor, así que hace falta un flujo propio. **Es zona protegida** (claves de Google, ver `AGENTS.md`). **Hecho en la spec 009 (`POST /google/link-login`).**
  - [x] Si el usuario niega los permisos de Calendar, la app debe seguir funcionando y ofrecer vincularlo después. **Reemplazado por la decisión del 2026-11-24: Calendar es obligatorio y, sin permiso, se explica y no se entra (E2E 2e).**
  - [ ] Probarlo con Google y Supabase reales, no con los simulados (criterio C5 de la funcionalidad 002).
- **Decisiones del humano (2026-11-24):** login **estrictamente con Google** (se eliminan el registro con correo, el modo local y «Explorar demo»); permisos de Calendar los mismos de hoy (leer y crear/editar); **sin botón de desvincular**; el calendario se comporta como hoy (se lee todo de Google y se publican gym, turno de trabajo y los bloques marcados).
- **Más decisiones (2026-11-24):** Calendar forma parte del login y es **obligatorio** (si el usuario lo desmarca en la pantalla de Google, no entra); los datos locales del prototipo **se descartan** (sin importador).
- **Preguntas abiertas** (ver la spec): ¿se mantiene la landing pública?, ¿basta sin botón de desvincular para la verificación de Google?, y aprobar dejar obsoletos la funcionalidad 001, la 003 (importador) y el ADR 0004. Los permisos de Calendar son «sensibles» para Google y exigen verificación completa *(deducido; confirmar con `docs/google-verification-checklist.md`)*.
- [x] Spec aprobada por el humano el 2026-11-24 (`docs/specs/009-login-google-para-todos-y-calendar-automatico/spec.md`)
- [x] Plan escrito (`plan.md`), **a la espera de tu aprobación**: decisión técnica D1 (cómo llega el refresh token al servidor; recomendada la opción B), relajar C10, actualizar la prueba que congela las firmas de `googleCalendar.ts` y añadir el estado `obsoleta` a `features.json`
- [x] Plan aprobado el 2026-11-24 (D1 = opción B; C10 relajado a «nunca persistente»; estado `obsoleta` añadido a `features.json`)
- [x] **Pasos 1 a 4 del plan hechos** en `feat/009-login-google-calendar-automatico`: prueba de viabilidad (`docs/references/frontend/supabase-provider-tokens.md`), `POST /google/link-login`, harness (Supabase y Google falsos) y login web con enlace automático, storage que no persiste el token y aviso si falta Calendar (C4, C5, C9 y C10 cubiertos con pruebas unitarias, de integración y E2E)
- [x] **Pasos 5 a 8 hechos:** retiradas la cuenta local, la demo, el botón Conectar y el de desvincular, el importador, el transporte de Google Identity Services y el modo local; `App.tsx` solo con sesión y BUG-01 corregido; E2E `01` a `05` (C7 y C8 cubiertos); ADR 0007 y documentación actualizada
- [x] **Paso 9 pendiente:** `./scripts/check.sh` completo, skill `revisor` y PR. Quedan sin cumplir C12 (manual, necesita producción y la verificación de Google) **Hecho: PR #9. Queda solo C12 (ver «Bloqueado»).**
- ⚠️ **No fusionar esta rama hasta que producción (A3) esté configurada:** hoy Vercel no tiene variables de Supabase y la web funciona con el login antiguo (GIS). Al retirarlo, sin Supabase en producción nadie podría entrar. Además el proveedor Google de Supabase debe usar el **mismo client id y secret** que el API (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`)

#### A2 · Entorno de trabajo por usuario: cada uno guarda sus propios datos (funcionalidad 010)
Objetivo del humano: que cada usuario tenga su espacio y se guarden **por usuario** sus tareas pendientes y demás datos.
- **Ya existe en el código:** cada registro se guarda con `(userId, collection, id)`, el `userId` sale del JWT (nunca del body), hay RLS en Supabase y pruebas de aislamiento entre dos usuarios (`apps/api/test/*.e2e-spec.ts`). **Pero solo está probado en local con servicios simulados: en producción todavía no guarda nada por usuario** (la API no está desplegada).
- **Falta:**
  - [ ] Comprobar con **dos cuentas reales distintas** que cada una ve solo lo suyo (007 C6 y 010 C1). Ya está desplegado.
  - [x] Los 4 componentes que usan `localStorage` directo (`AuthModal`, `BackupModal`, `DailyHabitsCard`, `GymTracker`) no sincronizan en modo nube: hábitos y gym podrían quedarse en el navegador y no «seguir» al usuario a otro dispositivo (ver M2). **Hecho en la 009 (ver M2).**
  - [x] **Riesgo a analizar:** si el usuario A cierra sesión y el B entra en el mismo navegador, el importador del primer inicio podría ofrecer subir los datos locales de A a la cuenta de B. Decidir qué pasa con el estado local al cambiar de cuenta. **Resuelto en la 009: lo de la cuenta A se descarta del navegador (E2E 03).**
  - [x] Definir qué ve un usuario nuevo (estado vacío o datos de ejemplo) y los límites por cuenta (hoy 5000 registros y 64 KB por registro). **Resuelto en la 010: cuenta vacía con guía y aviso al llegar al límite.**
- [x] Spec escrita en `docs/specs/010-entorno-de-trabajo-por-usuario/spec.md` (rama `feat/010-entorno-de-trabajo-por-usuario`, **aprobada**; `plan.md` escrito, **a la espera de tu aprobación**). Decisiones tuyas del 2026-11-24: cuenta nueva vacía con guía, subir antes de cerrar sesión y avisar al llegar al límite sin subirlo. Los puntos de `localStorage` directo y del cambio de cuenta ya los cubre la 009.

#### A3 · Producción: `student-os-prod`, variables y API desplegada (funcionalidad 007)
Prerrequisito de A1 y A2. Acciones del humano, necesitan credenciales.
- [ ] Migrar la base a `student-os-prod` y aplicar `apps/api/prisma/migrations/` a mano, y luego `prisma/rls-baseline.sql`
- [ ] Variables de producción en Vercel (`VITE_*`) y Render (`DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `WEB_ORIGINS`, `GOOGLE_*`)
- [x] Desplegar la API en Render y verificar `/health` **Hecho: humo 7/7 el 2026-12-11 (run 48824869455).** Hoy `/health/ready` falla: ver «Producción sin base de datos».
- [x] Ping programado contra la pausa de Supabase a los 7 días **Activo: `ping-supabase.yml` programado, última ejecución correcta el 2026-12-16.**
- [x] Spec escrita en `docs/specs/007-produccion-student-os-prod/spec.md` (borrador, rama `docs/spec-007-produccion`): **a la espera de tu aprobación**; propone los criterios C6–C8 y deja 6 preguntas abiertas. El agente no toca producción: prepara la receta y la verificación
- [x] Fase A del plan (pasos del agente, rama `feat/007-produccion`, PR en borrador sobre la 009): `GET /health/ready` (`SELECT 1`, 200/503), `scripts/verificar-produccion.mjs` de solo lectura, workflow `ping-supabase.yml` (inactivo sin la variable `PROD_API_URL`) y variables y orden de despliegue en `docs/stack/backend.md`. Faltan las fases B a H del humano
- [x] **C7, mitad repositorio, verificada (2026-12-03):** sin secretos en el árbol ni en el historial de todas las ramas. Falta la otra mitad: que el humano revise los logs de Render tras desplegar

#### A4 · Verificación de la app en Google (funcionalidad 008)
Prerrequisito de A1: sin ella el login no es «para todos».
- [ ] Completar `docs/google-verification-checklist.md` en Google Cloud Console (lo hace el humano)
- [x] Escribir la spec en `docs/specs/008-verificacion-app-google/spec.md` (aprobada el 2026-11-24)
- [x] Plan aprobado el 2026-11-25 y **bloque A hecho** (rama `feat/008-verificacion-app-google`, apilada sobre la 009): `scopes.md`, prueba `scopes-verificados.spec.ts`, `justificaciones.md`, `video-guion.md`, `rondas-google.md` y checklist reescrito.
- [x] Respondidas (2026-11-26): Q1 dominio `studentoshub.io` (sin comprar), Q4 cliente OAuth nuevo solo de producción, Q5 logo actual en PNG (falta el de 120×120), Q6 justificar Calendar obligatorio, Q7 enviar en paralelo con producción, Q8 mantener `/google/disconnect` sin botón; Q10 aplazada. **Faltan Q2 (responsable, país, correo) y Q3 (correos de la consola).**
- [x] Q9 decidida: **scopes estrechos** (`calendar.events.owned`, `calendar.freebusy`, `calendar.calendars.readonly`), ADR 0008.
- [x] **Hallazgo de la revisión del PR #19 (2026-11-26):** la app no usaba `calendar.freebusy` (`freebusy.query` solo se llamaba desde pruebas; los huecos salen de `events.list`) ni `calendar.calendars.readonly` (nada rellenaba el nombre del calendario). **Decisión (delegada por el humano, 2026-11-26): pedir solo `openid`, `email` y `calendar.events.owned`.** Código muerto retirado, fuente única `VERIFIED_GOOGLE_CALENDAR_SCOPES` en `@student-os/shared` con prueba-candado en web y API, y docs al día (ADR 0008 «Revisión 2026-11-26», `scopes.md`, `justificaciones.md`, `video-guion.md`, 009-C4, checklist).
- [ ] Antes de declarar los scopes en la consola (H2), con una cuenta real: comprobar que `calendar.events.owned` devuelve los eventos de invitaciones (ahora es el único scope de lectura; si no, hay que pasar a uno más amplio y decidir de nuevo) Lo de Supabase ya está hecho: en producción añade `profile` (2026-11-26) y el humano decidió **declararlo** (2026-11-27); documentado en `scopes.md`, `justificaciones.md` y el checklist.
- [x] Avisos de «reconecta en Google Sync» corregidos en la 009 (commit `b5c65c5`, 2026-11-26): ahora piden cerrar sesión y volver a entrar con Google; paso 6 del guion actualizado (falta verlo en vivo al grabar).

> **Orden de ejecución sugerido:** A3 (producción) y A4 (verificación, que tarda semanas) **en paralelo y cuanto antes**; después A1 y A2, que se pueden desarrollar ya con servicios simulados y se validan al final contra producción.

### 🟡 Medio
- [ ] **El aviso de sincronización empuja la página** · al aparecer «Pendiente (n) · Sincronizar ahora» arriba, todo el contenido baja ~18 px (salto de diseño visible y medido en CI, spec 023). Vive junto al motor de sync (zona protegida): **preguntar antes de tocar**. Idea: reservar su alto siempre o mostrarlo superpuesto.
- [ ] **Rendimiento de la landing en móvil, segunda parte** · hecho en el PR #91, falta fusionarlo: Supabase y las secciones de abajo se descargan cuando hacen falta. Lighthouse en local, mediana de 3: con nube simulada 81 → 86 y LCP 3,9 → 3,3 s; sin nube 84 → 86. Siguiente paso posible: cargar `motion` por partes.
- [x] **Prueba que fallaba con Node 26:** `leaderAndBadge.test.ts` ya simula la ausencia de `navigator.locks` (PR #74).
- [x] **Migrar a Prisma 7 (spec 025, PR #75):** 7.10.1 con `effect` forzado; la auditoría queda sin excepciones.
- [ ] **Antes de desplegar Prisma 7 (humano):** probar la API contra un proyecto de Supabase vacío y temporal (pooler 6543 y SSL), y añadir `DATABASE_CA_CERT` en Render y en `apps/api/.env.example`. Sin el certificado, la API no se conecta. Desplegar sin mezclar con otros cambios de la API y comprobar `/health/ready`.
- [ ] **Quitar el `overrides` de `effect`** del `package.json` raíz cuando Prisma 7.11 salga con `effect` ≥ 3.22.1. Al 2026-12-22 no hay 7.11 estable.
- [x] **`pino` 10 y `pino-http` 11 juntos** (PR #64) · el PR #51 de Dependabot solo sube `pino-http`, que depende de `pino` 10: con `pino` 9 en la API quedarían dos versiones instaladas. Subir las dos en un mismo PR y cerrar el #51.
- [x] **NestJS 12 con TypeScript 6 (spec 024):** Node 24 (PR #76) y NestJS 12, TypeScript 6 y Jest 30 (PR siguiente).
- [ ] **Antes de desplegar Node 24 (humano):** si `NODE_VERSION` está puesta a mano en el panel de Render, cambiarla a 24.

- [ ] **M8 · Quehaceres (specs 014 y 015), seguimiento:** (1) probar el gesto de deslizar en un móvil real (Safari/iOS, incluido «atrás» desde el borde izquierdo); (2) caso límite de la spec 015 sin implementar: un quehacer **borrado** o que ya no aplica hoy desaparece de «Cumplidos hoy»/«No cumplidos» aunque el contador lo cuente (ver «Notas del cierre» en la spec 015; exige un campo nuevo en `summarizeChoreDay`); (3) cerrar sesión y volver a entrar sin recargar conserva la pestaña anterior; (4) hecho: prueba a nivel `App` de que `selectTab` marca `markNavigated` (PR #70). Los criterios 014 C4, C5 y C9 siguen en `pasa: false` porque la 015 los reemplaza a propósito. El despliegue exige **API antes que la web**.
- [ ] **M9 · Navegación deslizante (spec 019), seguimiento:** probar en un móvil y una tablet reales (Safari/iOS: desenfoque del cristal, resorte de la píldora, área segura y rotación de la tablet), que no cubren las E2E. El conflicto con la 017 en `TopBar.tsx` se resolvió al llevar `main` a `develop` (rama `chore/sincroniza-main-en-develop`).
- [x] **M1 · BUG-01:** corregido en la spec 009 (`handleLogout` espera a `signOut()` antes de volver a la landing); la E2E 2c ya no lleva `test.fail`.
- [x] **M2 · `localStorage` directo:** resuelto en la spec 009 (paso 5e): `AuthModal` se reescribió y `BackupModal`, `DailyHabitsCard` y `GymTracker` ya pasan siempre por `App`. Falta quitar la excepción de `docs/rules/frontend.md` (línea 24), que es una regla y necesita tu permiso.
- [ ] **M6 · Reabrir sin red tras perder IndexedDB:** el motor descarta `localStorage` cuando el documento de sync de la cuenta no está arrancado en el navegador (regla de la spec 009). Si el navegador borró IndexedDB, o está en memoria (modo privado restrictivo), una recarga **sin red** muestra el estado de una cuenta nueva en vez de la última caché hasta recuperar la conexión. Valorar conservar la caché cuando `localStorage` guarda el id de la cuenta que está entrando.
- [x] **M3 · E2E en el CI:** el CI no ejecuta la E2E (solo build, lint y tests unitarios de los tres paquetes). Valorar un job de E2E. **Hecho en la spec 023: en cada promoción a `main` y cada noche.**
- [ ] **M4 · `.claude/settings.json`** deniega `Read(./.env.*)` y eso bloquea también leer `.env.example`, que el harness pide mantener al día. Decidir: listar solo los `.env` con secretos (`.env`, `.env.local`, `.env.production`…) o aceptar la limitación.
- [x] **M7 · Arranque inestable de Postgres embebido:** el 2026-11-26 (`feat/007-produccion`, `E2E_PORT_OFFSET=1900`) `public.e2e-spec.ts` falló una vez en `npm test` con `P1001: Can't reach database server at 127.0.0.1:56235` en `prisma db push`, justo después de que el hijo anunciara «ready», y pasó en las tres repeticiones siguientes sin cambios. Investigar si `public-pg-server.mjs` anuncia que está listo antes de aceptar conexiones. **Corregido en el PR #71:** Postgres podía anunciarse listo escuchando solo en `::1`; ahora escucha en `127.0.0.1` y se comprueba con una consulta real. Que el fallo de ese día fuera este es una hipótesis: no queda log.
- [ ] **M5 · Revisar lo deducido:** las convenciones «(observado)» de `docs/rules/backend.md` y `frontend.md`, el glosario de `PROJECT.md` y los ADRs 0004 a 0006 salen del código y de las notas de los agentes, no de una decisión tuya.

### 🟢 Bajo
- [x] **Prueba lenta `ChoresEditor.test.tsx` («respeta el límite de 30 quehaceres»):** tardaba ~5,4 s y superaba el timeout de 5 s cuando el pre-commit ejecuta toda la batería en paralelo (tumbó el commit 4 veces el 2026-12-05). Se le dio un timeout de 20 s a ese solo test (spec 016); aligerada en el PR #69 (~2,3 s → ~0,9 s ejecutada sola).
- [ ] Crear el enlace simbólico `.claude/skills → ../.agents/skills` (requiere activar el Modo desarrollador de Windows). Hoy es una copia sin versionar que hay que resincronizar a mano tras tocar una skill.
- [ ] El hook `.claude/hooks/guard.sh` da un falso positivo si el texto del comando contiene «git … push … main» (por ejemplo en el cuerpo de un PR). Afinar el regex.
- [x] **Volcar los cambios pendientes antes de cerrar sesión:** hecho en la spec 010 (`syncStore.flushPending`, máximo 5 s, aviso si no se puede).
- [ ] **Quitar `VITE_GOOGLE_CLIENT_ID`** de Vercel y de `.env.example` (la web ya no la usa; `.env.example` está bloqueado por el hook, ver M4).
- [x] **E2E y worktrees:** el harness E2E usa puertos fijos (54340-54343, 3100, 5293, 5294). Dos sesiones que lo ejecuten a la vez desde worktrees distintos se pisan (caídas a mitad de corrida y pruebas contra el código del otro worktree). Hacer los puertos configurables o detectar el conflicto con un mensaje claro. **Hecho: `E2E_PORT_OFFSET` desplaza todos los puertos.**
- [x] `initialData.ts` solo lo usaban las pruebas. **Hecho (#74): está en `apps/web/src/test/fixtures/`.**
- [ ] El aviso de «Cerrar sesión» no se actualiza si la sync termina mientras está abierto; la guía de Aprendizaje no tiene aserción E2E.
- [x] **Foco de las ventanas (PR #72):** al cerrar vuelve al botón que las abrió, y un repintado de la app ya no lo mueve al primer campo mientras se escribe.
- [ ] Los módulos `kanban`, `university`, `gym` y `calendar` de `apps/api/src/` son controladores vacíos de 6 líneas (el dato viaja por `/sync`). Decidir: eliminarlos o rellenarlos.
- [x] Bundle de la app: cada pestaña y ventana grande va en su propio archivo y `App` baja de 655 a 313 kB (PR #70).
- [ ] Avisos de oxlint en `apps/web`: queda 1 `set-state-in-effect` en `App.tsx`.
- [x] Las E2E ya no reescriben los JPG de `docs/qa/evidence/` (PR #71): van a una carpeta ignorada, salvo con `E2E_EVIDENCIA=1`.
- [x] Versiones de Node unificadas (2026-12-03, rama `fix/ci-node20-groupby`): `.nvmrc` = 22, CI con `node-version-file: .nvmrc`, `engines >=22.12` (raíz y API), Render en 22. Causa de «Map.groupBy is not a function»: no lo usa el repo, lo usa vitest 5, que exige Node >= 22.12. Vercel en 26.x cumple. Cubierto por `apps/api/src/config/node-version.spec.ts`.
- [ ] TypeScript distinto entre paquetes: web `~7.0.2`; api y shared `^6.0.3`.
- [x] `pre-commit` tarda ~50 s (decidido mantenerlo; revisar si molesta). **Hecho (#66): solo lint y tipos, ~10 s.**
- [x] `docs/qa/BUGS.md`: ya no lo cita ninguna prueba; BUG-01 se explica en el propio test 2c (comprobado el 2026-12-17).
- [x] Ramas remotas ya fusionadas que se pueden borrar: `feat/agent-1-university-kanban`, `feat/agent-2-gym-calendar-dashboard`, `feat/student-os-core-hub`, `feat/ui-taste-foundation`, `integration/backend`, `chore/adopt-agent-harness`. `feat/overview-summary` se fusionó con squash en el PR #5: confirmar y borrar. **Hecho.**
- [ ] Archivos de instrucciones antiguas en la raíz (`AGENT_WT1_INSTRUCTIONS.md` … `AGENT_WT4_*`, `AGENT_WT1_AUDIT_*`, `AGENT_WT2_AUDIT_*`): archivarlos en `docs/references/historial/` o borrarlos.
- [ ] Rutas antiguas: corregidas en `PRODUCT.md`, `apps/api/README.md`, `ARCHITECTURE.md` y `playwright.config.ts`. Quedan dos comentarios en `src/sync/` (`adapters/calendar.ts:42` y `adapters/index.ts:11`, zona protegida: pregunta antes) y la skill `github-workflow-standards`, que aún exige leer `memories.md`.

## Bloqueado
- [ ] **Specs 009 (C12) y 010 (C1): comprobación manual en producción** · el código está fusionado y en `main`; solo faltan las pruebas con cuentas reales de Google: que una cuenta fuera de la lista de prueba entre sin la advertencia de «app no verificada» (009 C12) y que dos cuentas reales vean solo sus propios datos desde cualquier dispositivo (010 C1) · bloqueadas por la spec 007 (producción) y la 008 (verificación de la app en Google)
- [ ] Enlace simbólico de skills · Windows exige Modo desarrollador o administrador · que el humano lo active

## Hecho
- 2026-12-18 · Spec 026 (horario de gym por semana, por mes o fijo) fusionada en `develop` (PR #78), 14 de 14 criterios; falta promoverla a `main`
- 2026-12-10 · Spec 018 cerrada (PR #33, en `main`): sus criterios C1 y C2 (tarjetas por categoría) los reemplazó la spec 020 con chips de filtro; el resto pasa
- 2026-12-08 · Specs 016, 017, 020, 021 y 022 fusionadas en `develop` y promovidas a `main` (PR #31, #36, #40, #42, #44 y promoción #45); producción desplegada en Vercel
- 2026-11-24 · Spec 009 implementada en `feat/009-login-google-calendar-automatico` (pasos 1 a 8): login solo con Google con Calendar vinculado, sin modo local ni importador; pendiente de revisión y de producción para fusionar
- 2026-11-24 · PR #7 fusionado: harness de agentes adoptado en `main` y desplegado en Vercel (web en modo local; sin API en producción)
- 2026-11-23 · Fase 6: `features.json` poblado, `memories.md` y los planes archivados en `docs/references/historial/`, carpetas de spec, prioridades
- 2026-11-23 · Fases 0 a 5 de la adopción del harness (instalación, borrador técnico, producto, arquitectura, reglas, skills) y ADRs 0002 a 0006
- 2026-11-23 · PR #6 `integration/backend → main` fusionado; Root Directory de Vercel = `apps/web`; lint del harness E2E corregido
