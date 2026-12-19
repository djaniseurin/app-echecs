import { Capacitor } from '@capacitor/core'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App'
import { prepareSounds } from './lib/sound'
import { load, setUpdate } from './lib/store'
import '@fontsource/nunito/latin-500.css'
import '@fontsource/nunito/latin-700.css'
import '@fontsource/nunito/latin-900.css'
import './styles.css'

// Application Android : la page reste transparente jusqu'au splash, pour laisser voir l'œuf du fond
// de la fenêtre (android/app/src/main/res/drawable/fond_oeuf.xml).
if (Capacitor.isNativePlatform()) document.documentElement.classList.add('natif')

// La nouvelle version attend un accord sur l'accueil : jamais de rechargement en pleine partie.
const updateSW = registerSW({ onNeedRefresh: () => setUpdate(() => void updateSW(true)) })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
void load()
prepareSounds()
