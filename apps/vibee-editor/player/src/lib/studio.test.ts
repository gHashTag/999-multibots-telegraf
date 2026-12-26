import { describe, expect, it } from 'vitest'
import { HOLIDAY_ART } from '../../../packages/vibee-atoms/src/chat-studio'
import { studioCopy } from '@/components/Studio/copy'
import { asksChange, festive, isHoliday, readyDeck, settled } from './studio'

describe('the studio of the chat', () => {
  it('what was running when the app closed offers to run again', () => {
    const [a, b] = settled([
      { id: 'a', kind: 'deck', said: 'x', after: 1, step: 0 },
      {
        id: 'b',
        kind: 'reel',
        said: 'y',
        after: 1,
        drawing: true,
        deck: readyDeck('en', [['', 'T', 'star']]),
        code: 'c',
      },
    ])
    expect(a.step).toBeUndefined()
    expect(a.retry).toBe(true)
    expect(b.drawing).toBe(false)
    expect(b.retry).toBeUndefined()
  })

  it('hears a holiday in both languages and in nothing else', () => {
    expect(isHoliday('С Новым годом клиентам')).toBe(true) // cyrillic-ok
    expect(isHoliday('рождественский рилс')).toBe(true) // cyrillic-ok
    expect(isHoliday('a Christmas card')).toBe(true)
    expect(isHoliday('новый офис')).toBe(false) // cyrillic-ok
  })

  it('a new subject is a new deck, an order changes the one on show', () => {
    expect(asksChange('короче')).toBe(true) // cyrillic-ok
    expect(asksChange('Сделай теплее')).toBe(true) // cyrillic-ok
    expect(asksChange('slide 2: new text')).toBe(true)
    expect(asksChange('Зачем брокеру двойник')).toBe(false) // cyrillic-ok
    expect(asksChange('A coffee shop near home')).toBe(false)
  })

  it('a holiday deck wears the holiday drawings', () => {
    const deck = festive(
      readyDeck('en', [
        ['', 'A', 'star'],
        ['b', 'B', 'star'],
      ])
    )
    expect(new Set(deck.slides.map(s => s.p)).size).toBe(2)
  })

  it('a ready reel is short and every drawing in it exists', () => {
    for (const lang of ['ru', 'en'] as const)
      for (const pick of studioCopy(lang).picks) {
        expect(pick.slides.length).toBeGreaterThanOrEqual(5)
        expect(pick.slides.length).toBeLessThanOrEqual(6)
        for (const [, thought, art] of pick.slides) {
          expect(HOLIDAY_ART[art], art).toBeTruthy()
          expect(thought.split(/\s+/).length).toBeLessThanOrEqual(12)
        }
      }
  })

  it('the lead magnet asks for one word and nothing else', () => {
    for (const lang of ['ru', 'en'] as const) {
      const magnet = studioCopy(lang).picks.find(p => p.id === 'magnet')
      // cyrillic-ok-next-line
      const word = /«[А-Я]+»|the word [A-Z]+/
      const asks = magnet?.slides.filter(slide => word.test(slide[1]))
      expect(asks).toHaveLength(1)
    }
  })
})
