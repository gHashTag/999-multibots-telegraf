// RENDER THE PREVIEW CARDS: the table in scripts/og-pages.mjs -> public/og/*.png
//
//   cd apps/vibee-editor/player && node scripts/render-og.mjs
//
// Playwright's chromium paints each card at exactly 1200x630 (the size a
// social preview asks for) with the same Google Fonts sheet index.html
// loads, so the card is set in Outfit and JetBrains Mono like the app.
// The PNGs are committed: the deploy ships them as static files, and
// player/src/__tests__/og-pages.test.ts demands they are there at that
// size, so a missing render fails the test, not the preview.

import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import {
  ALL,
  CARD_H,
  CARD_W,
  PLAYER,
  htmlFor,
  imageSrc,
} from '../../../../scripts/og-pages.mjs'

const OUT = join(PLAYER, 'public', 'og')
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch()
const page = await browser.newPage({
  viewport: { width: CARD_W, height: CARD_H },
})
for (const [i, p] of ALL.entries()) {
  await page.setContent(htmlFor(p, i), { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  const file = join(OUT, `og-${p.slug}.png`)
  await page.screenshot({ path: file })
  console.log(`${p.slug}: ${file}`)
}
await browser.close()
