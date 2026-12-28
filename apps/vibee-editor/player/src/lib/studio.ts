/**
 * THE CHAT THAT MAKES THINGS: presentations and reels of star particles
 * (automation/chat-studio.t27). The rules of a deck -- what a message asks
 * for, the plan, the pictures, the link -- are gHashTag/t27-chat, vendored.
 * Here: what is kept on this device, and the order of the steps.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { atom, useAtom, type WritableAtom } from 'jotai'
import { atomWithStorage } from 'jotai/utils'
import {
  HOLIDAY_ART,
  REEL_LENGTH,
  STUDIO_KEEP,
  isPhone,
  sizeOfKind,
  type CrewId,
  type RunMode,
  type StudioKind,
} from '../../../packages/vibee-atoms/src/chat-studio'
import { BROWSER_HAND } from '../../../packages/vibee-atoms/src/spec/agent-run.gen'
import {
  asJson,
  countOf,
  deckFromText,
  edit,
  factsOf,
  findAll,
  indexOf,
  isPaste,
  pack,
  shapeAsk,
  sizeOf,
  sourceOf,
  topicOf,
  wantsDeck,
  wantsNew,
  type Deck,
  type Fact,
  type Index,
} from '../vendor/t27-chat/lib/homeDeck'
import {
  findDoor,
  readDrawings,
  readPlan,
  run,
} from '../vendor/t27-chat/lib/homeAgent'
import {
  deckLang,
  langNamed,
  slidesSaid,
  withinDeck,
} from '../../../packages/vibee-atoms/src/deck-ask'
import { BATCH } from '../../../packages/vibee-atoms/src/spec/deck-ask.gen'
import { isOwnText, planPages, wholeDeck } from './deckPlan'
import { askRun, useAskCrew } from './crew'
import { bring, keep, merged, readKept, stamped } from './chatKeep'
import { pour } from './pour'
import { LIMITS } from '../vendor/t27-chat/lib/homeAgent.gen'
import {
  WORDS,
  type Lang,
  type Words,
} from '../vendor/t27-chat/lib/homeChat.gen'
import { studioCopy } from '@/components/Studio/copy'
import {
  keptWork,
  type CrewEvent,
} from '../../../packages/vibee-atoms/src/agent-run'
import { TALK_EVENTS } from '../../../packages/vibee-atoms/src/spec/crew-workshop.gen'

export { wantsDeck, type Deck, type Lang }
export const studioWords = (lang: Lang): Words => WORDS[lang]

export interface StudioItem {
  id: string
  /** Born, and last changed: the later copy wins (chat-keep.t27). */
  at?: number
  rev?: number
  kind: StudioKind | 'talk' | 'run'
  /** GODMODE: the run on the server that carries this goal. */
  run?: string
  /** Which run it is: a goal of GODMODE, or a task for the browser. */
  mode?: RunMode
  /** A line to Hermes or DSH, and what it answered. */
  crew?: CrewId
  text?: string
  /** What the boxed agent did for that line, the last of it. */
  work?: CrewEvent[]
  /** What the person asked for. */
  said: string
  /** How many messages stood above it, so it keeps its place in the talk. */
  after: number
  /** 0 plan, 1 build, 2 done; absent once there is an answer. */
  step?: number
  deck?: Deck
  /** The deck in a link; it stands after the #, so no server sees it. */
  code?: string
  by?: string
  note?: string
  drawing?: boolean
  drew?: string
  retry?: boolean
}

type Items = StudioItem[]
/** Copies from the server: they are taken in, not sent back. */
type Update = Items | ((prev: Items) => Items) | { kept: Items }
type ItemsAtom = WritableAtom<Items, [Update], void>

const atoms = new Map<string, ItemsAtom>()

/** What was running when the app was closed is not running now. */
export const settled = (items: Items): Items =>
  items.map(i =>
    // Half an answer is an answer; it is only no longer being written.
    i.step !== undefined && i.text !== undefined
      ? { ...i, step: undefined }
      : i.step !== undefined && !i.deck && i.text === undefined
        ? { ...i, step: undefined, retry: true }
        : i.drawing
          ? { ...i, drawing: false }
          : i
  )

