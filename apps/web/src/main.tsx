import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { AppRoot } from './AppRoot'
import { SyncProvider } from './components/sync/SyncProvider'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SyncProvider>
      <AppRoot />
    </SyncProvider>
  </StrictMode>,
)
