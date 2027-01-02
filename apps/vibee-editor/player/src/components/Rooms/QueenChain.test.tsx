import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueenChain } from './QueenChain'
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let root: Root
let box: HTMLElement
let asked: { url: string; body?: Record<string, unknown> }[] = []
let done = 'spoke'
const link = (n: number, stage: number, more = {}) => ({
  repo: 'gHashTag/t27',
  n,
  title: `Change ${n}`,
  url: `https://github.com/gHashTag/t27/pull/${n}`,
  stage,
  checks: 1,
  draft: false,
  owner: false,
  weight: stage,
  ...more,
})
const chain = {
  at: '2027-01-03T00:00:00Z',
  repos: [
    { repo: 'gHashTag/t27', open: 2, red: true },
    {
      repo: 'Trinity-S-AI-DNA/t27-god-mode',
      open: null,
      red: false,
      error: 'github 403',
    },
  ],
  links: [link(1, 4), link(2, 1, { checks: 2 })],
}
let answer: object = { chain }
const settle = () => act(() => new Promise<void>(r => setTimeout(r, 10)))
const press = async (name: string) => {
  const b = [...box.querySelectorAll('button')].find(x =>
    (x.getAttribute('aria-label') ?? x.textContent ?? '').startsWith(name)
  )
  if (!b) throw new Error(`no button ${name}`)
  act(() => b.click())
  await settle()
}
const shown = () =>
  [...box.querySelectorAll('.queen-chain__links b')].map(b => b.textContent)
const draw = async () => {
  act(() => root.render(<QueenChain lang="en" beat={0} onClose={() => {}} />))
  await settle()
}
beforeEach(() => {
  asked = []
  done = 'spoke'
  answer = { chain }
  box = document.body.appendChild(document.createElement('div'))
  root = createRoot(box)
  vi.stubGlobal('fetch', async (url: string, init?: { body?: string }) => {
    const body = init?.body ? JSON.parse(init.body) : undefined
    asked.push({ url: String(url), body })
    return Response.json({ ok: true, ...answer, done })
  })
})
afterEach(() => {
  act(() => root.unmount())
  box.remove()
  vi.unstubAllGlobals()
})
describe('the golden chain beside the chat of QUEEN', () => {
  it('shows every change, a red main and a repository that did not answer', async () => {
    await draw()
    expect(shown()).toEqual(['Change 1', 'Change 2'])
    const repos = box.querySelector('.queen-chain__repos')?.textContent
    expect(repos).toContain('the main branch is red')
    expect(repos).toContain('did not answer')
    expect(asked).toHaveLength(1)
  })
  it('a stage keeps only its own changes and a second press lets them go', async () => {
    await draw()
    await press('Ready')
    expect(shown()).toEqual(['Change 1'])
    await press('Ready')
    expect(shown()).toHaveLength(2)
  })
  it('a press asks her to look, and says so when she has just looked', async () => {
    await draw()
    done = 'not due'
    await press('Look now')
    expect(asked.at(-1)?.body).toEqual({ do: 'look' })
    expect(box.querySelector('[role=status]')?.textContent).not.toMatch(
      /^Checked/
    )
  })
  it('before the first look it does not pretend to know', async () => {
    answer = { chain: null }
    await draw()
    expect(shown()).toEqual([])
    expect(box.querySelector('.queen-chain__repos')).toBeNull()
  })
})
