import { describe, expect, it } from 'vitest'
import type { Job } from '../vendor/t27-chat/lib/homeAgent'
import { briefOf, isOwnText, planPages, wholeDeck, type Ask } from './deckPlan'

/** An agent that writes `give(asked)` slides, each unlike the others. */
function agent(give: (n: number, k: number) => number) {
  const jobs: Job[] = []
  let page = 0
  const ask: Ask = async job => {
    const n = give(job.n ?? 0, jobs.length)
    jobs.push(job)
    if (n < 0) return null
    const slides = Array.from({ length: n }, () => ({
      head: `Head ${++page}`,
      text: `Thought number ${page}.`,
    }))
    return {
      text: JSON.stringify({ title: 'Tea', slides }),
      model: 'm',
      rung: 'r',
      sources: [],
    }
  }
  return { ask, jobs }
}
const about = (want: number) => ({
  said: 'Сделай презентацию про чай. Тон строгий.', // cyrillic-ok
  lang: 'ru' as const,
  want,
  facts: '',
})
const yes = () => true

describe('a deck has as many slides as were asked for', () => {
  it.each([1, 2, 3, 6, 7, 12, 13, 20, 50])('%i with the cover', async total => {
    const { ask, jobs } = agent(n => n)
    const plan = await planPages(about(total - 1), ask, yes)
    const deck = wholeDeck(
      'Tea',
      { title: plan!.title, slides: plan!.pages },
      [],
      'ru'
    )
    expect(deck.slides).toHaveLength(total)
    expect(deck.lang).toBe('ru')
    // The gate refuses to write more than this in one question.
    expect(Math.max(...jobs.map(j => j.n ?? 0))).toBeLessThanOrEqual(12)
  })

  it('what is missing is asked for again, with what is there', async () => {
    const { ask, jobs } = agent((n, k) => (k === 0 ? 4 : n))
    const plan = await planPages(about(9), ask, yes)
    expect(plan!.pages).toHaveLength(9)
    expect(jobs).toHaveLength(2)
    expect(jobs[1].n).toBe(5)
    expect(jobs[1].topic).toContain('Head 4')
  })

  it('an agent that never writes enough is not asked for ever', async () => {
    const { ask, jobs } = agent(() => 2)
    const plan = await planPages(about(9), ask, yes)
    expect(jobs).toHaveLength(3)
    expect(plan!.pages).toHaveLength(6)
  })

  it('silence is no deck, a stop is no deck', async () => {
    expect(await planPages(about(5), agent(() => -1).ask, yes)).toBeNull()
    expect(await planPages(about(5), agent(n => n).ask, () => false)).toBeNull()
  })
})

describe('the agent hears the whole message', () => {
  it('every line of it, and its language', () => {
    const said = `Deck about tea\nTone: strict\n${'x'.repeat(400)}\nLast wish`
    const brief = briefOf({ ...about(5), said }, [], 5)
    expect(brief).toContain('Tone: strict')
    expect(brief).toContain('Last wish')
    expect(brief.length).toBeLessThanOrEqual(6000)
    expect(briefOf({ ...about(5), said: 'y'.repeat(9000) }, [], 5).length).toBe(
      6000 - 0
    )
  })
  it('a long order is an order, a bare text is a text', () => {
    const text = 'Tea grows on hills. People pick it by hand. '.repeat(10)
    expect(isOwnText(text)).toBe(true)
    expect(isOwnText(`Make a presentation of 8 slides. ${text}`)).toBe(false)
  })
})
