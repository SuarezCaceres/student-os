// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { DayOfWeek } from '../../../types';
import type { PastGymDay, PastGymWeek } from '../../../utils/gymWeekView';
import { GymPastWeek } from './GymPastWeek';

afterEach(() => cleanup());

const DAYS: DayOfWeek[] = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const WEEK: PastGymWeek = {
  isBeforeGym: false,
  days: DAYS.map((day, i): PastGymDay => ({
    day, dateIso: `2026-11-${String(9 + i).padStart(2, '0')}`, status: day === 'Lunes' ? 'completed' : 'rest',
    sessionName: day === 'Lunes' ? 'Empuje' : undefined, isBeforeDatedSets: false, isBeforePlan: false,
    ...(day === 'Lunes' ? { sets: [{ exerciseId: 'a', name: 'Press banca', done: [true] }] } : {}),
  })),
};
const setup = (week = WEEK, initialDay: DayOfWeek = 'Lunes') =>
  render(<GymPastWeek week={week} todayIso="2026-11-18" initialDay={initialDay} />);
const selected = () => screen.getByRole('tab', { selected: true });

describe('GymPastWeek (spec 027, C2)', () => {
  it('al abrirse, el foco va al título con el rango de fechas', () => {
    setup();
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Semana del 9 al 15 de noviembre' }));
  });

  it('abre el día que se estaba viendo y enlaza pestaña y panel', () => {
    setup(WEEK, 'Viernes');
    expect(selected().getAttribute('aria-label')).toBe('Viernes 13 de noviembre: descanso');
    const panel = screen.getByRole('tabpanel', { name: 'Viernes 13 de noviembre: descanso' });
    expect(selected().getAttribute('aria-controls')).toBe(panel.id);
    expect(within(panel).getByRole('heading', { name: 'Viernes 13 de noviembre' })).toBeTruthy();
  });

  it('un clic cambia de día', () => {
    setup(WEEK, 'Viernes');
    fireEvent.click(screen.getByRole('tab', { name: 'Lunes 9 de noviembre: completada' }));
    expect(within(screen.getByRole('tabpanel')).getByText('Serie 1 hecha')).toBeTruthy();
  });

  it('se recorre con flechas, Inicio y Fin; solo la pestaña abierta está en el orden de Tab', () => {
    setup();
    const press = (key: string) => {
      fireEvent.keyDown(selected(), { key });
      expect(document.activeElement).toBe(selected());
      return selected().textContent;
    };
    expect(['ArrowRight', 'End', 'ArrowRight', 'ArrowLeft', 'ArrowLeft', 'Home'].map(press)).toEqual([
      'Martes', 'Domingo', 'Lunes', 'Domingo', 'Sábado', 'Lunes',
    ]);
    expect(screen.getAllByRole('tab').filter((tab) => tab.tabIndex === 0)).toEqual([selected()]);
    expect(screen.getByRole('tabpanel').tabIndex).toBe(0);
  });

  it('fuera de las pestañas no hay ningún botón', () => {
    setup();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('una semana anterior a usar el gym lo explica, sin pestañas', () => {
    setup({ ...WEEK, isBeforeGym: true });
    expect(screen.getByRole('note').textContent).toContain('Es anterior a tu plan de gym actual.');
    expect(screen.queryByRole('tab')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Semana del 9 al 15 de noviembre' }));
  });
});
