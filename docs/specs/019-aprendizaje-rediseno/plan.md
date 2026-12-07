# Plan · 019 · Rediseño de Aprendizaje

> Estado: **implementado, en revisión** (el humano dio la orden de empezar el 2026-12-07). Dice **cómo**; `spec.md` dice qué.
> **Migración de BD: no** (el perfil viaja como JSON dentro de los registros de sync; se confirma en el paso 1). **Dependencias nuevas: no.**
> **Contrato compartido: sí, aditivo** (`semesterStartDate` opcional). **Zona protegida: `sync/adapters/profile.ts`, autorizada el 2026-12-06, solo aditivo.**

## Enfoque
1. **Lógica pura y probada** en `utils/semesterWeek.ts`: `SEMESTER_WEEKS = 18`, `weekFromStart(startIso, today)` (1–18) y validación de fecha. Es la única fuente del 18 y de la fórmula; las pantallas no calculan nada.
2. **Contrato:** `ProfileSchema` gana `semesterStartDate: z.string().optional()`. `AppState` gana el mismo campo. El adaptador `profile` lo proyecta en `select` y lo copia en `apply` (idempotente: misma referencia si no cambia). Sin el campo, el hash del registro no cambia: los dispositivos antiguos siguen funcionando.
3. **Semana derivada:** en `App.tsx`, un efecto pequeño recalcula `currentAcademicWeek` desde la fecha al montar y en `visibilitychange`. Todo lo demás sigue leyendo `currentAcademicWeek`.
4. **Pantalla principal** (`components/learning/`), cada pieza < 150 líneas:
   - `WeekBar.tsx`: una fila con scroll horizontal (`scroll-snap`), semana elegida centrada, botón «Ir a la semana actual».
   - `SemesterStartField.tsx`: `<input type="date">` con etiqueta visible, error junto al campo y aviso «Configura tu fecha de inicio» cuando falta.
   - `WeekNoteCard.tsx` + `NoteEditorModal.tsx`: tarjeta con 3 líneas; el modal reúne el textarea, los prompts Feynman y «Copiar». La lógica de borradores sigue en `LearningView`.
   - `AddCard.tsx`: tarjeta «+» (≥ 44 px, `aria-label` «Agregar fuente») que abre `AddSourceForm` en un modal corto.
   - `SourcesGrid.tsx`: sustituye a `SourcesPanel` en la pantalla principal (chips de categoría + `SourceCard` + `AddCard` + estado vacío). `CategoryCard` y `SourcesPanel` dejan de usarse y se eliminan si nada más los importa.
5. **Pop-up:** `LearningView` quita la pestaña «Fuentes» y el bloque `SourcesPanel`.
6. **18 semanas** en `UniversityView`, `AssignmentDetailModal`, `QuickAddModal` y `LearningView` usando `SEMESTER_WEEKS`.
7. **Diseño (skill ui-ux-pro-max):** etiqueta visible en el campo, estados vacíos con acción, objetivos ≥ 44 px, divulgación progresiva (la nota larga vive en el modal), sin animación con movimiento reducido. Móvil primero; cabecera compacta sin el párrafo largo.
8. **Descartado:** semanas editables a mano (el humano eligió la fecha), notas múltiples (cambiaría `LearningResource`), una librería de calendario.

## Pasos (cada uno deja el repo en verde)
1. `semesterWeek.ts` con pruebas (límites 1 y 18, fecha futura, mismo día, cambio de año). Confirmar que `profile` no necesita migración.
2. Contrato + `AppState` + adaptador `profile` con pruebas (ida, vuelta, idempotencia, registro antiguo sin el campo).
3. Efecto en `App.tsx` y pruebas con fecha simulada.
4. `WeekBar` y `SemesterStartField` en `LearningView`; 18 semanas en Universidad y «Agregar».
5. `WeekNoteCard` y `NoteEditorModal`.
6. `SourcesGrid` + `AddCard`; quitar fuentes del pop-up.
7. E2E `13-aprendizaje-rediseno` (fecha → semana 17 en la barra y en Universidad, otro dispositivo la ve, «+», nota, 320–1440 px) y capturas.
8. `revisor`, `./scripts/check.sh` completo, `features.json`, `TASKS.md`, `PROGRESS.md`, PR apilado sobre el #33.

## Riesgos
- **Dos fuentes de verdad** (`currentAcademicWeek` y la fecha): se resuelve calculando siempre desde la fecha cuando existe.
- **Cambio de día con la app abierta:** cubierto con `visibilitychange`.
- **Conflicto con el PR #33:** esta rama sale de la 018; si el #33 se fusiona antes, se rebasa sobre `main`.

## Desviaciones respecto al plan aprobado
- **`weeksUpTo` en vez de `visibleWeeks`:** `UniversityView` ya tenía una variable local con ese nombre.
- **Eliminadas `CategoryCard` y `SourcesPanel`** (sus pruebas pasaron a `SourcesGrid.test.tsx`): las tarjetas de categoría de la 018 se sustituyeron por chips de filtro, como pidió el humano. Los criterios C1 y C2 de la 018 quedan como «reemplazados» en `features.json`.
- **Pop-up sin pestañas:** al quedar solo energía y conceptos, se muestran los dos bloques seguidos.
- **`scrollLeft` en vez de `scrollIntoView`** en `WeekBar`: `scrollIntoView` movía también la página en vertical al cargar.
- **`QuickAddModal`:** el campo de semana pasó de `max=16` a `SEMESTER_WEEKS` y el selector de recursos usa `weeksUpTo`.
