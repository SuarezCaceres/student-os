import { StrictMode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import './index.css'
import { AppRoot } from './AppRoot'
import { SyncProvider } from './components/sync/SyncProvider'

const root = createRoot(document.getElementById('root')!)

// Pintado síncrono: al recargar o volver atrás, el navegador recupera la altura de la página al dispararse `load`, y para
// entonces ya tiene que haber contenido.
flushSync(() =>
  root.render(
    <StrictMode>
      <SyncProvider>
        <AppRoot />
      </SyncProvider>
    </StrictMode>,
  ),
)
