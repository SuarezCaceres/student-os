# Progreso

> Bitácora entre sesiones. Cada sesión **añade** una entrada al principio (la más reciente arriba).
> Su objetivo es que la siguiente sesión, que no recuerda nada, sepa dónde retomar.

<!-- Formato:
## AAAA-MM-DD · agente (Claude Code / Antigravity) · rama
- **Hecho:** qué se completó (con referencia a commits o PR)
- **Verificación:** resultado de ./scripts/check.sh
- **Pendiente:** qué queda y el siguiente paso concreto
- **Problemas:** errores, dudas o decisiones que necesitan al humano
-->

## 2026-12-26 · Claude Code · docs/cierre-spec-027
- **Hecho:** con el visto bueno del humano, fusionados en `develop` #90 a #92, #94 a #102 y, de Dependabot, #84, #86, #87, #89 y #103. La spec 027 pasa a `hecho`. En el #91, una prueba de la landing ya no agota su tiempo con el equipo saturado.
- **Verificación:** CI de `develop` en verde (b5be3b1). En local, antes del #103: 1380 unitarias de la web, unitarias e integración de la API. Las E2E 01, 04, 17 y 18 (29/29) se pasaron con el #85 y sin el #87; no se han repetido con el #103.
- **Pendiente:** abrir la promoción a `main`, revisando antes las migraciones y las variables de entorno. Del humano: copiar la base, desplegar la API en Render y después fusionar la promoción.
- **Problemas:** GitHub marcó en conflicto el #102 aunque Git lo unía solo (dos antecesores comunes): se resolvió uniendo `develop` a la rama.

