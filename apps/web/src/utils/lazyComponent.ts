import { createElement, useSyncExternalStore, type ComponentType, type FunctionComponent } from 'react';
import { LazyDialogPending, LazyViewPending } from '../components/common/LazyStates';
import { createLazyModule } from './lazyModule';

type Importer<P> = () => Promise<ComponentType<P>>;
export type LazyComponent<P> = FunctionComponent<P> & { preload: () => Promise<unknown> };

/** Pestaña que se descarga al abrirla (o antes, con `preload`). Se usa con las mismas props que el componente real. */
export function lazyView<P extends object>(label: string, importer: Importer<P>): LazyComponent<P> {
  const module = createLazyModule(importer);
  const LazyView: FunctionComponent<P> = (props) => {
    const Loaded = useSyncExternalStore(module.subscribe, module.get);
    return Loaded ? createElement(Loaded, props) : createElement(LazyViewPending, { module, label });
  };
  return Object.assign(LazyView, { preload: module.load });
}

/**
 * Ventana que se descarga al abrirla (o antes, con `preload`). Una vez descargada queda montada también cerrada, igual que
 * si se hubiera importado de forma normal; mientras tanto, cerrada no pinta ni pide nada.
 */
export function lazyDialog<P extends { isOpen: boolean; onClose: () => void }>(label: string, importer: Importer<P>): LazyComponent<P> {
  const module = createLazyModule(importer);
  const LazyDialog: FunctionComponent<P> = (props) => {
    const Loaded = useSyncExternalStore(module.subscribe, module.get);
    if (Loaded) return createElement(Loaded, props);
    return props.isOpen ? createElement(LazyDialogPending, { module, label, onClose: props.onClose }) : null;
  };
  return Object.assign(LazyDialog, { preload: module.load });
}
