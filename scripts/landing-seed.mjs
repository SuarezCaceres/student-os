// Datos 100 % ficticios con los que se fotografía la app para la landing (Hero y tarjetas de módulos).
// Se siembran por la API de sync (`/sync/push`) como si los hubiera creado una persona; nunca hay datos reales.
// Lo usa scripts/capture-landing.mjs.

const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

/** Fecha local `YYYY-MM-DD` desplazada `offset` días desde hoy. */
export const isoDay = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Día de la semana (en español, como el contrato) de hoy desplazado `offset` días. */
export const dayName = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return DAYS[d.getDay()];
};

const TODAY = dayName(0);

/** Días de entrenamiento: hoy y los tres siguientes, para que «la rutina del día» exista cualquier día en que se capture. */
const TRAIN_OFFSETS = [0, 2, 4, 5];

const exercise = (id, name, sets, reps, weightKg, done, extra = {}) => ({
  id,
  name,
  sets,
  reps,
  weightKg,
  completedSets: Array.from({ length: sets }, (_, i) => i < done),
  restSeconds: 90,
  personalRecordKg: weightKg + 5,
  history: [
    { date: isoDay(-14), weightKg: weightKg - 5, reps },
    { date: isoDay(-7), weightKg: weightKg - 2.5, reps },
  ],
  ...extra,
});

const routines = () => [
  { id: 'r1', name: 'Pecho y tríceps', dayOfWeek: dayName(TRAIN_OFFSETS[0]), tag: 'Empuje', exercises: [
    exercise('e1', 'Press de banca', 4, '8-10', 60, 3),
    exercise('e2', 'Press inclinado con mancuernas', 3, '10-12', 22, 1),
    exercise('e3', 'Fondos en paralelas', 3, '10', 0, 0),
    exercise('e4', 'Extensión de tríceps en polea', 3, '12-15', 25, 0),
  ] },
  { id: 'r2', name: 'Espalda y bíceps', dayOfWeek: dayName(TRAIN_OFFSETS[1]), tag: 'Tirón', exercises: [
    exercise('e5', 'Dominadas asistidas', 4, '6-8', 0, 0),
    exercise('e6', 'Remo con barra', 4, '8-10', 50, 0),
    exercise('e7', 'Curl con mancuernas', 3, '12', 12, 0),
  ] },
  { id: 'r3', name: 'Pierna', dayOfWeek: dayName(TRAIN_OFFSETS[2]), tag: 'Pierna', exercises: [
    exercise('e8', 'Sentadilla', 4, '8', 70, 0),
    exercise('e9', 'Peso muerto rumano', 3, '10', 60, 0),
    exercise('e10', 'Prensa de pierna', 3, '12', 120, 0),
  ] },
  { id: 'r4', name: 'Hombro y core', dayOfWeek: dayName(TRAIN_OFFSETS[3]), tag: 'Mixto', exercises: [
    exercise('e11', 'Press militar', 4, '8-10', 35, 0),
    exercise('e12', 'Elevaciones laterales', 3, '15', 8, 0),
    exercise('e13', 'Plancha', 3, '45 s', 0, 0),
  ] },
];

/** Las series marcadas de hoy: viven en la asistencia de su fecha, no en la rutina (spec 027). */
const todaySets = () => {
  const today = routines()[0];
  return {
    id: `att-${isoDay(0)}`, date: isoDay(0), dayOfWeek: today.dayOfWeek, routineId: today.id, routineName: today.name, status: 'idle',
    sets: today.exercises.map((ex) => ({ exerciseId: ex.id, name: ex.name, done: ex.completedSets })),
  };
};

const attendance = () =>
  [todaySets(), ...[-1, -2, -3, -5, -6, -8, -9, -12].map((off, i) => ({
    id: `att-${i}`,
    date: isoDay(off),
    dayOfWeek: dayName(off),
    routineId: routines()[i % 4].id,
    routineName: routines()[i % 4].name,
    status: i === 3 ? 'missed' : 'completed',
    ...(i === 3 ? { missReason: 'estudios_examenes' } : { durationMinutes: 62 + i * 3 }),
  }))];

const weights = () => [
  { date: isoDay(-56), weightKg: 74.5 }, { date: isoDay(-42), weightKg: 73.8 },
  { date: isoDay(-28), weightKg: 73.1 }, { date: isoDay(-14), weightKg: 72.6 }, { date: isoDay(-2), weightKg: 72.0 },
].map((w) => ({ ...w, bmi: Math.round((w.weightKg / (1.74 * 1.74)) * 10) / 10 }));

