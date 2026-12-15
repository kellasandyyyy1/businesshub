/**
 * The legal pages (privacy, terms): the landing styles and face, nothing else.
 */
import '@fontsource-variable/inter/opsz.css'
import './landing.css'

for (const el of document.querySelectorAll('[data-year]')) el.textContent = String(new Date().getFullYear())
