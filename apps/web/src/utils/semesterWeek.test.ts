import { describe, expect, it } from 'vitest';
import {
  SEMESTER_WEEKS,
  daysSinceStart,
  isIsoDate,
  localIsoToday,
  startsInFuture,
  weeksUpTo,
  weekFromStart,
} from './semesterWeek';

describe('semesterWeek (spec 020)', () => {
  it('C1 · semana = días/7 + 1', () => {
    expect(weekFromStart('2026-08-03', '2026-08-03')).toBe(1);
    expect(weekFromStart('2026-08-03', '2026-08-09')).toBe(1); // 6 días
    expect(weekFromStart('2026-08-03', '2026-08-10')).toBe(2); // 7 días
    // El caso del humano: en la semana 17 con inicio 16 semanas atrás.
    expect(weekFromStart('2026-08-17', '2026-12-07')).toBe(17);
  });

  it('C2 · antes del inicio vale 1 y pasadas 18 semanas se queda en 18', () => {
    expect(weekFromStart('2026-09-01', '2026-08-01')).toBe(1);
    expect(weekFromStart('2026-01-05', '2026-05-10')).toBe(18);
    expect(weekFromStart('2026-01-05', '2027-06-01')).toBe(SEMESTER_WEEKS);
  });

  it('cruza el cambio de año y de hora (DST) sin desfase', () => {
    expect(daysSinceStart('2026-12-28', '2027-01-04')).toBe(7);
    expect(weekFromStart('2026-12-28', '2027-01-04')).toBe(2);
    expect(daysSinceStart('2026-03-01', '2026-04-01')).toBe(31); // marzo: cambio de hora en EE. UU.
  });

  it('startsInFuture', () => {
    expect(startsInFuture('2026-09-01', '2026-08-31')).toBe(true);
    expect(startsInFuture('2026-09-01', '2026-09-01')).toBe(false);
  });

  it('isIsoDate valida formato y calendario real', () => {
    expect(isIsoDate('2026-02-28')).toBe(true);
    expect(isIsoDate('2026-02-31')).toBe(false);
    expect(isIsoDate('2026-2-3')).toBe(false);
    expect(isIsoDate('')).toBe(false);
    expect(isIsoDate(undefined)).toBe(false);
    expect(isIsoDate(20260101)).toBe(false);
  });

  it('localIsoToday usa la fecha local, no la UTC', () => {
    expect(localIsoToday(new Date(2026, 11, 7, 23, 30))).toBe('2026-12-07');
    expect(localIsoToday(new Date(2026, 0, 1, 0, 5))).toBe('2026-01-01');
  });

  it('weeksUpTo: 1–18, o más si hay datos antiguos', () => {
    expect(weeksUpTo()).toHaveLength(18);
    expect(weeksUpTo(5)).toHaveLength(18);
    expect(weeksUpTo(20)).toHaveLength(20);
    expect(weeksUpTo(20).at(-1)).toBe(20);
  });
});
