import { describe, expect, it } from 'vitest';
import { GymAttendanceLogSchema, UserGymProfileSchema, validateRecordData, type GymAttendanceLog, type UserGymProfile } from '../src';

const perfilAntiguo = {
  gymType: 'smart_fit',
  trainingDaysCount: 3,
  selectedDays: ['Lunes', 'Miércoles', 'Viernes'],
  goal: 'hipertrofia',
  experience: 'intermedio',
  heightCm: 175,
  weightKg: 70,
  bmi: 22.9,
  bmiCategory: 'normal',
  configuredAt: '2026-11-13',
} satisfies UserGymProfile;

const perfilConTemporal: UserGymProfile = {
  ...perfilAntiguo,
  dayStartDates: { Lunes: '2026-12-17' },
  habitualSlots: [{ day: 'Lunes', startTime: '18:00', endTime: '20:00' }],
  scheduleOverrides: [
    {
      id: 'ovr-1',
      scope: 'week',
      startDate: '2026-12-17',
      endDate: '2026-12-20',
      days: [{ day: 'Sábado', startTime: '09:00', endTime: '10:30', sourceDay: 'Lunes' }],
      completedByDate: { '2026-12-19': { 'ex-1': [true, false] } },
      google: {
        synced: true,
        events: [{ day: 'Sábado', eventId: 'ev1' }],
        exceptions: [{ seriesId: 'serie1', keys: ['20261218T180000'] }],
      },
    },
  ],
};

describe('perfil de gym con horarios temporales (spec 026)', () => {
  it('un perfil anterior sigue siendo valido y no gana campos (C13)', () => {
    expect(UserGymProfileSchema.parse(perfilAntiguo)).toEqual(perfilAntiguo);
  });

  it('el registro de sync conserva el horario temporal completo (C12)', () => {
    const res = validateRecordData('gym', { kind: 'profile', value: perfilConTemporal });
    expect(res.success).toBe(true);
    expect(res.data).toEqual({ kind: 'profile', value: perfilConTemporal });
  });

  it('un horario temporal sin dias es valido: descanso todo el periodo', () => {
    const descanso = { ...perfilAntiguo, scheduleOverrides: [{ id: 'o', scope: 'month', startDate: '2026-12-17', endDate: '2027-01-13', days: [] }] };
    expect(UserGymProfileSchema.safeParse(descanso).success).toBe(true);
  });

  it('rechaza una vigencia o un dia que no existen', () => {
    const base = perfilConTemporal.scheduleOverrides![0];
    expect(UserGymProfileSchema.safeParse({ ...perfilAntiguo, scheduleOverrides: [{ ...base, scope: 'year' }] }).success).toBe(false);
    expect(UserGymProfileSchema.safeParse({ ...perfilAntiguo, scheduleOverrides: [{ ...base, days: [{ ...base.days[0], sourceDay: 'Lunedi' }] }] }).success).toBe(false);
  });
});

describe('asistencia con las series de cada fecha (spec 027)', () => {
  const asistenciaAntigua = {
    id: 'att-2026-11-16-gym-lunes',
    date: '2026-11-16',
    dayOfWeek: 'Lunes',
    routineId: 'gym-lunes',
    routineName: 'Empuje',
    status: 'completed',
  } satisfies GymAttendanceLog;

  it('una asistencia anterior sigue siendo valida y no gana campos', () => {
    expect(GymAttendanceLogSchema.parse(asistenciaAntigua)).toEqual(asistenciaAntigua);
  });

  it('el registro de sync conserva las series, y distingue «ninguna marcada» de «version anterior»', () => {
    const conSeries: GymAttendanceLog = {
      ...asistenciaAntigua,
      sets: [{ exerciseId: 'ex-1', name: 'Press de banca', done: [true, false, true] }],
    };
    for (const value of [conSeries, { ...asistenciaAntigua, sets: [] }]) {
      expect(validateRecordData('gym', { kind: 'attendanceLog', value }).data).toEqual({ kind: 'attendanceLog', value });
    }
  });

  it('rechaza una serie que no es verdadero o falso', () => {
    const mala = { ...asistenciaAntigua, sets: [{ exerciseId: 'ex-1', name: 'Press', done: ['si'] }] };
    expect(GymAttendanceLogSchema.safeParse(mala).success).toBe(false);
  });
});
