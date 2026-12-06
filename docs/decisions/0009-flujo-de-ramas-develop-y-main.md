# ADR 0009 · Flujo de ramas: `develop` para integración y `main` para producción

- **Fecha:** 2026-12-06
- **Estado:** aceptada (decisión del humano)

## Contexto
Hasta ahora todas las ramas de trabajo salían de `main` y sus PR iban directos a `main`. Algunos fueron PR apilados sobre otra rama de feature (#17, #19 y #20 sobre `feat/009-…`). `main` no tenía protección en GitHub; solo el hook local `pre-push` impedía el push directo. Vercel publica `main` en producción, así que cada PR fusionado era un candidato a despliegue, sin un sitio donde probar juntas varias funcionalidades antes de publicarlas. Con el producto acercándose a producción (spec 007) y varias sesiones de agentes trabajando a la vez, hace falta separar «integrado y probado» de «publicado».

## Decisión
`main` es producción y `develop` es integración y la rama por defecto del repositorio. Todas las ramas de trabajo nacen de `origin/develop` y sus PR van a `develop`. `develop` se promueve a `main` con un PR aparte y un *merge commit*. La única excepción es `hotfix/*`, que nace de `main`, vuelve a `main` y después se lleva a `develop` con un PR. La regla completa está en `docs/rules/general.md` («Flujo de ramas»).

Se impone en tres capas:
1. **GitHub:** protección de `main` y `develop`: PR obligatorio (0 aprobaciones, porque trabaja una sola persona), `enforce_admins`, sin *force push* ni borrado, conversaciones resueltas y sin historial lineal obligatorio.
2. **Hooks locales:** `.githooks/pre-push` y `.claude/hooks/guard.sh` bloquean el push a `main`, `master` y `develop`.
3. **Documentación y skills:** reglas, `AGENTS.md`, `README`, plantilla de PR y las skills que crean ramas o abren PR.

## Alternativas consideradas
- **Seguir con `main` como única rama (trunk-based):** descartada; obliga a tener todo fusionado listo para producción y no deja un sitio donde validar varias funcionalidades juntas.
- **Promover con *squash* o *rebase*:** descartada; reescribe los commits de `develop` en `main`, las dos ramas divergen y la siguiente promoción tiene conflictos. Por eso el historial lineal no es obligatorio.
- **Exigir 1 aprobación en los PR:** descartada mientras trabaje una sola persona, porque GitHub no deja aprobar tu propio PR. Si entra alguien más, sube a 1 o más.

## Consecuencias
- Toda funcionalidad pasa por dos PR: uno a `develop` y, más tarde, la promoción a `main`. La promoción la abre el agente solo con las pruebas en verde sobre `develop` y la aprueba el humano.
- La preview de Vercel de `develop` sirve de staging del frontend. La API no tiene staging: el despliegue a Render sigue siendo manual.
- Se acaban los PR apilados: una rama que depende de otra espera a que la primera llegue a `develop`.
- Las ramas locales que nacieron de `main` deben rebasarse sobre `origin/develop` antes de abrir su PR.
- Ningún bot puede empujar a `main` ni a `develop`. Hoy ningún workflow hace push; si alguno lo necesita, abrirá un PR hacia `develop`.
