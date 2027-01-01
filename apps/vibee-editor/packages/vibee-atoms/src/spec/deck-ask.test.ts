/* cyrillic-ok-file: the messages people write */
import { describe, expect, it } from 'vitest'
import { deckLang, langNamed, slidesSaid, withinDeck } from '../deck-ask'
import * as SPEC from './deck-ask.gen'
import { changedIn, writtenIn } from './deck-ask.logic'

describe('deck-ask.t27, its own tests', () => {
  it('a part fits one question to the agent', () => {
    expect(SPEC.BATCH).toBeLessThan(SPEC.GATE_MAX)
  })
  it('a named number is kept from the smallest to the largest', () => {
    for (let n = SPEC.SAID_MIN; n <= SPEC.SAID_MAX; n++)
      expect(withinDeck(slidesSaid(`Презентация про чай, ${n} слайдов`)!)).toBe(
        n
      )
    expect(withinDeck(slidesSaid('100 slides about tea')!)).toBe(SPEC.SAID_MAX)
  })
  it('a short answer is asked for again', () => {
    expect(SPEC.SPARE_ASKS).toBeGreaterThanOrEqual(1)
  })
  it('a russian line with latin names is russian', () => {
    expect(deckLang('Сделай презентацию про Kubernetes и Docker', 'en')).toBe(
      'ru'
    )
    expect(deckLang('Презентация про React Native, Expo, Tamagui', 'en')).toBe(
      'ru'
    )
  })
})

describe('the number of slides, as people say it', () => {
  it.each([
    ['сделай презентацию на 5 слайдов о чипах', 5],
    ['семь слайдов про кофе', 7],
    ['презентация из двадцати слайдов', 20],
    ['10 очень коротких слайдов про йогу', 10],
    ['Кофейня в Казани. Слайдов: 8', 8],
    ['количество слайдов 15', 15],
    ['5-7 слайдов', 7],
    ['3-х слайдов хватит', 3],
    ['презентацию на 9, про море', 9],
    ['на 4 страницы', 4],
    ['1 слайд про нас', 1],
    ['ten short slides about tea', 10],
    ['a 6-slide deck: slides: 6', 6],
    ['3 идеи на 10 слайдов', 10],
  ])('%s', (said, n) => expect(slidesSaid(said)).toBe(n))

  it.each([
    'поменяй 3 слайд',
    'слайд 3: новый текст',
    'slide 3: new text',
    'презентация на 10 минут',
    '3 идеи для слайдов',
    '5 причин купить дом',
    'презентация про 2026 год',
  ])('names no number: %s', said => expect(slidesSaid(said)).toBeNull())
})

describe('the language of a deck', () => {
  it('is that of the message, not of the buttons', () => {
    expect(deckLang('Презентация про мою пекарню', 'en')).toBe('ru')
    expect(deckLang('A deck about my bakery', 'ru')).toBe('en')
  })
  it('a language named in words is stronger', () => {
    expect(deckLang('Презентация про пекарню на английском', 'ru')).toBe('en')
    expect(deckLang('A deck about my bakery in Russian', 'en')).toBe('ru')
    expect(langNamed('переведи с русского на английский')).toBe('en')
    expect(langNamed('про русский балет')).toBeNull()
  })
  it('a bare name keeps the language of the buttons', () => {
    expect(deckLang('Kubernetes', 'ru')).toBe('ru')
    expect(deckLang('2026', 'en')).toBe('en')
  })
})

describe('deck-ask.t27, which language wins', () => {
  const [NONE, RU, EN] = [SPEC.LANG_NONE, SPEC.LANG_RU, SPEC.LANG_EN]
  it('a language named wins over the letters and the buttons', () => {
    expect(writtenIn(EN, 40, 0, 0, RU)).toBe(EN)
    expect(writtenIn(RU, 0, 40, 8, EN)).toBe(RU)
    expect(deckLang('Презентация про чай на английском', 'ru')).toBe('en')
  })
  it('the letters of the message win over the buttons', () => {
    expect(writtenIn(NONE, 40, 0, 0, EN)).toBe(RU)
    expect(writtenIn(NONE, 0, 40, 8, RU)).toBe(EN)
    expect(writtenIn(NONE, 0, 4, 1, RU)).toBe(RU)
    expect(writtenIn(NONE, 7, 20, 3, EN)).toBe(RU)
    expect(writtenIn(NONE, 6, 20, 3, RU)).toBe(EN)
  })
  it('a change keeps the language of the deck unless one is named', () => {
    expect(changedIn(NONE, RU)).toBe(RU)
    expect(changedIn(EN, RU)).toBe(EN)
  })
})

describe('a language asked for in words', () => {
  it('"translate to", "into" and the short Russian spellings name it', () => {
    expect(langNamed('translate it to English')).toBe('en')
    expect(langNamed('translate the deck to Russian')).toBe('ru')
    expect(langNamed('rewrite it into Russian')).toBe('ru')
    expect(langNamed('сделай по русски')).toBe('ru')
    expect(langNamed('переведи на англ.')).toBe('en')
  })
  it('a subject about a language is not an order', () => {
    expect(langNamed('Trade to English ports in 1700')).toBeNull()
    expect(langNamed('a talk on English gardens')).toBeNull()
  })
})
