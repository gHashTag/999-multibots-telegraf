/*
 * THE ROAD HAS NO "LATER" AND NO "SKIP" (owner, 2026-09-09, evening):
 * "until paid the profile does not open; every step is mandatory; we do not
 * move on until the step is done". This test reads the component source so a
 * future "let me just add a small skip link" is caught before it ships.
 *
 * One exception (owner, 2026-12-25): an ADMIN may pass a step. The last tests
 * pin that the button exists only behind `admin` and defaults to absent.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
// eslint-disable-next-line @typescript-eslint/no-var-requires
const {
  sliceBetween,
} = require('../../../../../../scripts/lib/anchored-slice.cjs')

const src = readFileSync(join(__dirname, 'WelcomeOnboarding.tsx'), 'utf8')
const dict = readFileSync(
  join(__dirname, '..', '..', 'atoms', 'language.ts'),
  'utf8'
)

describe('WelcomeOnboarding: every step is mandatory', () => {
  it('has no skip, later or leave handler anywhere', () => {
    expect(src).not.toMatch(/onSkip|onLater|onLeave|skipLabel|canLeave/)
  })

  it('draws no ghost button: one button of ours per card', () => {
    expect(src).not.toMatch(/welcome__btn--ghost/)
  })

  it('leaves no skip/later strings in the dictionary', () => {
    expect(dict).not.toMatch(/'welcome\.(skip|later|soul\.later)'/)
  })

  it('lets only an admin pass a step, and not by default', () => {
    expect(src).toMatch(/admin = false/)
    expect(src).toMatch(/\{admin && step !== 'done' && \(/)
    // One button, inside that guard and nowhere else.
    expect(src.match(/welcome__btn--admin/g)?.length).toBe(1)
    expect(src.match(/'welcome\.admin\.pass'/g)?.length).toBe(1)
    const guarded = sliceBetween(
      src,
      "{admin && step !== 'done' && (",
      '</section>'
    )
    expect(guarded).toMatch(/welcome__btn--admin/)
    expect(guarded).toMatch(/setStep\(welcomeNext\(step\)\)/)
  })

  it('opens the profile only from the last card', () => {
    // A missing anchor must fail here, not hand slice() the last character
    // and let the assertions below pass over nothing.
    const at = src.indexOf("step === 'done'")
    expect(at).toBeGreaterThan(-1)
    const done = src.slice(at)
    expect(done).toMatch(/onClick=\{onDone\}/)
    expect(done).toMatch(/onClick=\{goPlay\}/)
    // Declared once, destructured once, called three times: from the last
    // card's own button, from goPlay -- the fast road's exit into the hive
    // (owner, 2026-09-12) -- and from goPassport, the last card's door to the
    // passport (2026-12-26). Both close the road first. Nowhere else.
    expect(src.match(/onDone\b/g)?.length).toBe(5)
    expect(done).toMatch(/onClick=\{goPassport\}/)
    expect(src.match(/goPassport\b/g)?.length).toBe(2)
    // sliceBetween: a missing CLOSING anchor does not shrink this region to
    // nothing, it runs it to the end of the file, and the positive match below
    // then passes over text that is not goPlay.
    const play = sliceBetween(src, 'const goPlay', 'const total')
    expect(play).toMatch(/onDone\(\)[\s\S]*navigate\(WELCOME_EXIT_ROUTE\)/)
  })
})
