import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * Two pages share one origin:
 *   /          the marketing landing (index.html, static, no React)
 *   /webapp/   the app (webapp/index.html, a client-routed SPA)
 *
 * Vercel rewrites every /webapp/* path to the app's HTML (vercel.json). The
 * dev and preview servers need the same rule, or a reload on /webapp/settings
 * would 404 in MPA mode.
 */
function webappFallback() {
  const rewrite = (req, _res, next) => {
    const url = req.url ?? ''
    const path = url.split('?')[0]
    // Only page navigations: anything with an extension is a real file.
    if (/^\/webapp(\/|$)/.test(path) && !/\.[a-z0-9]+$/i.test(path)) {
      req.url = '/webapp/index.html'
    }
    // The legal pages, as vercel.json serves them.
    const legal = /^\/(privacy|terms)\/?$/.exec(path)
    if (legal) req.url = `/${legal[1]}/index.html`
    next()
  }
  return {
    name: 'dual-webapp-fallback',
    configureServer(server) {
      server.middlewares.use(rewrite)
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite)
    },
  }
}

/**
 * The static pages' stylesheets (landing, privacy, terms) are small, about
 * 7 KB gzipped, and block the first paint, so the built HTML carries them
 * inline: one round trip fewer before anything shows on a phone. The app is
 * left alone; its CSS is large and cached across visits.
 */
function inlineLandingCss() {
  return {
    name: 'dual-inline-landing-css',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const file = ctx.filename.replace(/\\/g, '/')
        const isLanding = file.endsWith('/index.html') && !/\/webapp\/index\.html$/.test(file)
        if (!ctx.bundle || !isLanding) return html
        return html.replace(/<link rel="stylesheet"[^>]*href="\/(assets\/[^"]+\.css)"[^>]*>/g, (tag, name) => {
          const asset = ctx.bundle[name]
          return asset?.type === 'asset' ? `<style>${asset.source}</style>` : tag
        })
      },
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  appType: 'mpa',
  build: {
    rollupOptions: {
      input: {
        landing: 'index.html',
        app: 'webapp/index.html',
        privacy: 'privacy/index.html',
        terms: 'terms/index.html',
      },
    },
  },
  plugins: [
    webappFallback(),
    inlineLandingCss(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // Deferred, so registering the worker never holds up the first paint.
      injectRegister: 'script-defer',
      includeAssets: ['favicon.svg', 'icons/*.png', 'screenshots/*.png'],
      // The manifest is hand-written in public/manifest.json.
      manifest: false,
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,json}'],
        // The landing page is network-first (below), never served from the
        // precache, so a deploy is visible on the next visit. Its screenshots
        // are large and only fetched by people reading the page, so they are
        // cached at runtime instead of being pushed to every app install.
        globIgnores: ['index.html', 'landing/**', 'og.png'],
        // The push handlers keep living in their own file and are pulled into
        // the generated worker, so a single worker owns the scope and does both
        // jobs. Registering two workers on "/" would have them fight over it.
        importScripts: ['/sw-push.js'],
        // Offline navigations inside the app get the app shell. Nothing else
        // does: "/" must never answer with the app, or a returning visitor
        // would see the app where the landing page belongs.
        navigateFallback: '/webapp/index.html',
        navigateFallbackAllowlist: [/^\/webapp/],
        navigateFallbackDenylist: [/^\/api/],
        runtimeCaching: [
          {
            // The landing page: the network when it answers, the last copy
            // when it does not (offline, or a dead connection after 3s).
            urlPattern: ({ request, url }) => request.mode === 'navigate' && url.pathname === '/',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'landing-pages',
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 4 },
            },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/landing/'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'landing-images',
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
          {
            // Answers go stale fast, so this is a short grace period for a
            // flaky connection rather than a real cache.
            urlPattern: /^https:\/\/api\.groq\.com/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'groq-api',
              networkTimeoutSeconds: 10,
              expiration: { maxEntries: 20, maxAgeSeconds: 60 },
            },
          },
        ],
      },
      devOptions: {
        enabled: true,
        navigateFallback: 'webapp/index.html',
        navigateFallbackAllowlist: [/^\/webapp/],
      },
    }),
  ],
})
