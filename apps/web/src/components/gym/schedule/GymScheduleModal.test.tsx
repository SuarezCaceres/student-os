// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DayOfWeek, GymRoutine, GymScheduleOverride, UserGymProfile } from '../../../types';
import { getCurrentWeekDateMap } from '../../../utils/gymAttendance';
import { GymScheduleModal, type GymScheduleModalProps } from './GymScheduleModal';

const TODAY = '2026-12-17'; // jueves
beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => cleanup());

const routine = (day: DayOfWeek): GymRoutine => ({
  id: `gym-${day}`, name: `Rutina ${day}`, dayOfWeek: day, tag: 'Fuerza',
  exercises: [{ id: `ex-${day}`, name: 'Press', sets: 1, reps: '8', completedSets: [false] }],
});
const PROFILE: UserGymProfile = {
  gymType: 'smart_fit', trainingDaysCount: 2, selectedDays: ['Lunes', 'Viernes'], goal: 'fuerza', experience: 'intermedio',
  heightCm: 175, weightKg: 70, bmi: 22.9, bmiCategory: 'normal', configuredAt: '2026-01-01',
};
const HABITUAL = [
  { day: 'Lunes' as const, startTime: '18:00', endTime: '19:00' },
  { day: 'Viernes' as const, startTime: '18:00', endTime: '19:00' },
];
const ACTIVE: GymScheduleOverride = {
  id: 'o', scope: 'month', startDate: TODAY, endDate: '2027-01-06',
  days: [{ day: 'Sábado', startTime: '09:00', endTime: '10:00', sourceDay: 'Lunes' }],
};

