// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GymScheduleOverride } from '../../types';
import { GymActiveScheduleBanner, type GymActiveScheduleBannerProps } from './GymActiveScheduleBanner';

afterEach(() => cleanup());

const OVERRIDE: GymScheduleOverride = {
  id: 'o', scope: 'week', startDate: '2026-12-17', endDate: '2026-12-20',
  days: [{ day: 'Sábado', startTime: '09:00', endTime: '10:00', sourceDay: 'Lunes' }],
};

function setup(props: Partial<GymActiveScheduleBannerProps> = {}) {
  const handlers = { onEdit: vi.fn(), onRevert: vi.fn(), onRetry: vi.fn() };
  render(
    <GymActiveScheduleBanner
      override={OVERRIDE} routines={[{ id: 'r', name: 'Pecho', dayOfWeek: 'Lunes', tag: '', exercises: [] }]}
      todayIso="2026-12-17" isGooglePending={false} isBusy={false} {...handlers} {...props}
    />
  );
  return handlers;
}
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

describe('GymActiveScheduleBanner (spec 026, C7 y C8)', () => {
  it('C7 · dice cual es, cuando termina y permite editarlo', () => {
    const { onEdit } = setup();
    expect(screen.getByRole('heading', { name: 'Horario temporal hasta el domingo 20 de diciembre' })).toBeTruthy();
    expect(screen.getByText(/El lunes 21 de diciembre vuelve solo tu horario habitual/)).toBeTruthy();
    expect(screen.getByRole('listitem').textContent).toBe('Sábado 09:00–10:00 · Pecho');
    fireEvent.click(button('Editar'));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('C8 · «Volver al habitual» pide confirmacion', () => {
    const { onRevert } = setup();
    fireEvent.click(button('Volver al habitual'));
    expect(onRevert).not.toHaveBeenCalled();
    fireEvent.click(button('Seguir con el temporal'));
    expect(screen.queryByText(/¿Volver ya/)).toBeNull();
    fireEvent.click(button('Volver al habitual'));
    fireEvent.click(button('Sí, volver al habitual'));
    expect(onRevert).toHaveBeenCalledTimes(1);
  });

  it('un periodo de descanso lo dice', () => {
    setup({ override: { ...OVERRIDE, days: [] } });
    expect(screen.getByText(/Descanso todo el periodo/)).toBeTruthy();
  });

  it('si falta Google se puede reintentar, tambien despues de volver al habitual', () => {
    const { onRetry } = setup({ override: undefined, isGooglePending: true });
    expect(screen.queryByRole('heading')).toBeNull();
    fireEvent.click(button('Reintentar'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('un cambio de semana no se anuncia como temporal, pero sí se puede reintentar (spec 027)', () => {
    const change = { ...OVERRIDE, id: 'cambio-semana-1' };
    setup({ override: change });
    expect(screen.queryByRole('region')).toBeNull();
    const { onRetry } = setup({ override: change, isGooglePending: true });
    expect(screen.queryByText(/Horario temporal/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Volver al habitual' })).toBeNull();
    fireEvent.click(button('Reintentar'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('sin temporal ni pendientes no se muestra', () => {
    setup({ override: undefined });
    expect(screen.queryByRole('region')).toBeNull();
  });
});
