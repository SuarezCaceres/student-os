// Guardia de la prueba de carga (spec 023, C5): solo se permite atacar servidores locales, nunca producción.
// Es un módulo sin dependencias para que lo importen tanto k6 (sync.k6.js) como node --test.

const HOSTS_LOCALES = new Set(['localhost', '127.0.0.1', '[::1]']);

/** true solo si `valor` es una URL http(s) sin credenciales que apunta a esta misma máquina. */
export function urlLocalPermitida(valor) {
  let url;
  try {
    url = new URL(String(valor));
  } catch {
    return false;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  if (url.username || url.password) return false;
  return HOSTS_LOCALES.has(url.hostname);
}
