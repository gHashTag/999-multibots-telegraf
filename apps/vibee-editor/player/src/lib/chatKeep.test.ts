import { afterEach, describe, expect, it, vi } from 'vitest'
import { listKept, merged, owed, stamped } from './chatKeep'
import { joined, type Conversation } from './conversations'
import type { StudioItem } from './studio'

const item = (id: string, more: Partial<StudioItem> = {}): StudioItem => ({
  id,
  kind: 'talk',
  said: id,
  after: 0,
  ...more,
})

describe('what was made in a chat, on two devices', () => {
  it('only what changed gets a new time', () => {
    const a = item('a', { at: 1, rev: 1 })
    const b = item('b', { at: 2, rev: 2 })
    const next = stamped([a, b], [a, { ...b, text: 'done' }, item('c')], 50)
    expect(next[0]).toBe(a)
    expect(next[1]).toMatchObject({ at: 2, rev: 50, text: 'done' })
    expect(next[2]).toMatchObject({ at: 50, rev: 50 })
  })
  it('a clock that runs behind still makes a later copy', () => {
    const a = item('a', { at: 1, rev: 900 })
    expect(stamped([a], [{ ...a, text: 'x' }], 50)[0].rev).toBe(901)
  })
  it('wrote, left, came back to an empty device: everything is there', () => {
    const kept = [item('a', { at: 1, rev: 1 }), item('b', { at: 2, rev: 2 })]
    expect(merged([], kept)).toEqual(kept)
  })
  it('the later copy wins on either side', () => {
    const old = item('a', { at: 1, rev: 1, text: 'half' })
    const whole = item('a', { at: 1, rev: 2, text: 'whole' })
    expect(merged([old], [whole])[0].text).toBe('whole')
    expect(merged([whole], [old])[0].text).toBe('whole')
    expect(owed([whole], [old])).toHaveLength(1)
    expect(owed([old], [whole])).toHaveLength(0)
  })
  it('an item from before this update is brought up with the time in its id', () => {
    const [x] = owed([item(`s${(1.79e12).toString(36)}abcd`)], [])
    expect(x.at).toBe(1.79e12)
    expect(x.rev).toBe(1.79e12)
  })
})

describe('the list of chats', () => {
  afterEach(() => vi.unstubAllGlobals())
  const row = (c: string | null, lastAt: string, title: string | null) =>
    ({
      conversation: c,
      title,
      turns: 1,
      lastAt,
      preview: `p-${lastAt}`,
    }) as Conversation

  it('a chat made only of a presentation or a run is in it, the latest first', () => {
    const rows = joined(
      [row(null, '2026-12-25', 'base'), row('aaaa', '2026-12-26', null)],
      [row('bbbb', '2026-12-27', 'deck'), row('aaaa', '2026-12-24', 'made')]
    )
    expect(rows.map(r => r.conversation)).toEqual(['bbbb', 'aaaa', null])
    expect(rows[1]).toMatchObject({
      title: 'made',
      turns: 2,
      preview: 'p-2026-12-26',
    })
  })
  it('what only this device has is listed even without the server', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')))
    vi.stubGlobal(
      'localStorage',
      Object.assign(
        Object.create({
          getItem(this: Record<string, string>, k: string) {
            return this[k] ?? null
          },
          setItem() {},
          removeItem() {},
        }),
        {
          't27-studio:self~cccc': JSON.stringify([
            item('a', { at: 5, rev: 5 }),
          ]),
          't27-studio:agent:blogger': JSON.stringify([item('b')]),
          other: 'x',
        }
      )
    )
    const rows = await listKept('self')
    expect(rows.map(r => r.conversation)).toEqual(['cccc'])
  })
})
