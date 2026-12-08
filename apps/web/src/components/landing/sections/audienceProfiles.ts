/**
 * Perfiles de «Para quiénes» (spec 022), cada uno con un día de ejemplo. Solo acciones que la app permite hoy; las horas
 * y los nombres son ficticios.
 */
export interface AudienceProfile {
  id: string;
  tab: string;
  title: string;
  description: string;
  day: { time: string; action: string; module: string }[];
}

export const AUDIENCE_PROFILES: AudienceProfile[] = [
  {
    id: 'tecnicas',
    tab: 'Carreras técnicas',
    title: 'Para quien vive entre entregas de código y laboratorios',
    description: 'Software, sistemas, ingenierías y ciencias: proyectos largos, laboratorios cada semana y parciales que cuentan.',
    day: [
      { time: '08:00', action: 'Clase de Arquitectura de Software, ya en tu horario', module: 'Horario' },
      { time: '13:00', action: 'Pasas «API del proyecto» a En curso con un gesto', module: 'Kanban' },
      { time: '17:00', action: 'Revisas lo que vence en la semana 8', module: 'Universidad' },
      { time: '21:00', action: 'Guardas los apuntes y enlaces de la semana', module: 'Aprendizaje' },
    ],
  },
  {
    id: 'entrenas',
    tab: 'Entrenas fuerza',
    title: 'Para quien no quiere dejar el gym en época de exámenes',
    description: 'Tu rutina convive con tus clases: registras cada serie en segundos y tu sesión aparece en tu calendario.',
    day: [
      { time: '07:00', action: 'Torso: anotas el peso de S1 a S4', module: 'Gym' },
      { time: '10:00', action: 'Clase de Física II', module: 'Horario' },
      { time: '18:00', action: 'Tu sesión de gym ya está en Google Calendar', module: 'Horario' },
      { time: '22:00', action: 'Marcas los hábitos del día', module: 'Resumen' },
    ],
  },
  {
    id: 'trabajas',
    tab: 'Estudias y trabajas',
    title: 'Para quien suma turnos, clientes o un proyecto propio',
    description: 'Cuando además de las clases tienes trabajo, necesitas ver todo junto para no comprometerte de más.',
    day: [
      { time: '09:00', action: 'Turno de trabajo, en su bloque del horario', module: 'Horario' },
      { time: '14:00', action: 'Ordenas las tareas del cliente en el tablero', module: 'Kanban' },
      { time: '19:00', action: 'La entrega del viernes, en su semana', module: 'Universidad' },
      { time: '21:30', action: 'Marcas los quehaceres de casa', module: 'Quehaceres' },
    ],
  },
];
