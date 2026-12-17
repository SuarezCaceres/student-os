import type { DayMomentId } from '../phone/dayScript';

/** Bloques de «Para qué sirve». Cada uno reutiliza la pantalla dibujada del teléfono del Hero. Solo lo que la app hace. */
export const PURPOSE_BLOCKS: { id: DayMomentId; title: string; body: string }[] = [
  {
    id: 'entrega',
    title: 'Entregas ordenadas por semanas',
    body: 'Cada entrega vive en su semana del semestre, de la 1 a la 18. Abres la app y ves qué vence esta semana, sin buscar en el chat del grupo.',
  },
  {
    id: 'kanban',
    title: 'Un Kanban que se maneja con el dedo',
    body: 'Desliza una tarjeta para pasarla a «En curso» o a «Listo». Si te equivocas, «Deshacer» la devuelve a su sitio.',
  },
  {
    id: 'quehacer',
    title: 'Quehaceres con racha',
    body: 'Lo de casa también cuenta. Marca lo que hiciste hoy y mira cuántos días seguidos llevas.',
  },
  {
    id: 'gym',
    title: 'Tu rutina, serie a serie',
    body: 'Registra cada serie con su peso y sus repeticiones, con el temporizador de descanso a mano y tu progreso por ejercicio.',
  },
  {
    id: 'horario',
    title: 'Tu horario, junto a Google Calendar',
    body: 'Clases, turnos y gym en bloques. Tus sesiones de gym se agendan en Google Calendar y ves tus eventos de Google en el mismo horario.',
  },
];
