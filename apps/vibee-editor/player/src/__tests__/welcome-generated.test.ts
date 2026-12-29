import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  agentPackageById,
  agentPackageOrderUrl,
} from '../../../packages/vibee-atoms/src/agent-packages'
import { MARKETPLACE_AGENTS } from '../../../packages/vibee-atoms/src/agent-marketplace'
import { doorOf } from '../../../packages/vibee-atoms/src/welcome-doors'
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

  it('is what both servers answer at the door address', () => {
    for (const conf of ['../nginx.conf', '../../nginx/default.conf.template'])
      expect(read(conf)).toContain(
        'location = /welcome/givel { expires epoch; try_files /generated/welcome-givel.html =404; }'
      )
  })
})
