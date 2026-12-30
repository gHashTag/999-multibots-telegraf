import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  agentPackageById,
  agentPackageOrderUrl,
} from '../../../packages/vibee-atoms/src/agent-packages'
import { MARKETPLACE_AGENTS } from '../../../packages/vibee-atoms/src/agent-marketplace'
import {
  DOOR_IDS,
  doorOf,
} from '../../../packages/vibee-atoms/src/welcome-doors'
import { WELCOME_STEPS } from '../../../packages/vibee-atoms/src/welcome-steps'

/*
 * /welcome/givel is built by the apps factory from welcome/specs/welcome-givel.t27
 * into public/generated, and never edited by hand. What the React page offered
 * must still be offered: a way that is lost is a red test here.
 */
const PUBLIC = join(__dirname, '../../public')
const read = (path: string) => readFileSync(join(PUBLIC, path), 'utf8')
const html = read('generated/welcome-givel.html')
const page = new DOMParser().parseFromString(html, 'text/html')
const hrefs = [...page.querySelectorAll('a')].map(a => a.getAttribute('href'))
// What a person reads: the scripts of the page are not words on it.
const text = [...page.querySelectorAll('.bar, main, .pins')]
  .map(el => el.textContent)
  .join(' ')
const live = MARKETPLACE_AGENTS.filter(agent => agent.status === 'live')

describe('the generated welcome page of a door', () => {
  it('keeps every way the old page had', () => {
    for (const to of ['/feed', '/profile', '/agents', '/agents/blogger/work'])
      expect(hrefs, to).toContain(to)
    for (const agent of live) {
      expect(hrefs).toContain(`/agents/${agent.id}`)
      expect(hrefs).toContain(`/agents/${agent.id}/work`)
    }
    expect(hrefs).toContain('https://t27.ai/')
    expect(hrefs).toContain(agentPackageOrderUrl(agentPackageById('blogger')!))
    expect(page.querySelector('[data-lang]')).not.toBeNull()
  })

  it('says the words of its door and the one price', () => {
    const door = doorOf('givel')
    expect(page.querySelector('h1')?.textContent).toBe(door.title.en)
    for (const line of door.lines) expect(text).toContain(line.en)
    expect(text).toContain('10,000 \u2605')
    expect(text).not.toMatch(/exchange|6,250|12,500/i)
  })

  it('claims what the catalogue proves and no more', () => {
    expect(text).toMatch(/on request/i)
    for (const agent of live)
      for (const proof of agent.evidence) expect(text).toContain(proof.en)
  })

  it('counts only steps the app knows', () => {
    const steps = [...page.querySelectorAll('[data-step]')].map(
      el => el.getAttribute('data-step') as string
    )
    expect(steps.length).toBeGreaterThan(0)
    for (const step of steps) expect(WELCOME_STEPS).toContain(step)
  })

  it('names its shared files by the hash of their bytes', () => {
    const tags = [
      ...html.matchAll(/\/generated\/_\/([\w.]+)\?v=([0-9a-f]{10})/g),
    ]
    expect(tags.map(t => t[1]).sort()).toEqual(['dust.js', 'page.css'])
    for (const [, name, hash] of tags)
      expect(
        createHash('sha256')
          .update(readFileSync(join(PUBLIC, 'generated/_', name)))
          .digest('hex')
          .slice(0, 10)
      ).toBe(hash)
  })
})

