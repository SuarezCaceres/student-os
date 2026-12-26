/** Clave con la que supabase-js guarda la sesión: `sb-<proyecto>-auth-token` (no la del verificador PKCE). */
const SESSION_KEY = /^sb-.+-auth-token$/;

export function isStoredSessionKey(key: string | null): boolean {
  return SESSION_KEY.test(key ?? '');
}

/**
 * `true` si este navegador puede tener una sesión que restaurar: hay una guardada o se vuelve de Google (`?code=`).
 * Solo mira si la clave existe, no la lee: no da acceso a nada (eso lo decide Supabase), sirve para no hacer esperar
 * en blanco (ni descargar Supabase) a quien visita la landing sin haber entrado.
 */
export function mayHaveStoredSession(): boolean {
  try {
    if (new URLSearchParams(window.location.search).has('code')) return true;
    const storage = window.localStorage;
    for (let i = 0; i < storage.length; i += 1) {
      if (isStoredSessionKey(storage.key(i))) return true;
    }
    return false;
  } catch {
    // Almacenamiento bloqueado: no se sabe, así que se espera a Supabase.
    return true;
  }
}
