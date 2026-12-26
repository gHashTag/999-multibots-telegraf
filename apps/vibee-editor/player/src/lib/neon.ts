/**
 * CODE IN COLOUR (owner, 2026-12-27: "black and white cannot be seen at all;
 * a coloured metal neon"). A small reader of spans for the languages the agents
 * write: .t27, Zig, TypeScript, Rust, C, Python, shell, JSON. It only colours;
 * the text stays exactly what was given. The colours are Chat/CodeNeon.css.
 */
export type Ink =
  | 'kw'
  | 'type'
  | 'fn'
  | 'str'
  | 'num'
  | 'note'
  | 'mark'
  | 'plain'
export interface Span {
  ink: Ink
  text: string
}

const KEYWORDS = new Set(
  `module pub const var let fn struct enum union test invariant bench use using machine state initial terminal on when do within goto
   if else for while switch case default break continue return defer try catch throw new delete typeof instanceof in of as is
   import export from class extends implements interface type function async await yield static public private protected readonly
   and or not def lambda with pass raise except finally global nonlocal elif None True False true false null undefined nil void
   impl trait mod crate self super mut ref match loop where dyn unsafe move assert comptime orelse errdefer inline
   then fi done esac echo local set unset sudo cd`.split(/\s+/)
)
const TYPES =
  /^(?:[iuf]\d{1,3}|usize|isize|bool|str|char|int|float|double|long|short|string|number|boolean|any|unknown|never|object|byte|GF\d+|[A-Z][A-Za-z0-9]*)$/
const HASH =
  /^(?:py|python|sh|bash|zsh|shell|yaml|yml|toml|ruby|rb|ini|env|make)/i

/** `;` opens a note in .t27 only at the start of a line; `#` only where it does. */
export function inkOf(code: string, lang = ''): Span[] {
  const hash = HASH.test(lang) || (!lang && /^\s*(?:#!|\$ )/.test(code))
  const re = new RegExp(
    [
      '(\\/\\*[\\s\\S]*?(?:\\*\\/|$)|\\/\\/[^\\n]*|^[ \\t]*;[^\\n]*' +
        (hash ? '|(?:^|(?<=\\s))#[^\\n]*' : '') +
        ')',
      '("(?:\\\\.|[^"\\\\\\n])*"?|\'(?:\\\\.|[^\'\\\\\\n])*\'?|`(?:\\\\.|[^`\\\\])*`?)',
      '(\\b(?:0x[\\da-fA-F_]+|0b[01_]+|\\d[\\d_]*(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)\\b)',
      '([\\p{L}_$@][\\p{L}\\p{N}_$]*)',
      '([^\\s\\p{L}\\p{N}_$@"\'`]+)',
    ].join('|'),
    'gmu'
  )
  const out: Span[] = []
  const put = (ink: Ink, text: string) => {
    const last = out[out.length - 1]
    if (last?.ink === ink) last.text += text
    else if (text) out.push({ ink, text })
  }
  let at = 0
  for (const m of code.matchAll(re)) {
    const i = m.index ?? 0
    put('plain', code.slice(at, i))
    at = i + m[0].length
    const [, note, str, num, word, mark] = m
    if (note !== undefined) put('note', note)
    else if (str !== undefined) put('str', str)
    else if (num !== undefined) put('num', num)
    else if (word !== undefined)
      put(
        KEYWORDS.has(word)
          ? 'kw'
          : TYPES.test(word)
            ? 'type'
            : /^\s*\(/.test(code.slice(at, at + 4))
              ? 'fn'
              : 'plain',
        word
      )
    else put('mark', mark ?? '')
  }
  put('plain', code.slice(at))
  return out
}
