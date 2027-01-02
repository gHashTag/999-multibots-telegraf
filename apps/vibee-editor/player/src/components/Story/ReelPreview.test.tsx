import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as SPEC from '@/spec/plan-reel.gen'
import { shareReel } from '@/lib/shareReel'
import { ReelPreview } from './ReelPreview'

vi.mock('@/lib/shareReel', () => ({ shareReel: vi.fn() }))

/**
 * A REEL AS A PICTURE (plan-reel.t27 v3): the server's poster where one is
 * kept, so the card never fetches the video; the browser's frame otherwise.
 * v4: the card carries the share press beside the watch press.
 */
;(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

const REEL = 'https://bucket.example/reel.mp4'

describe('ReelPreview', () => {
  let host: HTMLDivElement
  let root: Root
  beforeEach(() => {
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })
  afterEach(async () => {
    await act(async () => root.unmount())
    host.remove()
  })
  const show = (poster?: string | null) =>
    act(async () =>
      root.render(<ReelPreview url={REEL} poster={poster} label="watch: x" />)
    )

  it('a kept poster is the picture, and the video is never asked for', async () => {
    await show('https://shelf.example/s3/p.jpg')
    const img = host.querySelector('a.reel-preview__open img')
    expect(img?.getAttribute('src')).toBe('https://shelf.example/s3/p.jpg')
    expect(img?.getAttribute('loading')).toBe('lazy')
    expect(host.querySelector('video')).toBeNull()
    expect(host.querySelector('a')?.getAttribute('href')).toBe(REEL)
  })

  it('without a poster the browser draws the frame past the first', async () => {
    for (const none of [undefined, null, '', 'reel-13.jpg']) {
      await show(none)
      expect(host.querySelector('img')).toBeNull()
      const v = host.querySelector('video')
      expect(v?.getAttribute('src')).toBe(
        `${REEL}#t=${SPEC.PREVIEW_SEEK_MS / 1000}`
      )
      expect(v?.muted).toBe(true)
      expect(v?.autoplay).toBe(false)
    }
  })

  it('a poster that fails to load gives way to the frame, never a broken icon', async () => {
    await show('https://shelf.example/s3/gone.jpg')
    const img = host.querySelector('img')!
    await act(async () => {
      img.dispatchEvent(new Event('error'))
    })
    expect(host.querySelector('img')).toBeNull()
    expect(host.querySelector('video')?.getAttribute('src')).toBe(
      `${REEL}#t=${SPEC.PREVIEW_SEEK_MS / 1000}`
    )
  })

  it('is 9:16 at the card width either way', async () => {
    await show('https://shelf.example/s3/p.jpg')
    const box = host.querySelector<HTMLDivElement>('div.reel-preview')!
    expect(box.style.width).toBe(`${SPEC.PREVIEW_CARD_PX}px`)
    expect(box.style.height).toBe('128px')
  })

  it("carries the share press, and it shares the reel's own address", async () => {
    vi.mocked(shareReel).mockResolvedValue('copied')
    await show('https://shelf.example/s3/p.jpg')
    const btn = host.querySelector<HTMLButtonElement>(
      'button.reel-preview__share'
    )
    expect(btn).not.toBeNull()
    await act(async () => btn!.click())
    expect(shareReel).toHaveBeenCalledWith(REEL, 'watch: x')
    // 'copied' answers on the press itself.
    expect(host.querySelector('button.reel-preview__share svg')).not.toBeNull()
  })
})
