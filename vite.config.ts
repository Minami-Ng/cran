import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { NOM } from './src/marque'

/**
 * Interdit à la page publiée de communiquer avec un autre site : même en cas d'erreur dans le code,
 * les données ne peuvent pas partir ailleurs. Absent en local, où Vite a besoin de plus de liberté.
 */
const politiqueDeSecurite: Plugin = {
  name: 'cran-politique-de-securite',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'none'",
      },
      injectTo: 'head-prepend',
    },
  ],
}

const nomDansLaPage: Plugin = {
  name: 'cran-nom',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('__NOM__', NOM) },
}

export default defineConfig({
  // Nom du dépôt GitHub : le site est servi sous /cran/.
  base: '/cran/',
  plugins: [
    react(),
    nomDansLaPage,
    politiqueDeSecurite,
    // Rend l'app installable et la garde en mémoire sur le téléphone, pour l'ouvrir hors ligne.
    VitePWA({
      // Une nouvelle version s'installe en silence et s'affiche au lancement suivant.
      // Volontairement, la page n'est jamais rechargée pendant une séance.
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      workbox: {
        // Préfixe propre à cette app : une autre app partage la même adresse github.io.
        cacheId: 'cran',
        globPatterns: ['**/*.{html,js,css,png,svg,webmanifest}'],
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
      },
      manifest: {
        id: '/cran/',
        name: NOM,
        short_name: NOM,
        description: "Carnet d'entraînement pour athlète",
        lang: 'fr',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/cran/',
        scope: '/cran/',
        background_color: '#0d1424',
        theme_color: '#0d1424',
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  // Port fixe : le navigateur range les données par adresse, un autre port montrerait une base vide.
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
})
