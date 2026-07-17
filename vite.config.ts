import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const THIRTY_DAYS = 60 * 60 * 24 * 30

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['robots.txt', 'icons/*.png', 'licenses/models.json'],
      manifest: {
        name: 'Acuario Virtual',
        short_name: 'Acuario 3D',
        description:
          'Explora un ecosistema acuático interactivo desde el interior de un túnel submarino.',
        lang: 'es-MX',
        theme_color: '#020b1c',
        background_color: '#020b1c',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ],
        screenshots: [
          {
            src: '/screenshots/desktop.png',
            sizes: '1440x900',
            type: 'image/png',
            form_factor: 'wide',
            label: 'Recorrido submarino en escritorio'
          },
          {
            src: '/screenshots/mobile.png',
            sizes: '1024x2216',
            type: 'image/png',
            form_factor: 'narrow',
            label: 'Recorrido submarino en móvil'
          }
        ]
      },
      workbox: {
        // Precache: app shell + modelos esenciales (los GLB de Pokémon pesan < 0.5 MB c/u).
        globPatterns: ['**/*.{js,css,html,png,svg,json,glb}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /\/models\/pokemon\/.*\.glb$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'pokemon-models',
              expiration: { maxEntries: 20, maxAgeSeconds: THIRTY_DAYS }
            }
          },
          {
            urlPattern: /\/models\/environment\/.*\.glb$/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'environment-models',
              expiration: { maxEntries: 30, maxAgeSeconds: THIRTY_DAYS, purgeOnQuotaError: true }
            }
          }
        ]
      }
    })
  ]
})
