import { describe, expect, it } from 'vitest';
import {
  CHORE_ICON_KEYS,
  CalendarRecordDataSchema,
  ChoreDaySchema,
  ChoreSchema,
  MAX_COMPLETED_PER_DAY,
  choreDayRecordId,
} from '../src';

/**
 * Spec 014: `Chore.icon` y `ChoreDay.skipped` son campos opcionales y aditivos. Los datos guardados antes de la 014
 * (sin ellos) tienen que seguir siendo válidos (C13) y los nuevos tienen que viajar dentro de la colección `calendar` (C12).
 */
const oldChore = { id: 'chore-base-0', name: 'Tender la cama', days: ['Lunes'], order: 0 };
const oldDay = { date: '2026-12-05', completed: [{ choreId: 'chore-base-0', name: 'Tender la cama' }], hard: false };

describe('Chore.icon (spec 014)', () => {
  it('un quehacer guardado antes, sin icono, sigue siendo válido y no gana un icono', () => {
    const parsed = ChoreSchema.parse(oldChore);
    expect(parsed).toEqual(oldChore);
    expect('icon' in parsed).toBe(false);
  });

  it.each(CHORE_ICON_KEYS)('acepta el icono «%s»', (icon) => {
    expect(ChoreSchema.parse({ ...oldChore, icon }).icon).toBe(icon);
  });

  it('rechaza un icono que no está en la lista cerrada', () => {
    expect(ChoreSchema.safeParse({ ...oldChore, icon: 'rocket' }).success).toBe(false);
    expect(ChoreSchema.safeParse({ ...oldChore, icon: '' }).success).toBe(false);
  });

  it('la lista tiene doce iconos distintos', () => {
    expect(new Set(CHORE_ICON_KEYS).size).toBe(12);
  });
});

describe('ChoreDay.skipped (spec 014)', () => {
  it('un día guardado antes, sin no cumplidos, sigue siendo válido y no gana el campo', () => {
    const parsed = ChoreDaySchema.parse(oldDay);
    expect(parsed).toEqual(oldDay);
    expect('skipped' in parsed).toBe(false);
  });

  it('acepta no cumplidos con motivo y sin motivo, conservando el nombre copiado', () => {
    const day = {
      ...oldDay,
      skipped: [
        { choreId: 'chore-base-1', name: 'Pasear al perro', reason: 'cansado' },
        { choreId: 'chore-base-2', name: 'Ducharme' },
      ],
    };
    expect(ChoreDaySchema.parse(day)).toEqual(day);
  });

  it('rechaza un motivo que no es uno de los cuatro', () => {
    const bad = { ...oldDay, skipped: [{ choreId: 'a', name: 'A', reason: 'flojera' }] };
    expect(ChoreDaySchema.safeParse(bad).success).toBe(false);
  });

  it('rechaza un no cumplido sin id y un nombre demasiado largo', () => {
    expect(ChoreDaySchema.safeParse({ ...oldDay, skipped: [{ choreId: '', name: 'A' }] }).success).toBe(false);
    expect(ChoreDaySchema.safeParse({ ...oldDay, skipped: [{ choreId: 'a', name: 'x'.repeat(81) }] }).success).toBe(false);
  });

  it('respeta la misma cota por día que los completados', () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => ({ choreId: `c${i}`, name: `Q${i}` }));
    expect(ChoreDaySchema.safeParse({ ...oldDay, skipped: many(MAX_COMPLETED_PER_DAY) }).success).toBe(true);
    expect(ChoreDaySchema.safeParse({ ...oldDay, skipped: many(MAX_COMPLETED_PER_DAY + 1) }).success).toBe(false);
  });
});

describe('los campos nuevos viajan dentro de la colección calendar (spec 014, C12)', () => {
  it('un registro `chore` con icono y un `choreDay` con no cumplidos pasan por el esquema de la colección', () => {
    const chore = { kind: 'chore', value: { ...oldChore, icon: 'bed' } };
    const day = {
      kind: 'choreDay',
      value: { ...oldDay, skipped: [{ choreId: 'chore-base-1', name: 'Pasear al perro', reason: 'enfermo' }] },
    };
    expect(CalendarRecordDataSchema.parse(chore)).toEqual(chore);
    expect(CalendarRecordDataSchema.parse(day)).toEqual(day);
    expect(choreDayRecordId('2026-12-05')).toBe('chore-day-2026-12-05');
  });
});