function setup(props: Partial<GymScheduleModalProps> = {}) {
  const onSave = vi.fn();
  const todayIso = props.todayIso ?? TODAY;
  const [y, m, d] = todayIso.split('-').map(Number);
  render(
    <GymScheduleModal
      profile={PROFILE} routines={[routine('Lunes'), routine('Viernes')]} habitualSlots={HABITUAL} calendarBlocks={[]}
      weekDates={getCurrentWeekDateMap(new Date(y, m - 1, d))} todayIso={todayIso} onClose={() => undefined} onSave={onSave} {...props}
    />
  );
  return { onSave };
}
const scope = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name });
const day = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name},`) });
const summary = () => screen.getByRole('region', { name: /^Resumen del horario/ }).textContent;
const save = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

describe('C1 · abre directamente el horario', () => {
  it('muestra vigencia, dias y horas, sin gimnasio, objetivo ni peso', () => {
    setup();
    expect(screen.getByRole('dialog', { name: /Configurar horario/ })).toBeTruthy();
    expect(scope('Solo esta semana').checked).toBe(true);
    expect(screen.queryByText(/estatura|objetivo|paso \d/i)).toBeNull();
  });
});

describe('C2 · cada vigencia dice sus fechas antes de guardar', () => {
  it.each([
    ['Solo esta semana', 'domingo 20 de diciembre', 'Guardar solo para esta semana'],
    ['Un mes (4 semanas)', 'miércoles 13 de enero de 2027', 'Guardar hasta el 13 de enero'],
    ['Siempre', 'Sin límite', 'Guardar como horario habitual'],
  ])('%s', (name, end, button) => {
    setup();
    fireEvent.click(scope(name));
    expect(summary()).toContain('Hoy, jueves 17 de diciembre');
    expect(summary()).toContain(end);
    expect(screen.getByRole('button', { name: button })).toBeTruthy();
  });

  it('en domingo dice que solo vale hoy, y si ya se entreno pasa a un mes', () => {
    setup({ todayIso: '2026-12-20' });
    expect(screen.getByText('Solo hoy: la semana termina hoy.')).toBeTruthy();
    cleanup();
    setup({
      todayIso: '2026-12-20',
      attendanceLogs: [{ id: 'l', date: '2026-12-20', dayOfWeek: 'Domingo', routineId: 'r', routineName: 'x', status: 'completed' }],
    });
    expect(scope('Solo esta semana').disabled).toBe(true);
    expect(scope('Un mes (4 semanas)').checked).toBe(true);
    expect(summary()).toContain('lo de hoy no se toca');
  });

  it('el aviso de Google solo promete lo que se comprueba', () => {
    setup();
    expect(screen.queryByText(/se comprueban hasta el/)).toBeNull();
    fireEvent.click(scope('Siempre'));
    expect(screen.getByText(/se comprueban hasta el domingo 20 de diciembre/)).toBeTruthy();
  });
});

describe('C3 · fecha limite de «Un mes»', () => {
  it('empieza en 28 dias, acepta una anterior y la guarda', () => {
    const { onSave } = setup();
    expect(screen.queryByLabelText('Fecha límite')).toBeNull();
    fireEvent.click(scope('Un mes (4 semanas)'));
    const input = screen.getByLabelText<HTMLInputElement>('Fecha límite');
    expect([input.value, input.min, input.max]).toEqual(['2027-01-13', TODAY, '2027-01-13']);
    fireEvent.change(input, { target: { value: '2027-01-05' } });
    save('Guardar hasta el 5 de enero');
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ scope: 'month', endDate: '2027-01-05' }));
  });

  it.each(['2026-12-16', '2027-01-14', ''])('rechaza «%s» junto al campo y en un resumen que recibe el foco', (value) => {
    const { onSave } = setup();
    fireEvent.click(scope('Un mes (4 semanas)'));
    const input = screen.getByLabelText('Fecha límite');
    fireEvent.change(input, { target: { value } });
    save('Guardar por un mes');
    expect(onSave).not.toHaveBeenCalled();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const alert = screen.getByRole('alert');
    expect(document.activeElement).toBe(alert);
    fireEvent.click(within(alert).getByRole('button'));
    expect(document.activeElement).toBe(input);
  });
});

describe('dias y rutinas', () => {
  it('un dia añadido pide que rutina repetir, con una sugerida, y guarda la elegida', () => {
    const { onSave } = setup();
    fireEvent.click(day('Sábado'));
    const select = screen.getByLabelText<HTMLSelectElement>('Rutina que repites el sábado');
    expect(within(select).getByRole('option', { name: /sugerida/ })).toBeTruthy();
    fireEvent.change(select, { target: { value: 'Viernes' } });
    expect(summary()).toContain('Añades sábado');
    save('Guardar solo para esta semana');
    expect(onSave.mock.calls[0][0]).toMatchObject({
      scope: 'week', endDate: '2026-12-20',
      days: [{ day: 'Viernes', startTime: '18:00', endTime: '19:00', sourceDay: 'Viernes' }, { day: 'Sábado', sourceDay: 'Viernes' }],
    });
  });

  it('los dias que ya no caen en la vigencia no se pueden elegir, y vuelven al ampliarla', () => {
    setup();
    expect(day('Lunes').hasAttribute('disabled')).toBe(true);
    fireEvent.click(scope('Un mes (4 semanas)'));
    expect(day('Lunes').getAttribute('aria-pressed')).toBe('true');
  });

  it('descansar todo el periodo es valido en un temporal, pero no en «Siempre»', () => {
    const { onSave } = setup();
    fireEvent.click(day('Viernes'));
    expect(screen.getByText(/Descanso todo el periodo/)).toBeTruthy();
    save('Guardar solo para esta semana');
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ days: [] }));
    fireEvent.click(scope('Siempre'));
    fireEvent.click(day('Lunes'));
    save('Guardar como horario habitual');
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert').textContent).toContain('al menos un día');
  });

  it('un cruce con el horario de la app impide guardar y lleva a ese dia', () => {
    const { onSave } = setup({
      calendarBlocks: [{ id: 'c', day: 'Viernes', startTime: '18:00', endTime: '19:00', title: 'Cálculo', category: 'universidad' }],
    });
    save('Guardar solo para esta semana');
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Viernes: se cruza con «Cálculo». Cambia la hora.' }));
    expect(document.activeElement?.id).toMatch(/-select-Viernes$/);
  });
});

describe('editar con un temporal activo', () => {
  it('abre el temporal, y «Siempre» muestra el habitual sin mezclarlos', () => {
    setup({ activeOverride: ACTIVE });
    expect(scope('Un mes (4 semanas)').checked).toBe(true);
    expect(screen.getByLabelText<HTMLInputElement>('Fecha límite').value).toBe('2027-01-06');
    expect([day('Sábado'), day('Lunes')].map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
    fireEvent.click(scope('Siempre'));
    expect([day('Sábado'), day('Lunes')].map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
    expect(summary()).toContain('sigue hasta el miércoles 6 de enero de 2027');
  });

  it('un cambio de semana es el punto de partida de esta semana, no el de un mes ni el de siempre (spec 027)', () => {
    setup({ activeOverride: { ...ACTIVE, id: 'cambio-semana-1', scope: 'week', endDate: '2026-12-20' } });
    const pressed = () => [day('Sábado'), day('Lunes')].map((b) => b.getAttribute('aria-pressed'));
    expect(scope('Solo esta semana').checked).toBe(true);
    expect(pressed()).toEqual(['true', 'false']);
    fireEvent.click(scope('Un mes (4 semanas)'));
    expect(pressed()).toEqual(['false', 'true']);
    fireEvent.click(scope('Siempre'));
    expect(pressed()).toEqual(['false', 'true']);
    expect(summary()).toContain('Los cambios de esta semana siguen hasta el domingo 20 de diciembre');
  });
});
