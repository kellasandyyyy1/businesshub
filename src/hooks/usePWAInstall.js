import { useSyncExternalStore } from 'react'

/** Running from the home screen rather than a browser tab. */
const standalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true)

const isIOSDevice = () =>
  typeof navigator !== 'undefined' &&
  (/iphone|ipad|ipod/i.test(navigator.userAgent) ||
    // iPadOS 13+ reports itself as a Mac; only the touch screen gives it away.
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))

/*
 * Chrome fires `beforeinstallprompt` once, shortly after the page loads. A
 * hook that only starts listening when Settings opens has already missed it,
 * so the event is caught here, when this module is first imported (main.jsx
 * does that before the app renders), and kept for whoever asks later.
 */
let state = {
  prompt: null,
  isInstalled: standalone(),
  isIOS: isIOSDevice(),
}
const listeners = new Set()

const set = (patch) => {
  state = { ...state, ...patch }
  listeners.forEach((fn) => fn())
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    set({ prompt: e })
  })
  window.addEventListener('appinstalled', () => set({ isInstalled: true, prompt: null }))
  window
    .matchMedia('(display-mode: standalone)')
    .addEventListener?.('change', (e) => e.matches && set({ isInstalled: true }))
}

const subscribe = (fn) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
const getSnapshot = () => state

async function triggerInstall() {
  const { prompt } = state
  if (!prompt) return 'unavailable'
  prompt.prompt()
  const { outcome } = await prompt.userChoice
  // The event is single-use either way.
  set({ prompt: null, ...(outcome === 'accepted' ? { isInstalled: true } : {}) })
  return outcome
}

/**
 * Everything the install controls need to know.
 *
 * iOS never fires an install prompt, so there the only honest option is to
 * explain the manual steps instead of offering a button that cannot work.
 */
export function usePWAInstall() {
  const s = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  return {
    canInstall: Boolean(s.prompt) && !s.isInstalled,
    isInstalled: s.isInstalled,
    isIOS: s.isIOS && !s.isInstalled,
    triggerInstall,
  }
}

export default usePWAInstall
