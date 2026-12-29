import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: process.env.VITE_BASE_PATH || './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/icon-192.svg', 'icons/icon-512.svg', 'data/occasions-bank.json'],
      manifest: {
        name: 'پرورشیار | دفتر هوشمند معاونت پرورشی',
        short_name: 'پرورشیار',
        description: 'سامانه جامع، ماژولار و کاملاً آفلاین مدیریت فعالیت‌های پرورشی، تقویم مناسبت‌ها، انواع مسابقات و لیگ پرورشی مدارس',
        lang: 'fa',
        dir: 'rtl',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        theme_color: '#0f766e',
        background_color: '#f8fafc',
        icons: [
          {
            src: 'icons/icon-192.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          },
          {
            src: 'icons/icon-512.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,svg,png,json,woff2}'],
        globIgnores: ['**/version.json'],
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            urlPattern: /version\.json/i,
            handler: 'NetworkOnly'
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'google-fonts-stylesheets',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 }
            }
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-webfonts',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] }
            }
          },
          {
            urlPattern: /data\/occasions-bank\.json$/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'occasions-bank-cache'
            }
          }
        ]
      },
      devOptions: {
        enabled: false
      }
    })
  ]
});
