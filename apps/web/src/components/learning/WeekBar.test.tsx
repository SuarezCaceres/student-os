// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { weeksUpTo } from '../../utils/semesterWeek';
import { WeekBar } from './WeekBar';

afterEach(() => cleanup());

describe('WeekBar (spec 020, C6 y C7)', () => {
  it('C6 · muestra las 18 semanas en una sola fila y marca la elegida', () => {
    render(<WeekBar weeks={weeksUpTo()} selected={17} current={17} hasNotes={() => false} onSelect={() => {}} />);
    expect(screen.getAllByRole('tab')).toHaveLength(18);
    expect(screen.getByRole('tab', { name: /Semana 17/ }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: /Semana 1,|Semana 1$/ }).getAttribute('aria-selected')).toBe('false');
    // Una fila con desplazamiento horizontal, no una cuadrícula que ocupe varias filas.
    expect(screen.getByRole('tablist').className).toMatch(/overflow-x-auto/);
    expect(screen.getByRole('tablist').className).not.toMatch(/grid/);
  });

  it('con datos antiguos de una semana mayor muestra hasta esa semana', () => {
    render(<WeekBar weeks={weeksUpTo(20)} selected={1} current={1} hasNotes={() => false} onSelect={() => {}} />);
    expect(screen.getAllByRole('tab')).toHaveLength(20);
  });

  it('seleccionar una semana avisa y los objetivos miden al menos 44 px', () => {
    const onSelect = vi.fn();
    render(<WeekBar weeks={weeksUpTo()} selected={17} current={17} hasNotes={() => false} onSelect={onSelect} />);
    const tab = screen.getByRole('tab', { name: /Semana 3/ });
    expect(tab.className).toMatch(/min-h-\[48px\]/);
    fireEvent.click(tab);
    expect(onSelect).toHaveBeenCalledWith(3);
  });

  it('C7 · fuera de la semana actual aparece «Ir a la semana actual» y lleva a ella', () => {
    const onSelect = vi.fn();
    const { rerender } = render(
      <WeekBar weeks={weeksUpTo()} selected={17} current={17} hasNotes={() => false} onSelect={onSelect} />
    );
    expect(screen.queryByRole('button', { name: /Ir a la semana actual/ })).toBeNull();
    rerender(<WeekBar weeks={weeksUpTo()} selected={3} current={17} hasNotes={() => false} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('button', { name: /Ir a la semana actual \(17\)/ }));
    expect(onSelect).toHaveBeenCalledWith(17);
  });

  it('las semanas con apuntes se anuncian a los lectores de pantalla', () => {
    render(<WeekBar weeks={weeksUpTo()} selected={1} current={1} hasNotes={(w) => w === 5} onSelect={() => {}} />);
    expect(screen.getByRole('tab', { name: /Semana 5.*con apuntes/ })).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Semana 8, Parcial/ })).toBeTruthy();
  });
});
