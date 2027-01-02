/**
 * The stories screen's one reading (plan-reel.t27 v4): the widget's jobs
 * become her ring -- finished reels only, at most the spec's count, oldest
 * first -- and the share press takes the file when the device can carry
 * one, the link when it can less, the clipboard when it can nothing.
 */
import { describe, expect, it } from 'vitest'
import * as SPEC from '@/spec/plan-reel.gen'
import type { StoryJob } from './crm'
import { herStory } from './storyScreen'
import { shareReel } from './shareReel'

const job = (over: Partial<StoryJob>): StoryJob => ({
  id: 1,
  topic: 'topic',
  status: SPEC.JOB_DONE,
  url: 'https://app.t27.ai/r/1.mp4',
  error: null,
  createdAt: '2027-01-02 00:00:00',
  ...over,
})

describe('her reels as stories', () => {
  it('is null when nothing came out, and carries only finished reels', () => {
    expect(herStory([], { name: 'Ann' })).toBeNull()
    const g = herStory(
      [
        job({ id: 4, status: 'failed', url: null }),
        job({ id: 3, status: 'making', url: null }),
        job({ id: 2, status: SPEC.JOB_DONE, url: null }),
        job({ id: 1, topic: 'first' }),
      ],
      { name: 'Ann' }
    )
    expect(g).not.toBeNull()
    expect(g?.stories.map(s => s.id)).toEqual(['1'])
    expect(g?.username).toBe('Ann')
  })

  it('takes the newest of her reels, shown oldest first', () => {
    const many = [5, 4, 3, 2, 1].map(id => job({ id })) // the server's order: newest first
    const g = herStory(many, { name: 'Ann' })
    expect(g?.stories.map(s => s.id)).toEqual(['3', '4', '5'])
    expect(g?.stories.length).toBe(SPEC.STORIES_MAX)
    expect(g?.stories.every(s => s.duration === SPEC.STORY_PLAY_MS)).toBe(true)
    expect(g?.stories.every(s => s.mediaType === 'video')).toBe(true)
  })

  it('names the ring by her, with her face when the server gave one', () => {
    const g = herStory([job({})], {
      name: 'Ann',
      avatarUrl: 'https://cdn/a.jpg',
    })
    expect(g?.avatarUrl).toBe('https://cdn/a.jpg')
    expect(herStory([job({})], {})?.username).toBe('')
    expect(herStory([job({})], {})?.avatarUrl).toBeUndefined()
  })
})

describe('the share press', () => {
  const withNav = async (
    nav: Partial<Navigator> & { share?: Navigator['share'] },
    fetchImpl: (url: string) => Promise<Response>
  ) => {
    const nav0 = globalThis.navigator
    const fetch0 = globalThis.fetch
    Object.defineProperty(globalThis, 'navigator', {
      value: nav,
      configurable: true,
    })
    globalThis.fetch = fetchImpl as typeof fetch
    try {
      return await shareReel('https://app.t27.ai/r/1.mp4', 'Ann: first')
    } finally {
      Object.defineProperty(globalThis, 'navigator', {
        value: nav0,
        configurable: true,
      })
      globalThis.fetch = fetch0
    }
  }

  it('hands the device the reel file when its share can carry one', async () => {
    const seen: ShareArgsLike[] = []
    const out = await withNav(
      {
        share: (async (data: ShareArgsLike) => {
          seen.push(data)
        }) as Navigator['share'],
      },
      async () =>
        new Response(new Blob(['x'], { type: 'video/mp4' }), {
          status: 200,
        })
    )
    expect(out).toBe('shared')
    expect(seen[0]?.files?.[0]?.name).toBe('reel.mp4')
    expect(seen[0]?.files?.[0]?.type).toBe('video/mp4')
  })

  it('shares the link when the device shares no files', async () => {
    const seen: ShareArgsLike[] = []
    const out = await withNav(
      {
        share: (async (data: ShareArgsLike) => {
          seen.push(data)
        }) as Navigator['share'],
        clipboard: {
          writeText: async () => {},
        } as unknown as Navigator['clipboard'],
      },
      async () =>
        new Response(new Blob(['x']), {
          status: 500,
        })
    )
    expect(out).toBe('shared')
    expect(seen[0]?.url).toBe('https://app.t27.ai/r/1.mp4')
  })

  it('copies the link when the device has no share at all', async () => {
    const texts: string[] = []
    const out = await withNav(
      {
        clipboard: {
          writeText: async (s: string) => {
            texts.push(s)
          },
        } as unknown as Navigator['clipboard'],
      },
      async () => new Response(null)
    )
    expect(out).toBe('copied')
    expect(texts).toEqual(['https://app.t27.ai/r/1.mp4'])
  })

  it('says failed when the person steps out of the sheet', async () => {
    const out = await withNav(
      {
        share: (async () => {
          throw new DOMException('done', 'AbortError')
        }) as Navigator['share'],
      },
      async () =>
        new Response(new Blob(['x'], { type: 'video/mp4' }), {
          status: 200,
        })
    )
    expect(out).toBe('failed')
  })
})

type ShareArgsLike = {
  title?: string
  url?: string
  files?: File[]
}
