import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Relative base: the build works under any path, e.g. https://<user>.github.io/<repo>/
export default defineConfig({
  base: './',
  plugins: [
    VitePWA({
      registerType: 'prompt', // show "Neue Version – neu laden" instead of reloading under the user
      injectRegister: false, // registered in src/pwa.ts
      includeManifestIcons: false, // the icons are already in globPatterns
      manifest: {
        id: './',
        name: 'Promille-Rechner',
        short_name: 'Promille',
        description: 'Geschätzter Blutalkohol für einen Abend: Getränke eintragen, Verlauf, Prognosen und Risiko sehen.',
        lang: 'de',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        // The manifest takes one color each. Light and dark theme colors are set
        // with <meta name="theme-color" media="..."> in index.html.
        theme_color: '#fffdf8',
        background_color: '#fffdf8',
        categories: ['health', 'lifestyle', 'utilities'],
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
      workbox: {
        // precache everything the app needs (woff fallbacks are not needed: all targets load woff2)
        globPatterns: ['**/*.{html,js,css,svg,png,woff2}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
