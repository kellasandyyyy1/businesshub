/**
 * Where the app is mounted. The landing page owns "/", the app everything
 * under this. React Router takes it as its basename, so in-app paths
 * ("/settings") stay unprefixed; only code that reads or writes
 * window.location directly has to add or strip it.
 */
export const APP_BASE = '/webapp'

/** A browser pathname as the router sees it: "/webapp/settings" → "/settings". */
export function routerPathname(pathname = window.location.pathname) {
  if (pathname === APP_BASE) return '/'
  return pathname.startsWith(`${APP_BASE}/`) ? pathname.slice(APP_BASE.length) : pathname
}

/** A router path as a link the browser can open: "/settings" → "/webapp/settings". */
export function appHref(path = '/') {
  return `${APP_BASE}${path.startsWith('/') ? path : `/${path}`}`
}
