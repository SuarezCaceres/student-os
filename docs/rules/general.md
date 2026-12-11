# Reglas generales

Estas reglas son obligatorias y mandan sobre cualquier skill de terceros.

## Flujo de ramas
Decisión del humano (2026-12-06). El porqué está en el ADR `docs/decisions/0009-flujo-de-ramas-develop-y-main.md`.

1. **`main` = producción.** Solo recibe el PR de promoción desde `develop` o un PR de `hotfix/*`. Prohibido el push directo, el merge local, trabajar sobre `main` o crear ramas de trabajo desde ella.
2. **`develop` = integración y pruebas.** Es la rama por defecto del repositorio. Recibe por PR todas las ramas de trabajo y se valida (pruebas + entorno de preview/staging si existe) antes de promoverla. Prohibido el push directo o el merge local sobre ella.
3. **Ramas de trabajo** (`feat/*`, `fix/*`, `chore/*`): se crean **siempre** desde `develop` actualizada (`git fetch origin && git switch -c <rama> origin/develop`) y su PR **siempre** apunta a `develop` (`gh pr create --base develop`). Antes de abrir el PR, la rama debe contener `develop` actualizada (`git merge-base --is-ancestor origin/develop HEAD`; si falla, `git rebase origin/develop`).
4. **Promoción `develop → main`:** un PR aparte, abierto solo con las pruebas en verde sobre `develop` y con la aprobación del humano. Se fusiona con **merge commit** (nunca *squash* ni *rebase*): si no, `main` y `develop` divergen y la siguiente promoción tiene conflictos.
5. **`hotfix/<descripcion>`:** única excepción, para un fallo en producción que no puede esperar. Nace de `main`, va por PR a `main` e, inmediatamente después, se abre un PR `main → develop` para no perder la corrección.
6. **Sin excepciones para bots:** ningún workflow de CI puede empujar directo a `main` ni a `develop`. Si alguno lo hace, debe pasar a abrir o actualizar un PR hacia `develop`.

### Cómo se aplica en StudentOS
- **Quién lo impone:** GitHub protege `main` y `develop` (PR obligatorio con 0 aprobaciones, también para administradores, sin *force push*, sin borrado, conversaciones resueltas y sin historial lineal obligatorio). Además, `.githooks/pre-push` y `.claude/hooks/guard.sh` bloquean el push a `main`, `master` y `develop`.
- **Preview/staging:** Vercel despliega `main` en producción y crea una preview de cada rama, también de `develop`: esa preview es el staging del frontend. La API (Render, `autoDeploy: false`) no tiene staging; se despliega a mano y en el orden que indique la spec.
- **CI:** `ci.yml` se ejecuta en cada PR hacia `develop` o `main` y en cada commit que llega a ellas. Ningún workflow hace push al repositorio.
- **PR apilados:** prohibidos. Si una rama depende de otra todavía sin fusionar, espera a que la primera llegue a `develop` y rebasa la segunda sobre `origin/develop`.
- **Título de la promoción:** `merge: promueve develop a main` (el tipo `merge` es de la skill `github-workflow-standards`). Fusiónala con «Create a merge commit».
- **Hotfix:** su PR va a `main`, así que GitHub ejecuta también las E2E y Lighthouse; no se fusiona hasta que estén en verde.
- **Varias sesiones en la misma carpeta:** usa un worktree aparte (`git worktree add -b <rama> ../student-os-<rama> origin/develop`).

## Git
- Ramas: `feat/NNN-nombre`, `fix/descripcion-corta`, `chore/descripcion-corta` y `hotfix/descripcion-corta`. NNN es el id de `docs/features.json`. Las de trabajo nacen de `origin/develop`; las `hotfix/*`, de `origin/main` (ver «Flujo de ramas»).
- Nunca trabajes directamente en `main` ni en `develop`. Los cambios llegan a ellas solo por PR.
- Commits pequeños y frecuentes, con formato *Conventional Commits* y **descripción en español**, en imperativo, en minúsculas y sin punto final:
  `feat(web): añade formulario de registro`, `fix(api): valida email duplicado`.
  Los tipos y ámbitos válidos son los de la skill `github-workflow-standards`. Sus ejemplos están en inglés solo como ilustración: **el idioma de los mensajes lo fija esta regla** (decisión del humano, 2026-11-23). Un commit = un cambio cohesivo que pasa `./scripts/check.sh --rapido`.
- Un PR por funcionalidad o fix. El formato (título y las 5 secciones obligatorias) lo define la skill `github-workflow-standards`; no lo dupliques aquí. Además, en la descripción enlaza la spec y lista los criterios de aceptación cubiertos.

## Código
- Sigue las convenciones que ya existen en el código cercano antes de introducir otras nuevas.
- No dejes código muerto, `console.log`/`print` de depuración ni TODOs sin una tarea asociada en `docs/TASKS.md`.
- Nombres descriptivos en inglés para el código; comentarios y docs en español.
- El formato lo decide el formateador del proyecto. No discutas estilo, ejecútalo.
- Comenta el *por qué*, no el *qué*.

## Documentación
- Si cambias la arquitectura, actualiza `docs/project/ARCHITECTURE.md`.
- Si tomas una decisión no obvia (librería, patrón o descarte de una opción), escribe un ADR en `docs/decisions/`.
- Si añades una variable de entorno, documéntala en `.env.example`.

## Lecciones aprendidas
<!-- El agente propone entradas aquí cuando el humano le corrige un error. Formato:
- AAAA-MM-DD · Qué pasó → Qué hacer en su lugar. -->
