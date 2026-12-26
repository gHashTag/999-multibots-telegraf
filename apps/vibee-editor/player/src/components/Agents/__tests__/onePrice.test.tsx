// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const credential = { has: true }
vi.mock('@/lib/embedGuest', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/embedGuest')>()),
  hasCredential: () => credential.has,
}))

import { AllAgentsCard } from '../AllAgentsCard'
;(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

/** Owner, 2026-12-26: "we have one price, 10000 Stars a month for all agents". */
let host: HTMLDivElement
let root: Root | null = null
const pressed: string[] = []

function draw(lang: 'en' | 'ru') {
  act(() => {
    root = createRoot(host)
    root.render(
      <MemoryRouter>
        <AllAgentsCard lang={lang} onAction={a => pressed.push(a)} />
      </MemoryRouter>
    )
  })
}
beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  pressed.length = 0
})
afterEach(() => {
  act(() => root?.unmount())
  root = null
  host.remove()
  credential.has = true
})

describe('one price for all agents', () => {
  it('names 10 000 Stars and no other price', () => {
    for (const lang of ['ru', 'en'] as const) {
      draw(lang)
      const text = (host.textContent ?? '').replace(/[\s,\u00a0\u202f]/g, '')
      expect(text).toContain('10000')
      expect(text).not.toMatch(/6250|12500|\$/)
      act(() => root?.unmount())
      root = null
    }
  })
  it('pays through the one door, the welcome road', () => {
    draw('ru')
    const go = host.querySelector<HTMLAnchorElement>('.all-agents__go')!
    expect(go.getAttribute('href')).toBe('/profile')
    act(() => go.click())
    expect(pressed).toEqual(['buy'])
  })
  it('says a Telegram sign-in comes before the free try, when there is none', () => {
    credential.has = false
    draw('ru')
    expect(host.querySelector('.all-agents__try-note')?.textContent).toMatch(
      /Telegram/
    )
  })
})
