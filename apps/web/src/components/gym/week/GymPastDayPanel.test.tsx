// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { PastGymDay } from '../../../utils/gymWeekView';
import { GymPastDayPanel } from './GymPastDayPanel';

afterEach(() => cleanup());

const show = (changes: Partial<PastGymDay>) =>
  render(
    <GymPastDayPanel
      todayIso="2026-11-18"
      day={{ day: 'Lunes', dateIso: '2026-11-09', status: 'completed', isBeforeDatedSets: false, isBeforePlan: false, ...changes }}
    />
  );
const text = () => document.body.textContent;

describe('GymPastDayPanel (spec 027, C2)', () => {
  it('enseña fecha, sesión, duración y cada serie con texto', () => {
    show({
      sessionName: 'Empuje', durationMinutes: 55,
      sets: [{ exerciseId: 'a', name: 'Press banca', done: [true, false] }, { exerciseId: 'b', name: 'Fondos', done: [true] }],
    });
    expect(screen.getByRole('heading', { name: 'Lunes 9 de noviembre' })).toBeTruthy();
    for (const part of ['Completada', 'Solo consulta', 'Empuje', '55 min', '1 de 2']) expect(text()).toContain(part);
    const press = screen.getByRole('list', { name: 'Series de Press banca' });
    expect(within(press).getByText('Serie 1 hecha')).toBeTruthy();
    expect(within(press).getByText('Serie 2 sin hacer')).toBeTruthy();
    expect(within(screen.getByRole('list', { name: 'Series de Fondos' })).getAllByRole('listitem')).toHaveLength(1);
  });

  it('no tiene ningún control', () => {
    const { container } = show({ sets: [{ exerciseId: 'a', name: 'Press banca', done: [true] }] });
    expect(container.querySelectorAll('button, a, input, select, textarea, [tabindex], [contenteditable]')).toHaveLength(0);
  });

  it('una falta enseña motivo y nota, sin hablar de series', () => {
    show({ status: 'missed', sessionName: 'Empuje', missReason: 'Otro motivo personal', missNote: 'Viaje' });
    expect(screen.getAllByRole('definition').map((d) => d.textContent)).toEqual(['Otro motivo personal', 'Viaje']);
    expect(text()).not.toMatch(/serie/);
  });

  it('una reprogramada dice a qué día pasó', () => {
    show({ status: 'rescheduled', movedTo: { day: 'Jueves', dateIso: '2026-11-12' } });
    expect(screen.getByRole('definition').textContent).toBe('jueves 12 de noviembre');
  });

  it.each<[string, Partial<PastGymDay>]>([
    ['Esta sesión es anterior a las series por fecha: no sabemos cuáles marcaste.', { isBeforeDatedSets: true }],
    ['No marcaste ninguna serie.', { sets: [] }],
    ['No marcaste ninguna serie.', { status: 'unfinished', sets: [] }],
    ['Tocaba entrenar, pero no quedó nada registrado.', { status: 'no_record' }],
    ['No hay registro de este día: es anterior a tu plan de gym actual.', { status: 'no_record', isBeforePlan: true }],
    ['Era día de descanso.', { status: 'rest' }],
  ])('sin series: %s', (expected, changes) => {
    show(changes);
    expect(screen.getByText(expected)).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });
});
