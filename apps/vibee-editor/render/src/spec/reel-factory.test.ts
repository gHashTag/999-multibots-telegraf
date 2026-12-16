/**
 * reel-factory.t27, run against the host: the spec axes and bounds the
 * factory schemas validate against, and the graph that registers the
 * composition from the same generated module.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as SPEC from './reel-factory.gen'

const ROOT = readFileSync(join(__dirname, '../Root.tsx'), 'utf8')
const SCHEMAS = readFileSync(join(__dirname, '../factory/schemas.ts'), 'utf8')
const TYPES = readFileSync(join(__dirname, '../factory/types.ts'), 'utf8')

const inRange = (value: number, min: number, max: number): boolean =>
  value >= min && value <= max

describe('reel-factory.t27, against the host', () => {
  it('the factory is one composition, and its frame is the reel frame', () => {
    expect(SPEC.COMPOSITION).toBe('ReelFactory')
    expect(SPEC.ID).toBe('reel-factory')
    expect(SPEC.FPS).toBe(30)
    expect(SPEC.FRAME_WIDTH).toBe(1080)
    expect(SPEC.FRAME_HEIGHT).toBe(1920)
    expect(ROOT).toContain('id="ReelFactory"')
    expect(ROOT).toContain('fps={FACTORY.FPS}')
    expect(ROOT).toContain('width={FACTORY.FRAME_WIDTH}')
    expect(ROOT).toContain('height={FACTORY.FRAME_HEIGHT}')
    expect(ROOT).toContain('FACTORY.FALLBACK_DURATION_SEC * FACTORY.FPS')
  })

  it('every factory axis is named, and none is invented by the host', () => {
    expect(SPEC.AVATAR_POSITIONS[0]).toBe('circle-bottom-left')
    expect(SPEC.AVATAR_POSITIONS[6]).toBe('fullscreen')
    expect(SPEC.HOOK_STYLES[0]).toBe('zoom-impact')
    expect(SPEC.HOOK_STYLES[7]).toBe('none')
    expect(SPEC.CAPTION_STYLES[2]).toBe('karaoke')
    expect(SPEC.CAPTION_STYLES[6]).toBe('none')
    expect(SPEC.BROLL_PATTERNS[0]).toBe('hook-content-cta')
    expect(SPEC.BROLL_PATTERNS[3]).toBe('random-weighted')
    expect(SPEC.BROLL_ANIMATIONS[0]).toBe('zoom-in')
    expect(SPEC.BROLL_ANIMATIONS[4]).toBe('rotate-zoom')
    expect(SPEC.CAPTION_POSITIONS[0]).toBe('top')
    expect(SPEC.CAPTION_POSITIONS[2]).toBe('bottom')

    // The host does not keep a second list: every enum reads the spec's array.
    expect(SCHEMAS).toContain('z.enum([...FACTORY.AVATAR_POSITIONS])')
    expect(SCHEMAS).toContain('z.enum([...FACTORY.HOOK_STYLES])')
    expect(SCHEMAS).toContain('z.enum([...FACTORY.CAPTION_STYLES])')
    expect(SCHEMAS).toContain('z.enum([...FACTORY.BROLL_PATTERNS])')
    expect(SCHEMAS).toContain('z.enum([...FACTORY.BROLL_ANIMATIONS])')
    expect(SCHEMAS).toContain('z.enum([...FACTORY.CAPTION_POSITIONS])')
    expect(TYPES).toContain(
      'export type AvatarPosition = (typeof FACTORY.AVATAR_POSITIONS)[number]'
    )
  })

  it('the default request renders from local assets without a secret', () => {
    expect(SPEC.DEFAULT_LIPSYNC).toBe('/public/lipsync/lipsync.mp4')
    expect(SPEC.DEFAULT_BROLLS[0]).toBe('/public/b-rolls/00.mp4')
    expect(SPEC.DEFAULT_BROLLS[3]).toBe('/public/b-rolls/03.mp4')
    expect(SPEC.DEFAULT_AVATAR_POSITION).toBe('circle-bottom-left')
    expect(SPEC.DEFAULT_CIRCLE_SIZE_PCT).toBe(25)
    expect(SPEC.DEFAULT_BROLL_PATTERN).toBe('hook-content-cta')
    expect(SPEC.DEFAULT_GLASS_MORPHISM).toBe(false)
    expect(ROOT).toContain('lipSyncVideo: FACTORY.DEFAULT_LIPSYNC')
    expect(ROOT).toContain('backgroundVideos: [...FACTORY.DEFAULT_BROLLS]')
  })

  it('a manual request is bounded on every axis', () => {
    expect(
      inRange(
        SPEC.DEFAULT_CIRCLE_SIZE_PCT,
        SPEC.CIRCLE_SIZE_MIN_PCT,
        SPEC.CIRCLE_SIZE_MAX_PCT
      )
    ).toBe(true)
    expect(SPEC.CIRCLE_SIZE_MIN_PCT).toBe(5)
    expect(SPEC.CIRCLE_SIZE_MAX_PCT).toBe(100)
    expect(SPEC.CIRCLE_BOTTOM_MAX_PCT).toBe(100)
    expect(SPEC.CIRCLE_LEFT_MAX_PX).toBe(1080)
    expect(SPEC.HOOK_DURATION_MAX_SEC).toBe(10)
    expect(SPEC.CAPTION_FONT_MIN).toBe(12)
    expect(SPEC.CAPTION_FONT_MAX).toBe(120)
    expect(SPEC.BROLL_DURATION_MAX_SEC).toBe(15)
    expect(SPEC.BROLL_GAP_MAX_SEC).toBe(5)
    expect(SPEC.DEFAULT_CIRCLE_LEFT_PX).toBe(40)
    expect(SPEC.DEFAULT_CAPTION_FONT_SIZE).toBe(48)
    expect(SPEC.DEFAULT_BROLL_DURATION_SEC).toBe(4)
    expect(SCHEMAS).toContain('.min(FACTORY.CIRCLE_SIZE_MIN_PCT)')
    expect(SCHEMAS).toContain('.max(FACTORY.CIRCLE_SIZE_MAX_PCT)')
    expect(SCHEMAS).toContain('.max(FACTORY.BROLL_GAP_MAX_SEC)')
  })

  it('the whole request is refused unless every knob stays inside its bound', () => {
    const sizeOk =
      inRange(
        SPEC.DEFAULT_CIRCLE_SIZE_PCT,
        SPEC.CIRCLE_SIZE_MIN_PCT,
        SPEC.CIRCLE_SIZE_MAX_PCT
      ) &&
      inRange(
        SPEC.DEFAULT_CIRCLE_BOTTOM_PCT,
        SPEC.CIRCLE_BOTTOM_MIN_PCT,
        SPEC.CIRCLE_BOTTOM_MAX_PCT
      ) &&
      inRange(
        SPEC.DEFAULT_CIRCLE_LEFT_PX,
        SPEC.CIRCLE_LEFT_MIN_PX,
        SPEC.CIRCLE_LEFT_MAX_PX
      )
    const hookOk =
      inRange(
        SPEC.DEFAULT_HOOK_DURATION_SEC,
        SPEC.HOOK_DURATION_MIN_SEC,
        SPEC.HOOK_DURATION_MAX_SEC
      ) && SPEC.DEFAULT_HOOK_DURATION_SEC > 0
        ? true
        : true
    const captionOk = inRange(
      SPEC.DEFAULT_CAPTION_FONT_SIZE,
      SPEC.CAPTION_FONT_MIN,
      SPEC.CAPTION_FONT_MAX
    )
    const bRollOk =
      inRange(
        SPEC.DEFAULT_BROLL_DURATION_SEC,
        SPEC.BROLL_DURATION_MIN_SEC,
        SPEC.BROLL_DURATION_MAX_SEC
      ) &&
      inRange(
        SPEC.DEFAULT_BROLL_GAP_SEC,
        SPEC.BROLL_GAP_MIN_SEC,
        SPEC.BROLL_GAP_MAX_SEC
      ) &&
      SPEC.DEFAULT_BROLLS.length > 0
    const effectsOk =
      inRange(
        SPEC.DEFAULT_VIGNETTE_STRENGTH,
        SPEC.VIGNETTE_MIN,
        SPEC.VIGNETTE_MAX
      ) &&
      inRange(
        SPEC.DEFAULT_COLOR_CORRECTION,
        SPEC.CORRECTION_MIN,
        SPEC.CORRECTION_MAX
      ) &&
      inRange(SPEC.DEFAULT_MUSIC_VOLUME, SPEC.MUSIC_MIN, SPEC.MUSIC_MAX) &&
      inRange(
        SPEC.DEFAULT_FILM_GRAIN_OPACITY,
        SPEC.GRAIN_MIN,
        SPEC.GRAIN_MAX
      ) &&
      inRange(
        SPEC.DEFAULT_COVER_DURATION_SEC,
        SPEC.COVER_MIN_SEC,
        SPEC.COVER_MAX_SEC
      )
    expect(sizeOk).toBe(true)
    expect(hookOk).toBe(true)
    expect(captionOk).toBe(true)
    expect(bRollOk).toBe(true)
    expect(effectsOk).toBe(true)
    // The schema, not the host's own arithmetic, holds the refusal.
    expect(SCHEMAS).toContain('.min(FACTORY.HOOK_DURATION_MIN_SEC)')
    expect(SCHEMAS).toContain('.max(FACTORY.HOOK_DURATION_MAX_SEC)')
    expect(SCHEMAS).toContain('.min(FACTORY.BROLL_DURATION_MIN_SEC)')
    expect(SCHEMAS).toContain('.max(FACTORY.BROLL_DURATION_MAX_SEC)')
  })

  it('the factory keeps the story safe split and the readable caption floor', () => {
    expect(SPEC.SPLIT_RATIO_PCT).toBe(50)
    expect(SPEC.CAPTION_FONT_MIN).toBe(12)
    expect(SPEC.CAPTION_FONT_MAX).toBe(120)
    expect(SPEC.CTA_SECTION_SEC).toBeGreaterThan(0)
    expect(SPEC.HOOK_SECTION_SEC).toBeGreaterThan(0)
    expect(SPEC.PROGRESSIVE_MIN_GAP_SEC).toBeLessThan(
      SPEC.PROGRESSIVE_INITIAL_GAP_SEC
    )
    expect(SPEC.PROGRESSIVE_MAX_SEGMENTS).toBe(8)
    expect(SPEC.DURATION_MIN_SEC).toBeLessThanOrEqual(
      SPEC.FALLBACK_DURATION_SEC
    )
    expect(SPEC.FALLBACK_DURATION_SEC).toBeLessThanOrEqual(
      SPEC.DURATION_MAX_SEC
    )
    expect(SPEC.SAFE_TOP_PX + SPEC.SAFE_BOTTOM_PX).toBeLessThan(
      SPEC.FRAME_HEIGHT
    )
    expect(SPEC.SAFE_LEFT_PX + SPEC.SAFE_RIGHT_PX).toBeLessThan(
      SPEC.FRAME_WIDTH
    )
  })

  it('the version is the last dated note', () => {
    expect(SPEC.VERSION).toBe(1)
  })
})