export function studioAtomFor(thread: string): ItemsAtom {
  let found = atoms.get(thread)
  if (!found) {
    const stored = atomWithStorage<Items>(
      `t27-studio:${thread}`,
      [],
      undefined,
      {
        getOnInit: true,
      }
    )
    const live = atom<Items | null>(null)
    found = atom(
      get => get(live) ?? settled(get(stored)),
      (get, set, update) => {
        const prev = get(live) ?? settled(get(stored))
        const came = typeof update === 'object' && 'kept' in update
        const next = came
          ? merged(prev, settled(update.kept))
          : stamped(prev, typeof update === 'function' ? update(prev) : update)
        set(live, next)
        if (!came) keep(thread, prev, next)
        try {
          // The device holds the last of them, the server holds them all.
          set(stored, next.slice(-STUDIO_KEEP))
        } catch {
          // A full or private storage: the talk lives until the page closes.
        }
      }
    )
    atoms.set(thread, found)
  }
  return found
}

/*
 * WHAT T27.AI SAYS, SO A DECK ABOUT THE LANGUAGE HOLDS FACTS: the lessons, the
 * articles and the measured results of the site, fetched once, on the first
 * deck. Without them the agent writes from what it knows and says so.
 */
const FACTS_AT = 'https://t27.ai/widgets/t27-chat/facts.'
const facts = new Map<Lang, Promise<Index | null>>()
const factsFor = (lang: Lang): Promise<Index | null> => {
  let found = facts.get(lang)
  if (!found) {
    found = fetch(`${FACTS_AT}${lang}.json`, { credentials: 'omit' })
      .then(r => (r.ok ? (r.json() as Promise<Fact[]>) : Promise.reject()))
      .then(indexOf)
      .catch(() => {
        facts.delete(lang)
        return null
      })
    facts.set(lang, found)
  }
  return found
}
/** The reader of everything made here (owner, 2026-12-26: "for developers"). */
const FACTS_ROOM = LIMITS.FACTS_MAX
const READER =
  'Unless the message names the audience: software and hardware developers; show code ideas, tools and numbers from the facts, no small talk.'

const HOLIDAY =
  /рождеств|новогод|нов(?:ый|ого|ым) год|christmas|new year|holiday/iu // cyrillic-ok
export const isHoliday = (said: string): boolean => HOLIDAY.test(said)

const CHANGE =
  // cyrillic-ok-next-line
  /^(?:(?:а |и |теперь |now |please |пожалуйста )*)(?:сделай|добав|убери|удали|помен|замен|переп|переведи|исправ|сократ|короче|длиннее|теплее|строже|проще|больше|меньше|более|менее|ещё|еще|слайд|назови|make|add|remove|delete|change|replace|rewrite|translate|fix|shorter|longer|warmer|simpler|more|less|slide|title)/iu
/** Words that change the deck on show; any other line is a new subject. */
export const asksChange = (said: string): boolean =>
  CHANGE.test(said.trim()) ||
  // "10 slides" alone is an order about the deck on show.
  (slidesSaid(said) !== null && said.trim().split(/\s+/).length <= 3)
/** "Add three slides" names what to add, not how long the deck is. */
const ADDS =
  // cyrillic-ok-next-line
  /(?<!\p{L})(?:добав|ещё|еще|убер|удал|сократ|add|more|remove|delete|drop)/iu

/** A holiday deck wears the holiday drawings, in turn. */
export function festive(deck: Deck): Deck {
  const art = Object.values(HOLIDAY_ART)
  return {
    ...deck,
    slides: deck.slides.map((s, i) => ({ ...s, p: art[i % art.length] })),
  }
}

/** A ready deck: the words are there at once, no model is asked. */
export const readyDeck = (
  lang: Lang,
  slides: readonly (readonly [string, string, string])[]
): Deck => ({
  v: 1,
  lang,
  from: 'text',
  src: [],
  slides: slides.map(([h, t, art]) => ({ h, t, p: HOLIDAY_ART[art] })),
})

/** The screen in the hand: a finger for a pointer and a short side of a phone. */
const onPhone = () =>
  isPhone({
    touch: window.matchMedia('(pointer: coarse)').matches,
    width: window.screen.width,
    height: window.screen.height,
  })

