import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CARDS } from '../../../../packages/vibee-atoms/src/spec/profile-rooms.gen'
import type { RoomCard } from '../../../../packages/vibee-atoms/src/profile-rooms'

vi.mock('@/hooks/useLanguage', () => ({
  useLanguage: () => ({ t: (key: string) => key }),
}))
vi.mock('./ProfileTabs', () => ({
  ProfileTabs: ({ sections }: { sections: string[] }) => (
    <div data-testid="tabs">{sections.join(' ')}</div>
  ),
}))

import { ProfileRooms } from './ProfileRooms'

const cards = Object.fromEntries(
  CARDS.map(c => [c, <i key={c} data-card={c} />])
) as Record<RoomCard, ReactNode>
const Address = () => <b>{useLocation().search}</b>

describe('the rooms of a profile', () => {
  let host: HTMLDivElement
  let root: Root
  beforeEach(() => {
    host = document.body.appendChild(document.createElement('div'))
    root = createRoot(host)
  })
  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })
  const at = (address: string) =>
    act(() =>
      root.render(
        <MemoryRouter initialEntries={[address]}>
          <ProfileRooms cards={cards} />
          <Address />
        </MemoryRouter>
      )
    )
  const shown = () =>
    [...host.querySelectorAll('[data-card]')].map(e =>
      e.getAttribute('data-card')
    )

  it('shows the cards and the sections of the open room only', () => {
    at('/anna')
    expect(shown()).toEqual(['story'])
    expect(host.querySelector('[data-testid=tabs]')?.textContent).toBe(
      'templates pending plan files blog'
    )
    expect(host.querySelector('h2')?.getAttribute('aria-label')).toBe(
      'profile.room.work'
    )
  })

  it('a link to a section opens its room', () => {
    at('/anna?tab=agent')
    expect(shown()).toEqual(['soul', 'bots', 'networks', 'meta'])
  })

  it('a chip opens its room and the address remembers it', () => {
    at('/anna?tab=agent&x=1')
    const chip = [...host.querySelectorAll('button')].find(
      b => b.textContent === 'profile.room.money'
    )
    act(() => chip?.click())
    expect(shown()).toEqual(['topup', 'wallet', 'claim'])
    expect(host.querySelector('[data-testid=tabs]')).toBeNull()
    expect(host.querySelector('b')?.textContent).toBe('?x=1&room=money')
  })
})
