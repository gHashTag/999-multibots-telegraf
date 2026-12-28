import { describe, expect, it } from 'vitest'
import { PRESS_PROBE, hintOf, pressListOf } from '../browser/press-list'
import { stepOf } from '../browser/journal'
import * as SPEC from './browser-press-list.gen'
import { isListed } from './browser-press-list.logic'

const links = (n: number) =>
  Array.from({ length: n }, (_, i) => ['links', `link ${i}`, false])

describe('browser-press-list.t27, its own tests', () => {
  it('a name is listed once and only with words', () => {
    expect(isListed(true, false, 0, SPEC.LINKS_SHOWN)).toBe(true)
    expect(isListed(false, false, 0, SPEC.LINKS_SHOWN)).toBe(false)
    expect(isListed(true, true, 0, SPEC.LINKS_SHOWN)).toBe(false)
    expect(
      pressListOf([
        ['links', 'Below', false],
        ['links', 'Learn more', true],
        ['links', 'learn more', true],
        ['links', '', true],
        ['buttons', 'Learn more', true],
      ])
    ).toEqual({ links: ['Learn more', 'Below'], buttons: ['Learn more'] })
    // Whatever else a page answers is no list.
    for (const odd of [
      null,
      'x',
      {},
      [null, ['cookies', 'x', true], ['links']],
    ])
      expect(pressListOf(odd)).toEqual({})
  })
  it('the list ends where its room ends', () => {
    expect(isListed(true, false, SPEC.LINKS_SHOWN - 1, SPEC.LINKS_SHOWN)).toBe(
      true
    )
    expect(isListed(true, false, SPEC.LINKS_SHOWN, SPEC.LINKS_SHOWN)).toBe(
      false
    )
    const { links: got } = pressListOf([...links(90), ['links', 'Seen', true]])
    expect(got).toHaveLength(SPEC.LINKS_SHOWN)
    expect(got![0]).toBe('Seen')
  })
  it('what is written in a field stays in the page', () => {
    expect(SPEC.FIELD_VALUE_SHOWN).toBe(false)
    // The one value that is read belongs to a button; the live page is asked in Chromium.
    expect(PRESS_PROBE.match(/\.value/g)).toHaveLength(1)
    // Nor do the words of the page go from a missed press into the journal.
    const error = new Error(`nothing says "x".${hintOf({ links: ['Ann'] })}`)
    expect(stepOf('browser_click', {}, { error }, 1).detail.error).toBe(
      'nothing says "x".'
    )
  })
  it('the page hands over more than is shown and the hint is shorter', () => {
    expect(SPEC.LOOKED_AT).toBeGreaterThan(
      SPEC.LINKS_SHOWN + SPEC.BUTTONS_SHOWN + SPEC.FIELDS_SHOWN
    )
    expect(SPEC.KINDS).toHaveLength(3)
    expect(hintOf({})).toBe('')
    expect(hintOf({ fields: ['Email'] })).toBe('')
    const hint = hintOf({ ...pressListOf(links(30)), buttons: ['Send'] })
    expect(hint.startsWith(' The page has: "Send", "link 0"')).toBe(true)
    expect(hint.match(/"/g)).toHaveLength(SPEC.HINTS_SHOWN * 2)
  })
})
