// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import type { GymOnboardingModalProps } from './components/gym/GymOnboardingModal';
import { emptyAppState } from './data/emptyState';
import { APP_STATE_STORAGE_KEY } from './hooks/useSyncedAppState';
import { syncStore } from './sync/syncStore';
import type { AppState, CalendarBlock, DayOfWeek, GymAttendanceLog } from './types';

/** «Mover solo esta semana» y «Correr semana» en las pantallas reales (spec 027: C8 a C11). */

const session = vi.hoisted(() => ({
  status: 'signedIn' as const,
  session: null,
  user: { id: 'user-1', email: 'ana@example.com', user_metadata: { full_name: 'Ana' } },
}));
vi.mock('./services/supabase', async (orig) => ({
  ...(await orig<typeof import('./services/supabase')>()),
  isSupabaseConfigured: () => true,
  isSyncConfigured: () => true,
  useSupabaseSession: () => session,
}));
vi.mock('./services/api', async (orig) => ({
  ...(await orig<typeof import('./services/api')>()),
  getApiClient: () => null,
}));
vi.mock('./components/landing/LandingPage', () => ({ LandingPage: () => null }));
// jsdom no tiene canvas.
vi.mock('./utils/confetti', () => ({ triggerConfetti: () => {}, triggerBigCelebration: () => {} }));
vi.mock('./services/googleCalendar', async (orig) => ({
  ...(await orig<typeof import('./services/googleCalendar')>()),
  refreshGoogleCloudConnection: async () => null,
}));

// Del asistente solo interesa lo que entrega al terminar: martes y sábado, con las rutinas de siempre o con otras.
vi.mock('./components/gym/GymOnboardingModal', () => ({
  GymOnboardingModal: ({ isOpen, initialProfile, onComplete }: GymOnboardingModalProps) => {
    if (!isOpen || !initialProfile) return null;
    const days: DayOfWeek[] = ['Martes', 'Sábado'];
    const finish = (replaceRoutines: boolean) => () =>
      onComplete({
        profile: { ...initialProfile, selectedDays: days, trainingDaysCount: 2, configuredAt: '2026-11-18' },
        replaceRoutines,
        generatedRoutines: days.map((day) => ({
          id: `nueva-${day}`, name: `Nueva ${day}`, dayOfWeek: day, tag: 'Fuerza',
          exercises: [{ id: `n-${day}`, name: `Remo ${day}`, sets: 2, reps: '8', weightKg: 20, completedSets: [false, false] }],
        })),
        scheduledGymSlots: days.map((day) => ({ day, dateIso: '', startTime: '07:00', endTime: '08:00' })),
      });
    return (
      <>
        <button onClick={finish(false)}>Conservar rutinas</button>
        <button onClick={finish(true)}>Rutinas nuevas</button>
      </>
    );
  },
}));

// Lunes 16, miércoles 18 y domingo 22 de noviembre de 2026; hoy es miércoles a las 08:00.
const DAYS: DayOfWeek[] = ['Lunes', 'Miércoles', 'Domingo'];
const MONDAY: GymAttendanceLog = {
  id: 'att-2026-11-16', date: '2026-11-16', dayOfWeek: 'Lunes', routineId: 'gym-Lunes', routineName: 'Rutina Lunes',
  status: 'missed', missReason: 'cansancio_sueno', sets: [],
};
const GYM_BLOCKS = DAYS.map((day): CalendarBlock => ({
  id: `cal-gym-${day}`, day, startTime: '18:00', endTime: '19:00', title: `Gym: Rutina ${day}`, category: 'gym',
}));
const seed = (patch: Partial<AppState> = {}): AppState => ({
  ...emptyAppState,
  gymProfile: {
    gymType: 'smart_fit', trainingDaysCount: 3, selectedDays: DAYS, goal: 'fuerza', experience: 'intermedio',
    heightCm: 175, weightKg: 70, bmi: 22.9, bmiCategory: 'normal', configuredAt: '2026-01-01', defaultSessionMinutes: 60,
    habitualSlots: DAYS.map((day) => ({ day, startTime: '18:00', endTime: '19:00' })),
  },
  // El jueves es libre, pero conserva una rutina antigua con sus ejercicios (C10).
  gymRoutines: [...DAYS, 'Jueves' as const].map((day) => ({
    id: `gym-${day}`, name: `Rutina ${day}`, dayOfWeek: day, tag: 'Fuerza',
    exercises: [{ id: `ex-${day}`, name: `Press ${day}`, sets: 2, reps: '8', weightKg: 50, personalRecordKg: 60, completedSets: [false, false] }],
  })),
  gymAttendanceLogs: [MONDAY],
  calendarBlocks: GYM_BLOCKS,
  ...patch,
});