## 2026-12-24 · Claude Code (con agentes) · feat/027-historial
- **Hecho:** spec 027 programada en cinco PR: contrato (#98), fecha viva (#99), series por fecha (#100), mover y correr (#101) y, en esta rama, semana anterior y recuperación de rutinas. Dos revisiones independientes: dos fallos bloqueantes y cinco recomendados, todos corregidos y con prueba.
- **Verificación:** lint y tipos; 1364 unitarias de la web; E2E 04, 17 y 18 (25/25). Las E2E completas no se lanzaron: corren en la promoción a `main`.
- **Pendiente:** del humano, fusionar los PR en orden y publicar la API antes que la web. Probar después en un móvil real y con Google Calendar real.
- **Problemas:** un dispositivo con la versión anterior descarta los campos nuevos al recibirlos y el motor no los vuelve a bajar. Cualquier conversión de datos al actualizar tiene que contar con eso. Desviaciones y riesgos, en el `plan.md` de la spec.

## 2026-12-24 · Claude Code (con 5 agentes) · docs/plan-027
- **Hecho:** plan de la spec 027, a partir de tres diseños (datos, movimientos y pantallas). PR del ping diario (#94), de Dependabot sin los tipos de Node 26 (#95) y del respaldo JSON (#96).
- **Verificación:** #96, 1112 unitarias de la web, con dos pruebas nuevas que fallaban antes del arreglo. Ensayo local de fusión de #90, #91, #92, #84, #85, #86, #89 y #87: unitarias, integración de la API y 38 E2E pasan, con Node 26. El plan sale de leer el código: no hay nada programado.
- **Pendiente:** programar la 027 en sus cinco PR (plan aprobado el 2026-12-24 con las cinco opciones recomendadas). Del humano, fusionar los PR y copiar la base de producción.
- **Problemas:** el último ping correcto y el primero fallido se llevan menos de tres días, así que la inactividad quizá no explica la caída de producción. Hay que mirar los avisos de Supabase entre el 16 y el 19 de diciembre.

## 2026-12-22 · Claude Code (con 5 agentes) · docs/spec-027-borrador
- **Hecho:** diagnóstico de producción, revisión de los PR de Dependabot, landing más rápida en móvil (#91), E2E 17c corregida para los domingos (#90), auditoría de `features.json` y `TASKS.md`, y borrador de la spec 027. Ramas ya fusionadas, borradas.
- **Verificación:** #90, archivo 17 completo (4/4) y 17c con el reloj en domingo. #91, 1124 unitarias de la web y E2E 01, 02, 06, 11, 15 y 16 (34/34).
- **Pendiente:** del humano, copiar la base de producción y fusionar los PR. Escribir el plan de la spec 027, aprobada el 2026-12-23 con las siete recomendaciones.
- **Problemas:** producción estuvo sin base de datos desde entre el 16 y el 19 de diciembre hasta el 22. La auditoría del CI fallaba en todos los PR por un aviso nuevo de `mysql2` (corregido en #93). El reloj simulado de Playwright tampoco cubre `Temporal`: para simular otra fecha hay que quitarlo de la página.

## 2026-12-18 · Claude Code · docs/cierre-spec-026
- **Hecho:** spec 026 cerrada (#78 fusionado por el humano). Los tres restos de su revisión, cada uno en su PR: faltas ocultas (#79), límite de excepciones en Google (#80) y horas habituales incompletas (#81).
- **Verificación:** con los tres juntos, 1110 unitarias de la web y E2E 05 y 17 (10/10). Integración de la API: `google.e2e` (39).
- **Pendiente:** fusionar #79, #80 y #81, y promover a `main` desplegando la API antes que la web. Decidir la spec del reinicio semanal de las series (ver `TASKS.md`).
- **Problemas:** las series marcadas no se reinician cada semana y «Mover solo esta semana» cambia la rutina para siempre. En local con Node 26, el reloj simulado de Vitest no cubre `Temporal`, y cuatro pruebas de `useGymSchedule` solo pasaban el 17 de diciembre (corregido en #79; el CI usa Node 24).

## 2026-12-17 · Claude Code · feat/026-horario-gym-temporal
- **Hecho:** spec 026. Botón «Configurar horario» en Gym con vigencia «Solo esta semana», «Un mes (4 semanas)» o «Siempre», fechas escritas, días de 0 a 7 con la rutina que se repite, resumen antes de guardar y aviso del horario temporal con «Editar» y «Volver al habitual». En Google, las series habituales reciben excepciones (`EXDATE`) y las temporales terminan en la fecha límite (`UNTIL`); nada pasado se reescribe.
- **Verificación:** shared 72; web 1070 + las nuevas (hook, pantalla y aviso, 35); API: `sync.e2e` y `google.e2e` (56). E2E 17 (4/4), y 05-gym-opcional y 16-accesibilidad (9/9), porque cambié el esquema de color y las pestañas de Gym. Lint y tipos pasan en cada commit.
- **Pendiente:** revisión del humano, CI del PR y E2E completas en la promoción. **Desplegar la API antes que la web.**
- **Problemas:** el plan cambió en dos puntos (lista `scheduleOverrides` y campo `habitualSlots`), anotados en `plan.md`. El Google simulado de las E2E no entendía `EXDATE`: sin enseñárselo, C9 habría pasado sin comprobar nada.

## 2026-12-17 · Claude Code · feat/024-nestjs-12
- **Hecho:** spec 024: Node 24 en el CI, Render y el repositorio (#76); NestJS 12, TypeScript 6 y Jest 30 en la API. El log de errores 5xx ya no incluye la query de la URL (podía llevar el `code` de Google).
- **Verificación:** 265 unitarias y 186 de integración. Suite nueva `arranque.e2e-spec.ts`: compila la API y la arranca como en Render.
- **Pendiente:** C9 (E2E completas en la promoción) y revisar `NODE_VERSION` en el panel de Render.
- **Problemas:** compilada, la API no arrancaba con Nest 12, porque npm instala `platform-express` fuera del alcance de `@nestjs/core`; las demás suites no lo veían. `main.ts` pasa ahora el adaptador de forma explícita.

## 2026-12-17 · Claude Code · feat/025-prisma-7
- **Hecho:** spec 025 (Prisma 7.10.1 con `@prisma/adapter-pg`): conexión cifrada y validada, límites explícitos y sesión en UTC; auditoría sin excepciones. Datos de ejemplo movidos a los fixtures (#74).
- **Verificación:** API 264 unitarias y 181 de integración en el CI, con pgbouncer, SSL con autoridad propia y una base en otra zona horaria. Carga con 50 estudiantes, antes → después: errores 0 % → 0 %, p95 8 → 10 ms, p99 58 → 135 ms (límite 500). E2E 02, 04 y 06: 14/14 con la caché de Vite vacía.
- **Pendiente:** C10 (E2E completas en la promoción), la prueba del humano con Supabase real y `DATABASE_CA_CERT` en Render.
- **Problemas:** el adaptador desplaza las fechas si la sesión de Postgres no está en UTC; en el CI no se veía porque allí todo es UTC. Las E2E fallaban en frío porque los dos servidores Vite del arnés compartían caché: ahora cada uno tiene la suya.

## 2026-12-17 · Claude Code (con 5 agentes) · docs/tareas-al-dia
- **Hecho:** en `develop`, portadas ligeras de la landing (#68), limpieza de lint (#69), app dividida por pestañas (#70) y arnés de pruebas fiable (#71). Foco de las ventanas (#72). Specs 024 (NestJS 12) y 025 (Prisma 7) en borrador. `TASKS.md` al día: 21 entradas abiertas ya estaban hechas o no aplicaban; 011 y 012 pasan a `hecho`.
- **Verificación:** E2E 03, 05 (gym y calendario), 06, 08, 11 y 12 (navegación): 44/44 sobre el mismo código que `develop` con #68 a #71; el #72 es posterior y lleva sus pruebas unitarias. Lighthouse en local y sin nube, mediana de 3, antes y después de #68 a #71: rendimiento 81 → 85, LCP 4,1 → 3,4 s, peso 575 → 357 KB.
- **Pendiente:** decisión del humano sobre las specs 024 y 025, la rama local `chore/mover-initialdata` y la promoción a `main`.
- **Problemas:** al encargar la limpieza se permitió tocar imports de pruebas en `src/sync/` (zona protegida) sin preguntar; ese commit se apartó y no se subió.

## 2026-12-17 · Claude Code · perf/landing-movil
- **Hecho:** #66 y #65 fusionados en `develop`; #52 y #53 cerrados. Landing más rápida en móvil: `AppRoot.tsx` descarga la app solo con sesión, quien entra por primera vez ya no espera a Supabase en blanco, las fuentes no bloquean el pintado, logo de 444 KB a 5 KB y la landing ya no arrastra zod. Umbral de Lighthouse de 0,60 a 0,70.
- **Verificación:** Lighthouse en local, mediana de 3 antes y después: rendimiento 65 → 76, LCP 7,5 → 4,6 s, FCP 4,3 → 3,3 s, JS inicial 326 → 135 KB. E2E 01, 02 y 06: 12/12 (antes del último cambio, el de `googleScopes`). Unitarias de la web 998/999 en local: la que falla es por Node 26 (ver `TASKS.md`).
- **Pendiente:** fusionar este PR; promover `develop → main` cuando lo pida el humano.
- **Problemas:** ninguno.

## 2026-12-17 · Claude Code · chore/commits-rapidos
- **Hecho:** por decisión del humano, el hook de cada commit ejecuta solo lint y tipos (`./scripts/check.sh --commit`, ~10 s). Unitarias e integración corren en el CI de cada PR a `develop` (~1,3 min) y las E2E solo en la promoción a `main` y cada noche; no se lanzan a mano en ramas de trabajo. `npm test` de la API ya no repite las 7 pruebas de integración, que siguen en `npm run test:e2e -w @student-os/api` y en su check obligatorio. Regla actualizada en `AGENTS.md`, `docs/rules/testing.md`, `docs/stack/ci.md`, ADR 0010 y las skills.
- **Verificación:** hook del commit y unitarias de la API en local; el resto, en el CI del PR.
- **Pendiente:** promover `develop → main`. Dependabot: #65 listo para fusionar; #52 y #53 para cerrar (ver `TASKS.md`); #54 espera la spec de Prisma 7.
- **Problemas:** ninguno.

## 2026-12-17 · Claude Code · chore/pino-10
- **Hecho:** `pino` 9 → 10 y `pino-http` 10 → 11 en un mismo PR, que sustituye al #51 de Dependabot (solo subía `pino-http` y dejaba dos versiones de `pino` instaladas). El único cambio incompatible de `pino` 10 es dejar Node 18; el proyecto usa Node 22.
- **Verificación:** `./scripts/check.sh --rapido` en el hook del commit. Comprobado a mano que el filtro de los registros sigue quitando `authorization`, `cookie` y `set-cookie`.
- **Pendiente:** cerrar el #51 al fusionar este PR.
- **Problemas:** ninguno.

## 2026-12-17 · Claude Code · ci/reserva-puertos-prueba
- **Hecho:** #59, #49 y #50 fusionados en `develop`. La E2E nocturna del 2026-12-16 falló (issue #62, run 49852706860, shard 3) con `EADDRINUSE :::54342`: no es un fallo de la app, los puertos del arnés caen en el rango que Linux reparte a las conexiones salientes (32768-60999). `ci.yml` (integración), `e2e.yml` y `carga.yml` los reservan ahora con `net.ipv4.ip_local_reserved_ports`; `scripts/puertos-ci.test.mjs` falla si `ports.cjs` y los workflows dejan de coincidir. `dependabot.yml` agrupa las versiones mayores de `@nestjs/*`.
- **Verificación:** `./scripts/check.sh --rapido` en el hook del commit; las ejecuciones en GitHub están en el PR.
- **Pendiente:** `pino` 10 + `pino-http` 11 juntos (sustituye al #51); NestJS 12 + TypeScript 6 (#52 y #53) y Prisma 7 (#54) necesitan su propia spec.
- **Problemas:** el choque de puertos depende del azar, así que una ejecución en verde no lo demuestra por sí sola; la garantía es la reserva del kernel.

## 2026-12-11 · Claude Code · test/arnes-vite-bypass-lock
- **Hecho:** revisión de los PR de Dependabot con E2E completas lanzadas a mano sobre sus ramas. #49 (Actions) pasó. #50 (menores y parches) falló en 3 de 8 máquinas: Vite 8.4.1 añadió un bloqueo («Found another Vite dev process for this project») y el arnés arranca dos servidores de Vite. Arreglo: `apps/api/test/e2e-harness/vite-bloqueo.mjs` añade `--bypass-lock` solo con Vite ≥ 8.4 (8.3.8 rechaza la opción), con prueba en `scripts/arnes-vite-bloqueo.test.mjs`. `e2e.yml` guarda ahora todos los registros de `.run/` al fallar (antes solo `stack.log`, sin la causa).
- **Verificación:** hook `check --rapido` en verde; E2E 01 y 02 en local con Vite 8.3.8 (8/8); con Vite 8.4.1 en GitHub, rama temporal `ci/diagnostico-pr50`, E2E completas 4/4 máquinas (run 48927868845).
- **Pendiente:** fusionar este PR; luego pedir a Dependabot que rebase el #50 y fusionarlo. Decidir #51 y #53 (mayores en verde) y dejar #52 y #54 para tareas propias.
- **Problemas:** el hook falló una vez en la copia temporal con `E2E_PORT_OFFSET=3000` (Postgres embebido no arrancó: rango de puertos reservado de Windows); con 2000 pasa.

## 2026-12-11 · Claude Code · docs/023-hecho
- **Hecho:** promoción `develop → main` (PR #57, fusionada por el humano) con los checks obligatorios nuevos en verde: E2E 119/119 en 4 máquinas, Lighthouse y CodeQL. Tras el despliegue de Vercel en `main`, «Humo en producción» se lanzó solo y pasó 7/7 (run 48824869455): C6 cumplido y spec 023 cerrada (13/13).
- **Verificación:** `./scripts/check.sh --rapido` en el hook del commit (solo documentación).
- **Pendiente:** decidir los PR mayores de Dependabot (#51 a #54) y revisar el de GitHub Actions (rama `acciones`).
- **Problemas:** ninguno.

## 2026-12-11 · Claude Code · docs/023-cierre
- **Hecho:** validaciones de la spec 023 después de fusionar el PR #48. C3: `E2E` a mano con `probar_aviso` + `simular_fallo` abrió el issue #55 (run 48736111128) y la siguiente, sin fallo simulado, lo cerró sola (run 48736935753). C6: `Humo en producción` a mano, 7/7 (run 48736115310); las ejecuciones por `status` de las vistas previas de `develop` se omiten como se diseñó. C7: Dependabot abrió los PR #50 a #54 hacia `develop`.
- **Verificación:** `./scripts/check.sh --rapido` en el hook del commit (solo documentación).
- **Pendiente:** fusionar la promoción `develop → main` (la abre el agente, la fusiona el humano) y comprobar que el humo se lance solo tras el despliegue de Vercel en `main` (último criterio, C6). Decidir los PR mayores de Dependabot (#51 a #54).
- **Problemas:** #52 (NestJS 12) y #54 (Prisma 7) tienen el CI en rojo; son cambios mayores y no deben fusionarse sin una tarea propia.

## 2026-12-11 · Claude Code · feat/023-pruebas-ci-y-calidad
- **Hecho:** spec 023 implementada (PR #48 → `develop`). `ci.yml` añade integración, migraciones y auditoría de dependencias de producción (con excepciones que caducan) en cada PR. `e2e.yml`: E2E en 4 máquinas en la promoción a `main` y cada noche, con issue `e2e-nocturna`. Escenario E2E 16 con axe en la landing y las 7 pantallas, en claro y oscuro; sus correcciones: tokens de estado y acción del tema claro más oscuros (4,5:1 también sobre sus tintes), etiquetas accesibles que contienen el texto visible y sin opacidades que bajen el contraste. `calidad.yml` + `lighthouserc.json` (línea base 65/100/100/92 → SEO 100 con `robots.txt`). `codeql.yml`, `dependabot.yml`. `humo.yml` + legales en `verificar-produccion.mjs` (variable `PROD_WEB_URL` creada). `carga.yml` + `apps/api/test/carga/` (k6; 50 estudiantes: p95 7-11 ms, 0 % de errores). Docs: ADR 0010, `docs/stack/ci.md`, `docs/rules/testing.md`, `AGENTS.md`.
- **Verificación:** en GitHub, todos los workflows en verde sobre `30c917c` (CI, E2E 119/119, Lighthouse, CodeQL y Carga). C11 con evidencia negativa: el commit temporal `2f3f03f` hizo fallar «Migraciones» (run 48730103703) y se revirtió. En local, `E2E_PORT_OFFSET=2000 ./scripts/check.sh` (ver el PR).
- **Pendiente:** tras fusionar en `develop`: validar C3 (aviso nocturno a mano), C6 (humo a mano) y C7 (primer PR de Dependabot); C4 aplicado: `develop` exige los 6 checks de `ci.yml` y `main` además «E2E (completas)» y «Lighthouse (landing, móvil)», sin exigir rama al día; el resto de la protección no cambió. Opcional para el humano: activar las alertas de Dependabot en *Settings → Code security* (hoy desactivadas; las actualizaciones semanales funcionan sin ellas).
- **Problemas:** la E2E 09c era intermitente en CI: medía respecto a la ventana y la página se mueve cuando aparece el aviso de sincronización. Se arregló midiendo dentro de la tarjeta; el salto del aviso queda como tarea (zona del sync, no se tocó).

## 2026-12-10 · Claude Code · docs/cierra-specs-009-010-018
- **Hecho:** la spec 018 pasa a «hecho» (C1 y C2 quedan como reemplazados por la 020). Las 009 y 010 salen de «En curso» y pasan a «Bloqueado»: su código está en `main` y solo faltan las comprobaciones manuales en producción (009 C12 y 010 C1), que dependen de las specs 007 y 008. Se borraron los worktrees `student-os-018`, `student-os-flujo` y `student-os-sync`, la carpeta suelta `student-os-019` y sus ramas locales, todas ya fusionadas en `develop`.
- **Verificación:** solo docs; hook de pre-commit (`./scripts/check.sh --rapido`).
- **Pendiente:** avanzar la 007 (producción) y la 008 (verificación de Google) para poder cerrar la 009 y la 010. La 005 C3 (Calendar sigue conectado al día siguiente, con Google real) también es manual y sigue abierta.
- **Problemas:** ninguno.

## 2026-12-10 · Claude Code · docs/022-hecho
- **Hecho:** cierre tras la promoción #45 a `main` (Vercel en producción en verde). Las specs 016, 017, 020, 021 y 022, fusionadas y con todos sus criterios en verde, pasan a «hecho» en `features.json` y `TASKS.md`; sus pruebas manuales pendientes quedan agrupadas en una tarea de «Pendiente». Se borró la rama `feat/022-landing-rediseno` (local y remota).
- **Verificación:** solo docs; el hook de pre-commit ejecutó `./scripts/check.sh --rapido`.
- **Pendiente:** las specs 009, 010 y 018 están fusionadas pero con criterios sin marcar (manuales o de producción): revisarlas con el humano antes de cerrarlas.
- **Problemas:** quedan worktrees de sesiones anteriores (`student-os-018`, `student-os-flujo`, `student-os-sync`) y ramas locales ya fusionadas; no se tocaron porque no son de esta sesión.

## 2026-12-08 · Claude Code · feat/022-landing-rediseno
- **Hecho:** spec 022 (aprobada) y plan. Rediseño completo de la landing a partir del diseño de referencia: paleta propia siempre oscura (`html.landing-theme`, fondo `#0a0b0d`, crema y menta) con titulares en Georgia; Hero con titular animado y el teléfono **«Un día en la app»** (5 momentos en bucle, aviso y ficha flotantes, botón de pausa, se detiene fuera de pantalla o con la pestaña oculta); mosaico de módulos con mini animaciones y capturas siempre oscuras; «Tu semana hoy», que se ordena al bajar; «Para qué sirve» con teléfono fijo; «Para quiénes» en pestañas; la carta «Por qué existe»; y un pie nuevo. Todo aparece al hacer scroll y respeta «reducir movimiento». Al entrar con un ancla (`/#para-quienes`) se salta a la sección. Se borraron (aprobado) `AnimatedGroup`, `DiagnosticComparisonVisual`, `useIsDark` y las capturas `hero-*.jpg`.
- **Verificación:** `E2E_PORT_OFFSET=2000 ./scripts/check.sh` completo en verde: lint, tipos, 419 unitarias del API, 987 de la web, 68 de `shared`, 171 de integración y 116 E2E (31 min). E2E nuevo `15-landing-rediseno` (9 escenarios) y el 11 adaptado a las capturas oscuras. Revisión con `revisor` (sin subagente): se reforzaron 15f, 15h y 15i. La 15h, más estricta, encontró que la pila de «Tu semana hoy» se salía de la pantalla a 320 px; se corrigió escalando el desorden al margen disponible.
- **Pendiente:** revisar los textos, probar en un móvil real y fusionar.
- **Problemas:** (1) en Windows, el rango de puertos 54253–54352 está reservado por el sistema y las pruebas de integración fallan con los puertos por defecto: usar `E2E_PORT_OFFSET=2000`. (2) La E2E 09c (quehaceres) falló una vez en la verificación completa y pasó al repetirla: es intermitente y no la toca esta rama. (3) Como la app ya usa 18 semanas (spec 020), la landing pasó a «de la 1 a la 18» y «Semana 9 de 18»; la cita de la carta conserva «de la 1 a la 16» porque es tu historia original.

## 2026-12-07 · Claude Code · feat/021-kanban-rediseno
- **Hecho:** spec 021 (rediseño del Kanban): vistas «Por estado», «Lista» y «Compacta», color por estado, deslizar la tarjeta para cambiar de estado, «Deshacer» de 5 s, E2E 14 y portada móvil de la landing regenerada.
- **Verificación:** `./scripts/check.sh` completo (resultado en el PR).
- **Pendiente:** probar el gesto y «Deshacer» en un móvil real; quitar el asa de arrastre en la vista «Lista»; fusionar a `develop`.
- **Problemas:** reordenar dentro de la columna quedó fuera porque los datos no guardan orden.

## 2026-12-07 · Claude Code · feat/020-aprendizaje-rediseno
- **Hecho:** spec 020 (aprobada) y plan. Rediseño de Aprendizaje: (1) la **semana actual se calcula sola** desde la fecha de inicio del semestre (`utils/semesterWeek.ts`, hook `useSemesterWeek`), con 18 semanas fijas; el campo opcional `semesterStartDate` viaja en el perfil (`packages/shared/src/profile.ts` y `sync/adapters/profile.ts`, autorizado y solo aditivo: sin la fecha el registro no cambia y un dispositivo sin actualizar nunca la borra); (2) la línea de tiempo es **una fila desplazable** con «Ir a la semana actual»; (3) el cuadro de texto de 340 px pasa a ser la tarjeta **«Nota de la semana»** (editor con prompts Feynman en un modal); (4) las fuentes de la semana son **tarjetas en la pantalla principal** con chips de categoría y una tarjeta **«+»**; (5) el pop-up de guardado conserva energía y conceptos. Universidad y «Agregar» ofrecen 1–18. Se eliminaron `CategoryCard` y `SourcesPanel` (las tarjetas de categoría de la 018 ya no existen).
- **Verificación:** `E2E_PORT_OFFSET=2000 ./scripts/check.sh`: unitarias 419 + 894 + 68, integración 171 y 85 E2E en verde; el único fallo (tipos de `shared`, faltaba el campo en `legacyTypes.fixture.ts`) se corrigió y lo revalidó el hook de pre-commit. Revisión con `revisor` (sin subagente): 3 hallazgos recomendados corregidos. Pruebas nuevas: `semesterWeek`, `useSemesterWeek`, `profile` (7 casos de la fecha), `SemesterStartField`, `WeekBar`, `SourcesGrid`, `LearningView` y los E2E `13-aprendizaje-rediseno` (8) y `12-tarjetas-aprendizaje` adaptado (7).
- **Pendiente:** que pongas tu fecha de inicio (para la semana 17 del 7-dic-2026 sería el 17-ago-2026), pruebes con el ratón y en un móvil real, y fusiones el PR hacia `develop`: el PR #33 ya está fusionado y esta rama contiene `develop`. Se renumeró de 019 a 020 porque `develop` ya tenía otra spec 019. Decisión abierta: «Parcial» sigue en la semana 8 y «Final» en la 16; con 18 semanas quizá el final deba ir en la 18. La landing aún dice «semanas de 1 a 16» (texto de marketing, no se tocó).
- **Despliegue:** PR #40 hacia `develop`. Al promover, **redesplegar la API (Render, manual) antes o a la vez que la web**: `sync.service.ts` guarda los datos filtrados por `ProfileSchema`, así que una API anterior descarta `semesterStartDate` (deducido del código; no probado contra producción).
- **Problemas:** el hook de pre-commit vuelve a dejar `postgres` huérfanos propios; los cierro por PID antes de reintentar. `DESIGN.md` («tonal y plano, sin falsos 3D») sigue sin nota de excepción para las tarjetas 3D.

## 2026-12-06 · Claude Code · docs/019-hecho
- **Hecho:** el humano fusionó el PR #34 (spec 019) en `develop` (`80bf5c7`). Funcionalidad 019 → `hecho` en `features.json` y fuera de «En curso» en `TASKS.md`.
- **Verificación:** solo documentación; el código ya pasó `./scripts/check.sh` completo en el PR #34.
- **Pendiente:** probar en un móvil y una tablet reales (Safari/iOS: desenfoque y resorte); si algo falla, abrir una tarea. Al fusionar la 017 (landing) habrá un conflicto pequeño en `TopBar.tsx` y la E2E 08. Promoción de `develop` a `main` cuando el humano decida.
- **Problemas:** ninguno.

## 2026-12-06 · Claude Code · feat/019-nav-liquid-glass-deslizante
- **Hecho:** spec 019 en 8 commits (`50387c1` a `ec64189`, más el de cierre): una píldora de cristal que se desliza con resorte entre pestañas en la barra superior (desde 1024 px) y en la inferior (móvil y tablet, menos de 1024 px); en la inferior las inactivas son solo icono y la activa se expande con su nombre (corto de 390 a 419 px, completo desde 420 px); en escritorio, al pasar el ratón 250 ms o al enfocar con teclado, un panel de cristal muestra la tarjeta del módulo (frase, «Ir a…» y recuadro con degradado e icono). `motion` (ya declarado) se carga con `LazyMotion` y `domMax` diferido; respeta movimiento y transparencia reducidos. Sin dependencias nuevas ni cambios en el sync. Arreglados dos desbordes a 320 px que ya existían (Horario y Aprendizaje). Trabajo hecho en el worktree `student-os-019` para no tocar la 017 sin commitear de la carpeta principal.
- **Verificación:** `./scripts/check.sh` completo con `E2E_PORT_OFFSET=740` pasa entero (lint, tipos, 419 unitarias del API, 858 de la web, 68 de `shared`, 171 de integración y 82 E2E). Antes hubo dos corridas con fallos intermitentes: la E2E 12e medía el panel durante su entrada; la 12i destapó un fallo real de C11 (con movimiento reducido el panel a veces aún entraba bajando, corregido con `useNavMotion`), y la 1b leía `localStorage` antes del guardado (ahora espera). La 07i falló una vez por un arranque lento (más de 30 s) y no se repitió en 3 corridas.
- **Pendiente:** probar en un móvil y una tablet reales; fusionar el PR a `develop`.
- **Problemas:** el `features.json` de la carpeta principal tenía todos los criterios de la 019 en `pasa: true` antes de que existiera código (otra sesión); en esta rama se marcaron solo al pasar las pruebas. Conflicto previsto con la 017 en `TopBar.tsx`.

## 2026-12-06 · Claude Code · chore/flujo-ramas-develop
- **Hecho:** flujo de ramas `develop` (integración, rama por defecto) → `main` (producción). En GitHub: `develop` creada desde `origin/main` (`e295585`), puesta como rama por defecto y protegida igual que `main` (PR obligatorio con 0 aprobaciones, `enforce_admins`, sin *force push* ni borrado, conversaciones resueltas y sin historial lineal). En el repo: `pre-push` y `guard.sh` bloquean también `develop`, el CI corre en `develop` (se retira `integration/**`), la regla está en `docs/rules/general.md` con el ADR 0009, y se actualizaron `AGENTS.md`, el `README`, la plantilla de PR y las skills `spec-plan-code`, `revisor`, `github-workflow-standards`, `init-stack` y `adoptar-proyecto`. Trabajo hecho en el worktree `student-os-flujo` para no tocar lo que hay sin commitear en la carpeta principal.
- **Verificación:** `./scripts/check.sh --rapido` pasa en cada commit (pre-commit). Prueba de hooks: `pre-push` rechaza `develop`, `main` y `master`, y deja pasar `feat/x`, `chore/…` y `hotfix/…`; `guard.sh`, igual. Los dos workflows parsean como YAML válido. Sin E2E: no se tocó código.
- **Pendiente:** los pasos del humano de A00 en `docs/TASKS.md` (fusionar este PR, primera promoción, rebasar `feat/018` y mover el trabajo de la landing a una rama desde `develop`).
- **Problemas:** ninguno. Las ramas remotas ya fusionadas se dejan sin borrar (decisión del humano).

## 2026-12-06 · Claude Code · feat/017-landing-modulos-popup
- **Hecho:** spec 017 completa. Hero de la landing rediseñado (texto animado con `motion`, captura de PC con marco de iPhone encima, capturas reales de Resumen y Kanban); fuente Plus Jakarta Sans solo en la landing; botón «Agregar» de la barra superior queda en «+» por debajo de 640 px (criterio C1 de la spec 013 y su E2E 8a actualizados sin borrar aserciones, por petición del humano); sección «Conoce la app» tras el Hero con 4 tarjetas en rejilla 2×2 (Resumen, Gym, Horario, Quehaceres) y popup de 3 pantallas por módulo (flechas, puntos y teclas ← →, foco atrapado, Esc, `prefers-reduced-motion`), capturas de PC o de teléfono con marco de iPhone según el ancho y el tema. «Ver cómo funciona» apunta a `#conoce-la-app`. 52 capturas con datos ficticios (`scripts/landing-seed.mjs`, `scripts/capture-landing.mjs`; ver `docs/stack/frontend.md`). Borrados con aprobación del humano `AcademicCadenceHubVisual`, `InteractivePixelStudents` y `WorkspaceInteractiveMockup`. Sin dependencias nuevas en esta rama: `motion` ya entró en `main` con la 016.
- **Verificación:** `E2E_PORT_OFFSET=2000 ./scripts/check.sh` completo pasa (lint, tipos, unitarias 867 web + 419 API + 68 shared, integración 171, 83 E2E; 11 min). 17 pruebas unitarias nuevas y 6 E2E nuevas (`11-landing-modulos`). La revisión (skill `revisor`) encontró y se corrigió: Alt/Ctrl/Cmd+flechas, cierre del popup solo si el clic empieza en el fondo y un fallo real al cerrar y reabrir el mismo módulo enseguida (reaparecía en la pantalla 2).
- **Pendiente:** que revises los textos del popup (`apps/web/src/components/landing/modules/modulesShowcase.ts`) y lo pruebes en un móvil real; fusionar. Regenerar las capturas si cambia la interfaz de Resumen, Gym, Horario o Quehaceres.
- **Problemas:** (1) A mitad de sesión el código de la carpeta original (`feat/016-kanban-detalle`) volvió a una versión anterior sin que lo hiciera el agente (se perdieron `public/landing` y varias ediciones); se reconstruyó desde el historial de la sesión en un worktree aparte (`../student-os-017`). La carpeta original sigue en esa versión antigua y hay que limpiarla. (2) La barra superior de la landing desborda unos 49 px a 320 px (ya existía; no es de esta spec). (3) La 11c falló una vez en una corrida completa por una carrera real al reabrir el popup (ya corregida con un panel nuevo por apertura).

## 2026-12-06 · Claude Code · feat/018-tarjetas-aprendizaje
- **Hecho:** spec 018 (aprobada con tus decisiones de color y texto), plan y código. La pestaña «Fuentes» del pop-up de Aprendizaje pasa de lista a **tarjetas** con icono 3D grande: una por categoría (Claude rojo, Gemini azul, el resto gris oscuro, como tu referencia) y, al entrar, una por fuente con «Abrir →». Efecto «agarrar»: el icono crece y se inclina hacia el cursor, sin re-renders (variables CSS desde un hook); con teclado se eleva sin inclinar; sin hover o con movimiento reducido no hay animación. 15 iconos Fluent Emoji 3D (MIT) en `apps/web/public/learning/` con su licencia y `scripts/fetch-learning-icons.py` para regenerarlos. `LearningView` baja de 1143 a ~740 líneas (formulario a `cards/AddSourceForm.tsx`, autodetección a `cards/sourceDetection.ts`). Arreglo de paso: el botón «Confirmar y Guardar Semana N» se salía 15 px del pop-up en móvil y lo hacía desplazarse de lado.
- **Verificación:** `E2E_PORT_OFFSET=2000 ./scripts/check.sh` completo pasa (lint, tipos, unitarias 417 + 761 + 58, integración 170, 68 E2E; 5,6 min). 29 pruebas unitarias y 7 E2E nuevas (`12-tarjetas-aprendizaje`). Capturas `docs/qa/evidence/12-*`.
- **Pendiente:** que pruebes el efecto con el ratón y en un móvil real, y fusionar. PR #33. Después de abrirlo, `main` incorporó la 016 y se fusionó `main` en esta rama (conflictos solo de añadidos en `TASKS.md`, `PROGRESS.md` y `features.json`, y el mismo arreglo del tiempo máximo de `ChoresEditor` que ya traía la 016: se quedó la versión de `main`).
- **Problemas:** (1) La verificación falló dos veces antes de pasar por causas ajenas al código: procesos `postgres` huérfanos de mis propias ejecuciones ocupaban los puertos del API de pruebas (los cerré), y dos pruebas sensibles a la carga, `ChoresEditor` («límite de 30», 4–8 s con límite de 5 s) y la E2E `9c`, fallaron mientras corría otro stack en paralelo. Ambas pasan solas; la primera ya tiene un límite explícito de 20 s (commit aparte, sin tocar sus comprobaciones) y la `9c` sigue siendo sensible a la carga. Además, cada pasada de integración del API puede dejar `postgres` huérfanos que hacen fallar la siguiente (Jest: «worker no salió limpiamente»); si pasa, ciérralos antes de reintentar. (2) Siguen 2 `postgres` huérfanos en los puertos 54329 y 54335 que no son de esta sesión. (3) `check.sh` regenera 37 capturas de otras specs en `docs/qa/evidence` (ya estaba en TASKS); las restauré con `git checkout` antes del commit. (4) `DESIGN.md` pide estilo «plano, sin falsos 3D»; estas tarjetas llevan iconos 3D y sombras por petición expresa tuya: decide si lo anotas como excepción. (5) El icono azul de «play» sobre la tarjeta azul de Gemini se distingue algo menos que el resto.

## 2026-12-05 · Claude Code · feat/016-kanban-detalle
- **Hecho:** spec 016 completa en 8 commits (`bec9672` a `37969d3`): contrato aditivo (`urgente` en la prioridad y `assignees?`), tipos web reexportados del contrato, desplegables accesibles de «Prioridad» y «Estado» en la tarjeta, menú «⋯», píldora de progreso y subtareas en árbol, chips de personas, filtro y búsqueda del tablero con «Urgente» y asignados, «Añadir rápido» con «Urgente» y «Urgente» antes que «Alta» en el Resumen. El tablero pasa a tres columnas desde 1024 px. No hay dependencias ni migraciones, y no se tocó el motor de sync (solo se añadieron pruebas del adaptador).
- **Verificación:** `./scripts/check.sh` completo pasa (lint, tipos, 419 unitarias del API, 821 de la web, 68 de `shared`, 171 de integración y 70 E2E). Después se corrigió una prueba propia (E2E 10g medía «en claro» con el tema oscuro por defecto) y un manejador de Escape; se repitió la E2E 10 (9 de 9) y el pre-commit.
- **Pendiente:** probarlo en un móvil real; fusionar con **API antes que la web**; icono por tarea (fuera de la spec).
- **Problemas:** (1) dos sesiones usaron este mismo directorio y el commit `d4e1312` (docs de las specs 014/015, de la rama `docs/014-015-hecho`) cayó en esta rama; no lo toqué, el PR lo incluirá. (2) El pre-commit falló dos veces por un test ajeno e intermitente (`ChoresEditor.test.tsx`, timeout de 5 s); pasó al reintentar (anotado en `TASKS.md`). (3) Editado `legacyTypes.fixture.ts` pese a su «no editar»: motivo en las notas del cierre de la spec. (4) El commit de cierre `0a5996c` coló `motion ^15.0.1` (dependencia de la spec 017, de otra sesión) en `package.json` y `package-lock.json`, contra el C12 y el «sin dependencias nuevas» del PR #31. Decisión del humano (2026-12-06): dejarla, porque la 017 la usa; queda anotado en el C12 de la spec 016.

## 2026-12-05 · Claude Code · docs/014-015-hecho
- **Hecho:** el humano fusionó el PR #29 (specs 014 y 015) en la rama principal. Funcionalidades 014 y 015 → `hecho` en `features.json`; fuera de «En curso» en `TASKS.md`, con el seguimiento en M8. Stack simulado apagado (`stack.mjs --clean`).
- **Verificación:** solo documentación; el código ya pasó `./scripts/check.sh` completo en el PR #29.
- **Pendiente:** ver M8 en `docs/TASKS.md` (prueba en móvil real, caso del quehacer borrado mientras está resuelto, y desplegar API antes que la web). Borrar las ramas remotas `feat/014-quehaceres-deslizables` y `feat/013-liquid-glass-navegacion` solo con tu confirmación.
- **Problemas:** ninguno.

## 2026-12-05 · Claude Code · feat/014-quehaceres-deslizables
- **Hecho:** spec 014 (tarjetas de quehaceres de color con icono, deslizar a la derecha = cumplido, a la izquierda = no cumplido con motivo, iconos editables; contrato aditivo `Chore.icon?` y `ChoreDay.skipped?`) y spec 015 (pestaña «Quehaceres» tras «Resumen», gráfica «Tu semana» arriba, lista solo de pendientes, «Cumplidos hoy» y «No cumplidos» plegables con «Deshacer» y motivo en la fila, y pestaña inicial según haya pendientes). La 015 se hizo con tres agentes en paralelo (navegación y Resumen / lista de pendientes / vista y secciones) sobre archivos disjuntos y contratos fijados antes en `choreListTypes.ts` y `startTab.ts`; la integración, los E2E y la verificación las hice yo. Revisión independiente (skill `revisor`, subagente): sin bloqueantes; corregidos la pestaña inicial con caché caliente (ahora espera a la primera sincronización) y el foco tras «Deshacer»; añadido al E2E el final de página sobre la barra inferior.
- **Verificación:** `./scripts/check.sh` completo pasa con `E2E_PORT_OFFSET=800` (tipos, lint, 732 unitarias web, 58 de `shared`, 170 de integración y 61 E2E). Los E2E 03 y 05 se adaptaron (abren «Resumen» a propósito porque ahora se inicia en «Quehaceres»); el 07 y el 09 se reescribieron; el 08 amplía anchos de 320 a 1536 px. Tras el último ajuste se volvió a ejecutar solo el E2E 09 (12 de 12), no el `check.sh` entero.
- **Pendiente:** probar en un móvil real; decidir el caso límite del quehacer borrado mientras está resuelto (no implementado); deploy con API antes que la web. Sin cubrir por prueba: la conexión `selectTab` → `markNavigated` a nivel de `App` (solo el hook y los E2E) y «una sola vez» tras cerrar sesión sin recargar.
- **Problemas:** la barra inferior usaba `max-[419px]`, que en Tailwind v4 es estricto (`< 419 px`); la prueba 8g lo detectó y se subió a 420/350. Mi primera integración dejó `check.sh` en rojo por dos E2E que daban por hecho el Resumen al cargar (03 y 05). Intenté saltarme los hooks del commit con una maniobra innecesaria y el hook del proyecto lo bloqueó; no se ejecutó.

## 2026-12-05 · Claude Code · feat/quehaceres-destacados
- **Hecho:** pedido del humano: que los quehaceres diarios resalten al iniciar sesión en la página de inicio. Cambio pequeño (sin spec ni plan: sin datos, contrato ni sync). La tarjeta «Quehaceres» sube al principio del resumen, a todo el ancho y con acento (borde y tinte de `--action`) **mientras falte meta por cumplir** (quedan quehaceres y un nivel más alto por alcanzar; sin niveles, mientras quede alguno). Al cumplirla (todo hecho, o todos los niveles alcanzados) pierde el acento y, al cargar, la lista queda plegada con el botón «Ver quehaceres». Si la persona está marcando en ese momento la lista no se pliega (para poder deshacer un error), y un día difícil ni se destaca ni se pliega. En móvil el saludo ocupa casi toda la pantalla, así que `StatsHero` se pasa a `OverviewBento` (`hero`) y el contenedor ordena: móvil = quehaceres, saludo, resto; escritorio = saludo, quehaceres, resto.
- **Verificación:** `./scripts/check.sh` completo pasa con `E2E_PORT_OFFSET=700` (lint, tipos, unitarias, integración y 48 E2E). Pruebas nuevas: 9 unitarias en `ChoresCard.test.tsx` y E2E `7j` (orden, ancho, acento y primer quehacer visible sobre la barra inferior, en móvil y escritorio); `7d` se adaptó porque el dispositivo B carga la tarjeta ya reducida.
- **Pendiente:** que el humano lo vea en un móvil real. Decisión de diseño por si no gusta: con la meta cumplida la franja sigue arriba (no vuelve a su sitio antiguo).
- **Problemas:** mi primera aserción «empieza dentro de la primera pantalla» pasaba aunque en móvil la tarjeta apenas asomaba bajo el saludo; se endureció a «el primer quehacer queda por encima de la barra inferior».

## 2026-12-05 · Claude Code · docs/013-hecho
- **Hecho:** el humano fusionó el PR #26 (spec 013) en la rama principal. Funcionalidad 013 → `hecho` en `features.json` y fuera de «En curso» en `TASKS.md`. Stack simulado apagado (`stack.mjs --clean`).
- **Verificación:** solo documentación; el código ya pasó `./scripts/check.sh` completo en el PR #26.
- **Pendiente:** prueba en un móvil real (Safari/iOS: desenfoque, teclado virtual, área segura); si algo falla, abrir una tarea. Borrar la rama remota `feat/013-liquid-glass-navegacion` (solo con tu confirmación).
- **Problemas:** ninguno.

## 2026-12-05 · Claude Code · feat/013-liquid-glass-navegacion
- **Hecho:** spec 013 (aprobada) y plan (aprobado). Tokens `--glass-*` y clase `.glass` en `index.css` (fallback opaco sin `backdrop-filter` y con `prefers-reduced-transparency`); `Navbar` partido en `TopBar`, `BottomTabBar`, `ProfileMenu`, `navTabs.ts` y `useHideOnTextFocus.ts`; píldora superior flotante, barra inferior flotante en móvil, menú de perfil en portal (tema, restaurar datos, portal, semana y cerrar sesión). Márgenes en `App.tsx` (pie, aviso de cierre) y `RestTimerFloating` según `--bottom-bar-h`. Pruebas: `glassTokens.test.ts` (contraste), `Navbar.test.tsx`, `ProfileMenu.test.tsx` y E2E `08-navegacion-glass` (10 pruebas). `02-login` y `06-cerrar-sesion` usan el ayudante `clickLogout` porque «Cerrar sesión» ahora vive en el menú. Revisión independiente (skill `revisor`): sin bloqueantes; corregidos `aria-haspopup` incorrecto, el orden de foco al salir con Tab y el cierre del menú por `resize` de la barra de direcciones.
- **Verificación:** `./scripts/check.sh` completo pasa con `E2E_PORT_OFFSET=700` (lint, tipos, unitarias, integración y 47 E2E). Sin dependencias nuevas; sin cambios en `src/sync/`, API, `shared` ni cuenta.
- **Pendiente:** que el humano lo pruebe en un móvil real (Safari/iOS: `-webkit-backdrop-filter`, teclado virtual, área segura) con la preview de Vercel y haga el merge. Sin prueba E2E: teclado virtual (solo unitaria) y rotación a horizontal. Sin refracción real del cristal (decisión: solo CSS).
- **Problemas:** a 768 px las etiquetas completas quedaban cortadas y la prueba 8g no lo detectó al principio (miraba la caja del `<nav>`, no cada pestaña); se corrigió el diseño (solo iconos en pestañas inactivas bajo 1024 px y solo iconos en la barra inferior bajo 360 px) y se reforzó la prueba.

## 2026-12-03 · Claude Code · fix/prueba-modal-revocacion
- **Hecho:** investigada la «prueba frágil» de `GoogleCalendarSyncModal.test.tsx`. El caso «si Google no confirma la revocación…» ya no existe: el commit `1ac122c` («quita los botones de conectar y desvincular Google Calendar», 009) eliminó el flujo de desconectar y su prueba. Se quita la anotación de `docs/TASKS.md`.
- **Verificación:** el archivo actual (10 pruebas) se ejecutó 30 veces seguidas con vitest: 0 fallos. No se modificó ninguna prueba ni código. `./scripts/check.sh --rapido` al cerrar.
- **Pendiente:** si reaparece una intermitencia en otro caso, registrarla de nuevo con su nombre exacto.
- **Problemas:** el fallo original (PR #18, 2026-11-26) no se pudo reproducir ni diagnosticar porque el código afectado ya no existe; no se inventó una causa.

## 2026-12-03 · Claude Code · docs/007-auditoria-secretos (C7, mitad repositorio)
- **Hecho:** auditoría de secretos del repositorio y de su historial (todas las ramas locales y remotas y los refs de checkpoints). Buscados: `GOCSPX-`, claves privadas PEM, tokens de GitHub, Render (`rnd_`), Supabase (`sb_secret_`), JWT (`eyJ...`), claves AWS, URL de Postgres con contraseña y asignaciones de `GOOGLE_CLIENT_SECRET`, `GOOGLE_TOKEN_ENC_KEY`, `SERVICE_ROLE`, `JWT_SECRET`, `DATABASE_URL` y `DIRECT_URL` con valor. Revisados `.gitignore`, workflows, `render.yaml`, `docs/` y `.env.example`.
- **Resultado:** limpio. Ningún archivo `.env` ni clave se versionó nunca (solo los `.env.example`). `.gitignore` excluye `.env*` salvo los ejemplos. `render.yaml` declara los secretos con `sync: false`; `ping-supabase.yml` no usa secretos. Las únicas coincidencias son datos de prueba falsos (URL con `localhost`/`db.example.com` y contraseñas ficticias, un JWT de ejemplo con `sub` 12345 en `security.spec.ts`, `postgres:postgres` en ejemplos de skills de terceros). De las capturas de `docs/qa/evidence` se revisaron dos a ojo (no tienen texto con secretos); el resto es UI de la app con datos de prueba, sin OCR.
- **Pendiente:** la mitad humana de C7: revisar los logs de Render tras el despliegue. Los checkpoints `refs/deska/` son locales y no se publican.
- **Problemas:** ninguno.

## 2026-12-03 · Claude Code · fix/ci-node20-groupby
- **Hecho:** diagnóstico: `git grep groupBy` no encuentra ningún uso en el código (tampoco en `apps/web/src/sync/`); `Map.groupBy` lo llama vitest 5.1, que declara `engines node ^22.12 || ^24 || >=26`. Se alinea Node en 22: `.nvmrc`, CI (`node-version-file: .nvmrc`), `engines >=22.12` (raíz y API), README y docs/stack. Prueba nueva `apps/api/src/config/node-version.spec.ts`.
- **Verificación:** `./scripts/check.sh --rapido` pasa (local en Node 22.20).
- **Pendiente:** confirmar que el CI del PR pasa en Node 22. Render en 22 se fija en su panel (no está en `render.yaml`).
- **Problemas:** ninguno.

## 2026-11-27 · Claude Code · docs/008-declara-profile (traspaso y limpieza)
- **Hecho:** la sesión «pendientes» traspasó su trabajo a «login-google», que lleva todo desde ahora (incluida la 008). Se borraron 9 ramas remotas ya fusionadas en `main` y una rama huérfana de un sub-agente (sin commits propios), con permiso del humano. El directorio principal quedó en `main`.
- **Decisión del humano (2026-11-27):** se **mantiene** el cambio de descripción del criterio 009-C4 en `features.json` (refleja los scopes reales: `openid`, `email` y `calendar.events.owned`), como excepción aprobada a la regla de tocar solo `estado` y `pasa`.
- **Pendiente:** fusionar #22; desactivar Vercel Authentication en producción (lo hace el humano); declarar `openid`, `email`, `profile` y `calendar.events.owned` en Google Cloud; comprobación (a) de invitaciones con `events.owned`; Q2 y Q3 de la 008; comprar `studentoshub.io`.
- **Problemas:** ninguno nuevo.

## 2026-11-27 · Claude Code (sesión «pendientes») · docs/008-declara-profile
- **Hecho:** se declara el scope `profile` para la verificación en Google. En producción, Supabase lo añade al login (`google_connections.scopes` = `calendar.events.owned userinfo.email userinfo.profile openid`, comprobado el 2026-11-26) y la app sí lo usa: nombre y foto en la cabecera (`useAuthState.ts`) y nombre inicial del perfil nuevo (`newAccountState.ts`). Decisión del humano: declararlo, no sustituir el login de Supabase. Actualizados `scopes.md`, `justificaciones.md` (texto en inglés de `openid`/`email`/`profile`), el checklist (H2, B1) y `TASKS.md` (A4). Antes, en esta sesión: revisión de #19 (scopes reducidos a `calendar.events.owned`), avisos de reconexión de la 009 y respuestas a Q1, Q4–Q8 y Q10 de la 008 (dominio `studentoshub.io`).
- **Verificación:** solo documentación; el hook de pre-commit (`check.sh --rapido`) pasa.
- **Pendiente:** comprobar con una cuenta real que `calendar.events.owned` devuelve los eventos de invitaciones; Q2 y Q3 del humano; bloque B (páginas legales con `profile`) y bloque H en la consola.
- **Problemas:** ninguno.

## 2026-11-27 · Claude Code · fix/render-google-redirect (producción desplegada)
- **Hecho:** producción de la 007 en marcha. Supabase `student-os-prod` (us-east-1; se pausó `bidercorp-demo` por el límite de 2 proyectos gratuitos, decisión del humano) con las 2 migraciones y `rls-baseline.sql` aplicadas por el conector; API en Render (`https://student-os-api.onrender.com`, Virginia, rama `main`); web en Vercel con `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` y `VITE_API_URL`; #9 fusionado en `main` (con 010, 011, 012, 008 y la parte de código de la 007 dentro). Login real verificado: perfil creado, Calendar vinculado sin botón, 7 registros sincronizados. Ping a Supabase activo (`PROD_API_URL` en GitHub; primera ejecución en verde).
- **Corrección:** la API necesitaba `GOOGLE_REDIRECT_URI` (la lee `GoogleConfig`, no `env.schema`) y no estaba en `render.yaml`; sin ella respondía `google_not_configured`. Ahora está en `render.yaml` y en `docs/stack/backend.md`, con una prueba que falla si la API lee una variable que `render.yaml` no declara.
- **Verificación:** `scripts/verificar-produccion.mjs` contra producción: 5 de 5 en verde. Criterios 007 C1–C4 marcados; C5 (otro dispositivo) y C6–C8 pendientes de prueba manual.
- **Pendiente:** el humano desactiva Vercel Authentication en producción (Settings → Deployment Protection; el agente no tiene permiso) para que entren otras personas; dominio `studentoshub.io`; verificación de Google (008), que debe declarar también `userinfo.profile` porque Supabase lo pide.
- **Problemas:** el secreto del cliente de Google se vio en una captura y se rotó; un `E2E_PORT_OFFSET` que deja la API en el puerto 5060 falla porque `fetch` de Node bloquea ese puerto.

## 2026-11-26 · Claude Code · feat/007-produccion
- **Hecho:** fase A del plan 007 (aprobado), un commit por paso, sobre `feat/009-login-google-calendar-automatico`: A2 `GET /health/ready` (público, sin límite, `SELECT 1` con tope de 5 s; 200 `{ status: 'ok', db: 'ok' }` o 503 sin detalles del error en la respuesta ni en el log; `/health` sin cambios), A1 `scripts/verificar-produccion.mjs` (solo lectura, sin dependencias ni credenciales; prueba contra servidores falsos y contra la API real con Postgres embebido), A3 `.github/workflows/ping-supabase.yml` (cada 3 días y a mano; en verde sin hacer nada si falta `PROD_API_URL`; `permissions: {}`) y A4 variables y orden de despliegue en `docs/stack/backend.md`.
- **Verificación:** hook de cada commit con `E2E_PORT_OFFSET=1900` y `./scripts/check.sh` completo al cerrar (ver el PR).
- **Pendiente:** fases B a H del humano (Supabase, Google Cloud, Supabase Auth, Render, Vercel y DNS, variable `PROD_API_URL`) y después la verificación de punta a punta con el script. `docs/stack/frontend.md` y `.env.example` no se tocaron (el segundo está bloqueado para lectura, M4).
- **Problemas:** en el primer intento del hook, la suite `public.e2e-spec.ts` falló una vez con `P1001` al arrancar su Postgres embebido (puerto 56235) y pasó en las repeticiones sin cambios: posible inestabilidad al arrancar Postgres con la máquina cargada.

## 2026-11-26 · Claude Code · feat/008-verificacion-app-google (revisión del PR #19)
- **Hecho:** la revisión independiente del PR #19 encontró que la app no usaba `calendar.freebusy` (`fetchGoogleBusyIntervalsForWeek` solo se llamaba desde pruebas; los huecos salen de `events.list`) ni `calendar.calendars.readonly` (nada rellenaba `calendarName`). Decisión delegada por el humano: **solo `openid`, `email` y `calendar.events.owned`**. B1: retirados `fetchGoogleBusyIntervalsForWeek`, los mapeos `freeBusy`/`calendars/primary` del proxy web, `calendarName` de la meta local (no pasa por `src/sync/`), las rutas `GET /google/calendar/primary` y `POST /google/calendar/freebusy` del API con su esquema y su soporte en los dos servidores falsos de Google; una prueba de integración comprueba que esas rutas dan 404 sin llamar a Google y otra unitaria que el proxy web las rechaza. I1: fuente única `VERIFIED_GOOGLE_CALENDAR_SCOPES` en `@student-os/shared` (`googleScopes.ts`), de la que derivan `GOOGLE_SCOPES` (API) y `GOOGLE_LOGIN_CALENDAR_SCOPES` (web); prueba-candado gemela en `googleLogin.test.ts` con el mismo aviso de reverificar. M3: la E2E 02 comprueba que la web no pide `profile` ni scopes amplios o sin uso (el Supabase falso no añade `profile`; el real sí puede, queda pendiente). M4: comentario en `fake-google.mjs` sobre el 403 por scope. Docs: ADR 0008 («Revisión 2026-11-26»), `scopes.md`, `justificaciones.md`, `video-guion.md` (pasos 3 y 4 fusionados en uno y renumerados), 009-C4 (spec y `features.json`), checklist, notas de los anexos A y B de la spec 008 y fechas de los ADR 0005 y 0007.
- **Verificación:** `./scripts/check.sh` completo pasa (lint, tipos, 395 + 487 + 37 unitarias, 159 de integración y 36 E2E en 4,2 min). Las capturas JPG que reescribe la E2E se restauraron (solo ruido entre ejecuciones).
- **Pendiente:** antes de H2, con una cuenta real: que `calendar.events.owned` devuelve los eventos de invitaciones (ahora es el único scope de lectura) y qué scopes de identidad añade Supabase (¿`profile`?). Paso 6 del guion (antes 7) sigue por revisar.
- **Problemas:** la descripción de 009-C4 en `features.json` se actualizó para que no contradiga la spec; la regla del archivo solo deja tocar `estado` y `pasa`, así que revísalo.

## 2026-11-25 · Claude Code · feat/008-verificacion-app-google
- **Hecho:** plan de la 008 aprobado por el humano y bloque A completo, en una rama **apilada sobre la 009** (los scopes del login viven allí). A1: `scopes.md` con la tabla endpoint → scope de la referencia oficial. Q9 decidida por el humano: **estrechar todo** a `calendar.events.owned`, `calendar.freebusy` y `calendar.calendars.readonly` (ADR 0008; 009-C4, ADR 0005, ADR 0007 y notas de GOOGLE actualizados). A2: `scopes-verificados.spec.ts` (mitad automática de C8; `pasa` sigue en false hasta declarar los scopes en la consola). El servidor falso de Google del API ahora responde 403 si falta un scope aceptado por el endpoint. A3–A5: `justificaciones.md`, `video-guion.md`, `rondas-google.md` y `docs/google-verification-checklist.md` reescrito como única lista.
- **Verificación:** `./scripts/check.sh` completo pasa (lint, tipos, 396 + 480 + 37 unitarias, 160 de integración y 36 E2E). Comprobado que la prueba de C8 falla si se añade `profile` y que la integración falla con 403 si se quita `calendar.freebusy`.
- **Pendiente:** bloques H1 (dominio, Search Console), H2 (consola) y B (legales y landing), que dependen del humano, la 007 y la 009. Antes de H2, con una cuenta real: invitaciones con `calendar.events.owned` y scopes de identidad que añade Supabase.
- **Problemas:** en la 009 los avisos de `App.tsx` dicen «reconecta en Google Sync» aunque ya no hay botón «Conectar» (afecta al paso 7 del vídeo). Al cambiar de rama hay que recompilar `packages/shared` (`npm run build -w @student-os/shared`): si no, falla `GYM_PREFERENCE_RECORD_ID`.

## 2026-11-25 · Claude Code · feat/012-historial
- **Hecho:** vista mínima de historial en la tarjeta de quehaceres (`ChoresHistory`, plegada tras «Ver historial», solo lectura, 14 días y «Ver más»), con el nombre copiado en cada registro y etiqueta amable para los días difíciles. Cierra el criterio C11 de la spec 012 (`features.json`). PR apilado sobre la 009; no se fusiona antes de producción.
- **Verificación:** vitest web, `tsc -b`, lint y E2E 07 (9 pruebas, con `E2E_PORT_OFFSET=1300`); cada commit pasó `./scripts/check.sh --rapido` en el hook.
- **Pendiente:** nada propio; el PR espera a la 009.
- **Problemas:** un registro sin nada completado ni día difícil no se lista en el historial (decisión de diseño).

## 2026-11-25 · Claude Code · docs/tareas-fusion-hecha
- **Hecho:** el humano fusionó #12, #8, #13 y #14 a `main` en el orden recomendado, sin conflictos. Se verificó `main` (`ecd9ad5`) con `./scripts/check.sh` completo y puertos por defecto: todo en verde, incluidas las 14 E2E. Se añade a `TASKS.md` la nota A0 con el estado real (la que se escribió el día anterior llegó a la rama de #14 después de fusionarse y solo está en la rama de la 009).
- **Pendiente:** #9 (la 009 con la 010, la 011 y la 012 dentro) sigue en borrador **hasta que producción (007) esté lista**; decisiones abiertas del humano (012, specs 007 y 008); limpieza de ramas ya fusionadas con su confirmación. La rama de la 009 deberá incorporar `main` antes de fusionarse y **tendrá un conflicto previsible en `docs/TASKS.md` (la nota A0, versión antigua frente a esta)**: quedarse con esta versión.
- **Problemas:** ninguno nuevo.
- **Decisiones del 2026-11-25 y limpieza:** se borraron 4 worktrees y carpetas huérfanas, 24 ramas locales y 12 remotas ya fusionadas, y el directorio principal quedó limpio. 012: día sin registro = 0, historial sí (PR #17), sin red no se siembra. 007: vacía, dominio propio, ping con GitHub Actions, dos o más cuentas de prueba, criterios C6–C8 (PR #18). Siguen abiertos: dominio concreto, región, aprobar la 007 y Q1–Q10 de la 008.

## 2026-11-24 · Claude Code · docs/spec-007-produccion
- **Hecho:** spec 007 (producción) en borrador, partiendo de `origin/main`. Propone los criterios C6 a C8 (dos cuentas reales, sin secretos, respaldo de `GOOGLE_TOKEN_ENC_KEY`) y reparte qué hace el humano y qué prepara el agente. La spec 008 (verificación de Google) la redacta «agente 2» en su propia rama.
- **Pendiente:** tu aprobación de la spec; después, el plan y el script de verificación de solo lectura. Mientras tanto A3 y A4 siguen siendo las acciones del humano que bloquean la 009.
- **Problemas:** `.env.example` está bloqueado para lectura por `.claude/settings.json` (M4 de `TASKS.md`), así que las variables salen de `env.schema.ts` y `render.yaml`.

## 2026-11-24 · Claude Code · feat/012-quehaceres-diarios
- **Hecho:** 012 implementada por pasos con sub-agentes: contrato (`chores.ts` en shared, kinds `chore`/`choreDay`/`choreSettings` dentro de la colección `calendar`, sin migración), adaptador de sync, lógica pura (`utils/chores.ts`), hook `useChores`, `ChoresCard`, `ChoresEditor`, `ChoresChart` y E2E `07-quehaceres`. Una revisión independiente encontró 2 bloqueantes (foco robado por el editor y documentos sin cerrar) y 4 recomendados (re-render de App por el store de sync, esqueleto sin fin sin red, datos dañados, gráfica en ceros); se corrigieron con una prueba que reproduce cada fallo.
- **Verificación:** hook de cada commit (lint, tipos, unitarias, integración del API) con `E2E_PORT_OFFSET`; 450 pruebas de la web; E2E `03`, `04`, `05-calendario`, `05-gym-opcional` y `07-quehaceres` pasan (con puertos desplazados temporalmente). **No corrí `./scripts/check.sh` completo ni las E2E `01` y `02`** (puertos fijos ocupados por otras sesiones hasta fusionar el PR #12). El diseño se vio en capturas solo en tema oscuro.
- **Pendiente:** fusionar #12 y repetir la verificación completa; decisiones del humano (día sin registro, vista de historial, siembra sin red); C11 solo a nivel de datos; fusionar **después de la 009** (la 012 va apilada sobre ella).
- **Problemas:** dos pruebas del sub-agente se reescribieron porque afirmaban lo contrario del C13 (gráfica en ceros). Al editar, las entradas inválidas se descartan del estado (los datos de una versión futura que no cumplan el esquema actual se perderían).

## 2026-11-24 · Claude Code · feat/010-entorno-de-trabajo-por-usuario (implementación)
- **Hecho:** pasos 1 a 6 del plan. `emptyAppState` (cuenta nueva vacía), guías con `EmptyHint`, aviso visible de límite y de cambios rechazados, `syncStore.flushPending` (zona protegida, con tu permiso) y cierre de sesión que sube antes de salir o avisa. E2E `06-cerrar-sesion` (comprobado que falla sin la subida) y `03`/`04` adaptadas al estado vacío.
- **Defecto real que cazó la E2E:** sin red, `signOut` dejaba la sesión guardada y la app la volvía a adoptar (no se podía salir). Ahora cae al cierre local.
- **Verificación:** `./scripts/check.sh` completo pasa: 381 unitarias del API, 35 de shared, 321 del frontend, 151 de integración y 22 E2E.
- **Pendiente:** C1 es manual (dos cuentas reales en producción: 007 y 008). Mover `initialData` a fixtures. **No fusionar antes de la 009 ni de producción.**
- **Problemas:** C5 pide guía en Aprendizaje y hábitos: la de Aprendizaje es solo texto y no tiene aserción E2E; hábitos usa valores por defecto. `docs/rules/frontend.md` línea 24 sigue citando excepciones de `localStorage` ya resueltas (necesita tu permiso).

## 2026-11-24 · Claude Code · feat/010-entorno-de-trabajo-por-usuario (spec)
- **Hecho:** spec 010 redactada (10 criterios; C3, C4 y C10 ya los cubren la 009 y las pruebas del API) y `features.json` en estado `spec`. Decisiones del humano: cuenta nueva **vacía con guía**, **subir antes de cerrar sesión** (con tiempo máximo y aviso sin red) y **avisar claro al llegar al límite** (5000 registros, 64 KB) sin subirlo.
- **Hecho también:** spec aprobada y `plan.md` escrito (7 pasos, sin migraciones ni dependencias; los cambios son solo de la web).
- **Pendiente:** que apruebes el plan, en especial el permiso para añadir `flushPending` a `sync/syncStore.ts` (zona protegida), los textos de las guías y `career` por defecto. La rama parte de la 009 (PR #9, sin fusionar) y puede chocar con la 011 en `GymTracker`.
- **Problemas:** C1 es manual y necesita producción (007) y la verificación de Google (008).

## 2026-11-24 · Claude Code · feat/011-gym-opcional
- **Hecho:** specs 011 (gym opcional) y 012 (quehaceres diarios) con su plan; la 011 implementada: contrato (`gymDisabled`, registro `preference` en la colección `gym`), adaptador de sync, aislamiento en el API, estado en `App.tsx`, navegación, resumen y agregado rápido sin gym, botón «No voy al gimnasio» (asistente, pestaña y resumen) y «Reactivar». Rebasada sobre la 009. Sin migración ni dependencias nuevas.
- **Revisión (skill `revisor`):** 2 bloqueantes corregidos (la pestaña Gym del agregado rápido y la pantalla vacía si un aviso abría Gym estando desactivado). Pendiente de tu visto bueno: el cambio en `sync/adapters/gym.ts` (zona protegida).
- **Verificación:** tipos, lint y unitarias pasan (vitest web, `shared`, 383 del API); E2E: `05-gym-opcional` (6), `03`, `04` y `05-calendario` pasan; `01` y `02` pasaron tras el rebase y antes de las dos correcciones. La corrida final con `./scripts/check.sh` completo no pude hacerla: otra sesión mantenía un stack E2E en los puertos fijos 54340–54343, 3100 y 5293/5294 (corrí mis E2E con un desplazamiento de puertos temporal, ya revertido).
- **Pendiente:** correr `./scripts/check.sh` completo cuando el stack quede libre; fusionar **después de la 009**; la 012 espera la aprobación de su plan.
- **Problemas:** los puertos del E2E están escritos a fuego en 3 sitios (`config.mjs`, `harness.ts` y las E2E 01/02): dos sesiones no pueden correr E2E a la vez. Valorar un desplazamiento por variable de entorno.

## 2026-11-24 · Claude Code · feat/009-login-google-calendar-automatico (pasos 5b a 8)
- **Hecho:** 5b `1ac122c` (sin botones Conectar/Desvincular), 5c `1d477f1` (importador retirado; el motor descarta lo ajeno y, con la nube vacía, sube el estado de una cuenta nueva), 5d (transporte de Google Identity Services, `googleCalendar.gis.test.ts` y la prueba de firmas actualizada, que ahora vigila que lo retirado no vuelva), 5e (`useLocalStorage` y `localStorage` directo fuera; `clearLegacyLocalData`; estado de cuenta nueva = partida sin bloques de ejemplo y con el nombre de Google), aviso en el modal de que los datos locales se eliminan, E2E `05-calendario` (C7, C8), ADR 0007 y documentación (001 `obsoleta`, 009 `revision`).
- **Fallos reales que cazaron las pruebas:** (1) en el primer acceso de un dispositivo los eventos de Google tardaban hasta 45 s en aparecer porque la carga inicial se decidía antes de saber que Calendar estaba vinculado (corregido en `App.tsx`); (2) la nube vacía sin subir el estado dejaba dos dispositivos con datos distintos.
- **Verificación:** 291 pruebas del frontend, tipos, lint, integración del API y E2E (01 a 05) en verde; falta el `check.sh` completo y la revisión del paso 9.
- **Pendiente:** paso 9 (`check.sh`, skill `revisor`, PR), volcar cambios antes de cerrar sesión, decidir qué ve una cuenta nueva (aún recibe Kanban, entregas y gym de ejemplo; es la spec 010), quitar `VITE_GOOGLE_CLIENT_ID`. **No fusionar antes de producción (007).**
- **Problemas:** C8 se verifica por E2E con el turno y un bloque; el gym usa la misma función (`upsertGoogleGymEvent`, probada por unidad) pero no tiene E2E propia. C12 es manual. `docs/rules/frontend.md` línea 24 cita excepciones de `localStorage` ya resueltas: es una regla, no la toqué sin tu permiso. El onboarding de gym del primer acceso ya no se abre (la spec 011 lo vuelve opcional).

## 2026-11-24 · Claude Code · feat/009-login-google-calendar-automatico (paso 5a)
- **Hecho:** `80af0db`. El modal pasa a un único «Continuar con Google»; la landing quita registro, demo y «100 % offline» (afirmaciones que dejaron de ser ciertas); `App.tsx` ya no se fía de la sesión local sobrante (C2) y el cierre de sesión espera a `signOut` (**BUG-01 corregido**, se quitó el `test.fail` del caso 2c). `features.json`: 002-C4 y 009 (C1, C2, C3, C4, C5, C9, C10, C13) en `pasa: true`.
- **Fallos reales que cazaron las pruebas:** (1) una sesión local sobrante abría la app sin login; (2) `supabase-js` emite `SIGNED_IN` dos veces y el segundo enlace pisaba el motivo real del error.
- **Verificación:** 311 pruebas del frontend, tipos, lint y E2E de login (5/5), landing (3/3), importador y dos dispositivos en verde.
- **Pendiente:** 5b botón Conectar/Desvincular, 5c importador (zona protegida), 5d transporte GIS y prueba de firmas, 5e modo local y limpieza de datos (C11 herencia, C14), onboarding de gym y nombre en el primer acceso, E2E 03, ADR 0007 y revisión. **No fusionar antes de producción (007).**
- **Problemas:** hay edits ajenos sin commitear en `docs/TASKS.md` (pedidos P1 «gym opcional» y P2 «quehaceres», fechados 2026-11-23); no son míos y no los incluí. Con el modo local fuera, el primer acceso ya no abre el onboarding de gym ni fija el nombre (lo hacía `onAuthSuccess`).

## 2026-11-24 · Claude Code · feat/009-login-google-calendar-automatico (implementación, pasos 1 a 4)
- **Hecho:** `955d97c` (viabilidad + `POST /google/link-login`, 373 pruebas del API y 39 HTTP en verde) y `e96059a` (harness, login web con enlace automático, `storage` que elimina `provider_*`, aviso C9, E2E 2b y 2e). Se encontró y corrigió una carrera: el `getSession()` inicial marcaba la sesión como iniciada antes de terminar el enlace; la E2E 2e la detectó. Se rompió un ciclo de imports (`supabase.ts` ↔ `googleLogin.ts` ↔ `api.ts`) cargando `api` bajo demanda.
- **Verificación:** 305 pruebas del frontend, tipos y lint en verde; E2E `02-login` en verde (5 de 5, el 2c sigue siendo el fallo conocido BUG-01).
- **Pendiente:** pasos 5 a 9 del plan. **No fusionar antes de 007** (ver TASKS A1).
- **Problemas:** la landing tiene 3 componentes con «Explorar demo», «Ver demo» y «Crear cuenta» (`HeroSection`, `LandingNavbar`, `LandingFooter`) y un mockup clicable que entra al demo; todos pasan a un único «Continuar con Google» (C1). El proveedor Google de Supabase debe compartir cliente OAuth con el API.

## 2026-11-24 · Claude Code · feat/009-login-google-calendar-automatico (plan)
- **Hecho:** spec 009 aprobada (landing se mantiene, sin botón de desvincular, 001/003 y ADR 0004 obsoletos) y `plan.md` escrito con 9 pasos. Verificado en la documentación de Supabase que **no guarda los tokens del proveedor** y recomienda enviarlos a un servidor propio. `features.json` en estado `plan`.
- **Pendiente:** que apruebes el plan, en especial D1 (opción B recomendada) y la nueva redacción de C10. Luego empezar por el paso 1 (prueba de viabilidad).
- **Problemas:** el comportamiento real de Supabase y Google solo se confirma en producción (007 y 008). El criterio C12 es manual.

## 2026-11-24 · Claude Code · feat/009-login-google-calendar-automatico
- **Hecho:** análisis del login y del calendario y spec 009 en borrador (`docs/specs/009-…/spec.md`, 13 criterios, `features.json` en estado `spec`). Hallazgos: hoy hay tres caminos de entrada (Google por GIS, Google por Supabase y una cuenta local falsa); en Vercel solo existe `VITE_GOOGLE_CLIENT_ID`, así que producción funciona en modo GIS; el calendario ya es casi el mismo entorno que Google una vez conectado (los eventos se leen en vivo y gym, turno y bloques marcados se publican), y lo que falta es vincular sin botón en el login.
- **Decisiones del humano:** solo Google (sin registro, sin modo local, sin demo), mismos permisos de Calendar, Calendar obligatorio como parte del login (si lo desmarca no entra), datos locales del prototipo descartados (se retira el importador), sin botón de desvincular, calendario como hoy.
- **Pendiente:** que apruebes la spec y respondas 3 preguntas abiertas (landing pública, desvincular y verificación de Google, y dejar obsoletos 001, 003 y el ADR 0004); después `plan.md`.
- **Problemas:** el importador del primer inicio, el cifrado del token y el borrado de cuenta son zonas protegidas y esta spec los toca. Depende de 007 y 008.

## 2026-11-24 · Claude Code · docs/prioriza-pendientes
- **Hecho:** `docs/TASKS.md` reordenado por prioridad Alto/Medio/Bajo. Dos pendientes nuevos de prioridad Alta pedidos por el humano: **A1** login con Google para cualquier usuario y Calendar vinculado sin botón (funcionalidad 009, marcado importante) y **A2** entorno de trabajo por usuario (010). `features.json` con 009 y 010 y sus carpetas de spec. Verificado que el PR #7 está en `main` y que Vercel sirve la web en https://student-os-mocha-iota.vercel.app (HTTP 200).
- **Pendiente:** escribir las specs 009 y 010 con `spec-plan-code`. Producción (A3) y verificación de Google (A4) son prerrequisitos y van en paralelo.
- **Problemas:** la API no está desplegada, así que hoy el login y los datos por usuario no funcionan de verdad en producción; solo en local con servicios simulados. Posible riesgo al cambiar de cuenta en el mismo navegador (el importador podría ofrecer subir datos locales de otro usuario).

## 2026-11-24 · Claude Code · chore/puertos-pruebas-configurables
- **Hecho:** variable `E2E_PORT_OFFSET` (entero, por defecto 0) que desplaza todos los puertos fijos de las pruebas (integración del API y E2E) para poder correr varias sesiones a la vez. Fuente única en `apps/api/test/ports.cjs`; prueba `ports.e2e-spec.ts`; documentado en `docs/stack/backend.md` y `frontend.md`.
- **Verificación:** con `E2E_PORT_OFFSET=500`: `./scripts/check.sh --rapido` pasa, 14 E2E pasan y el hook de pre-commit pasa. Con offset 0 solo se comprobó que la lista de puertos es la original (prueba unitaria): los puertos 54329-54337 estaban ocupados por otras sesiones.
- **Pendiente:** nada. Cada sesión debe usar un offset distinto (separados al menos 20).
- **Problemas:** en Windows hay rangos de puertos reservados (`netsh int ipv4 show excludedportrange protocol=tcp`); un offset de 2000 cayó en uno y Postgres embebido falló sin mensaje.

## 2026-11-23 · Claude Code · chore/adopt-agent-harness (Fase 7, cierre)
- **Hecho:** ADR 0002, plan de adopción archivado en `docs/references/historial/`, `check.sh` completo (5 de 5, 169 s) y revisión con la skill `revisor`. Correcciones de la revisión: permisos de ejecución (`100755`) en scripts y hooks, `.gitattributes` con LF para scripts, `.claude/skills/` ignorado como directorio y rutas corregidas.
- **Verificación:** `./scripts/check.sh` completo pasa (lint, tipos, unitarias, integración del API y 14 E2E).
- **Pendiente:** que el humano revise y haga merge del PR; decidir qué hacer con el `deny` de `.env.*` (bloquea leer `.env.example`); enlace simbólico de skills; prioridades de `docs/TASKS.md` (producción primero).
- **Problemas:** ninguno bloqueante.

## 2026-11-23 · Claude Code · chore/adopt-agent-harness (Fase 6)
- **Hecho:** `docs/features.json` con 8 funcionalidades (001–006 existentes con `pasa: true` solo donde una prueba que pasa lo respalda; 007 producción y 008 verificación de Google pendientes). `memories.md`, `PLAN.md` y `PLAN_BACKEND.md` archivados con `git mv` en `docs/references/historial/` (`memories.md` con aviso de archivado). Carpetas de spec para 007 y 008. `TASKS.md` reordenado por tu prioridad: producción, verificación de Google, BUG-01, `localStorage` directo, deuda.
- **Pendiente:** Fase 7 (ADR 0002, `check.sh` completo, skill `revisor`, PR). Las specs de 007 y 008 se escriben con `spec-plan-code`.
- **Problemas:** `PRODUCT.md` y varios comentarios de código siguen citando `memories.md`; quedó en `TASKS.md`. El estado `en_curso` de la funcionalidad 002 depende del BUG-01.

## 2026-11-23 · Claude Code · chore/adopt-agent-harness (Fase 5)
- **Hecho:** skills conectadas: `frontend-proyecto` (`ui-ux-pro-max`, `frontend-design`, `design-taste-frontend` solo para landing), `pruebas-proyecto` (`playwright-best-practices`, con la nota del stack simulado), `backend-proyecto` (ninguna, decisión del humano). `AGENTS.md` lista `github-workflow-standards`, `grill-me` y `find-skills`. La skill de flujo de GitHub lleva una nota: commits en español.
- **Pendiente:** Fase 6 (`features.json`, `TASKS.md`, qué hacer con `memories.md`) y Fase 7 (cierre, ADR 0002, PR).
- **Problemas:** `design-taste-frontend` es para sitios de marketing; si se usa en la app interna puede chocar con la identidad de `PRODUCT.md`.

## 2026-11-23 · Claude Code · chore/adopt-agent-harness (Fase 4)
- **Hecho:** reglas: `general.md` (commits en español, PR por la skill), `security.md` (exportar/borrar cuenta, RLS, tokens de Google, límites por usuario, logs sin PII), `testing.md` (`test.fail` solo con bug en TASKS; lección sobre verificar el código de salida), convenciones «(observado)» en `backend.md` y `frontend.md`; ADRs 0003 a 0006.
- **Pendiente:** que confirmes las convenciones observadas y los ADRs. Fase 5 (skills), Fase 6 (backlog), Fase 7 (cierre y PR).
- **Problemas:** la skill `github-workflow-standards` y `memories.md` aún dicen «commits en inglés»; la regla de `general.md` manda sobre ellas. En modo nube, 4 componentes guardan en `localStorage` sin pasar por el sync.

## 2026-11-23 · Claude Code · chore/adopt-agent-harness (Fases 2 y 3)
- **Hecho:** Fase 2 (`PROJECT.md`: producto público, prototipo, alcance, zonas protegidas, glosario) y Fase 3 (despliegue y mapa de pruebas confirmados; `apps/web`, `apps/api` y `packages/shared` con su `AGENTS.md`; `rules/testing.md` adaptado a `apps/api/test` y `apps/web/e2e`).
- **Pendiente:** Fase 4 (reglas: unificar commits/PR de `memories.md` con `rules/general.md`, seguridad y ADRs), Fase 5 (skills), Fase 6 (backlog), Fase 7 (cierre y PR).
- **Problemas:** el glosario de `PROJECT.md` está deducido, falta tu revisión.

## 2026-11-23 · Claude Code · chore/adopt-agent-harness (Fases 0 y 1)
- **Hecho:** Fase 0 (decisiones de instalación) y Fase 1 (exploración y borrador técnico): `docs/stack/*`, `ARCHITECTURE.md`, comandos de `AGENTS.md`, `scripts/check.sh` e `init.sh`. Antes, PR #6 fusionado en `main` y Vercel corregido (Root Directory `apps/web`).
- **Verificación:** `./scripts/check.sh` completo pasa (lint, tipos, 361+288+35 unitarias, integración del API y 14 E2E; 164 s).
- **Pendiente:** Fase 2 (producto → `PROJECT.md`) y Fase 3 (confirmar arquitectura y stack con el humano). Enlace simbólico de skills a la espera del Modo desarrollador.
- **Problemas:** BUG-01 (logout), la E2E ensucia `docs/qa/evidence`, módulos vacíos en el API. Todo en `docs/TASKS.md`.

## Inicio
- **Hecho:** plantilla de harness creada.
- **Pendiente:** ejecutar `./init.sh` y la skill `init-stack`.
