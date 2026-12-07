// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LearningResource } from '../../../types';
import { SourcesGrid } from './SourcesGrid';

afterEach(() => cleanup());

const RESOURCES: LearningResource[] = [
  { id: 'r1', title: 'Prompts en Claude Code', url: 'https://youtu.be/abc', type: 'youtube', category: 'ia_claude' },
  { id: 'r2', title: 'Agentes con Claude', type: 'texto', category: 'ia_claude', notes: 'min 3' },
  { id: 'r3', title: 'Guía de Gemini', url: 'docs.google.com/gemini', type: 'documentacion', category: 'ia_gemini' },
  { id: 'r4', title: 'Apunte suelto', type: 'texto' }, // sin categoría → General
];

function Harness({ initial = RESOURCES, onDelete = () => {} }: { initial?: LearningResource[]; onDelete?: (id: string) => void }) {
  const [resources, setResources] = useState(initial);
  return (
    <SourcesGrid
      week={4}
      resources={resources}
      leading={<div data-testid="nota">Nota de la semana</div>}
      onAdd={(r) => setResources((prev) => [...prev, r])}
      onDelete={(id) => {
        onDelete(id);
        setResources((prev) => prev.filter((r) => r.id !== id));
      }}
    />
  );
}

function addSource(title: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Agregar fuente' }));
  fireEvent.change(screen.getByLabelText(/Título del recurso/), { target: { value: title } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar Fuente' }));
}

describe('SourcesGrid (spec 019)', () => {
  it('C9/C10 · la nota va primero, luego las fuentes como tarjetas y al final el «+»', () => {
    render(<Harness />);
    const cards = Array.from(document.querySelectorAll('[data-testid="nota"], .learning-card, .learning-add-card'));
    expect(cards[0].getAttribute('data-testid')).toBe('nota');
    expect(cards).toHaveLength(1 + RESOURCES.length + 1);
    expect(cards.at(-1)?.classList.contains('learning-add-card')).toBe(true);
    expect(screen.getByText('Prompts en Claude Code')).toBeTruthy();
    expect(screen.getByText('Apunte suelto')).toBeTruthy();
  });

  it('C10 · los chips de categoría muestran el contador y filtran', () => {
    render(<Harness />);
    const group = screen.getByRole('group', { name: /Filtrar fuentes por categoría/ });
    expect(within(group).getByRole('button', { name: /Todas \(4\)/ }).getAttribute('aria-pressed')).toBe('true');
    expect(within(group).getByRole('button', { name: /Claude \(2\)/ })).toBeTruthy();
    expect(within(group).queryByRole('button', { name: /Cursos/ })).toBeNull();

    fireEvent.click(within(group).getByRole('button', { name: /Claude \(2\)/ }));
    expect(screen.getByText('Agentes con Claude')).toBeTruthy();
    expect(screen.queryByText('Guía de Gemini')).toBeNull();
    // La nota y el «+» siguen ahí con un filtro activo.
    expect(screen.getByTestId('nota')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Agregar fuente' })).toBeTruthy();
  });

  it('C11 · el «+» abre el formulario y la fuente nueva aparece como tarjeta', () => {
    render(<Harness />);
    expect(screen.queryByLabelText(/Título del recurso/)).toBeNull();
    addSource('Skills de Claude');
    expect(screen.getByText('Skills de Claude')).toBeTruthy();
    // El formulario se cierra tras guardar y el contador de Claude sube.
    expect(screen.queryByLabelText(/Título del recurso/)).toBeNull();
    expect(screen.getByRole('button', { name: /Claude \(3\)/ })).toBeTruthy();
  });

  it('con un filtro activo, una fuente de otra categoría lleva a la categoría de la fuente nueva', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: /Gemini \(1\)/ }));
    expect(screen.queryByText('Prompts en Claude Code')).toBeNull();

    addSource('Truco de Claude');
    expect(screen.getByText('Truco de Claude')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Claude \(3\)/ }).getAttribute('aria-pressed')).toBe('true');
  });

  it('añadir con «Todas» no cambia el filtro', () => {
    render(<Harness />);
    addSource('Otro apunte');
    expect(screen.getByRole('button', { name: /Todas \(5\)/ }).getAttribute('aria-pressed')).toBe('true');
  });

  it('cancelar el formulario no agrega nada', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Agregar fuente' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByLabelText(/Título del recurso/)).toBeNull();
    expect(screen.getByRole('button', { name: /Todas \(4\)/ })).toBeTruthy();
  });

  it('con enlace la tarjeta es un enlace seguro en pestaña nueva; sin enlace no lo es', () => {
    render(<Harness />);
    const withUrl = screen.getByText('Prompts en Claude Code').closest('a');
    expect(withUrl?.getAttribute('href')).toBe('https://youtu.be/abc');
    expect(withUrl?.getAttribute('target')).toBe('_blank');
    expect(withUrl?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(screen.getByText('Guía de Gemini').closest('a')?.getAttribute('href')).toBe('https://docs.google.com/gemini');
    expect(screen.getByText('Agentes con Claude').closest('a')).toBeNull();
  });

  it('eliminar quita la fuente y el botón no está dentro del enlace', () => {
    const onDelete = vi.fn();
    render(<Harness onDelete={onDelete} />);
    const del = screen.getByRole('button', { name: 'Eliminar fuente Prompts en Claude Code' });
    expect(del.closest('a')).toBeNull();
    fireEvent.click(del);
    expect(onDelete).toHaveBeenCalledWith('r1');
    expect(screen.queryByText('Prompts en Claude Code')).toBeNull();
  });

  it('C10 · sin fuentes hay un mensaje con la acción del «+» y no hay chips', () => {
    render(<Harness initial={[]} />);
    expect(screen.getByText(/Aún no guardaste fuentes esta semana/)).toBeTruthy();
    expect(screen.queryByRole('group', { name: /Filtrar/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Agregar fuente' })).toBeTruthy();
  });

  it('si el filtro se queda sin fuentes, avisa en vez de quedar en blanco', () => {
    render(<Harness initial={[RESOURCES[2], RESOURCES[0]]} />);
    fireEvent.click(screen.getByRole('button', { name: /Gemini \(1\)/ }));
    fireEvent.click(screen.getByRole('button', { name: /Eliminar fuente Guía de Gemini/ }));
    expect(screen.getByText(/No hay fuentes en la categoría seleccionada/)).toBeTruthy();
  });
});
