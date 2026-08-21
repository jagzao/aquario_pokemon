import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['robots.txt', 'icons/*.png', 'licenses/models.json'],
      manifest: {
        id: '/',
        lang: 'es-MX',
        name: 'Acuario Virtual',
        short_name: 'Acuario 3D',
        description: 'Explora criaturas acuáticas en 3D. Proyecto escolar no oficial.',
        theme_color: '#01050b',
        background_color: '#01050b',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        categories: ['education', 'entertainment'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,json,glb}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /\/models\/pokemon\/.*\.glb$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'pokemon-models',
              expiration: { maxEntries: 20 }
            }
          }
        ]
      }
    })
  ]
})
