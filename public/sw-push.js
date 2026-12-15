/* Dual Finance, push delivery and the move to /webapp.
   Imported into the generated /sw.js (see vite.config.js), so one worker owns
   the "/" scope. Changing this file changes the worker, which is how a deploy
   reaches every client: bump SW_VERSION whenever the routing rules here move. */

// eslint-disable-next-line no-unused-vars
const SW_VERSION = '2026-12-15.webapp'

/** The app lives under /webapp; the landing page owns "/". */
const APP_BASE = '/webapp'

/**
 * Notification links arrive as app routes ("/invoices") from the client, or
 * already prefixed from a newer server. Both end up as a full app URL.
 */
function appUrl(link) {
  const path = typeof link === 'string' && link.startsWith('/') ? link : '/'
  if (path === APP_BASE || path.startsWith(`${APP_BASE}/`) || path.startsWith(`${APP_BASE}?`)) return path
  return `${APP_BASE}${path === '/' ? '/' : path}`
}

/** The same link as the in-app router sees it, without the base. */
function routerPath(link) {
  const full = appUrl(link)
  return full.slice(APP_BASE.length) || '/'
}

/** Written once the pages an older worker left behind have been moved. */
const MOVED_MARKER = 'dual-webapp-moved'

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      // A worker already active means this device ran an earlier build, whose
      // pages may be showing the old app at "/". A first visit has none, and
      // nothing to move.
      const marker = await caches.open(MOVED_MARKER)
      if (!self.registration.active) await marker.put('/__done', new Response('1'))
      await self.skipWaiting()
    })(),
  )
})

/**
 * Before this version the app answered every path, "/" included, from its
 * cached shell. A page still showing that old shell at a root path is moved,
 * once: "/" reloads into the landing page (which sends installed apps on to
 * /webapp/), any other old app path goes straight to its /webapp twin.
 */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim()
      const marker = await caches.open(MOVED_MARKER)
      if (await marker.match('/__done')) return
      await marker.put('/__done', new Response('1'))
      const windows = await self.clients.matchAll({ type: 'window' })
      for (const client of windows) {
        const url = new URL(client.url)
        if (url.origin !== self.location.origin) continue
        if (url.pathname.startsWith(`${APP_BASE}/`) || url.pathname === APP_BASE) continue
        if (url.pathname.startsWith('/api/')) continue
        const target = url.pathname === '/' ? `/${url.search}` : `${APP_BASE}${url.pathname}${url.search}`
        // navigate() only works on a client this worker controls; one it does
        // not control is already loading fresh from the network.
        if ('navigate' in client) client.navigate(target).catch(() => {})
      }
    })(),
  )
})

self.addEventListener('push', (event) => {
  if (!event.data) return

  let data
  try {
    data = event.data.json()
  } catch {
    data = { title: 'Dual Finance', body: event.data.text() }
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body || '',
      icon: data.icon || '/icons/icon-192.png',
      badge: data.badge || '/icons/icon-96.png',
      data: { link: appUrl(data.link) },
      // Same tag replaces the previous notification of that type instead of
      // stacking a second copy in the tray.
      tag: data.type || 'bfh-notification',
      renotify: false,
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const link = (event.notification.data && event.notification.data.link) || `${APP_BASE}/`

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      // An open app window moves to the page; a landing tab is not the app.
      for (const client of windowClients) {
        const path = new URL(client.url).pathname
        if ((path === APP_BASE || path.startsWith(`${APP_BASE}/`)) && 'focus' in client) {
          client.postMessage({ type: 'NAVIGATE', link: routerPath(link) })
          return client.focus()
        }
      }
      // Nothing open: launch the app straight at the page the alert refers to.
      return self.clients.openWindow(appUrl(link))
    }),
  )
})
