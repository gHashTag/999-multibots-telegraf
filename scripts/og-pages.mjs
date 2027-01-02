// SPDX-License-Identifier: Apache-2.0
// THE PREVIEW CARD OF EVERY PAGE, IN ONE TABLE.
//
// Owner, 2027-01-02: the site's preview picture "is the old name — VIBEE!
// we are Trinity S3AI" — study the metadata and make the cards unique for
// every page, in the style of our brand book. A link sent in Telegram,
// WhatsApp or VK shows an image, a title and a description; the shell
// (player/index.html) carried one card for every route, so every page of
// the app shared one preview.
//
// This file is the one table of what each page says: the shell holds the
// home card, nginx rewrites the tags for every other page on the way out
// (apps/vibee-editor/nginx/default.conf.template), and the images are
// rendered from the same words. Three commands:
//
//   node scripts/og-pages.mjs nginx   -> the sub_filter block to paste
//   cd apps/vibee-editor/player && node scripts/render-og.mjs
//                                     -> public/og/*.png (playwright)
//   node scripts/og-pages.mjs html game
//                                     -> the card HTML, to look at it
//
// The brand words are the brand book: vf_brand in gHashTag/t27
// (black ground 0x000000, white text, accent green 0x00FF88, gold 0xFFD700,
// muted 0x888888, border 0x333333; Outfit for display, JetBrains Mono for
// the small line; the card radius 12). The mark is the t27 triangle of
// public/favicon.svg, 27 pieces, recoloured by the same law.
//
// player/src/__tests__/og-pages.test.ts pins all of it: the block in the
// nginx template must equal what this file generates, every card named
// here must exist as a 1200x630 PNG, and the addresses must be routes.

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
export const PLAYER = join(ROOT, 'apps/vibee-editor/player')
export const SITE_ORIGIN = 'https://app.t27.ai'
export const CARD_W = 1200
export const CARD_H = 630

/** Ground, text, accents, border: read from vf_brand.t27, not invented. */
export const INK = {
  ground: '#000000',
  text: '#FFFFFF',
  accent: '#00FF88',
  gold: '#FFD700',
  muted: '#888888',
  border: '#333333',
}

/** The home card: byte-for-byte what index.html says today. */
export const HOME = {
  slug: 'home',
  loc: '/',
  kicker: 'AGI GAME',
  title: 'AGI game — play, direct, earn',
  desc: 'Play, direct, earn: the core is a game, and the board is public',
}

/**
 * Every address public/sitemap.xml lists, plus the two the owner shares by
 * hand: /story (his bot opens it) and /game/account (his keys screen), and
 * /agents/connect (the MCP harness). The table order is the order of the
 * nginx blocks and of the card geometry.
 */
