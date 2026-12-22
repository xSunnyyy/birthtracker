import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'
import vercel from './vercel.json' with { type: 'json' }

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false, // src/pwa.ts registers it, so nothing reloads unless someone taps Update.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      manifest: {
        id: '/',
        name: 'First Light',
        short_name: 'First Light',
        description: 'Medical details, deadlines and questions for the first weeks after birth.',
        start_url: '/',
        display: 'standalone',
        theme_color: '#E6F0EC',
        background_color: '#E6F0EC',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  // Preview and the browser tests run under the same security headers as the live site.
  preview: { headers: Object.fromEntries(vercel.headers[0].headers.map((h) => [h.key, h.value])) },
  test: { include: ['src/**/*.test.ts'] },
})
