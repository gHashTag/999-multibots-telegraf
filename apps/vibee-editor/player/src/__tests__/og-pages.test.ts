import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import * as OG from '../../../../../scripts/og-pages.mjs'

/**
 * ONE PREVIEW CARD PER PAGE (owner, 2027-01-02: "make them unique for each
 * page, in our brand book style" — the brand book is gHashTag/t27
 * the brand book of gHashTag/t27, card vf_brand, and the card is set from
 * its tokens).
 *
 * The table lives in scripts/og-pages.mjs; index.html carries the home card;
 * the nginx template carries a sub_filter block per page, generated from the
 * table; the PNGs under public/og/ are rendered from the same words
 * (`node scripts/render-og.mjs`). This file is where the three meet: it
 * fails when any one of them has parted from the table.
 */

const PLAYER = path.resolve(__dirname, '../..')
const ROOT = path.resolve(PLAYER, '../../..')
const HTML = fs.readFileSync(path.join(PLAYER, 'index.html'), 'utf8')
const NGINX = fs.readFileSync(
  path.join(ROOT, 'apps/vibee-editor/nginx/default.conf.template'),
  'utf8'
)

/** The attribute `content` of the one <meta> with this name/property. */
function meta(attr: 'name' | 'property', key: string): string {
  const all = [
    ...HTML.matchAll(
      new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`, 'g')
    ),
  ]
  expect(all, `exactly one <meta ${attr}="${key}">`).toHaveLength(1)
  return all[0][1]
}

describe('every page has its own preview card', () => {
  it('the shell carries the home card, big-image sized', () => {
    expect(meta('property', 'og:image')).toBe(OG.imageUrl(OG.HOME))
    expect(meta('property', 'og:image:width')).toBe(String(OG.CARD_W))
    expect(meta('property', 'og:image:height')).toBe(String(OG.CARD_H))
    expect(meta('name', 'twitter:card')).toBe('summary_large_image')
    expect(meta('name', 'twitter:image')).toBe(OG.imageUrl(OG.HOME))
    expect(meta('name', 'twitter:title')).toBe(OG.HOME.title)
    expect(meta('property', 'og:title')).toBe(OG.HOME.title)
  })

  it('no two pages say the same line', () => {
    const titles = new Set(OG.ALL.map(p => p.title))
    const images = new Set(OG.ALL.map(p => OG.imageSrc(p)))
    expect(titles.size).toBe(OG.ALL.length)
    expect(images.size).toBe(OG.ALL.length)
  })

  it('every card is a PNG of the size the shell promises', () => {
    for (const p of OG.ALL) {
      const png = fs.readFileSync(path.join(PLAYER, 'public', OG.imageSrc(p)))
      expect(png.subarray(1, 4).toString(), p.slug).toBe('PNG')
      expect(png.readUInt32BE(16), p.slug).toBe(OG.CARD_W)
      expect(png.readUInt32BE(20), p.slug).toBe(OG.CARD_H)
    }
  })

  it('the nginx block is byte for byte what the table generates', () => {
    const inTemplate =
      /# =+ OG PAGES BEGIN[^\n]*\n([\s\S]*?)\n\s{4}# =+ OG PAGES END/.exec(
        NGINX
      )?.[1]
    expect(
      inTemplate,
      'OG block present between the markers'
    ).not.toBeUndefined()
    expect(inTemplate).toBe(OG.nginxBlock())
  })

  it('every card names a route the app declares', () => {
    const app = fs.readFileSync(path.join(PLAYER, 'src/App.tsx'), 'utf8')
    for (const p of OG.PAGES)
      expect(app, p.loc).toMatch(new RegExp(`path="${p.loc}(/\\*)?"`))
  })

  it('every address the sitemap lists gets its own card', () => {
    const listed = [
      ...fs
        .readFileSync(path.join(PLAYER, 'public/sitemap.xml'), 'utf8')
        .matchAll(/<loc>https:\/\/app\.t27\.ai([^<]+)<\/loc>/g),
    ].map(m => m[1])
    const covered = new Set(OG.ALL.map(p => p.loc))
    for (const at of listed) expect(covered.has(at), at).toBe(true)
  })

  it('the card is set from the brand book, not from taste', () => {
    const html = OG.htmlFor(OG.PAGES[0], 1)
    // vf_brand.t27: black ground, white text, accents, card border 0x333333.
    for (const token of [
      OG.INK.ground,
      OG.INK.text,
      OG.INK.muted,
      OG.INK.border,
    ])
      expect(html).toContain(token)
    expect(html).toContain('Outfit')
    expect(html).toContain('JetBrains Mono')
    // The mark is the 27-piece triangle of public/favicon.svg.
    expect(OG.trianglePaths()).toHaveLength(27)
    expect(html.match(/<path\b/g)?.length).toBe(27)
  })
})
