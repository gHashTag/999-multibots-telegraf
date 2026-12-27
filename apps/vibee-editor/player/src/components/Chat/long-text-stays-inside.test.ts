import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/*
 * Owner, 2026-12-27: "the text sticks out of the chat". One address in inline
 * code stood under `nowrap` and pushed the whole message aside (1121 px at a
 * width of 320). jsdom has no layout, so the rule itself is held here.
 */
const css = readFileSync(join(__dirname, 'ChatAssets.css'), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  ''
)
const bodyOf = (selector: string) =>
  css.split('}').find(r => r.split('{')[0].trim() === selector) ?? ''

describe('a long word stays inside the message', () => {
  it('only the block of code may keep its lines, for it scrolls by itself', () => {
    const stiff = css
      .split('}')
      .filter(r => /white-space:\s*(nowrap|pre)\s*;/.test(r))
      .map(r => r.split('{')[0].trim())
    expect(stiff).toEqual(['.chat-assets__pre'])
    expect(bodyOf('.chat-assets__pre')).toMatch(/overflow-x:\s*auto/)
  })
  it('the message breaks an address anywhere and lets no child be wider', () => {
    expect(bodyOf('.chat-assets')).toMatch(/overflow-wrap:\s*anywhere/)
    expect(bodyOf('.chat-assets > *')).toMatch(/max-width:\s*100%/)
  })
})
