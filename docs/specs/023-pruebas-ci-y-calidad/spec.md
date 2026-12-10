# Spec · 023 · Pruebas en GitHub, prueba de carga y controles de calidad

> Estado: **borrador** (espera la aprobación del humano)
> Dice **qué** y **por qué**, no **cómo**. El cómo va en `plan.md`, después de aprobar esta spec.
> Decisiones del humano (2026-12-10):
> - **Staging:** las vistas previas de Vercel siguen siendo **solo visuales**. No se crean un Supabase ni una API de staging.
> - **CI:** en los PR a `develop`, compilación, lint, unitarias e integración. En la promoción `develop → main`, además las E2E. Las E2E corren también **cada noche** sobre `develop`. Para fusionar, el CI debe estar en verde.
> - **Carga:** con k6, contra una API **temporal levantada en GitHub** (Postgres embebido y Supabase y Google simulados), nunca contra producción.
> - **Extras:** prueba de humo tras desplegar, seguridad de dependencias, accesibilidad y rendimiento, y control de migraciones.

## Problema
- **GitHub no ejecuta la mayoría de las pruebas.** Hoy el CI (`ci.yml`) solo compila, pasa el lint y corre las unitarias. Las **171 pruebas de integración** (API contra Postgres real) y las **116 E2E** (Playwright contra el stack simulado) solo se ejecutan en el PC, con `./scripts/check.sh`. Si alguien se las salta, nada lo detecta.
- **Se puede fusionar con el CI en rojo.** La protección de `main` y `develop` exige PR, pero no que los checks pasen.
- **Nadie sabe cuánta carga aguanta la API.** No se sabe con cuántos usuarios simultáneos el sync empieza a ir lento o a fallar, ni qué consulta se degrada primero.
- **Tras desplegar, nadie comprueba que producción responda.** `scripts/verificar-produccion.mjs` existe, pero solo se ejecuta a mano.
- **Faltan controles automáticos** de dependencias vulnerables, accesibilidad, rendimiento de la landing y coherencia entre el esquema de Prisma y las migraciones.

## Objetivo
Que ningún cambio llegue a `main` sin pasar **todas** las pruebas en GitHub. Además, que haya una prueba de carga repetible, una comprobación automática de producción tras cada despliegue y controles de seguridad, accesibilidad, rendimiento y migraciones. Todo con GitHub Actions gratuito (el repo es público), sin tocar producción salvo con lecturas.

## Alcance
- **Incluye:**
  - **CI en los PR a `develop`:** lo que ya existe, más las pruebas de integración del API y el control de migraciones.
  - **CI en la promoción `develop → main`:** todo lo anterior, más las 116 E2E (repartidas en varias máquinas para que tarden menos), Lighthouse en la landing y la revisión de accesibilidad con axe.
  - **E2E nocturna sobre `develop`**, que avisa si falla.
  - **Checks obligatorios:** la protección de ramas exige los checks rápidos para fusionar en `develop` y todos para fusionar en `main`.
  - **Prueba de carga con k6**, lanzada a mano desde GitHub: levanta el stack simulado, simula 10, 25 y 50 usuarios que leen y escriben con el sync y deja un informe con tiempos (p50, p95, p99) y tasa de errores.
  - **Prueba de humo tras desplegar:** después de cada despliegue de producción en Vercel, y también a mano, comprueba que responden la web, las páginas legales, `GET /health` y `GET /health/ready` de la API, y que una petición protegida sin token devuelve 401.
  - **Seguridad de dependencias:** Dependabot (PR semanales hacia `develop`), `npm audit` en el CI y CodeQL.
  - **Accesibilidad y rendimiento:** Lighthouse con umbrales mínimos en la landing y axe en la landing y en las pantallas principales de la app.
  - **Migraciones:** una prueba que falla si el esquema de Prisma y las migraciones no coinciden.
  - **Documentación:** qué corre en cada momento, cómo lanzar la carga y cómo leer sus informes.
- **No incluye:**
  - Un ambiente de staging con su propio Supabase o API (decisión del humano). Las vistas previas de Vercel siguen mostrando solo la parte sin sesión.
  - Pruebas de carga contra producción o contra Render y Supabase reales. La carga mide el código, no los límites de los planes gratuitos.
  - Despliegue automático de la API: Render sigue con `autoDeploy: false`.
  - Corregir lo que encuentren los controles nuevos, salvo lo imprescindible para que el CI arranque en verde. Lo demás se anota como tareas.

## Historias de usuario
- Como responsable del producto, quiero que GitHub ejecute todas las pruebas antes de pasar a producción, para no depender de que alguien las corra en su PC.
- Como responsable, quiero poder trabajar en varias secciones a la vez desde `develop` sin esperar 30 minutos de E2E en cada PR, pero enterarme el mismo día si algo se rompió.
- Como responsable, quiero saber con cuántos usuarios simultáneos la API empieza a sufrir, para decidir cuándo pasar a un plan de pago.
- Como estudiante, quiero que, si un despliegue rompe la web o la API, se detecte enseguida.

