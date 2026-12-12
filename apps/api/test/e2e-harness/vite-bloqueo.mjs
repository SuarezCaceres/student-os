// Vite 8.4 añadió un bloqueo que impide arrancar dos servidores de desarrollo
// del mismo proyecto a la vez («Found another Vite dev process for this project»).
// El arnés arranca dos a propósito (con nube y sin nube), así que desde 8.4 hay
// que pasar --bypass-lock. Las versiones anteriores rechazan esa opción
// («Unknown option `--bypassLock`»), por eso se decide según la versión instalada.

/** Opciones extra para `vite` según su versión (p. ej. "8.4.1"). */
export function argsBloqueoVite(version) {
  const m = /^(\d+)\.(\d+)\./.exec(String(version ?? ''));
  if (!m) return [];
  const mayor = Number(m[1]);
  const menor = Number(m[2]);
  return mayor > 8 || (mayor === 8 && menor >= 4) ? ['--bypass-lock'] : [];
}