/* What the React page's own tests held, now held of every address. */
describe('every entrance', () => {
  const pages = ['', ...DOOR_IDS]
  const of = (id: string) =>
    new DOMParser().parseFromString(
      read(`generated/welcome${id ? `-${id}` : ''}.html`),
      'text/html'
    )

  it.each(pages)('"%s" has its words, its ways and its claims', id => {
    const doc = of(id)
    const door = doorOf((id || 't27') as (typeof DOOR_IDS)[number])
    const at = [...doc.querySelectorAll('a')].map(a => a.getAttribute('href'))
    const seen = [...doc.querySelectorAll('.bar, main, .pins')]
      .map(el => el.textContent)
      .join(' ')
    expect(doc.querySelector('h1')?.textContent).toBe(door.title.en)
    expect(doc.querySelector('.bar b')?.textContent).toBe(
      door.id === 't27' ? 'T27' : `T27 \u00b7 ${door.name}`
    )
    expect(seen).toContain(door.gift.en)
    expect(seen).not.toMatch(/exchange|portrait|\u0431\u0438\u0440\u0436/i)
    for (const to of ['/feed', '/profile', '/agents', 'https://t27.ai/'])
      expect(at).toContain(to)
    // A way out from the first screen, not only from the bottom.
    expect(doc.querySelector('.bar a[href="/feed"]')).not.toBeNull()
    expect(doc.querySelectorAll('section.part').length).toBeGreaterThan(0)
    for (const part of doc.querySelectorAll('section.part'))
      expect(
        doc.getElementById(part.getAttribute('aria-labelledby') as string)
      ).not.toBeNull()
    // The free step comes before the price, what happens next between them.
    const order = [...doc.querySelectorAll('section.part h2')].map(
      h => h.textContent
    )
    expect(order.indexOf('Start here, free')).toBeLessThan(
      order.indexOf('What happens next')
    )
    expect(order.indexOf('What happens next')).toBeLessThan(
      order.indexOf('One price for all agents')
    )
    // The proof stands outside the link, so the link's name stays short.
    expect(doc.querySelector('a.who ul')).toBeNull()
  })

  it('is answered by both servers', () => {
    for (const conf of ['../nginx.conf', '../../nginx/default.conf.template']) {
      expect(read(conf)).toContain(
        'location = /welcome { expires epoch; try_files /generated/welcome.html =404; }'
      )
      expect(read(conf)).toContain(
        'location ~ ^/welcome/(t27|givel|goodtime)$ { expires epoch; try_files /generated/welcome-$1.html =404; }'
      )
    }
  })
})

/* The look the old page had in its lower parts, held as structure. */
describe('the parts below the story', () => {
  const card = page.querySelector('article.agent') as HTMLElement
  const offer = page.querySelector('.offer') as HTMLElement

  it('keeps face, name, trade and "Details" in one row', () => {
    const row = card.querySelector('a.who') as HTMLElement
    expect([...row.children].map(c => c.className)).toEqual([
      'face',
      'name',
      'open',
    ])
    expect(row.querySelector('.open svg')).not.toBeNull()
  })

  it('marks proofs with ticks and offers the talk as a pill', () => {
    expect(card.querySelector('ul.ticks')).not.toBeNull()
    expect(card.querySelector('[data-step="agent_talk"]')?.className).toContain(
      'kit-primary'
    )
  })

  it('has one large figure, three marked agents and a row of three pills', () => {
    expect(offer.querySelector('.figure strong')?.textContent).toBe('10,000')
    expect(offer.querySelectorAll('.offer-list li svg')).toHaveLength(3)
    expect(
      [...offer.querySelectorAll('.buttons > a')].map(a =>
        a.classList.contains('kit-primary')
          ? 'main'
          : a.classList.contains('kit-quiet')
            ? 'quiet'
            : 'link'
      )
    ).toEqual(['main', 'quiet', 'quiet'])
  })

  it('groups points and numbers the steps', () => {
    expect(page.querySelectorAll('.points > .point')).toHaveLength(3)
    expect(page.querySelectorAll('ol.steps > li')).toHaveLength(3)
  })

  it('keeps the scroll dots, the metal edge of the pinned action and no stray box', () => {
    expect(page.querySelectorAll('.dots > li')).toHaveLength(6)
    for (const pin of page.querySelectorAll('.pin--gift, .pin--order'))
      expect(pin.className).toContain('kit-primary')
    expect(offer.querySelector('.note')).toBeNull()
  })
})