const newId = () =>
  `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export function useStudio(thread: string, lang: Lang, model: string) {
  const [items, setItems] = useAtom(
    useMemo(() => studioAtomFor(thread), [thread])
  )
  const [busy, setBusy] = useState(false)
  /** The line that is open to a model or an agent; a stop hangs it up. */
  const line = useRef<AbortController | null>(null)
  const turn = useRef(0)
  const latest = useRef(items)
  useEffect(() => {
    latest.current = items
  }, [items])
  const w = WORDS[lang]

  /** Everything made in this chat, on any device; and what only this one had. */
  useEffect(() => {
    let live = true
    void readKept(thread).then(kept => {
      if (!live || !kept) return
      bring(thread, latest.current, kept)
      if (kept.length) setItems({ kept })
    })
    return () => {
      live = false
    }
  }, [thread, setItems])

  const patch = useCallback(
    (id: string, more: Partial<StudioItem>) =>
      setItems(all => all.map(x => (x.id === id ? { ...x, ...more } : x))),
    [setItems]
  )

  /** The pictures come after the slides: the deck is read while they are drawn. */
  const illustrate = useCallback(
    async (id: string, deck: Deck, which: number[], me: number) => {
      if (!which.length) return
      patch(id, { drawing: true })
      let next = deck
      let drawn = 0
      // The gate draws a small number at once; a long deck is drawn in parts.
      for (let from = 0; from < which.length; from += BATCH) {
        const part = which.slice(from, from + BATCH)
        const told = JSON.stringify(
          part.map(i => ({
            head: deck.slides[i].h || deck.slides[i].t,
            text: i ? deck.slides[i].t : '',
          }))
        )
        const r = await run(
          {
            task: 'draw',
            lang: deck.lang,
            topic: deck.slides[0].t.slice(0, 400),
            n: part.length,
            deck: told,
          },
          model
        )
        if (me !== turn.current) return
        const list = r ? readDrawings(r.text) : []
        const got = list.slice(0, part.length).filter(Boolean).length
        if (!got) continue
        drawn += got
        next = {
          ...next,
          slides: next.slides.map((s, i) => {
            const p = list[part.indexOf(i)]
            return part.includes(i) && p ? { ...s, p } : s
          }),
        }
        const code = await pack(next)
        if (me !== turn.current) return
        patch(id, { deck: next, code })
      }
      patch(id, { drawing: false, drew: drawn ? undefined : w.noDraw })
    },
    [model, patch, w]
  )

  const make = useCallback(
    async (id: string, said: string, kind: StudioKind, me: number) => {
      patch(id, { step: 0, note: undefined, retry: false })
      const asked = slidesSaid(said)
      const n =
        asked === null
          ? kind === 'reel'
            ? REEL_LENGTH
            : countOf('')
          : withinDeck(asked)
      // The deck speaks the language of the message, not of the buttons.
      const tongue = deckLang(said, lang)
      const topic = topicOf(said)
      const holiday = isHoliday(said)
      const own = isOwnText(said)
      const know = await factsFor(tongue)
      if (me !== turn.current) return
      const hits = know && !own ? findAll(know, topic, 6) : []
      let deck: Deck | null = null
      let by = ''
      if (own) deck = deckFromText(said, n, tongue, null)
      else {
        const plan = await planPages(
          {
            said,
            lang: tongue,
            want: n - 1,
            facts: factsOf(hits, FACTS_ROOM),
            reader: hits.length ? READER : undefined,
          },
          job => run(job, model),
          () => me === turn.current
        )
        if (me !== turn.current) return
        if (plan) {
          deck = wholeDeck(
            topic,
            { title: plan.title, slides: plan.pages },
            hits.map(f => sourceOf(f, tongue)),
            tongue
          )
          by = plan.by
        }
      }
      if (!deck) {
        patch(id, { step: undefined, note: w.noAgent, retry: true })
        return
      }
      deck.size = sizeOf(said) ?? sizeOfKind(kind, onPhone())
      if (holiday) deck = festive(deck)
      patch(id, { step: 1 })
      const code = await pack(deck)
      if (me !== turn.current) return
      // Fewer than the number named is said aloud, never passed over.
      const short = asked !== null && deck.slides.length < asked
      patch(id, {
        step: undefined,
        deck,
        code,
        by,
        note: short
          ? studioCopy(lang).fewer(deck.slides.length, asked)
          : undefined,
      })
      if (!holiday && (await findDoor()).door !== 'none')
        await illustrate(
          id,
          deck,
          deck.slides.map((_, i) => i),
          me
        )
    },
    [illustrate, lang, model, patch, w]
  )

  /** A change to the deck that is there; false when the words ask for another. */
  const change = useCallback(
    async (item: StudioItem, said: string, me: number): Promise<boolean> => {
      const deck = item.deck
      if (!deck || isPaste(said) || wantsNew(said)) return false
      const id = item.id
      const shape = shapeAsk(said)
      if (shape) {
        const next = { ...deck, size: shape.size ?? deck.size }
        patch(id, { deck: next, note: w.changed })
        return true
      }
      const r = edit(deck, said, null)
      if (r && 'deck' in r) {
        const code = await pack(r.deck)
        if (me === turn.current)
          patch(id, { deck: r.deck, code, note: w.changed })
        return true
      }
      if (r && r.say !== 'noTopic') {
        patch(id, { note: r.n ? `${w[r.say]} ${r.n}.` : w[r.say] })
        return true
      }
      if (!asksChange(said)) return false
      // In the author's own words: the agent makes the change.
      patch(id, { drawing: true, note: undefined })
      const asked = ADDS.test(said) ? null : slidesSaid(said)
      const want = asked === null ? null : withinDeck(asked)
      const tongue = langNamed(said) ?? deck.lang
      const reply = await run(
        {
          task: 'revise',
          lang: deck.lang,
          topic: `${said}\n(${
            want
              ? `Exactly ${want - 1} slides after the cover.`
              : `There are ${deck.slides.length - 1} slides after the cover; keep as many unless the author asks for more or fewer.`
          })`,
          deck: asJson(deck),
        },
        model
      )
      if (me !== turn.current) return true
      const plan = reply && readPlan(reply.text)
      if (plan && want) {
        const full = await planPages(
          {
            said: deck.slides[0].t,
            lang: tongue,
            want: want - 1,
            have: plan.slides,
            title: plan.title,
            facts: '',
          },
          job => run(job, model),
          () => me === turn.current
        )
        if (me !== turn.current) return true
        if (full) plan.slides = full.pages
      }
      if (!plan) {
        patch(id, { drawing: false, note: w.noAgent })
        return true
      }
      const next = {
        ...wholeDeck(deck.slides[0].t, plan, deck.src, tongue, deck.slides),
        size: deck.size,
      }
      const code = await pack(next)
      patch(id, {
        drawing: false,
        deck: next,
        code,
        by: reply.model,
        note:
          want !== null && next.slides.length < asked!
            ? studioCopy(lang).fewer(next.slides.length, asked!)
            : w.changed,
      })
      const had = new Set(deck.slides.map(s => s.p))
      if (!Object.values(HOLIDAY_ART).some(p => had.has(p)))
        await illustrate(
          id,
          next,
          next.slides.flatMap((s, i) => (had.has(s.p) ? [] : [i])),
          me
        )
      return true
    },
    [illustrate, lang, model, patch, w]
  )

  const guarded = useCallback(async (job: (me: number) => Promise<unknown>) => {
    const me = ++turn.current
    setBusy(true)
    try {
      await job(me)
    } finally {
      if (me === turn.current) setBusy(false)
    }
  }, [])

  const send = useCallback(
    (raw: string, kind: StudioKind, after: number, another = false) => {
      const said = raw.trim()
      if (!said) return
      void guarded(async me => {
        const last = latest.current[latest.current.length - 1]
        if (
          !another &&
          last?.deck &&
          last.after === after &&
          (await change(last, said, me))
        )
          return
        const id = newId()
        setItems(all => [...all, { id, kind, said, after, step: 0 }])
        await make(id, said, kind, me)
      })
    },
    [change, guarded, make, setItems]
  )

  /**
   * A talk with Hermes or DSH. Each line is a run of its own on the server, so
   * what was said before goes with it.
   */
  const askCrew = useAskCrew()
  const talk = useCallback(
    async (id: string, crew: CrewId, said: string, me: number) => {
      patch(id, { step: 0, note: undefined, retry: false, work: undefined })
      const before = latest.current
        .filter(x => x.kind === 'talk' && x.crew === crew && x.text)
        .slice(-4)
        .map(x => `The person: ${x.said}\nYou: ${x.text}`)
      const text = before.length
        ? `${before.join('\n\n')}\n\nThe person now: ${said}\nAnswer this last line, in its language.`
        : said
      const stop = new AbortController()
      line.current = stop
      let got: string | null
      let by = ''
      if (crew === 'tri') {
        // One model of the ladder, chosen by hand: it answers and does nothing else.
        const know = await factsFor(lang)
        const r = await pour(
          {
            task: 'ask',
            lang,
            topic: text,
            facts: know ? factsOf(findAll(know, said, 6), FACTS_ROOM) : '',
          },
          model,
          words => me === turn.current && patch(id, { text: words }),
          stop.signal
        )
        got = r?.text ?? null
        by = r?.model ?? ''
      } else {
        let work: CrewEvent[] = []
        got = await askCrew(crew, text, stop.signal, event => {
          if (me !== turn.current) return
          work = keptWork(work, event, TALK_EVENTS)
          patch(id, { work })
        })
      }
      if (me !== turn.current) return
      patch(
        id,
        got === null
          ? { step: undefined, note: w.noAgent, retry: true }
          : { step: undefined, text: got, by }
      )
    },
    [askCrew, lang, model, patch, w]
  )
  const sayTo = useCallback(
    (crew: CrewId, raw: string, after: number) => {
      const said = raw.trim()
      if (!said) return
      void guarded(async me => {
        const id = newId()
        setItems(all => [
          ...all,
          { id, kind: 'talk', crew, said, after, step: 0 },
        ])
        await talk(id, crew, said, me)
      })
    },
    [guarded, setItems, talk]
  )

  /** GODMODE: the goal goes to the server, which carries it to the end. */
  const begin = useCallback(
    async (id: string, crew: CrewId, goal: string, mode: RunMode = 'god') => {
      patch(id, { step: 0, note: undefined, retry: false, run: undefined })
      const a = await askRun({
        do: 'start',
        goal,
        agent: crew,
        model: crew === 'tri' ? model : 'auto',
        ...(mode === 'web' ? { first: BROWSER_HAND } : {}),
      })
      patch(
        id,
        a.run
          ? { step: undefined, run: a.run.id }
          : { step: undefined, note: a.error, retry: true }
      )
    },
    [model, patch]
  )
  const pursue = useCallback(
    (crew: CrewId, raw: string, after: number, mode: RunMode = 'god') => {
      const said = raw.trim()
      if (!said) return
      const id = newId()
      setItems(all => [
        ...all,
        { id, kind: 'run', mode, crew, said, after, step: 0 },
      ])
      void begin(id, crew, said, mode)
    },
    [begin, setItems]
  )

  const again = useCallback(
    (item: StudioItem) => {
      const { kind } = item
      if (kind === 'run')
        return void begin(item.id, item.crew ?? 'tri', item.said, item.mode)
      void guarded(me =>
        kind === 'talk'
          ? talk(item.id, item.crew ?? 'hermes', item.said, me)
          : make(item.id, item.said, kind, me)
      )
    },
    [begin, guarded, make, talk]
  )

  /** A ready deck goes straight into the talk. */
  const place = useCallback(
    (said: string, deck: Deck, kind: StudioKind, after: number) =>
      void guarded(async () => {
        const whole = { ...deck, size: sizeOfKind(kind, onPhone()) }
        const code = await pack(whole)
        setItems(all => [
          ...all,
          { id: newId(), kind, said, after, deck: whole, code },
        ])
      }),
    [guarded, setItems]
  )

  const resize = useCallback(
    (item: StudioItem, size: string) =>
      item.deck && patch(item.id, { deck: { ...item.deck, size } }),
    [patch]
  )
  /** The person's own stop: what is there stays, the rest can be asked again. */
  const stop = useCallback(() => {
    turn.current++
    line.current?.abort()
    setBusy(false)
    setItems(settled)
  }, [setItems])
  return {
    items,
    busy,
    send,
    sayTo,
    pursue,
    again,
    place,
    resize,
    stop,
  }
}
