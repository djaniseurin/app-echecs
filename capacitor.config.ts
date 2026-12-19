import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  // Identifiant de l'application Android : ne plus jamais le changer, sinon le téléphone
  // la verrait comme une nouvelle application et la progression serait perdue.
  appId: 'io.github.djaniseurin.dragonnet',
  appName: 'Dragonnet',
  webDir: 'dist',
  // Vue web transparente : avant que la page soit dessinée, on voit l'œuf du fond de la fenêtre.
  backgroundColor: '#00000000',
}

export default config
