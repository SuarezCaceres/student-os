import { describe, expect, it } from 'vitest';
import { CHORE_ICON_KEYS } from '../../utils/choreVisuals';
import { CHORE_ICON_COMPONENTS } from './choreIcons';

describe('iconos de quehaceres (spec 014)', () => {
  it('cada clave del contrato compartido tiene un componente y no sobra ninguno', () => {
    expect(Object.keys(CHORE_ICON_COMPONENTS).sort()).toEqual([...CHORE_ICON_KEYS].sort());
    for (const key of CHORE_ICON_KEYS) expect(CHORE_ICON_COMPONENTS[key], key).toBeTruthy();
  });

  it('los doce componentes son distintos entre sí', () => {
    expect(new Set(Object.values(CHORE_ICON_COMPONENTS)).size).toBe(12);
  });
});