export const PAGES = [
  {
    slug: 'game',
    loc: '/game',
    kicker: 'THE BOARD',
    title: 'Direct the agents on a public board',
    desc: "The AGI game in play: your moves, the agents' moves, and a board anyone can read.",
  },
  {
    slug: 'account',
    loc: '/game/account',
    kicker: 'ACCOUNT',
    title: 'Your account: the game, the keys, the wallet',
    desc: 'Profile, TRI wallet and your own provider keys — one account for the app and the game.',
  },
  {
    slug: 'generate',
    loc: '/generate',
    kicker: 'GENERATE',
    title: 'From an idea to a clip',
    desc: 'Script, voice, lipsync, deck: a video for your channel, made from a sentence.',
  },
  {
    slug: 'blog',
    loc: '/blog',
    kicker: 'BLOG',
    title: 'The blog of TRINITY S³AI',
    desc: 'What we build and how we build it: the AGI game, the t27 language, the board.',
  },
  {
    slug: 'story',
    loc: '/story',
    kicker: 'STORY',
    title: 'Your story reel, one press',
    desc: 'Your face, your voice, any topic: a vertical reel cut for a story.',
  },
  {
    slug: 'agents',
    loc: '/agents',
    kicker: 'AGENTS',
    title: 'Every agent on your side',
    desc: 'Agents that write, sell and keep the board — pick one and open its dashboard.',
  },
  {
    slug: 'connect',
    loc: '/agents/connect',
    kicker: 'CONNECT',
    title: 'Connect your agent to us',
    desc: 'One MCP address, your key, the tool groups you allow: the connect screen for your agent.',
  },
  {
    slug: 'feed',
    loc: '/feed',
    kicker: 'FEED',
    title: 'The feed',
    desc: 'What the board is saying right now: posts, decks, the public life of the game.',
  },
  {
    slug: 'chat',
    loc: '/chat',
    kicker: 'CHAT',
    title: 'Chat with an agent',
    desc: 'One thread with your agent: it writes, you direct, the work lands on the board.',
  },
  {
    slug: 'search',
    loc: '/search',
    kicker: 'SEARCH',
    title: 'Search the app',
    desc: 'Find a page, a deck, a person on the board.',
  },
  {
    slug: 'templates',
    loc: '/templates',
    kicker: 'TEMPLATES',
    title: 'Templates for a deck',
    desc: 'Ready forms for a video. Pick one; the deck keeps the language you asked for.',
  },
  {
    slug: 'welcome',
    loc: '/welcome',
    kicker: 'WELCOME',
    title: 'The welcome road',
    desc: 'From a first look to your own agent, in three doors.',
  },
  {
    slug: 'learn',
    loc: '/learn',
    kicker: 'LEARN',
    title: 'Learn the game, then play it',
    desc: 'Lessons on the AGI game, the t27 language and the board.',
  },
  {
    slug: 'privacy',
    loc: '/privacy-policy',
    kicker: 'PRIVACY',
    title: 'Privacy policy',
    desc: 'What the app stores, who can read it, and how to have it removed.',
  },
  {
    slug: 'terms',
    loc: '/terms-service',
    kicker: 'TERMS',
    title: 'Terms of service',
    desc: 'The rules of the game and the app: accounts, tokens, payments, conduct.',
  },
]

export const ALL = [HOME, ...PAGES]

export const imageSrc = p => `/og/og-${p.slug}.png`
export const imageUrl = p => `${SITE_ORIGIN}${imageSrc(p)}`

/* ------------------------------------------------------------------ *
 * THE TAGS, AND WHAT NGINX HAS TO SWAP
 * ------------------------------------------------------------------ */

/** The one meta tag as index.html writes it. */
const tag = (attr, key, value) => `<meta ${attr}="${key}" content="${value}" />`

/** The seven tags every card changes; order is fixed and tested. */
const SWAPS = [
  ['property', 'og:title', 'title'],
  ['property', 'og:description', 'desc'],
  ['property', 'og:image', 'image'],
  ['name', 'description', 'desc'],
  ['name', 'twitter:title', 'title'],
  ['name', 'twitter:description', 'desc'],
  ['name', 'twitter:image', 'image'],
]

const valueOf = (p, what) => (what === 'image' ? imageUrl(p) : p[what])

/** The home tag and the page tag that replaces it, as index.html writes them. */
export const swapsFor = p =>
  SWAPS.map(([attr, key, what]) => [
    tag(attr, key, valueOf(HOME, what)),
    tag(attr, key, valueOf(p, what)),
  ])

/** nginx takes a quoted string; the tags are full of quotes. */
const q = s => `"${s.replace(/"/g, '\\"')}"`

export const nginxBlock = () =>
  PAGES.map(p =>
    [
      `    # og: ${p.loc} — "${p.title}"`,
      `    location ^~ ${p.loc} {`,
      '        sub_filter_once off;',
      ...swapsFor(p).map(
        ([from, to]) => `        sub_filter ${q(from)} ${q(to)};`
      ),
      '        try_files $uri $uri/ /index.html;',
      '    }',
    ].join('\n')
  ).join('\n\n')

/* ------------------------------------------------------------------ *
 * THE CARD, AS HTML AND AS PNG
 * ------------------------------------------------------------------ */

/** The 27 pieces of the t27 triangle, straight from public/favicon.svg. */
export const trianglePaths = () => {
  const svg = readFileSync(join(PLAYER, 'public', 'favicon.svg'), 'utf8')
  const pieces = svg.match(/<path\b[^>]*fill="#FFFFFF"[^>]*\/>/g)
  if (!pieces || pieces.length !== 27)
    throw new Error('favicon.svg is not the 27-piece triangle')
  return pieces
}