const block = (id, day, startTime, endTime, title, category, location) => ({
  id, day, startTime, endTime, title, category, ...(location ? { location } : {}),
});

const blocks = () => [
  block('b1', 'Lunes', '08:00', '10:00', 'Bases de Datos', 'universidad', 'Aula 204'),
  block('b2', 'Lunes', '14:00', '16:00', 'Algoritmos', 'universidad', 'Aula 110'),
  block('b3', 'Martes', '10:00', '12:00', 'Redes de Computadores', 'universidad', 'Lab 3'),
  block('b4', 'Martes', '16:00', '18:00', 'Estudio en grupo', 'personal', 'Biblioteca'),
  block('b5', 'Miércoles', '08:00', '10:00', 'Ingeniería de Software', 'universidad', 'Aula 301'),
  block('b6', 'Miércoles', '12:00', '14:00', 'Proyecto final', 'trabajo', 'Coworking'),
  block('b7', 'Jueves', '10:00', '12:00', 'Sistemas Operativos', 'universidad', 'Lab 1'),
  block('b8', 'Viernes', '08:00', '10:00', 'Bases de Datos (laboratorio)', 'universidad', 'Lab 2'),
];

const chores = () => [
  { id: 'c1', name: 'Hacer la cama', days: DAYS.slice(), order: 0, icon: 'bed' },
  { id: 'c2', name: 'Sacar al perro', days: DAYS.slice(), order: 1, icon: 'dog' },
  { id: 'c3', name: 'Lavar los platos', days: DAYS.slice(), order: 2, icon: 'utensils' },
  { id: 'c4', name: 'Repasar apuntes 20 min', days: DAYS.slice(), order: 3, icon: 'book' },
  { id: 'c5', name: 'Ordenar el escritorio', days: ['Lunes', 'Miércoles', 'Viernes', 'Sábado'], order: 4, icon: 'sparkles' },
  { id: 'c6', name: 'Lavar la ropa', days: ['Domingo', 'Miércoles'], order: 5, icon: 'shirt' },
];

const choreDays = () => {
  const names = Object.fromEntries(chores().map((c) => [c.id, c.name]));
  const done = (ids) => ids.map((id) => ({ choreId: id, name: names[id] }));
  const plan = [
    [-1, ['c1', 'c2', 'c3', 'c4', 'c5']], [-2, ['c1', 'c2', 'c3', 'c4']], [-3, ['c1', 'c2', 'c3']],
    [-4, ['c1', 'c2', 'c3', 'c4', 'c5', 'c6']], [-5, ['c1', 'c2']], [-6, ['c1', 'c2', 'c3', 'c4']],
    [-7, ['c1', 'c2', 'c3', 'c4', 'c6']], [-8, ['c1', 'c2', 'c3']], [-9, ['c1', 'c2', 'c3', 'c4']],
    [-10, ['c1', 'c2', 'c3', 'c4', 'c5']], [-11, ['c1', 'c3']], [-12, ['c1', 'c2', 'c3', 'c4']],
  ];
  // Hoy ya lleva dos hechos, para que la lista muestre pendientes y completados.
  plan.unshift([0, ['c1', 'c2']]);
  return plan.map(([off, ids]) => ({ date: isoDay(off), completed: done(ids), hard: false }));
};

