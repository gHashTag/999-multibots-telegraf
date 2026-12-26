import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = (path: string) => readFileSync(join(__dirname, '..', path), 'utf8')

/**
 * Owner's phone, 2026-12-26: the profile slid sideways. The star backdrop was
 * one tile wider than the screen, and in Telegram's full screen the body holds
 * fixed boxes, so it became 400px of room to scroll into.
 */
describe('no screen slides sideways', () => {
  it('the star backdrop is exactly the screen', () => {
    const sky = css('components/Kit/kit.css').match(
      /\.kit-sky::before \{[^}]*\}/
    )?.[0]
    expect(sky).toMatch(/\n {2}inset: 0;/)
    expect(css('components/Kit/kit.css')).not.toMatch(
      /@keyframes kit-drift \{\s*to \{\s*transform/
    )
  })
  it('the body in Telegram clips what sticks out', () => {
    expect(css('styles/telegram.css')).toMatch(
      /html\[data-tg='1'\] body \{[^}]*overflow-x: clip;/
    )
  })
})
