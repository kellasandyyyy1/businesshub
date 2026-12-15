/**
 * Renders the social share image, public/og.png (1200 x 630), from og.html.
 *
 *   npm run dev
 *   npm run capture:og
 *
 * Run after capture:screens, since the card shows a real phone screenshot.
 */
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const BASE = process.env.DUAL_URL ?? 'http://localhost:5173'

const browser = await chromium.launch({ channel: process.env.DUAL_BROWSER ?? 'chrome' })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'light' })
await page.goto(`${BASE}/scripts/landing/og.html`, { waitUntil: 'networkidle' })
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: join(root, 'public', 'og.png'), type: 'png' })
await browser.close()
console.log('wrote public/og.png')
