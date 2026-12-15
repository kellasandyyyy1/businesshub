/**
 * Dual landing page behaviour. Vanilla, no framework, no app code: this file
 * and landing.css are the whole page bundle.
 */
// The app's own face (Inter with its optical-size axis) for non-Apple
// devices; Apple devices use SF Pro through -apple-system, as the app does.
import '@fontsource-variable/inter/opsz.css'
import './landing.css'

const root = document.documentElement
const body = document.body
body.classList.add('lp-js')

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
const $ = (sel, el = document) => el.querySelector(sel)
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)]

/* ---- Returning visitor ------------------------------------------------------
   The app writes dual-onboarded once setup is done. Same origin, so the
   landing can read it. Browser users are never redirected, only told. */
try {
  if (localStorage.getItem('dual-onboarded') === '1') {
    for (const el of $$('[data-open-label]')) el.textContent = 'Go to your dashboard'
  }
} catch {
  // Storage blocked: keep the first-visit wording.
}

for (const el of $$('[data-year]')) el.textContent = String(new Date().getFullYear())

/* ---- Nav: translucent once the page has moved ------------------------------ */
const nav = $('[data-nav]')
const onScroll = () => nav.toggleAttribute('data-scrolled', window.scrollY > 8)
onScroll()
window.addEventListener('scroll', onScroll, { passive: true })

/* ---- Dialog helper: focus in, Escape out, focus back ------------------------ */
function dialog(el, { onClose } = {}) {
  let opener = null
  const focusables = () =>
    $$('a[href], button:not([disabled]):not([tabindex="-1"]), [tabindex="0"]', el).filter(
      (n) => n.offsetParent !== null,
    )
  const onKey = (e) => {
    if (e.key === 'Escape') close()
    if (e.key !== 'Tab') return
    const list = focusables()
    if (!list.length) return
    const first = list[0]
    const last = list[list.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }
  function open(from) {
    opener = from ?? document.activeElement
    el.hidden = false
    body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey)
    requestAnimationFrame(() => focusables()[0]?.focus())
  }
  function close() {
    if (el.hidden) return
    el.hidden = true
    body.style.overflow = ''
    document.removeEventListener('keydown', onKey)
    onClose?.()
    opener?.focus?.()
  }
  return { open, close }
}

/* ---- In-page links ---------------------------------------------------------------
   Sections below the fold skip rendering until they are near (content-
   visibility in landing.css), so their heights are estimates and a jump to
   #faq would land in the wrong place. A jump renders everything first, then
   scrolls once the real heights are known. */
function jumpTo(hash, { push = true } = {}) {
  const target = hash.length > 1 && document.getElementById(hash.slice(1))
  if (!target) return false
  body.classList.add('lp-allvisible')
  requestAnimationFrame(() => {
    target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' })
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
    target.focus({ preventScroll: true })
    if (push) history.pushState(null, '', hash)
  })
  return true
}
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="#"]')
  if (!link || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return
  if (jumpTo(link.getAttribute('href'))) e.preventDefault()
})
if (location.hash) jumpTo(location.hash, { push: false })
window.addEventListener('popstate', () => location.hash && jumpTo(location.hash, { push: false }))

/* ---- Phone menu ---------------------------------------------------------------- */
const menuEl = $('[data-menu]')
const menuBtn = $('[data-menu-open]')
const menu = dialog(menuEl, { onClose: () => menuBtn.setAttribute('aria-expanded', 'false') })
menuBtn.addEventListener('click', () => {
  menuBtn.setAttribute('aria-expanded', 'true')
  menu.open(menuBtn)
})
$('[data-menu-close]').addEventListener('click', () => menu.close())
for (const link of $$('[data-menu-link]')) link.addEventListener('click', () => menu.close())
// Widening past the phone layout closes it, so it never lingers.
matchMedia('(min-width: 768px)').addEventListener('change', (e) => e.matches && menu.close())

/* ---- Install ------------------------------------------------------------------
   Chrome and Edge hand over beforeinstallprompt: show the button, prompt on
   tap. iOS Safari has no prompt, so the button opens the manual steps. In-app
   browsers (Facebook, Instagram, TikTok) cannot install at all: say so. */
const installBtns = $$('[data-install]')
const inAppHints = $$('[data-inapp-hint]')
const ua = navigator.userAgent
const isInApp = /FBAN|FBAV|FB_IAB|Instagram|musical_ly|Bytedance|TikTok|Line\//i.test(ua)
const isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isIOSSafari = isIOS && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)
let deferredPrompt = null

const showInstall = (show) => {
  for (const b of installBtns) b.hidden = !show
}

const iosSheet = dialog($('[data-ios-sheet]'))
for (const b of $$('[data-ios-close]')) b.addEventListener('click', () => iosSheet.close())

if (isInApp) {
  for (const h of inAppHints) h.hidden = false
} else if (isIOSSafari) {
  showInstall(true)
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  deferredPrompt = e
  if (!isInApp) showInstall(true)
})
window.addEventListener('appinstalled', () => {
  deferredPrompt = null
  showInstall(false)
})
for (const b of installBtns) {
  b.addEventListener('click', async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt()
      await deferredPrompt.userChoice.catch(() => null)
      deferredPrompt = null
      showInstall(false)
    } else if (isIOSSafari) {
      iosSheet.open(b)
    }
  })
}

