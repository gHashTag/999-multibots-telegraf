import { beforeEach, describe, expect, it } from 'vitest'
import { forgetOpenedTabs, openAndChoose } from '../browser/agent-tools'
import {
  endErrandStep,
  errandOf,
  noteErrandTab,
  showsEvidence,
  waitsForYes,
} from '../browser/errand'
import { chosenFront, forgetFront, rememberFront } from '../browser/front-page'
import { answerOf, readTurn, withBrowser } from '../crew/browser-hand'
import * as SPEC from './browser-errand.gen'
import { asksAgain, goesBack, tabCloses } from './browser-errand.logic'

const WHO = '900000007'
const POD = 'pod:9222'

/** A browser of tabs; what is open is what the real one would list. */
const browser = (first: { id: string; url: string }[] = []) => {
  let tabs = [...first]
  let n = 0
  const fronted: string[] = []
  return {
    fronted,
    ids: () => tabs.map(t => t.id),
    go: (id: string, url: string) => {
      tabs = tabs.map(t => (t.id === id ? { ...t, url } : t))
    },
    open: async (_: string, url: string) => {
      const tab = { id: `t${++n}`, url: new URL(url).href }
      tabs.push(tab)
      return { ...tab }
    },
    io: {
      list: async () => tabs.map(t => ({ ...t, type: 'page' })),
      close: async (_: string, id: string) => {
        tabs = tabs.filter(t => t.id !== id)
      },
      activate: async (_: string, id: string) => {
        fronted.push(id)
      },
    },
  }
}

const talk = (...events: object[]) =>
  events.map(e => JSON.stringify(e)).join('\n')
const used = (tool: string) => ({ тип: 'инструмент', имя: tool }) // cyrillic-ok: event envelope
const said = (words: string) => ({ тип: 'текст', текст: words }) // cyrillic-ok: event envelope
// cyrillic-ok-next-line
const read = (title: string, url: string) => ({
  тип: 'результат', // cyrillic-ok: event envelope
  имя: 'browser_read', // cyrillic-ok: event envelope
  значение: { title, url }, // cyrillic-ok: event envelope
})
const door = (answers: (string | number)[]) => {
  const asked: any[] = []
  const ask = withBrowser(async () => ({ ok: true }), {
    upstream: 'http://render',
    key: 'k',
    fetch: (async (_: string, init: any) => {
      const a = answers[asked.length]
      asked.push(JSON.parse(init.body))
      return typeof a === 'number'
        ? new Response('', { status: a })
        : new Response(a)
    }) as never,
  })
  return {
    asked,
    ask: () =>
      ask({ do: 'ask', agent: 'browser', text: 'task', run: 'r1', owner: '1' }),
  }
}

beforeEach(() => {
  forgetOpenedTabs()
  forgetFront(WHO)
})

