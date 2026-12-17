/** Trozo de la app que se descarga bajo demanda y, una vez descargado, se lee al instante. */
export interface LazyModule<T> {
  /** Lo descargado, o `undefined` si todavía no está. */
  get: () => T | undefined;
  /** Descarga (o espera la descarga en curso). Si falla, el siguiente intento vuelve a empezar. */
  load: () => Promise<T>;
  /** Avisa cuando termina de descargarse (para `useSyncExternalStore`). */
  subscribe: (listener: () => void) => () => void;
}

/**
 * A diferencia de `React.lazy`, lo que ya se precargó se pinta en el mismo render (sin pasar por el estado de carga) y un
 * fallo de red no se queda guardado: se puede reintentar.
 */
export function createLazyModule<T>(importer: () => Promise<T>): LazyModule<T> {
  let loaded: T | undefined;
  let inFlight: Promise<T> | null = null;
  const listeners = new Set<() => void>();

  return {
    get: () => loaded,
    load: () => {
      if (loaded !== undefined) return Promise.resolve(loaded);
      inFlight ??= importer()
        .then((value) => {
          loaded = value;
          listeners.forEach((listener) => listener());
          return value;
        })
        .finally(() => {
          inFlight = null;
        });
      return inFlight;
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