## Criterios de aceptación
- **C1:** Dado un PR hacia `develop`, cuando se abre o se actualiza, entonces GitHub ejecuta la compilación, el lint y las unitarias de web, API y `shared`, las pruebas de **integración** del API y el control de **migraciones**, en unos 10 minutos o menos.
- **C2:** Dado el PR de promoción `develop → main`, cuando se abre o se actualiza, entonces GitHub ejecuta además las **116 E2E** completas, sin excluir ninguna. Si alguna falla, el resultado queda como artefacto (informe y trazas) para revisarlo.
- **C3:** Dado `develop`, cada noche se ejecutan las E2E completas. Si fallan, el humano recibe un aviso (un issue abierto o actualizado con el enlace a la ejecución). Si al día siguiente vuelven a pasar, el issue se cierra solo.
- **C4:** Dada la protección de ramas, entonces no se puede fusionar en `develop` si falla algún check de C1, ni en `main` si falla alguno de C1, C2, C9 o C10.
- **C5:** Dada la prueba de carga, cuando el humano la lanza a mano desde GitHub, entonces se levanta el stack simulado y se recorren tres escalones de usuarios simultáneos (10, 25 y 50) con lecturas y escrituras del sync. Queda un informe con p50, p95 y p99 por escalón, la tasa de errores y si se cumplen los umbrales del plan. Nunca usa URLs de producción.
- **C6:** Dado un despliegue de producción en Vercel (o un lanzamiento a mano), entonces la prueba de humo comprueba que la web y las páginas legales responden 200, que `GET /health` y `GET /health/ready` de la API responden 200 y que una ruta protegida sin token responde 401. Si algo falla, el workflow queda en rojo. Solo hace lecturas y no usa secretos.
- **C7:** Dado el repositorio, entonces Dependabot abre PR semanales **hacia `develop`** para npm y GitHub Actions, agrupados para no generar ruido. Además, el CI falla si `npm audit` encuentra vulnerabilidades **altas o críticas** en las dependencias de producción.
- **C8:** Dado el código, entonces CodeQL lo analiza en cada PR a `main` y una vez por semana, y sus hallazgos se ven en la pestaña «Security» de GitHub.
- **C9:** Dada la landing compilada, cuando se ejecuta Lighthouse en móvil, entonces accesibilidad ≥ 95, buenas prácticas ≥ 90, SEO ≥ 90 y rendimiento ≥ el umbral que fije el plan tras medir la línea base. Si alguna puntuación baja del umbral, el check falla.
- **C10:** Dadas la landing y las pantallas principales de la app (resumen, Kanban, Universidad, gym, horario, quehaceres y aprendizaje), en claro y en oscuro, entonces axe no encuentra infracciones **serias ni críticas**.
- **C11:** Dado el esquema de Prisma, cuando no coincide con las migraciones de `apps/api/prisma/migrations`, entonces el control de migraciones falla e indica la diferencia.
- **C12:** Dada la documentación, entonces `docs/rules/testing.md` y `docs/stack/` explican qué se ejecuta en cada momento (PR a `develop`, promoción a `main`, cada noche, tras desplegar, a mano), cómo lanzar la carga y cómo leer su informe.
- **C13:** Dado el cambio completo, entonces ningún workflow hace push a `main` ni a `develop`, ninguno usa secretos de producción y la carga y el humo jamás escriben en producción.

## Casos límite y errores
- **E2E lentas o intermitentes en GitHub:** las máquinas Linux de GitHub son distintas del PC. Si una prueba falla solo allí, se corrige la prueba o la causa; nunca se desactiva ni se excluye para que pase (regla del proyecto). La 09c ya falló una vez de forma intermitente en local.
- **Navegador:** las E2E usan Chrome del sistema (`channel: 'chrome'`). En GitHub debe estar disponible; si no, se instala en el workflow, sin tocar la configuración que usa el PC.
- **Puertos:** en Linux no existe la reserva de puertos de Windows (54253–54352), así que el CI usa los puertos por defecto.
- **Render dormido:** en el plan gratuito, la API tarda en despertar la primera vez. La prueba de humo reintenta con espera antes de dar algo por caído.
- **Despliegues de vista previa:** la prueba de humo solo corre en los despliegues de **producción**; las vistas previas no tienen API.
- **Dependabot y la protección de ramas:** sus PR también pasan por el CI y nunca se fusionan solos.
- **Carga y resultados:** en las máquinas compartidas de GitHub los tiempos varían de una ejecución a otra. Por eso los umbrales son holgados y lo útil es comparar escalones y ejecuciones, no un número suelto.
- **CodeQL o `npm audit` con hallazgos previos:** si al activarlos aparecen problemas que ya existían, se corrigen los críticos o altos en dependencias de producción. Los demás se documentan como tareas, y el umbral no se rebaja.
- **Lighthouse con variación:** se toma la mediana de varias ejecuciones para que el check no dependa de una sola.

## Preguntas abiertas
- **Dependencia nueva:** `@axe-core/playwright` (solo de desarrollo, en `apps/web`). Al elegir «Accesibilidad y rendimiento», el humano ya sabía que axe añade una librería. El plan la confirmará con su versión. Lighthouse y k6 no se añaden al proyecto: los ejecutan los workflows.
- **Ajustes del repositorio:** activar los checks obligatorios (C4), CodeQL y Dependabot cambia la configuración de GitHub. El plan dirá qué hace el agente con `gh` y qué conviene que active el humano.
- **Umbral de rendimiento de Lighthouse:** se fija tras medir la landing actual (C9).
