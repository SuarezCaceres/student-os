// Guardia de la prueba de carga (spec 023, C5): solo se permite atacar servidores locales, nunca producción.
// Es un módulo sin dependencias para que lo importen tanto k6 (sync.k6.js) como node --test. No usa `URL`
// porque el motor de k6 no la tiene: analiza el origen a mano y, ante cualquier duda, rechaza.

const HOSTS_LOCALES = new Set(['localhost', '127.0.0.1', '[::1]']);

/** true solo si `valor` es una URL http(s) sin credenciales que apunta a esta misma máquina. */
export function urlLocalPermitida(valor) {
  const m = /^https?:\/\/([^/?#]*)(?:[/?#]|$)/i.exec(String(valor ?? ''));
  if (!m) return false;
  const autoridad = m[1];
  if (autoridad.includes('@')) return false; // credenciales
  let host;
  let resto;
  if (autoridad.startsWith('[')) {
    const cierre = autoridad.indexOf(']');
    if (cierre < 0) return false;
    host = autoridad.slice(0, cierre + 1);
    resto = autoridad.slice(cierre + 1);
  } else {
    const dosPuntos = autoridad.indexOf(':');
    host = dosPuntos < 0 ? autoridad : autoridad.slice(0, dosPuntos);
    resto = dosPuntos < 0 ? '' : autoridad.slice(dosPuntos);
  }
  if (resto !== '' && !/^:\d{1,5}$/.test(resto)) return false;
  return HOSTS_LOCALES.has(host.toLowerCase());
}
