/**
 * Semana académica a partir de la fecha de inicio del semestre (spec 019). Es la única fuente
 * del «18» y de la fórmula: las pantallas no calculan nada. Funciones puras, sin reloj propio.
 */

/** Duración fija del semestre, en semanas. */
export const SEMESTER_WEEKS = 18;

const DAY_MS = 86_400_000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** `true` si es una fecha real `AAAA-MM-DD` (rechaza «2026-02-31»). */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const m = ISO_DATE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

/** Hoy en hora local como `AAAA-MM-DD` (no en UTC: a las 21:00 en Bogotá ya es «mañana» en UTC). */
export function localIsoToday(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function utcDay(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / DAY_MS;
}

/** Días completos desde el inicio hasta hoy (negativo si el semestre aún no empieza). */
export function daysSinceStart(startIso: string, todayIso: string): number {
  return utcDay(todayIso) - utcDay(startIso);
}

/** Semana 1–18: antes del inicio vale 1 y pasadas las 18 semanas se queda en 18. */
export function weekFromStart(startIso: string, todayIso: string): number {
  const week = Math.floor(daysSinceStart(startIso, todayIso) / 7) + 1;
  return Math.min(SEMESTER_WEEKS, Math.max(1, week));
}

/** `true` si el semestre todavía no ha empezado. */
export function startsInFuture(startIso: string, todayIso: string): boolean {
  return daysSinceStart(startIso, todayIso) < 0;
}

/** Semanas a mostrar: 1–18, o hasta la semana con datos más alta si fuese mayor (datos antiguos). */
export function weeksUpTo(highestWeekWithData = 0): number[] {
  const last = Math.max(SEMESTER_WEEKS, Math.floor(highestWeekWithData) || 0);
  return Array.from({ length: last }, (_, i) => i + 1);
}