const open = async (state?: AppState) => {
  if (state) localStorage.setItem(APP_STATE_STORAGE_KEY, JSON.stringify(state));
  render(<App />);
  const main = await screen.findByRole('tablist', { name: 'Vistas principales' });
  fireEvent.click(within(main).getByRole('tab', { name: /^Gym/ }));
  return screen.findByRole('tablist', { name: 'Seleccionar día de entrenamiento' }, { timeout: 5_000 });
};
const saved = (): AppState => JSON.parse(localStorage.getItem(APP_STATE_STORAGE_KEY)!);
const pickDay = (name: RegExp) => fireEvent.click(screen.getByRole('tab', { name }));
const openMove = () => {
  pickDay(/^Lunes/);
  fireEvent.click(screen.getByRole('button', { name: /Reprogramar/ }));
};
const option = (name: RegExp) => screen.getByRole<HTMLInputElement>('radio', { name });
/** Tras mover se queda a la vista el día de origen, ya reprogramado. */
const startToday = async () => {
  pickDay(/, hoy/);
  fireEvent.click(await screen.findByRole('button', { name: /Iniciemos con el entrenamiento/ }));
};
const submit = () => fireEvent.click(screen.getByRole('button', { name: /^Reprogramar rutina/ }));

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 10, 18, 8) });
  // `getLocalIsoDate` prefiere `Temporal`, que las fechas simuladas no cubren.
  vi.stubGlobal('Temporal', undefined);
});
afterEach(() => {
  cleanup();
  syncStore.disable();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('mover y correr la semana', () => {
  it('se ofrecen los días libres y correr solo lo que choca, con sus cambios y hasta cuándo vale (C9)', async () => {
    await open(seed());
    openMove();
    expect(screen.getByText('Vale solo esta semana. El lunes 23 de noviembre vuelve tu horario habitual.')).toBeTruthy();
    expect(option(/^Viernes.*Día libre/)).toBeTruthy();
    fireEvent.click(option(/^Hoy \(Miércoles\).*Correr semana/));
    expect(screen.getByText('Cambios: Lunes → Miércoles · Miércoles → Jueves')).toBeTruthy();
    // La hora propuesta es la habitual del miércoles, aunque su propia sesión la ocupe.
    expect(screen.getByRole('button', { name: 'Reprogramar rutina (18:00 – 19:00)' })).toBeTruthy();
    submit();

    await waitFor(() => expect(screen.getByRole('tab', { name: /^Jueves: rutina programada/ })).toBeTruthy());
    await startToday();
    expect(screen.getByText('Press Lunes')).toBeTruthy(); // hoy se entrena la del lunes
    pickDay(/^Jueves/);
    expect(screen.getByText('Press Miércoles')).toBeTruthy();
    expect(screen.queryByText('Press Jueves')).toBeNull();
    expect(screen.queryByRole('heading', { name: /Horario temporal/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Volver al habitual' })).toBeNull();
    expect(screen.getByText(/^Asistencia esta semana:/).textContent).toMatch(/0\/3\s*completadas/);
  });

  it('la semana siguiente vuelve todo a su sitio, con el récord de la sesión movida (C8, C10, C11)', async () => {
    const before = seed();
    await open(before);
    openMove();
    fireEvent.click(option(/^Hoy \(Miércoles\)/));
    submit();

    await startToday();
    fireEvent.click(await screen.findByRole('button', { name: 'Cargar peso' }));
    for (let i = 0; i < 5; i++) fireEvent.click(screen.getByRole('button', { name: 'Sumar 2.5 kilogramos' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar Carga (62.5 kg)' }));
    const [monday, ...others] = saved().gymRoutines;
    expect(monday).toMatchObject({ id: 'gym-Lunes', dayOfWeek: 'Lunes', exercises: [{ id: 'ex-Lunes', weightKg: 62.5, personalRecordKg: 62.5 }] });
    expect(others).toEqual(before.gymRoutines.slice(1));
    cleanup();

    vi.setSystemTime(new Date(2026, 10, 23, 8));
    await open();
    await startToday();
    expect(screen.getByRole('tab', { name: /^Lunes, hoy/ }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('Press Lunes')).toBeTruthy();
    expect(screen.getAllByText(/62\.5/).length).toBeGreaterThan(0);
    pickDay(/^Miércoles: rutina programada/);
    expect(screen.getByText('Press Miércoles')).toBeTruthy();
    expect(screen.queryByRole('tab', { name: /^Jueves: rutina programada/ })).toBeNull();
    expect(saved().gymRoutines.find((r) => r.id === 'gym-Jueves')).toEqual(before.gymRoutines[3]);
  });

  it('avisa si una sesión desplazada se cruza con otra cosa', async () => {
    const allDay: CalendarBlock = { id: 'c', day: 'Jueves', startTime: '05:00', endTime: '23:30', title: 'Congreso', category: 'universidad' };
    await open(seed({ calendarBlocks: [...GYM_BLOCKS, allDay] }));
    openMove();
    fireEvent.click(option(/^Hoy \(Miércoles\)/));
    expect(screen.getByText(/No queda hueco el jueves/)).toBeTruthy();
  });

  it('el aviso del calendario ofrece los mismos días y cambios que Gym', async () => {
    await open(seed({ gymAttendanceLogs: [], calendarBlocks: [] }));
    pickDay(/^Miércoles, hoy/);
    fireEvent.click(await screen.findByRole('button', { name: 'Mover solo esta semana' }));
    // El domingo no se ofrece: su sesión no cabría antes de que acabe la semana.
    expect(screen.queryByRole('button', { name: /^Domingo \(22 nov\)/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Jueves \(19 nov\)Día libre/ }));
    expect(screen.getByText('Vale solo esta semana. El lunes 23 de noviembre vuelve tu horario habitual.')).toBeTruthy();
  });
});

describe('el asistente del plan con la semana cambiada', () => {
  const runWeekThenFinish = async (button: string) => {
    await open(seed());
    openMove();
    fireEvent.click(option(/^Hoy \(Miércoles\)/));
    submit();
    fireEvent.click(screen.getByRole('button', { name: 'Mi perfil gym' }));
    fireEvent.click(await screen.findByRole('button', { name: button }));
  };

  it('si se conservan las rutinas, esta semana sigue como se cambió y el plan nuevo empieza el lunes', async () => {
    await runWeekThenFinish('Conservar rutinas');
    expect(await screen.findByText('Plan guardado. Esta semana sigue como la cambiaste; tu horario nuevo empieza el lunes 23 de noviembre.')).toBeTruthy();
    await startToday();
    expect(screen.getByText('Press Lunes')).toBeTruthy();
    expect(saved().gymProfile).toMatchObject({ selectedDays: ['Martes', 'Sábado'], scheduleOverrides: [{ endDate: '2026-11-22' }] });
  });

  it('si se cambian las rutinas, el plan nuevo rige ya', async () => {
    await runWeekThenFinish('Rutinas nuevas');
    await waitFor(() => expect(saved().gymProfile?.scheduleOverrides).toEqual([]));
    pickDay(/^Sábado/);
    expect(await screen.findByText('Remo Sábado')).toBeTruthy();
    expect(screen.getByRole('tab', { name: /^Miércoles, hoy: descanso/ })).toBeTruthy();
    expect(screen.queryByText(/Esta semana sigue como la cambiaste/)).toBeNull();
  });
});
