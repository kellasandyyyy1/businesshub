/**
 * Layout checks for the landing page.
 *
 *   npm run dev   (or npm run preview after a build)
 *   node scripts/landing/check-landing.mjs [outDir]
 *
 * At every test width, light and dark: no horizontal scroll, every image
 * has alt text, one h1, tap targets at least 44px. Writes full-page
 * screenshots to outDir when given.
 */
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const BASE = process.env.DUAL_URL ?? 'http://localhost:5173'
const WIDTHS = [360, 390, 430, 768, 1024, 1280, 1440, 1920]
const outDir = process.argv[2]

const browser = await chromium.launch({ channel: process.env.DUAL_BROWSER ?? 'chrome' })
let failures = 0
if (outDir) await mkdir(outDir, { recursive: true })

for (const theme of ['light', 'dark']) {
  for (const width of WIDTHS) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      colorScheme: theme,
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
    })
    const page = await context.newPage()
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
    const report = await page.evaluate(() => {
      const overflow = document.documentElement.scrollWidth - window.innerWidth
      const wide = [...document.querySelectorAll('body *')]
        .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1 && el.offsetParent !== null)
        .slice(0, 5)
        .map((el) => `${el.tagName.toLowerCase()}.${el.className}`)
      const noAlt = [...document.querySelectorAll('img')].filter((img) => !img.hasAttribute('alt')).length
      const h1 = document.querySelectorAll('h1').length
      const small = [...document.querySelectorAll('a[href], button')]
        .filter((el) => el.offsetParent !== null && !el.closest('[hidden]'))
        .filter((el) => !el.closest('.lp-chat'))
        .filter((el) => {
          const r = el.getBoundingClientRect()
          return r.width > 0 && (r.height < 44 || r.width < 44)
        })
        .map((el) => el.textContent.trim().slice(0, 30) || el.getAttribute('aria-label'))
      return { overflow, wide, noAlt, h1, small }
    })
    const bad = report.overflow > 0 || report.noAlt || report.h1 !== 1 || report.small.length
    if (bad) failures++
    console.log(`${theme} ${width}: overflow ${report.overflow}px, h1 ${report.h1}, imgs without alt ${report.noAlt}, small targets ${JSON.stringify(report.small)}${report.overflow > 0 ? ` wide: ${report.wide.join(', ')}` : ''}`)
    if (outDir) await page.screenshot({ path: join(outDir, `landing-${theme}-${width}.png`), fullPage: true })
    await context.close()
  }
}

await browser.close()
process.exit(failures ? 1 : 0)
