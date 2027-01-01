/// <reference types="vitest/config" />
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath } from 'node:url'

// VITE_ROUTER=memoire produit un aperçu en trois fichiers, consultable dans un cadre isolé (sans service worker ni adresse).
const apercu = process.env.VITE_ROUTER === 'memoire'

/** Tous les navigateurs visés lisent le woff2 : les anciens formats de KaTeX ne sont pas livrés. */
const woff2Seulement = { name: 'woff2-seulement', enforce: 'pre' as const, transform: (code: string, id: string) => (/katex.*\.css/.test(id) ? { code: code.replace(/,url\([^)]*\.(woff|ttf)\) format\("[a-z]+"\)/g, ''), map: null } : undefined) }
const pageApercu = { name: 'page-apercu', transformIndexHtml: (h: string) => (apercu ? h.replace(', viewport-fit=cover', '').replace(/\s*<link rel="(icon|apple-touch-icon)"[^>]*>/g, '').replace('</title>', '</title>\n    <meta name="claude:search" content="Aperçu de NekaLycee, application de révision pour le lycée malien. On y choisit sa classe, de la 10e à la Terminale, puis on consulte les cours, la bibliothèque, un simulateur d’examen et un palmarès de lycées fictifs. Interface en français, blanche et bleue, avec une ligne de marge orange.">') : h) }

export default defineConfig({
  base: apercu ? './' : '/',
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: { outDir: apercu ? 'dist-apercu' : 'dist', target: 'es2022', ...(!apercu && { rolldownOptions: { output: { chunkFileNames: (c) => (c.facadeModuleId?.includes('/contenu/') ? 'assets/lot-[name]-[hash].js' : 'assets/[name]-[hash].js') } } }), ...(apercu && { assetsInlineLimit: 200_000, cssCodeSplit: false, copyPublicDir: false, rolldownOptions: { output: { codeSplitting: false } } }) },
  plugins: [
    woff2Seulement,
    pageApercu,
    react(),
    VitePWA({
      disable: apercu,
      registerType: 'prompt',
      manifest: {
        name: 'NekaLycee',
        short_name: 'NekaLycee',
        description: 'Les cours, les sujets et les corrigés de ta classe, rangés par chapitre.',
        lang: 'fr', dir: 'ltr', start_url: '/', scope: '/', display: 'standalone',
        background_color: '#F5F7FC', theme_color: '#F5F7FC',
        icons: [
          { src: '/icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icone-masque-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Les formules (KaTeX) sont mises en cache avec l'application : sans elles, un cours de maths est illisible hors connexion.
        globPatterns: ['**/*.{js,css,html,png,svg}', '**/radio-canada-latin*-wght-normal*.woff2', '**/KaTeX*.woff2'],
        // Chaque matière rédigée est un fichier à part : chargé et gardé à l'ouverture ou au téléchargement, jamais à l'installation.
        globIgnores: ['**/lot-*.js'],
        runtimeCaching: [{ urlPattern: /\/assets\/lot-.*\.js$/, handler: 'CacheFirst', options: { cacheName: 'lots', expiration: { maxEntries: 120 } } },
          // Les schémas des énoncés déjà vus restent lisibles hors connexion.
          { urlPattern: /\/annales\/.*\.webp$/, handler: 'CacheFirst', options: { cacheName: 'figures', expiration: { maxEntries: 300 } } }],
        navigateFallback: '/index.html',
      },
    }),
  ],
  test: { environment: 'node', include: ['tests/**/*.test.ts', 'src/**/*.test.ts'] },
})
