/**
 * Captures the real app screens the landing page shows.
 *
 *   npm run dev            (in another terminal)
 *   npm run capture:screens
 *
 * Each run opens a throwaway browser profile, seeds it with the invented demo
 * dataset in seed.js, and photographs the app at 2x: phone (390 wide) and
 * desktop (1440 wide), light and dark. The PNGs are encoded to AVIF and WebP
 * in public/landing/. Uses the Chrome or Edge already installed, so nothing
 * is downloaded.
 *
 * Env: DUAL_URL (default http://localhost:5173), DUAL_BROWSER (chrome|msedge).
 */
import { mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const out = join(root, 'public', 'landing')
const BASE = process.env.DUAL_URL ?? 'http://localhost:5173'

const SHOTS = {
  phone: [
    { name: 'm-business', path: '/', profile: 'business' },
    { name: 'm-personal', path: '/personal', profile: 'personal' },
    { name: 'm-invoices', path: '/invoices', profile: 'business' },
    { name: 'm-goals', path: '/personal/goals', profile: 'personal' },
    { name: 'm-networth', path: '/personal/net-worth', profile: 'personal' },
    { name: 'm-cashflow', path: '/cashflow', profile: 'business' },
    { name: 'm-budgets', path: '/personal/budgets', profile: 'personal' },
  ],
  desktop: [
    { name: 'd-business', path: '/', profile: 'business' },
    { name: 'd-personal', path: '/personal', profile: 'personal' },
    { name: 'd-invoices', path: '/invoices', profile: 'business' },
    { name: 'd-budgets', path: '/personal/budgets', profile: 'personal' },
  ],
}

const VIEWPORTS = {
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1440, height: 900 } },
}

/** Final pixel widths written for each kind; srcset picks between them. */
const WIDTHS = { phone: [780], desktop: [1440, 2400] }

async function launch() {
  const channels = process.env.DUAL_BROWSER ? [process.env.DUAL_BROWSER] : ['chrome', 'msedge']
  for (const channel of channels) {
    try {
      return await chromium.launch({ channel })
    } catch {
      // Try the next installed browser.
    }
  }
  throw new Error('No Chrome or Edge found. Set DUAL_BROWSER to an installed channel.')
}

async function encode(png, name, kind, theme) {
  for (const width of WIDTHS[kind]) {
    const suffix = WIDTHS[kind].length > 1 ? `-${width}` : ''
    const file = join(out, `${name}-${theme}${suffix}`)
    const img = sharp(png).resize({ width, withoutEnlargement: true })
    await img.clone().avif({ quality: 58, effort: 6 }).toFile(`${file}.avif`)
    await img.clone().webp({ quality: 80, effort: 6 }).toFile(`${file}.webp`)
  }
}

async function main() {
  await mkdir(out, { recursive: true })
  const browser = await launch()

  for (const kind of Object.keys(SHOTS)) {
    for (const theme of ['light', 'dark']) {
      const context = await browser.newContext({
        ...VIEWPORTS[kind],
        deviceScaleFactor: 2,
        colorScheme: theme,
        reducedMotion: 'reduce',
        // The worker would serve a cached shell from an earlier run.
        serviceWorkers: 'block',
        locale: 'en-PH',
        timezoneId: 'Asia/Manila',
      })
      const page = await context.newPage()
      await page.goto(`${BASE}/webapp/`, { waitUntil: 'networkidle' })
      await page.evaluate(async () => {
        const { seedDemo } = await import('/scripts/landing/seed.js')
        await seedDemo()
      })

      for (const shot of SHOTS[kind]) {
        await page.evaluate((p) => localStorage.setItem('dual-active-profile', p), shot.profile)
        await page.goto(`${BASE}/webapp${shot.path}`, { waitUntil: 'networkidle' })
        await page.waitForTimeout(900)
        const png = await page.screenshot({ type: 'png' })
        await encode(png, shot.name, kind, theme)
        console.log(`captured ${shot.name} ${theme}`)
      }
      await context.close()
    }
  }

  await browser.close()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