describe('browser-errand.t27, its own tests', () => {
  it('a page of ours that is open is not opened again', async () => {
    expect(goesBack(true, true)).toBe(true)
    expect(goesBack(true, false)).toBe(false)
    expect(goesBack(false, true)).toBe(false)
    const b = browser([{ id: 'person', url: 'https://example.com/' }])
    const open = (url: string) => openAndChoose(WHO, POD, url, b.open, b.io)
    // The person's own tab at that address is not taken.
    const first = await open('https://example.com')
    expect(first.id).toBe('t1')
    await open('https://iana.org/')
    const again = await open('https://example.com')
    expect(again).toMatchObject({ id: 't1', back: true })
    expect(chosenFront(WHO)).toBe('t1')
    expect(b.fronted).toEqual(['t1'])
    expect(b.ids()).toEqual(['person', 't1', 't2'])
    // It walked away from there: that is another page now.
    b.go('t1', 'https://example.com/next')
    expect((await open('https://example.com')).back).toBeUndefined()
  })
  it('one tab stays when a step ends', async () => {
    expect(tabCloses(0, false, false, false)).toBe(false)
    expect(tabCloses(1, false, false, false)).toBe(true)
    expect(tabCloses(5, false, false, false)).toBe(true)
    const b = browser([
      { id: 'person', url: 'https://mail.test/' },
      { id: 'a', url: 'https://a.test/' },
      { id: 'b', url: 'https://b.test/' },
      { id: 'c', url: 'https://c.test/' },
    ])
    const errand = errandOf(WHO, 'run1')
    const end = (answer: string, brokeOff = false) =>
      endErrandStep(WHO, errand, { answer, brokeOff }, b.io)
    noteErrandTab(errand, POD, 'a')
    noteErrandTab(errand, POD, 'b')
    // Gone back to: it is the newest again.
    noteErrandTab(errand, POD, 'a')
    expect(await end('EVIDENCE')).toBe(1)
    expect(b.ids()).toEqual(['person', 'a', 'c'])
    // The next step of the same errand gives back the tab of this one.
    noteErrandTab(errand, POD, 'c')
    expect(await end('EVIDENCE')).toBe(1)
    expect(b.ids()).toEqual(['person', 'c'])
    expect(
      await endErrandStep(
        WHO,
        errandOf(WHO, 'other'),
        { answer: '', brokeOff: false },
        b.io
      )
    ).toBe(0)
  })
  it('a chosen tab, a waiting form and a broken step keep their tabs', async () => {
    expect(tabCloses(1, true, false, false)).toBe(false)
    expect(tabCloses(1, false, true, false)).toBe(false)
    expect(tabCloses(1, false, false, true)).toBe(false)
    const b = browser([
      { id: 'a', url: 'https://a.test/' },
      { id: 'b', url: 'https://b.test/' },
    ])
    const errand = errandOf(WHO, 'run2')
    const end = (answer: string, brokeOff = false) =>
      endErrandStep(WHO, errand, { answer, brokeOff }, b.io)
    noteErrandTab(errand, POD, 'a')
    noteErrandTab(errand, POD, 'b')
    expect(await end('NEED_APPROVAL: send the form')).toBe(0)
    expect(await end('', true)).toBe(0)
    rememberFront(WHO, 'a', Date.now(), 'person')
    expect(await end('EVIDENCE')).toBe(0)
    forgetFront(WHO)
    expect(await end('EVIDENCE')).toBe(1)
    expect(b.ids()).toEqual(['b'])
  })
  it('an answer without evidence is asked for once', async () => {
    expect(asksAgain(true, false, false, 0)).toBe(true)
    expect(asksAgain(true, false, false, 1)).toBe(false)
    expect(asksAgain(true, true, false, 0)).toBe(false)
    expect(asksAgain(true, false, true, 0)).toBe(false)
    expect(asksAgain(false, false, false, 0)).toBe(false)
    const intent = talk(
      used('browser_open'),
      read('Example Domains', 'https://iana.org/help?token=1'),
      said('I will help you open it.')
    )
    const full = talk(said('Example Domains.\nEvidence: https://iana.org/help'))
    // The second look answers; both looks are one step.
    const two = door([intent, full])
    const got = await two.ask()
    expect(two.asked).toHaveLength(2)
    expect(two.asked[0].errand).toBe(true)
    expect(two.asked[1].messages).toHaveLength(3)
    expect(two.asked[1].messages[2].content).toContain('"Example Domains"')
    expect(got.text).toContain('Example Domains.\n')
    expect(got.text).not.toContain('I will help')
    expect(got.text).toContain('- "Example Domains" https://iana.org/help')
    expect(got.text).not.toContain('token')
    // Never a third time, and a refused second question keeps the first answer.
    const never = door([intent, intent, full])
    expect((await never.ask()).ok).toBe(true)
    expect(never.asked).toHaveLength(2)
    expect((await door([intent, 500]).ask()).text).toContain('I will help')
    expect(await door([500]).ask()).toEqual({
      ok: false,
      error: 'the app answered 500',
    })
    // A step that waits for a yes, or shows its evidence, is left alone.
    for (const end of ['NEED_APPROVAL: press send', 'EVIDENCE: x']) {
      const one = door([talk(used('browser_read'), said(end))])
      await one.ask()
      expect(one.asked).toHaveLength(1)
    }
  })
  it('the counts are small and the words are apart', () => {
    expect(SPEC.TABS_LEFT).toBe(1)
    expect(SPEC.ASKS_MAX).toBe(1)
    expect(SPEC.EVIDENCE_WORD).not.toBe(SPEC.APPROVAL_WORD)
    expect(SPEC.ERRANDS_KEPT).toBeGreaterThanOrEqual(1)
    expect(showsEvidence(SPEC.EVIDENCE_WORD)).toBe(true)
    expect(waitsForYes(SPEC.APPROVAL_WORD)).toBe(true)
    const many = Array.from({ length: 12 }, (_, i) =>
      read(`p${i}`, `https://a.test/${i}`)
    )
    const text = answerOf(
      readTurn(talk(used('browser_read'), ...many, said('x')))
    ).text!
    expect(text.match(/- "p/g)).toHaveLength(SPEC.PAGES_SHOWN)
    expect(text).toContain('"p11"')
  })
})
