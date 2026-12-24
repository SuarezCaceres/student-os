import { useEffect, useState } from 'react';
import type { GymAttendanceLog } from '../types';
import { findOpenSession, OPEN_SESSION_MS } from '../utils/gymAttendance';

/**
 * La sesión de gym en curso, aunque haya empezado ayer (spec 027, C6). Se vuelve a mirar cuando cumple seis horas y al
 * volver a la pestaña, porque un temporizador puede retrasarse con el equipo suspendido.
 */
export function useOpenGymSession(logs: GymAttendanceLog[], todayIso: string): GymAttendanceLog | undefined {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const session = findOpenSession(logs, todayIso, nowMs);
  const expiresAt =
    session && session.date < todayIso && session.startedAt ? Date.parse(session.startedAt) + OPEN_SESSION_MS : undefined;

  useEffect(() => {
    if (expiresAt === undefined) return;
    const refresh = () => setNowMs(Date.now());
    const timer = window.setTimeout(refresh, Math.max(0, expiresAt - Date.now()));
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [expiresAt]);

  return session;
}
