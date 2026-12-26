/**
 * THE MORPHING OF THE LESSONS, FOR A SCREEN OF THE APP.
 *
 * `/kit/dust.js` is the particle factory's own host, byte for byte as the
 * lessons of t27.ai carry it (built from particle_dust.t27 and
 * particle_control.t27; do not edit). It bakes a deck of slides once, and then
 * a position alone moves the same grains out of one slide's drawing and letters
 * into the next. This file only loads it and names the calls it answers.
 */
export interface DustSlide {
  viewBox: string
  /** SVG markup of the drawing. */
  figure?: string
  /** SVG markup of the words. */
  letters?: string
}

interface DustHost {
  mount(root: Element): Promise<unknown>
  deck(
    build: () => DustSlide[],
    at: number,
    first: () => void
  ): Promise<boolean>
  at(position: number, jump?: boolean): void
  destroy(): Promise<void>
}

declare global {
  interface Window {
    T27Dust?: DustHost
    __dustReady?: Promise<unknown>
  }
}

let loading: Promise<DustHost | null> | null = null

/** The factory's host, or null where it cannot run. */
export function dustHost(): Promise<DustHost | null> {
  loading ??= (async () => {
    if (typeof WebAssembly === 'undefined') return null
    if (!document.createElement('canvas').getContext('webgl2')) return null
    await new Promise<void>((done, fail) => {
      const s = document.createElement('script')
      s.src = '/kit/dust.js'
      s.onload = () => done()
      s.onerror = () => fail(new Error('dust'))
      document.head.append(s)
    })
    // T27Dust appears with the first tick of its own start-up.
    for (let i = 0; i < 100 && !window.T27Dust; i++)
      await new Promise(r => setTimeout(r, 20))
    return window.T27Dust ?? null
  })().catch(() => null)
  return loading
}