/** Estado de ejemplo (perfil, universidad y Kanban) más los módulos de Gym, Horario y Quehaceres. */
export function buildSeed(theme) {
  const kanban = [
    { id: 'k1', title: 'Entregar informe final de Bases de Datos', status: 'in_progress', category: 'universidad', priority: 'urgente', dueDate: isoDay(1), createdAt: isoDay(-6), assignees: ['Valeria', 'Diego'], checklist: [{ id: 'c1', text: 'Modelo entidad-relación', done: true }, { id: 'c2', text: 'Consultas SQL', done: true }, { id: 'c3', text: 'Redactar conclusiones', done: false }] },
    { id: 'k2', title: 'Preparar exposición de Redes', status: 'todo', category: 'universidad', priority: 'alta', dueDate: isoDay(3), createdAt: isoDay(-4), assignees: ['Mateo'] },
    { id: 'k3', title: 'Repasar para el quiz de Algoritmos', status: 'todo', category: 'universidad', priority: 'media', dueDate: isoDay(5), createdAt: isoDay(-3) },
    { id: 'k4', title: 'Maquetar landing del proyecto final', status: 'in_progress', category: 'trabajo', priority: 'alta', dueDate: isoDay(4), createdAt: isoDay(-5), checklist: [{ id: 'c4', text: 'Hero', done: true }, { id: 'c5', text: 'Secciones', done: false }] },
    { id: 'k5', title: 'Cuadrar horario de estudio en grupo', status: 'todo', category: 'personal', priority: 'baja', createdAt: isoDay(-2), assignees: ['Valeria'] },
    { id: 'k6', title: 'Subir laboratorio 4 al aula virtual', status: 'done', category: 'universidad', priority: 'media', createdAt: isoDay(-8) },
    { id: 'k7', title: 'Resumen del capítulo de Sistemas Operativos', status: 'done', category: 'universidad', priority: 'baja', createdAt: isoDay(-9) },
  ];
  const assignments = [
    { id: 'u1', title: 'Informe final de Bases de Datos', course: 'Bases de Datos', week: 9, dueDate: isoDay(1), status: 'en_progreso', type: 'proyecto', weightPercentage: 25 },
    { id: 'u2', title: 'Exposición de Redes', course: 'Redes de Computadores', week: 9, dueDate: isoDay(3), status: 'pendiente', type: 'tarea', weightPercentage: 15 },
    { id: 'u3', title: 'Quiz de Algoritmos', course: 'Algoritmos', week: 10, dueDate: isoDay(5), status: 'pendiente', type: 'examen', weightPercentage: 20 },
    { id: 'u4', title: 'Laboratorio 4', course: 'Sistemas Operativos', week: 8, dueDate: isoDay(-2), status: 'entregado', type: 'laboratorio', weightPercentage: 10, gradeObtained: 18, maxGrade: 20 },
    { id: 'u5', title: 'Parcial de Ingeniería de Software', course: 'Ingeniería de Software', week: 11, dueDate: isoDay(9), status: 'pendiente', type: 'examen', weightPercentage: 30 },
  ];
  const now = new Date().toISOString();
  const rec = (collection, id, data) => ({ id, collection, data, updatedAt: now, deletedAt: null, rev: 1 });
  const gymProfile = {
    gymType: 'smart_fit', trainingDaysCount: 4, selectedDays: TRAIN_OFFSETS.map(dayName), goal: 'hipertrofia', experience: 'intermedio',
    heightCm: 174, weightKg: 72, targetWeightKg: 75, bmi: 23.8, bmiCategory: 'normal', defaultSessionMinutes: 90, configuredAt: isoDay(-60),
  };
  return [
    rec('profile', 'profile', { studentName: 'Camila', career: 'Ingeniería de Software', currentAcademicWeek: 9, streak: 12, theme }),
    rec('calendar', 'daily-habits', { kind: 'dailyHabits', value: { waterMl: 1500, targetWaterMl: 2500, sleepHours: 7.5, targetSleepHours: 8, pomodorosDone: 3, targetPomodoros: 6, lastUpdatedDate: isoDay(0) } }),
    ...kanban.map((k) => rec('kanban', k.id, k)),
    ...assignments.map((u) => rec('university', u.id, u)),
    rec('gym', 'gym-profile', { kind: 'profile', value: gymProfile }),
    ...routines().map((r) => rec('gym', r.id, { kind: 'routine', value: r })),
    ...attendance().map((a) => rec('gym', a.id, { kind: 'attendanceLog', value: a })),
    // La app avisa si un día de entrenamiento no tiene bloque en el calendario; en las capturas se descartan esos avisos.
    ...Array.from({ length: 15 }, (_, i) => isoDay(i - 7)).map((d) => rec('gym', `dismissed-${d}`, { kind: 'dismissedAlert', value: d })),
    ...weights().map((w) => rec('gym', `weight-${w.date}`, { kind: 'weightEntry', value: w })),
    ...blocks().map((b) => rec('calendar', b.id, { kind: 'block', value: b })),
    rec('calendar', 'work-shift', { kind: 'workShift', value: { enabled: true, title: 'Turno de tarde en la cafetería', startTime: '18:00', endTime: '22:00', restDay: 'Domingo', location: 'Cafetería Central', syncWithGoogle: false } }),
    ...chores().map((c) => rec('calendar', c.id, { kind: 'chore', value: c })),
    ...choreDays().map((d) => rec('calendar', `chore-day-${d.date}`, { kind: 'choreDay', value: d })),
    rec('calendar', 'chore-settings', { kind: 'choreSettings', value: { seeded: true, levels: [
      { min: 1, message: 'Buen comienzo, sigue así' }, { min: 3, message: 'Vas a buen ritmo' }, { min: 5, message: 'Día redondo: todo en orden' },
    ] } }),
  ];
}
