// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SemesterStartField } from './SemesterStartField';

afterEach(() => cleanup());

describe('SemesterStartField (spec 020, C4 y C5)', () => {
  it('C5 · sin fecha avisa y ofrece «Configurar»', () => {
    render(<SemesterStartField week={1} onSave={() => {}} today="2026-12-07" />);
    expect(screen.getByText(/Configura cuándo empezó tu semestre/)).toBeTruthy();
    expect(screen.queryByLabelText(/Fecha de inicio del semestre/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Configurar' }));
    expect((screen.getByLabelText(/Fecha de inicio del semestre/) as HTMLInputElement).type).toBe('date');
  });

  it('C4 · guarda una fecha válida y cierra el campo', () => {
    const onSave = vi.fn();
    render(<SemesterStartField week={1} onSave={onSave} today="2026-12-07" />);
    fireEvent.click(screen.getByRole('button', { name: 'Configurar' }));
    fireEvent.change(screen.getByLabelText(/Fecha de inicio del semestre/), { target: { value: '2026-08-17' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar fecha' }));
    expect(onSave).toHaveBeenCalledWith('2026-08-17');
    expect(screen.queryByLabelText(/Fecha de inicio del semestre/)).toBeNull();
  });

  it('una fecha vacía no se guarda y se explica junto al campo', () => {
    const onSave = vi.fn();
    render(<SemesterStartField week={1} onSave={onSave} today="2026-12-07" />);
    fireEvent.click(screen.getByRole('button', { name: 'Configurar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar fecha' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toMatch(/fecha válida/);
    expect(screen.getByLabelText(/Fecha de inicio del semestre/).getAttribute('aria-invalid')).toBe('true');
  });

  it('con fecha muestra la semana actual de 18 y permite cambiarla', () => {
    render(<SemesterStartField value="2026-08-17" week={17} onSave={() => {}} today="2026-12-07" />);
    expect(screen.getByText(/Semestre desde el/).textContent).toMatch(/semana\s*17\s*de 18/);
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar fecha' }));
    expect((screen.getByLabelText(/Fecha de inicio del semestre/) as HTMLInputElement).value).toBe('2026-08-17');
  });

  it('una fecha futura avisa que el semestre aún no empieza', () => {
    render(<SemesterStartField value="2027-02-01" week={1} onSave={() => {}} today="2026-12-07" />);
    expect(screen.getByText(/aún no empieza/)).toBeTruthy();
  });

  it('cancelar descarta el borrador', () => {
    const onSave = vi.fn();
    render(<SemesterStartField value="2026-08-17" week={17} onSave={onSave} today="2026-12-07" />);
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar fecha' }));
    fireEvent.change(screen.getByLabelText(/Fecha de inicio del semestre/), { target: { value: '2026-09-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Cambiar fecha' })).toBeTruthy();
  });
});