/* ---- Hero: Business | Personal ------------------------------------------------- */
const switcher = $('[data-mode-switch]')
const stage = $('[data-mode-stage]')
const options = $$('[data-mode]', switcher)
let userTouched = false

function setMode(mode, { focus = false } = {}) {
  stage.dataset.active = mode
  for (const o of options) {
    const on = o.dataset.mode === mode
    o.setAttribute('aria-checked', String(on))
    o.tabIndex = on ? 0 : -1
    if (on && focus) o.focus()
  }
}
for (const o of options) {
  o.addEventListener('click', () => {
    userTouched = true
    setMode(o.dataset.mode)
  })
}
switcher.addEventListener('keydown', (e) => {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
  if (!step) return
  e.preventDefault()
  userTouched = true
  const i = options.findIndex((o) => o.getAttribute('aria-checked') === 'true')
  setMode(options[(i + step + options.length) % options.length].dataset.mode, { focus: true })
})

// Plays once: shows Personal, comes back to Business, then hands over.
if (!reduceMotion.matches) {
  const play = () => {
    setTimeout(() => {
      if (userTouched) return
      setMode('personal')
      setTimeout(() => !userTouched && setMode('business'), 2400)
    }, 1800)
  }
  if (document.readyState === 'complete') play()
  else window.addEventListener('load', play, { once: true })
}

/* ---- Two modes: pinned phone on desktop -------------------------------------------
   The phone is position: sticky (CSS). This only names which step is in the
   middle of the screen, so the right screen shows. No scroll-jacking. */
const pinStage = $('[data-pin-stage]')
const steps = $$('[data-pin-step]')
const wide = matchMedia('(min-width: 1024px)')
let pinObserver = null

function watchSteps() {
  pinObserver?.disconnect()
  pinObserver = null
  if (!wide.matches) return
  pinObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const key = entry.target.dataset.pinStep
        pinStage.dataset.active = key
        for (const s of steps) s.toggleAttribute('data-current', s === entry.target)
      }
    },
    { rootMargin: '-45% 0px -45% 0px' },
  )
  for (const s of steps) pinObserver.observe(s)
}
steps[0]?.setAttribute('data-current', '')
watchSteps()
wide.addEventListener('change', watchSteps)

/* ---- Ask Dual: the chat demo ----------------------------------------------------------
   Types the message, shows the confirm card, presses Save, says Saved, and
   loops. Runs only while on screen; still and finished under reduced motion. */
const chat = $('[data-chat]')
const chatText = $('[data-chat-text]')
const MESSAGE = chatText.textContent

if (reduceMotion.matches) {
  chat.dataset.phase = 'shown'
} else {
  chat.dataset.phase = 'idle'
  chatText.textContent = ''
  let running = false
  let timer = null
  const wait = (ms) =>
    new Promise((resolve) => {
      timer = setTimeout(resolve, ms)
    })

  async function loop() {
    while (running) {
      chat.dataset.phase = 'idle'
      chatText.textContent = ''
      await wait(700)
      chat.dataset.phase = 'typing'
      for (let i = 1; i <= MESSAGE.length && running; i++) {
        chatText.textContent = MESSAGE.slice(0, i)
        await wait(70 + Math.random() * 60)
      }
      await wait(500)
      if (!running) break
      chat.dataset.phase = 'shown'
      await wait(2200)
      if (!running) break
      chat.dataset.phase = 'pressing'
      await wait(180)
      chat.dataset.phase = 'saved'
      await wait(2400)
    }
  }

  new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting && !running) {
        running = true
        loop()
      } else if (!entry.isIntersecting && running) {
        running = false
        clearTimeout(timer)
        // Pausing mid-word would leave a half-typed bubble on screen; the
        // finished card is the better resting state.
        chatText.textContent = MESSAGE
        chat.dataset.phase = 'shown'
      }
    },
    { threshold: 0.35 },
  ).observe(chat)
}

/* ---- FAQ: one open at a time ------------------------------------------------------------ */
const qas = $$('[data-accordion] button[aria-controls]')
for (const btn of qas) {
  btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') !== 'true'
    for (const other of qas) {
      other.setAttribute('aria-expanded', 'false')
      document.getElementById(other.getAttribute('aria-controls')).hidden = true
    }
    btn.setAttribute('aria-expanded', String(open))
    document.getElementById(btn.getAttribute('aria-controls')).hidden = !open
  })
}

/* ---- Reveal on enter: once each, a short stagger within a group ----------------------- */
if (!reduceMotion.matches && 'IntersectionObserver' in window) {
  const groups = new Map()
  for (const el of $$('[data-reveal]')) {
    const parent = el.parentElement
    const i = groups.get(parent) ?? 0
    groups.set(parent, i + 1)
    el.style.setProperty('--i', String(Math.min(i, 3)))
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.setAttribute('data-shown', '')
        io.unobserve(entry.target)
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  )
  for (const el of $$('[data-reveal]')) io.observe(el)
} else {
  for (const el of $$('[data-reveal]')) el.setAttribute('data-shown', '')
}

root.dataset.ready = ''
