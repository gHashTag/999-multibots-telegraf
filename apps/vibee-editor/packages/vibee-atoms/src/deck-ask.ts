/**
 * The thin host of deck-ask.t27: how many slides a message names, and in which
 * language the deck is to be written.
 */
import {
  LANG_EN,
  LANG_NONE,
  LANG_RU,
  SAID_MAX,
  SAID_MIN,
  WORDS_BETWEEN,
} from './spec/deck-ask.gen'
import {
  changedIn as ruleOfChange,
  writtenIn as rule,
} from './spec/deck-ask.logic'

/* eslint-disable prettier/prettier */
// cyrillic-ok-next-line
const RU = [
  'один|одного|одну',
  'два|двух|две',
  'три|трех|трёх',
  'четыре|четырех|четырёх',
  'пять|пяти',
  'шесть|шести',
  'семь|семи',
  'восемь|восьми',
  'девять|девяти',
  'десять|десяти',
  'одиннадцать|одиннадцати',
  'двенадцать|двенадцати',
  'тринадцать|тринадцати',
  'четырнадцать|четырнадцати',
  'пятнадцать|пятнадцати',
  'шестнадцать|шестнадцати',
  'семнадцать|семнадцати',
  'восемнадцать|восемнадцати',
  'девятнадцать|девятнадцати',
  'двадцать|двадцати',
]
const EN =
  'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(
    ' '
  )
const TENS: [string, number][] = [
  ['тридцать|тридцати|thirty', 30],
  ['сорок|сорока|forty', 40],
  ['пятьдесят|пятидесяти|fifty', 50],
] // cyrillic-ok
/* eslint-enable prettier/prettier */

const VALUE = new Map<string, number>([
  ...RU.flatMap((all, i) =>
    all.split('|').map((w): [string, number] => [w, i + 1])
  ),
  ...EN.map((w, i): [string, number] => [w, i + 1]),
  ...TENS.flatMap(([all, n]) =>
    all.split('|').map((w): [string, number] => [w, n])
  ),
])
const NUMBER = `\\d{1,3}|${[...VALUE.keys()].sort((a, b) => b.length - a.length).join('|')}`
const START = '(?<![\\p{L}\\d.,:/])'
const END = '(?![\\p{L}\\d])'
// "ten very short slides", but not "three ideas for slides".
const BETWEEN =
  // cyrillic-ok-next-line
  `(?:(?:очень|[а-яё-]+(?:ых|их|ые|ие|ый|ий|ой)|(?!(?:of|in|on|for|to|the|and|or|with|about|from)\\s)[a-z-]*[a-rt-z])\\s+){0,${WORDS_BETWEEN}}`
const BEFORE_SLIDES = new RegExp(
  // cyrillic-ok-next-line
  `${START}(${NUMBER})(?:-?х)?[\\s-]+${BETWEEN}(слайд\\p{L}*|страниц\\p{L}*|slides?|pages?)${END}`,
  'giu'
)
const AFTER_SLIDES = new RegExp(
  // cyrillic-ok-next-line
  `${START}(?:(?:слайдов|страниц)\\s*(?:[:=—–-]|должно быть|будет|нужно)?|(?:slides|pages)\\s*[:=])\\s*(${NUMBER})${END}(?!\\s*(?:и|,|-|–)\\s*\\d)`,
  'iu'
)
const DECK_OF = new RegExp(
  // cyrillic-ok-next-line
  `(?:презентаци\\p{L}*|доклад\\p{L}*|presentation|deck)\\s+(?:на|из|of)\\s+(${NUMBER})(?=\\s*(?:$|[.,!;:]|(?:про|о|об|по|about|on)\\s))`,
  'iu'
)
const valueOf = (raw: string) =>
  /^\d/.test(raw) ? Number(raw) : (VALUE.get(raw.toLowerCase()) ?? 0)

/** The number of slides a message names, exactly as it was said; null when it names none. */
export function slidesSaid(said: string): number | null {
  for (const m of said.matchAll(BEFORE_SLIDES)) {
    const n = valueOf(m[1])
    // "slide 3" and its Russian twin point at a slide, they do not count.
    const one = /^(?:слайд|страница|slide|page)$/iu.test(m[2]) // cyrillic-ok
    if (one && (n % 10 !== 1 || n === 11)) continue
    if (n >= SAID_MIN) return n
  }
  const m = said.match(AFTER_SLIDES) ?? said.match(DECK_OF)
  const n = m ? valueOf(m[1]) : 0
  return n >= SAID_MIN ? n : null
}
export const withinDeck = (n: number): number => Math.min(SAID_MAX, n)

// "translate it to X" names a language; "trade to X ports" does not.
const TURN =
  '(?:translat\\p{L}*(?:\\s+\\p{L}+){0,3}?\\s+(?:to|into)|(?:in|into))'
const NAMED: ['ru' | 'en', RegExp][] = [
  [
    'ru',
    new RegExp(
      // cyrillic-ok-next-line
      `(?<!\\p{L})(?:на\\s+русск\\p{L}*|по[-\\s]русски|${TURN}\\s+russian)(?!\\p{L})`,
      'giu'
    ),
  ],
  [
    'en',
    new RegExp(
      // cyrillic-ok-next-line
      `(?<!\\p{L})(?:на\\s+английск\\p{L}*|на\\s+англ\\.|по[-\\s]английски|${TURN}\\s+english)(?!\\p{L})`,
      'giu'
    ),
  ],
]
/** A language named in words; the last one named, when there are two. */
export function langNamed(said: string): 'ru' | 'en' | null {
  let best: 'ru' | 'en' | null = null
  let at = -1
  for (const [id, re] of NAMED)
    for (const m of said.matchAll(re))
      if (m.index > at) {
        at = m.index
        best = id
      }
  return best
}

type Said = 'ru' | 'en'
const code = (l: Said | null) =>
  l === 'ru' ? LANG_RU : l === 'en' ? LANG_EN : LANG_NONE
const word = (n: number): Said => (n === LANG_RU ? 'ru' : 'en')

/** The language of the deck: the one named, else the one the message is written in. */
export function deckLang(said: string, buttons: Said): Said {
  const cyrillic = (said.match(/\p{Script=Cyrillic}/gu) ?? []).length
  const latin = (said.match(/\p{Script=Latin}+/gu) ?? []) as string[]
  return word(
    rule(
      code(langNamed(said)),
      cyrillic,
      latin.join('').length,
      latin.length,
      code(buttons)
    )
  )
}

/** The language a change to a deck is written in. */
export const changedLang = (said: string, deck: Said): Said =>
  word(ruleOfChange(code(langNamed(said)), code(deck)))
