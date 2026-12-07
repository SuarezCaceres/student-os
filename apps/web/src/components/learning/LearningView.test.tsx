// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { WeeklyReflection } from '../../types';
import { LearningView } from './LearningView';

vi.mock('../../utils/confetti', () => ({ triggerConfetti: () => {} }));

afterEach(() => cleanup());

const REFLECTIONS: Record<number, WeeklyReflection> = {
  17: {
    week: 17,
    learnings: 'Aprendí sharding con hash key y por qué importa elegir bien la clave.',
    keyConcepts: ['sharding'],
    resources: [{ id: 'r1', title: 'Sharding en MongoDB', type: 'youtube', category: 'general', url: 'https://youtu.be/x' }],
    mood: 'productivo',
    updatedAt: '2026-12-01',
  },
};

function setup(props: Partial<React.ComponentProps<typeof LearningView>> = {}) {
  const onSaveReflection = vi.fn();
  const onSetSemesterStart = vi.fn();
  const view = render(
    <LearningView
      currentAcademicWeek={17}
      semesterStartDate="2026-08-17"
      onSetSemesterStart={onSetSemesterStart}
      assignments={[]}
      gymRoutines={[]}
      weeklyReflections={REFLECTIONS}
      onSaveReflection={onSaveReflection}
      {...props}
    />
  );
  return { ...view, onSaveReflection, onSetSemesterStart };
}

describe('LearningView rediseñada (spec 020)', () => {
  it('abre en la semana configurada (17), no en la 1', () => {
    setup();
    expect(screen.getByRole('tab', { name: /Semana 17/ }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getAllByText('Semana 17').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('tab')).toHaveLength(18);
  });

  it('C4 · fijar la fecha de inicio avisa a la app', () => {
    const { onSetSemesterStart } = setup({ semesterStartDate: undefined, currentAcademicWeek: 1, weeklyReflections: {} });
    fireEvent.click(screen.getByRole('button', { name: 'Configurar' }));
    fireEvent.change(screen.getByLabelText(/Fecha de inicio del semestre/), { target: { value: '2026-08-17' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar fecha' }));
    expect(onSetSemesterStart).toHaveBeenCalledWith('2026-08-17');
  });

  it('sigue a la semana actual cuando esta cambia (p. ej. tras fijar la fecha)', () => {
    const { rerender } = setup({ semesterStartDate: undefined, currentAcademicWeek: 1, weeklyReflections: {} });
    expect(screen.getByRole('tab', { name: /^Semana 1(,|$)/ }).getAttribute('aria-selected')).toBe('true');
    rerender(
      <LearningView
        currentAcademicWeek={17}
        semesterStartDate="2026-08-17"
        assignments={[]}
        gymRoutines={[]}
        weeklyReflections={{}}
        onSaveReflection={() => {}}
      />
    );
    expect(screen.getByRole('tab', { name: /Semana 17/ }).getAttribute('aria-selected')).toBe('true');
  });

  it('C9 · ya no hay un cuadro de texto grande: la nota es una tarjeta con vista previa', () => {
    setup();
    expect(document.querySelector('textarea')).toBeNull();
    const card = screen.getByText('Nota de la semana').closest('.learning-card') as HTMLElement;
    expect(within(card).getByText(/Aprendí sharding/)).toBeTruthy();
    expect(within(card).getByText('Editar')).toBeTruthy();
  });

  it('C9 · tocar la tarjeta abre el editor con los prompts Feynman y la vista previa se actualiza', () => {
    setup();
    fireEvent.click(screen.getByText('Nota de la semana').closest('button') as HTMLElement);
    const textarea = screen.getByLabelText(/Nota de aprendizaje de la semana 17/) as HTMLTextAreaElement;
    expect(textarea.value).toMatch(/Aprendí sharding/);

    fireEvent.click(screen.getByRole('button', { name: /Analogía del mundo real/ }));
    expect(textarea.value).toMatch(/Analogía del mundo real:/);

    fireEvent.click(screen.getByRole('button', { name: 'Listo' }));
    const card = screen.getByText('Nota de la semana').closest('.learning-card') as HTMLElement;
    expect(within(card).getByText(/Analogía del mundo real/)).toBeTruthy();
  });

  it('una semana sin nota invita a escribir', () => {
    setup({ weeklyReflections: {} });
    const card = screen.getByText('Nota de la semana').closest('.learning-card') as HTMLElement;
    expect(within(card).getByText(/Aún no escribes nada/)).toBeTruthy();
    expect(within(card).getByText('Escribir')).toBeTruthy();
  });

  it('C10 · las fuentes de la semana aparecen como tarjetas en la pantalla principal', () => {
    setup();
    expect(screen.getByText('Sharding en MongoDB').closest('a')?.getAttribute('href')).toBe('https://youtu.be/x');
    expect(screen.getByRole('button', { name: 'Agregar fuente' })).toBeTruthy();
  });

  it('C12 · el pop-up de guardado ya no contiene fuentes y guardar conserva todo', () => {
    const { onSaveReflection } = setup();
    fireEvent.click(screen.getByRole('button', { name: /Guardar reflexiones de la semana 17/ }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByText(/Fuentes/)).toBeNull();
    expect(within(dialog).queryByText(/Nueva Fuente/)).toBeNull();
    expect(within(dialog).getByText(/Conceptos clave dominados/)).toBeTruthy();

    fireEvent.click(within(dialog).getByRole('button', { name: /Confirmar y Guardar Semana 17/ }));
    expect(onSaveReflection).toHaveBeenCalledTimes(1);
    const saved = onSaveReflection.mock.calls[0][0] as WeeklyReflection;
    expect(saved.week).toBe(17);
    expect(saved.learnings).toMatch(/sharding/);
    expect(saved.resources).toHaveLength(1);
  });

  it('una fuente agregada con el «+» se guarda con la semana', () => {
    const { onSaveReflection } = setup({ weeklyReflections: {} });
    fireEvent.click(screen.getByRole('button', { name: 'Agregar fuente' }));
    fireEvent.change(screen.getByLabelText(/Título del recurso/), { target: { value: 'Mi video' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar Fuente' }));
    expect(screen.getByText('Mi video')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Guardar reflexiones de la semana 17/ }));
    fireEvent.click(screen.getByRole('button', { name: /Confirmar y Guardar Semana 17/ }));
    expect((onSaveReflection.mock.calls[0][0] as WeeklyReflection).resources.map((r) => r.title)).toEqual(['Mi video']);
  });

  it('C7 · en otra semana aparece «Ir a la semana actual»', () => {
    setup();
    fireEvent.click(screen.getByRole('tab', { name: /Semana 3/ }));
    expect(screen.getByRole('tab', { name: /Semana 3/ }).getAttribute('aria-selected')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /Ir a la semana actual \(17\)/ }));
    expect(screen.getByRole('tab', { name: /Semana 17/ }).getAttribute('aria-selected')).toBe('true');
  });

  it('con datos antiguos de la semana 20 la línea de tiempo llega hasta la 20', () => {
    setup({ weeklyReflections: { 20: { ...REFLECTIONS[17], week: 20 } } });
    expect(screen.getAllByRole('tab')).toHaveLength(20);
  });
});
