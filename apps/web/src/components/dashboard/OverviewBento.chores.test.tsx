// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { initialData } from '../../test/fixtures/initialData';
import { OverviewBento } from './OverviewBento';

afterEach(() => cleanup());

const noop = () => undefined;

function renderOverview() {
  return render(
    <OverviewBento
      state={initialData}
      savedState={initialData}
      todayDateIso="2026-11-17"
      onNavigateTab={noop}
      onToggleGymSet={noop}
      onUpdateUniStatus={noop}
      onUpdateKanbanStatus={noop}
      onOpenQuickAdd={noop}
      onHabitsChange={noop}
      onRestoreState={noop}
      hero={<p>Saludo de prueba</p>}
    />,
  );
}

describe('OverviewBento: los quehaceres ya no viven en el Resumen (spec 015, C2)', () => {
  it('no contiene la tarjeta de quehaceres, ni sus tarjetas deslizables, ni su titulo', () => {
    renderOverview();
    expect(screen.queryByTestId('chores-card')).toBeNull();
    expect(screen.queryByTestId('chore-card')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Quehaceres' })).toBeNull();
    expect(screen.queryByLabelText(/quehaceres completados/)).toBeNull();
  });

  it('el resto del Resumen sigue pintándose: saludo y «Hábitos diarios», con el saludo primero', () => {
    const { container } = renderOverview();
    expect(screen.getByText('Saludo de prueba')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Hábitos diarios' })).toBeTruthy();
    // Sin clases `order-*`: el orden visual es el del DOM (saludo, luego el resto).
    const orderClasses = Array.from(container.querySelectorAll('[class]')).filter((el) =>
      /(^|\s)(md:)?order-/.test(el.getAttribute('class') ?? ''),
    );
    expect(orderClasses).toHaveLength(0);
    const hero = screen.getByText('Saludo de prueba');
    const habits = screen.getByRole('heading', { name: 'Hábitos diarios' });
    expect(hero.compareDocumentPosition(habits) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
