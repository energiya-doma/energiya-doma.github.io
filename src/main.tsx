import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './styles/app.css'
import App from './App.tsx'
import { StoreProvider } from './storage/store'
import { initInstallHint } from './components/InstallHint'
import { initMascotIcons } from './utils/mascotIcons'

initMascotIcons()
initInstallHint()
registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <App />
    </StoreProvider>
  </StrictMode>,
)
