import { describe, expect, it } from 'vitest'
import { inkOf } from './neon'

const read = (code: string, lang = '') =>
  inkOf(code, lang).filter(s => s.text.trim())

describe('code in colour', () => {
  it('never changes a letter of the code', () => {
    for (const code of [
      '; note\nmodule a::b {\n  pub const N : u32 = 0x1f; // two\n  test "x y" { assert(N == 31); }\n}',
      'const s = `a ${b} "c`\nconst t = "open',
      "print('it\\'s')  # done",
      '/* not closed',
      'привет = "мир" // кириллица', // cyrillic-ok
    ])
      expect(
        inkOf(code)
          .map(s => s.text)
          .join('')
      ).toBe(code)
  })
  it('tells a word of the language from a type, a call, a number and a note', () => {
    const spans = read('pub fn gate(states : u8) -> bool { return 3; } // done')
    const ink = (t: string) => spans.find(s => s.text.trim() === t)?.ink
    expect(ink('pub')).toBe('kw')
    expect(ink('fn')).toBe('kw')
    expect(ink('gate')).toBe('fn')
    expect(ink('u8')).toBe('type')
    expect(ink('3')).toBe('num')
    expect(ink('// done')).toBe('note')
  })
  it('a hash is a note in a shell and not in a colour', () => {
    expect(read('ls # all', 'bash').at(-1)?.ink).toBe('note')
    expect(read('a: #fff', 'css').some(s => s.ink === 'note')).toBe(false)
  })
})
