import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const manifest = {
  name: 'Энергия дома: мой домашний помощник',
  short_name: 'Энергия дома',
  description: 'Твой дом. Твои планы. Твой уют. Бесплатный домашний помощник без регистрации.',
  lang: 'ru',
  start_url: '/',
  scope: '/',
  display: 'standalone' as const,
  orientation: 'portrait' as const,
  background_color: '#F5F0E7',
  theme_color: '#F5F0E7',
  icons: [
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}

// Отдельные статические манифесты для каждого выбранного талисмана.
const mascotManifests = new Map(
  ['house', 'cat', 'dog', 'bird', 'lion', 'bunny', 'fox', 'hedgehog', 'carrot', 'tomato', 'avocado', 'broccoli'].map((id) => [
    `manifest-${id}.webmanifest`,
    JSON.stringify({
      ...manifest,
      icons: [
        { src: `/icons/${id}-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: `/icons/${id}-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: `/icons/${id}-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    }),
  ]),
)

// Сайт живёт в корне https://energiya-doma.github.io/
export default defineConfig({
  base: '/',
  plugins: [
    react(),
    {
      name: 'mascot-manifests',
      generateBundle() {
        for (const [fileName, source] of mascotManifests) {
          this.emitFile({ type: 'asset', fileName, source })
        }
      },
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const name = (req.url ?? '').split('?')[0].slice(1)
          const source = mascotManifests.get(name)
          if (!source) return next()
          res.setHeader('Content-Type', 'application/manifest+json')
          res.end(source)
        })
      },
    },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'images.json', 'fonts/nunito.ttf', 'images/*.webp'],
      manifest,
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ttf,json,webmanifest}'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
