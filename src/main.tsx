import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App'
import { load, setUpdate } from './lib/store'
import '@fontsource/rozha-one/latin-400.css'
import '@fontsource/hind/latin-400.css'
import '@fontsource/hind/latin-600.css'
import './styles.css'

// La nouvelle version attend un accord sur l'accueil : jamais de rechargement en pleine partie.
const updateSW = registerSW({ onNeedRefresh: () => setUpdate(() => void updateSW(true)) })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
void load()