/**
 * The geometry is the index, so every card differs by a rule, not by taste:
 * green, gold, green across the pages; the mark turns 15 degrees per page;
 * the three door cards (welcome, learn, templates) sit a step smaller.
 * The title sets at 84 px, and at 72 px from 35 characters up — the box has
 * a fixed height, and a card that clips its own sentence says nothing true.
 */
export const cardStyle = (p, i) => ({
  accent: i % 2 === 0 ? INK.accent : INK.gold,
  turn: `${(i * 15) % 360}deg`,
  size: 300 + (i % 3) * 60,
  title: p.title.length > 34 ? 72 : 84,
})

/** The card page: 1200x630, the fonts the shell itself loads. */
export const htmlFor = (p, index) => {
  const { accent, turn, size, title: titleSize } = cardStyle(p, index)
  const pieces = trianglePaths()
    .map(s => s.replace(/fill="#FFFFFF"/g, `fill="${accent}"`))
    .join('\n')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;700;800&family=JetBrains+Mono:wght@500&display=swap">
<style>
  html, body { margin: 0; }
  body {
    width: ${CARD_W}px; height: ${CARD_H}px; overflow: hidden;
    background: ${INK.ground}; color: ${INK.text};
    font-family: Outfit, sans-serif; position: relative;
  }
  .frame { position: absolute; inset: 24px; border: 1px solid ${INK.border}; border-radius: 12px; }
  .wrap { position: absolute; left: 76px; top: 70px; right: ${size + 140}px; bottom: 148px; }
  .kicker {
    font: 500 22px/1 'JetBrains Mono', monospace; letter-spacing: 0.18em;
    text-transform: uppercase; color: ${accent};
  }
  h1 { font: 800 ${titleSize}px/1.06 Outfit, sans-serif; margin: 22px 0 0; letter-spacing: -0.01em; }
  p { font: 400 33px/1.4 Outfit, sans-serif; color: ${INK.muted}; margin: 24px 0 0; }
  .foot {
    position: absolute; left: 76px; bottom: 62px;
    font: 500 20px/1 'JetBrains Mono', monospace; letter-spacing: 0.14em;
    color: ${INK.muted}; text-transform: uppercase;
  }
  .foot b { color: ${INK.text}; font-weight: 500; }
  .mark { position: absolute; right: 68px; top: 50%; transform: translateY(-50%) rotate(${turn}); opacity: 0.92; }
</style></head><body>
  <div class="frame"></div>
  <div class="wrap">
    <div class="kicker">TRINITY S³AI · ${p.kicker}</div>
    <h1>${p.title}</h1>
    <p>${p.desc}</p>
  </div>
  <div class="foot"><b>TRINITY S³AI</b>&nbsp;&nbsp;app.t27.ai${p.loc === '/' ? '' : '&nbsp;&nbsp;' + p.loc}</div>
  <div class="mark"><svg width="${size}" height="${size}" viewBox="170 270 740 640" fill="none" xmlns="http://www.w3.org/2000/svg">
${pieces}
  </svg></div>
</body></html>
`
}

/* ------------------------------------------------------------------ *
 * CLI: nginx | html <slug>
 * ------------------------------------------------------------------ */

if (process.argv[1] && process.argv[1].endsWith('og-pages.mjs')) {
  const mode = process.argv[2]
  if (mode === 'nginx') {
    process.stdout.write(nginxBlock() + '\n')
  } else if (mode === 'html') {
    const i = ALL.findIndex(p => p.slug === process.argv[3])
    if (i < 0) {
      console.error(`no card named ${process.argv[3]}`)
      process.exit(1)
    }
    process.stdout.write(htmlFor(ALL[i], i))
  } else {
    console.error('usage: node scripts/og-pages.mjs nginx | html <slug>')
    process.exit(1)
  }
}

/** Exported so a test can demand the PNGs it needs beside the table. */
export const allCardsExist = () =>
  ALL.filter(p => existsSync(join(PLAYER, 'public', imageSrc(p))))
