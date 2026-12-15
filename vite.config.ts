import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/** Interdit au navigateur tout échange avec un autre site, dans la version publiée. */
const onlyThisSite: Plugin = {
  name: 'only-this-site',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      injectTo: 'head-prepend',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'",
      },
    },
  ],
}

export default defineConfig({
  // Chemins relatifs : l'application marche dans n'importe quel dossier de GitHub Pages,
  // et son service worker ne contrôle que ce dossier.
  base: './',
  plugins: [
    react(),
    onlyThisSite,
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icone.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Mes ouvertures',
        short_name: 'Ouvertures',
        description: "Entraînement aux ouvertures d'échecs avec les noirs, sans connexion.",
        lang: 'fr',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f6f6fd',
        theme_color: '#f6f6fd',
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icone-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Nom de cache unique : d'autres sites partagent la même origine.
        cacheId: 'ouvertures-echecs-entrainement',
        globPatterns: ['**/*.{html,js,css,svg,png}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
