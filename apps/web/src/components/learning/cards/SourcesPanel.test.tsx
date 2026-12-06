// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LearningResource } from '../../../types';
import { SourcesPanel, type SourcesView } from './SourcesPanel';

afterEach(() => cleanup());

const RESOURCES: LearningResource[] = [
  { id: 'r1', title: 'Prompts en Claude Code', url: 'https://youtu.be/abc', type: 'youtube', category: 'ia_claude' },
  { id: 'r2', title: 'Agentes con Claude', type: 'texto', category: 'ia_claude', notes: 'min 3' },
  { id: 'r3', title: 'Guía de Gemini', url: 'docs.google.com/gemini', type: 'documentacion', category: 'ia_gemini' },
  { id: 'r4', title: 'Apunte suelto', type: 'texto' }, // sin categoría → General
];

/** Panel con el estado de la vista y la lista, como lo monta LearningView. */
function Harness({
  initial = RESOURCES,
  onDelete = () => {},
}: {
  initial?: LearningResource[];
  onDelete?: (id: string) => void;
}) {
  const [view, setView] = useState<SourcesView>(null);
  const [resources, setResources] = useState(initial);
  return (
    <SourcesPanel
      week={4}
      resources={resources}
      view={view}
      onViewChange={setView}
      onAdd={(r) => setResources((prev) => [...prev, r])}
      onDelete={(id) => {
        onDelete(id);
        setResources((prev) => prev.filter((r) => r.id !== id));
      }}
    />
  );
}

describe('SourcesPanel (spec 018)', () => {
  it('C1 · muestra una tarjeta por categoría con fuentes y su contador', () => {
    render(<Harness />);
    const claude = screen.getByRole('button', { name: /IA en Claude/ });
    expect(within(claude).getByText('2 fuentes')).toBeTruthy();
    expect(within(screen.getByRole('button', { name: /IA en Gemini/ })).getByText('1 fuente')).toBeTruthy();
    // La fuente sin categoría cuenta como General.
    expect(within(screen.getByRole('button', { name: /General/ })).getByText('1 fuente')).toBeTruthy();
    // Las categorías sin fuentes no se pintan.
    expect(screen.queryByRole('button', { name: /Cursos/ })).toBeNull();
    // Todavía no hay tarjetas de fuente.
    expect(screen.queryByText('Prompts en Claude Code')).toBeNull();
  });

  it('C2 · al entrar en una categoría se ven sus fuentes, «Volver» y «Todas»', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: /IA en Claude/ }));

    expect(screen.getByText('Prompts en Claude Code')).toBeTruthy();
    expect(screen.getByText('Agentes con Claude')).toBeTruthy();
    expect(screen.queryByText('Guía de Gemini')).toBeNull();
    expect(screen.getByRole('button', { name: /Volver/ })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Todas \(4\)/ }));
    expect(screen.getByText('Guía de Gemini')).toBeTruthy();
    expect(screen.getByText('Apunte suelto')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Volver/ }));
    expect(screen.getByRole('button', { name: /IA en Gemini/ })).toBeTruthy();
  });

  it('C3 · una fuente nueva aparece como tarjeta y sube el contador de su categoría', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: '+ Nueva Fuente' }));
    fireEvent.change(screen.getByLabelText(/Título del recurso/), { target: { value: 'Skills de Claude' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar Fuente' }));

    // El título menciona «claude»: se sugiere la categoría Claude (3 fuentes).
    const claude = screen.getByRole('button', { name: /IA en Claude/ });
    expect(within(claude).getByText('3 fuentes')).toBeTruthy();

    fireEvent.click(claude);
    expect(screen.getByText('Skills de Claude')).toBeTruthy();
  });

  it('C4 · con enlace la tarjeta es un enlace seguro en pestaña nueva; sin enlace no lo es', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: /Todas|Ver todas/ }));

    const withUrl = screen.getByText('Prompts en Claude Code').closest('a');
    expect(withUrl?.getAttribute('href')).toBe('https://youtu.be/abc');
    expect(withUrl?.getAttribute('target')).toBe('_blank');
    expect(withUrl?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(within(withUrl as HTMLElement).getByText('Abrir')).toBeTruthy();

    // Sin protocolo: se completa con https://
    expect(screen.getByText('Guía de Gemini').closest('a')?.getAttribute('href')).toBe(
      'https://docs.google.com/gemini'
    );

    // Sin enlace: ni <a> ni texto «Abrir».
    const withoutUrl = screen.getByText('Agentes con Claude');
    expect(withoutUrl.closest('a')).toBeNull();
    expect(within(withoutUrl.closest('.learning-card') as HTMLElement).queryByText('Abrir')).toBeNull();
  });

  it('C5 · eliminar quita la fuente y no es un descendiente del enlace', () => {
    const onDelete = vi.fn();
    render(<Harness onDelete={onDelete} />);
    fireEvent.click(screen.getByRole('button', { name: /Ver todas/ }));

    const del = screen.getByRole('button', { name: 'Eliminar fuente Prompts en Claude Code' });
    expect(del.closest('a')).toBeNull();
    fireEvent.click(del);

    expect(onDelete).toHaveBeenCalledWith('r1');
    expect(screen.queryByText('Prompts en Claude Code')).toBeNull();
    expect(screen.getByText('Agentes con Claude')).toBeTruthy();
  });

  it('C10 · sin fuentes se mantiene el mensaje vacío y no hay tarjetas', () => {
    render(<Harness initial={[]} />);
    expect(screen.getByText(/Aún no guardaste fuentes esta semana/)).toBeTruthy();
    expect(document.querySelector('.learning-card')).toBeNull();
  });

  it('si una categoría se queda sin fuentes dentro de su vista, avisa en vez de quedar en blanco', () => {
    render(<Harness initial={[RESOURCES[2]]} />);
    fireEvent.click(screen.getByRole('button', { name: /IA en Gemini/ }));
    fireEvent.click(screen.getByRole('button', { name: /Eliminar fuente Guía de Gemini/ }));
    expect(screen.getByText(/Aún no guardaste fuentes/)).toBeTruthy();
  });

  it('C3 · añadir una fuente estando dentro de otra categoría lleva a la categoría de la fuente nueva', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: /IA en Gemini/ }));
    expect(screen.getByText('Guía de Gemini')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '+ Nueva Fuente' }));
    fireEvent.change(screen.getByLabelText(/Título del recurso/), { target: { value: 'Truco de Claude' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar Fuente' }));

    // Ahora se ve la categoría Claude con la fuente nueva, no una lista de Gemini sin ella.
    expect(screen.getByText('Truco de Claude')).toBeTruthy();
    expect(screen.queryByText('Guía de Gemini')).toBeNull();
    expect(screen.getByRole('button', { name: /Claude \(3\)/ }).getAttribute('aria-pressed')).toBe('true');
  });

  it('añadir en la vista «Todas» no cambia de vista', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: /Ver todas/ }));
    fireEvent.click(screen.getByRole('button', { name: '+ Nueva Fuente' }));
    fireEvent.change(screen.getByLabelText(/Título del recurso/), { target: { value: 'Otro apunte' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar Fuente' }));
    expect(screen.getByRole('button', { name: /Todas \(5\)/ }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Otro apunte')).toBeTruthy();
  });
});
