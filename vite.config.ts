import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

// Les dessins du kit portent quelques attributs style="stroke-width:…". On autorise exactement ceux-là,
// par leur empreinte, plutôt que tous les styles en ligne.
// Le splash (src/splash/splash.html) a en plus une balise <style> dans son dessin : autorisée de la même façon.
const drawings = [
  ...readdirSync('src/art').filter((f) => f.endsWith('.svg')).map((f) => readFileSync(`src/art/${f}`, 'utf8')),
  readFileSync('src/splash/splash.html', 'utf8'),
]
const artStyles = [
  ...new Set(
    drawings.flatMap((text) => [
      ...[...text.matchAll(/style="([^"]*)"/g)].map((m) => m[1]),
      ...[...text.matchAll(/<style>([^<]*)<\/style>/g)].map((m) => m[1]),
    ]),
  ),
]
  .map((v) => `'sha256-${createHash('sha256').update(v).digest('base64')}'`)
  .join(' ')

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
        content: `default-src 'self'; style-src 'self' 'unsafe-hashes' ${artStyles}; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'`,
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
        name: 'Dragonnet',
        short_name: 'Dragonnet',
        description: "Dragonnet : tes ouvertures d'échecs",
        lang: 'fr',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        // Même bleu que le splash : pas de flash entre l'écran de démarrage et l'application.
        background_color: '#2d3187',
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
        globPatterns: ['**/*.{html,js,css,svg,png,woff2,mp3}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
