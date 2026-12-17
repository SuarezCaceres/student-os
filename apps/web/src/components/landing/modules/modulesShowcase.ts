/**
 * Contenido de las tarjetas de módulos de la landing (spec 017). Cada módulo tiene 3 pantallas y cada pantalla 3 puntos
 * clave. Las capturas viven en `public/landing/modules/{id}-{n}-{desktop|mobile}-{dark|light}.jpg` y las genera
 * `scripts/capture-landing.mjs` con datos ficticios.
 */

export type ModuleId = 'resumen' | 'gym' | 'horario' | 'quehaceres';

export interface ShowcaseStep {
  title: string;
  description: string;
  /** Siempre 3. */
  points: [string, string, string];
  /** Texto alternativo de la captura. */
  alt: string;
}

export interface ShowcaseModule {
  id: ModuleId;
  title: string;
  /** Frase corta bajo el título de la tarjeta. */
  tagline: string;
  /** Siempre 3. */
  steps: [ShowcaseStep, ShowcaseStep, ShowcaseStep];
}

export const STEPS_PER_MODULE = 3;

export const SHOWCASE_MODULES: ShowcaseModule[] = [
  {
    id: 'resumen',
    title: 'Resumen',
    tagline: 'Tu día de un vistazo',
    steps: [
      {
        title: 'Tu día en una pantalla',
        description: 'Al abrir StudentOS ves cómo vas: tu racha, tu entrenamiento, tus hábitos y tu promedio, con una captura rápida para anotar algo sin cambiar de pestaña.',
        points: [
          'Racha de días seguidos y promedio de notas siempre a la vista',
          '«Captura rápida» para anotar una tarea o una entrega en segundos',
          'Agenda, entregas y entrenamiento de hoy juntos',
        ],
        alt: 'Pantalla de Resumen con saludo, semana del ciclo, racha, hábitos y promedio',
      },
      {
        title: 'Entregas por vencer',
        description: 'Las próximas entregas de la universidad, ordenadas por fecha y con un aviso claro de cuánto falta para cada una.',
        points: [
          'Etiquetas de urgencia como «Vence mañana» o «En 3 días»',
          'Marca una entrega como hecha con un toque',
          'La semana del ciclo y tu avance en cada materia',
        ],
        alt: 'Tarjeta de entregas por vencer con etiquetas de urgencia junto a la agenda y el entrenamiento del día',
      },
      {
        title: 'Hábitos y proyectos',
        description: 'Agua, sueño y bloques de enfoque del día, junto a los proyectos del tablero que tienes en curso.',
        points: [
          'Suma agua con +250 ml o +500 ml y ajusta tus horas de sueño',
          'Bloques de enfoque con una meta diaria',
          'Proyectos en foco, por prioridad y con su avance',
        ],
        alt: 'Tarjetas de hábitos diarios y de proyectos en foco',
      },
    ],
  },
  {
    id: 'gym',
    title: 'Gym',
    tagline: 'Rutinas, series y progreso',
    steps: [
      {
        title: 'Tu rutina de la semana',
        description: 'Tus días de entrenamiento en una barra: ves cuáles ya hiciste, cuál toca hoy y la rutina completa de ese día.',
        points: [
          'Asistencia de la semana, día por día',
          'Una rutina para cada día de entrenamiento',
          'Barra con el progreso de las series del día',
        ],
        alt: 'Pantalla de Gym con los días de la semana, la rutina de hoy y su progreso',
      },
      {
        title: 'Marca tus series en un toque',
        description: 'Cada ejercicio muestra su peso y sus repeticiones; tocas S1, S2, S3… al terminar cada serie, sin teclear.',
        points: [
          'Series con un solo toque y botón para cargar el peso',
          'Récord personal y comparación con tu sesión anterior',
          'Guía de técnica en vídeo para cada ejercicio',
        ],
        alt: 'Lista de ejercicios con series marcadas, récord personal y guía de técnica',
      },
      {
        title: 'Tu plan y tu cuerpo',
        description: 'Tu gimnasio, tu objetivo y tu frecuencia semanal, con tu IMC y tu peso meta para ver hacia dónde vas.',
        points: [
          'Elige tu gimnasio, tu objetivo y tu nivel',
          'Los días de entrenamiento de tu semana',
          'IMC con rango visual y registro de peso',
        ],
        alt: 'Pantalla de Gym con el perfil de entrenamiento, la frecuencia semanal y el IMC',
      },
    ],
  },
  {
    id: 'horario',
    title: 'Horario',
    tagline: 'Clases, trabajo y estudio',
    steps: [
      {
        title: 'Tu semana completa',
        description: 'Clases, estudio y trabajo en una cuadrícula de lunes a domingo, con colores por categoría y el día de hoy resaltado.',
        points: [
          'Colores por categoría: universidad, trabajo, gym y personal',
          'El aula o el lugar de cada bloque',
          'Cuadrícula semanal en pantallas grandes y vista por días en el móvil',
        ],
        alt: 'Horario de la semana con bloques de clases por día',
      },
      {
        title: 'Tu turno de trabajo',
        description: 'Configura tu turno fijo una sola vez y StudentOS lo protege frente a clases y entrenamientos.',
        points: [
          'Hora de entrada y de salida, incluso turnos de madrugada',
          'El día de descanso que tú elijas',
          'Lugar o nota opcional para el turno',
        ],
        alt: 'Ventana del horario laboral recurrente con hora de entrada, salida y día de descanso',
      },
      {
        title: 'Lleva tu horario a Google Calendar',
        description: 'Envía tus bloques a Google Calendar, detecta tus reuniones ocupadas o descárgalo como archivo .ics.',
        points: [
          'Envía tus bloques a Google Calendar',
          'Detecta las reuniones ocupadas de tu semana',
          'Elige el aviso: sin aviso, 15 min, 30 min o 1 h',
        ],
        alt: 'Ventana de Google Calendar con las acciones disponibles y el aviso predeterminado',
      },
    ],
  },
  {
    id: 'quehaceres',
    title: 'Quehaceres',
    tagline: 'Constancia sin culpa',
    steps: [
      {
        title: 'Tus quehaceres de hoy',
        description: 'Los pendientes del día en tarjetas de colores: los completas con un toque y ves cuántos llevas.',
        points: [
          'Una tarjeta por quehacer, cada una con su icono',
          'Tu semana en una gráfica y tu mejor día',
          '«Hoy no puedo» para los días difíciles, que no cuentan en tu promedio',
        ],
        alt: 'Pantalla de quehaceres con la gráfica de la semana y las tarjetas de pendientes',
      },
      {
        title: 'Tu historial',
        description: 'Revisa qué hiciste cada día para ver tu constancia con tus propios ojos.',
        points: [
          'Un registro por día con lo que completaste',
          'Cuántos quehaceres hiciste cada día',
          'Se muestra u oculta cuando quieras',
        ],
        alt: 'Historial de quehaceres con lo completado cada día',
      },
      {
        title: 'Hazlo a tu medida',
        description: 'Crea tus propios quehaceres, elige los días en que toca cada uno y ponle el icono que quieras.',
        points: [
          'Hasta 30 quehaceres con nombre propio',
          'Elige los días de la semana de cada uno',
          'Un icono para reconocerlos de un vistazo',
        ],
        alt: 'Ventana para editar quehaceres con nombre, icono y días de la semana',
      },
    ],
  },
];

export type ShowcaseTheme = 'dark' | 'light';
export type ShowcaseDevice = 'desktop' | 'mobile';

/** Ruta de la captura de una pantalla (`step` va de 0 a 2). */
export function showcaseImageSrc(moduleId: ModuleId, step: number, device: ShowcaseDevice, theme: ShowcaseTheme): string {
  return `/landing/modules/${moduleId}-${step + 1}-${device}-${theme}.jpg`;
}

/** Portada de la tarjeta: la primera pantalla, en PC y oscura, a 1440 px y reducida a 720 px (para teléfonos). */
export function coverImageSources(moduleId: ModuleId): { src: string; smallSrc: string; srcSet: string } {
  const src = showcaseImageSrc(moduleId, 0, 'desktop', 'dark');
  const smallSrc = src.replace(/\.jpg$/, '-720.jpg');
  return { src, smallSrc, srcSet: `${smallSrc} 720w, ${src} 1440w` };
}
