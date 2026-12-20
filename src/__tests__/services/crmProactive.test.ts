import { describe, it, expect, vi, beforeEach } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import {
  sweepOnce,
  pushCard,
  noteResolved,
  resetProactiveForTests,
  SWEEP_PROMPT,
  SWEEP_RETRY_NOTE,
  SWEEP_RETRY_NOTE_LOOKED,
  leadsNote,
  HOLD_MS_DEFAULT,
  MENU_HOLD_MS,
  waitInWords,
  heartbeatDue,
  BACKOFF_CAP_MS,
  reportSweepOutcome,
  type SweepDeps,
} from '@/services/crmProactive'

/**
 * The seller that works without being asked -- and the four ways that could
 * go wrong: sending by itself, evicting a card nobody pressed, running twice
 * at once, and dying on the first hiccup.
 */
const OWNER = '144022504'
const draft = {
  id: 'p1',
  action: 'send',
  target: '555',
  what: 'привет',
  secret: 's',
}

function deps(over: Partial<SweepDeps> & { answer?: unknown } = {}) {
  const calls: string[] = []
  const d: SweepDeps = {
    ask: async () => {
      calls.push('ask')
      return (over.answer ?? { текст: 'подготовил', proposal: draft }) as never // cyrillic-ok: pre-existing identifiers
    },
    ingest: async () => {
      calls.push('ingest')
    },
    push: async () => {
      calls.push('push')
    },
    record: async () => {
      calls.push('record')
      return 'recorded'
    },
    now: () => 1_000_000,
    ...over,
  }
  return { d, calls }
}

beforeEach(() => resetProactiveForTests())

describe('one sweep', () => {
  it('a proposal becomes a card in the owner chat, and the turn is written down', async () => {
    const pushed: unknown[] = []
    const recorded: unknown[] = []
    const { d } = deps({
      push: async (owner, dr) => {
        pushed.push([owner, dr])
      },
      record: async (owner, turns) => {
        recorded.push([owner, turns])
        return 'recorded'
      },
    })
    const r = await sweepOnce(OWNER, d)
    expect(r.did).toBe('card')
    expect(pushed).toEqual([[OWNER, draft]])
    await new Promise(res => setTimeout(res, 0))
    expect(recorded.length).toBe(1)
    const [, turns] = recorded[0] as [
      string,
      Array<{ role: string; content: string }>,
    ]
    expect(turns.map(t => t.role)).toEqual(['user', 'assistant'])
    expect(turns[1].content).toBe('подготовил')
  })

  it('memory first, then the turn: ingest runs before ask', async () => {
    const { d, calls } = deps()
    await sweepOnce(OWNER, d)
    expect(calls.slice(0, 2)).toEqual(['ingest', 'ask'])
  })

  it('no proposal is a quiet sweep: nothing is pushed', async () => {
    // The fixture now carries the tool the brief opens with, because a REAL
    // quiet sweep called it -- that is what makes "quiet" a finding rather
    // than an absence. Written without it, this case was indistinguishable
    // from a model that never looked.
    const { d, calls } = deps({
      answer: { текст: 'тихо', инструменты: ['crm_leads'] }, // cyrillic-ok: pre-existing identifiers
    })
    const r = await sweepOnce(OWNER, d)
    expect(r.did).toBe('idle')
    expect(calls).not.toContain('push')
  })

  it('a sweep that called NOTHING did not look, and is not idle', async () => {
    /*
     * Measured in production on 2026-09-08: the model returned fifteen
     * characters, `[[Подпись|can]]`, with zero tool calls, and the sweep
     * recorded `did: idle, why: [[Подпись|can]]`. From the outside that reads
     * as "the seller looked and decided to wait". Nobody looked.
     */
    const { d, calls } = deps({
      answer: { текст: '[[Подпись|can]]', инструменты: [] }, // cyrillic-ok: pre-existing identifiers
    })
    const r = await sweepOnce(OWNER, d)
    expect(r.did).toBe('failed')
    expect(r.why).toContain('[[Подпись|can]]')
    expect(calls).not.toContain('push')
  })

  it('a no-tools answer gets exactly one retry that names the missing call', async () => {
    /*
     * Production 2026-09-09, 11:54-15:04: `[[Подпись|no_one_available]]`
     * with zero tools, seven sweeps in a row. The second turn carries the
     * rule spelled out; a model that then calls crm_leads and says quiet is
     * a real idle.
     */
    const prompts: string[] = []
    let n = 0
    const { d, calls } = deps({
      ask: async (_o, text) => {
        prompts.push(text)
        n += 1
        return (
          n === 1
            ? { текст: '[[Подпись|no_one_available]]', инструменты: [] } // cyrillic-ok: pre-existing identifiers
            : { текст: 'тихо', инструменты: ['crm_leads'] }
        ) as never // cyrillic-ok: pre-existing identifiers
      },
    })
    const r = await sweepOnce(OWNER, d)
    expect(r.did).toBe('idle')
    expect(prompts).toHaveLength(2)
    expect(prompts[0]).toBe(SWEEP_PROMPT)
    expect(prompts[1]).toBe(SWEEP_PROMPT + SWEEP_RETRY_NOTE)
    expect(prompts[1]).toContain('crm_leads')
    // The junk first answer is not written into the shared transcript.
    expect(calls.filter(c => c === 'record')).toHaveLength(1)
  })

  it('two no-tools answers in a row are a failure, and nothing is recorded', async () => {
    let n = 0
    const { d, calls } = deps({
      ask: async () => {
        n += 1
        return { текст: '[[Подпись|reply]]', инструменты: [] } as never // cyrillic-ok: pre-existing identifiers
      },
    })
    const r = await sweepOnce(OWNER, d)
    expect(r.did).toBe('failed')
    expect(n).toBe(2)
    expect(calls).not.toContain('record')
    expect(calls).not.toContain('push')
  })

  it('an empty answer with no tools is also a failure, and says so', async () => {
    const { d } = deps({ answer: { текст: '', инструменты: [] } }) // cyrillic-ok: pre-existing identifiers
    const r = await sweepOnce(OWNER, d)
    expect(r.did).toBe('failed')
  })

  it('a failing ingest does not silence the person who is waiting', async () => {
    const { d, calls } = deps({
      ingest: async () => {
        throw new Error('FLOOD_WAIT_120')
      },
    })
    const r = await sweepOnce(OWNER, d)
    expect(r.did).toBe('card')
    expect(calls).toContain('push')
  })

  it('a failing agent is a failed sweep, and the next sweep still runs', async () => {
    const { d } = deps({
      ask: async () => {
        throw new Error('render 502')
      },
    })
    expect((await sweepOnce(OWNER, d)).did).toBe('failed')
    const ok = deps()
    expect((await sweepOnce(OWNER, ok.d)).did).toBe('card')
  })
})

describe('the sweep looks first, then asks', () => {
  /*
   * Production 2026-09-09 22:14: both turns were `[[Подпись|crm_leads]]` --
   * the tool's name written instead of called -- and the sweep was filed as
   * failed with nobody knowing whether anyone was waiting. Step 1 is a plain
   * MCP call; the sweep makes it itself.
   */
  const waiting = { lead: '555', display: 'Анна', next: 'reply' }
  const quiet = { lead: '777', display: 'Борис', next: 'wait' }

  it('nobody due: a real idle, and the model is not even asked', async () => {
    const { d, calls } = deps({ leads: async () => [quiet] })
    const r = await sweepOnce(OWNER, d)
    expect(r).toEqual({
      did: 'idle',
      why: 'crm_leads: 1 кандидат(ов), все next=wait',
    })
    expect(calls).not.toContain('ask')
  })

  it('an empty list is idle too, and says so', async () => {
    const { d, calls } = deps({ leads: async () => [] })
    const r = await sweepOnce(OWNER, d)
    expect(r).toEqual({ did: 'idle', why: 'crm_leads: кандидатов нет' })
    expect(calls).not.toContain('ask')
  })

  it('somebody due: the rows go into the brief and step 1 is marked done', async () => {
    const texts: string[] = []
    const { d } = deps({
      leads: async () => [quiet, waiting],
      ask: async (_o, text) => {
        texts.push(text)
        return { текст: 'подготовил', proposal: draft } as never // cyrillic-ok: pre-existing identifiers
      },
    })
    const r = await sweepOnce(OWNER, d)
    expect(r.did).toBe('card')
    expect(texts[0]).toContain(SWEEP_PROMPT)
    expect(texts[0]).toContain(leadsNote([quiet, waiting]))
    expect(texts[0]).toContain('Анна (555): next=reply')
    expect(texts[0]).toContain('ШАГ 1 УЖЕ ВЫПОЛНЕН')
  })

  it('somebody due and two no-tools answers: failed, naming who waits; the retry note skips step 1', async () => {
    const texts: string[] = []
    const { d } = deps({
      leads: async () => [waiting],
      ask: async (_o, text) => {
        texts.push(text)
        return { текст: '[[Подпись|crm_leads]]', инструменты: [] } as never // cyrillic-ok: pre-existing identifiers
      },
    })
    const r = await sweepOnce(OWNER, d)
    expect(r.did).toBe('failed')
    expect(r.why).toContain('ждёт Анна (next=reply)')
    expect(texts).toHaveLength(2)
    expect(texts[1]).toContain(SWEEP_RETRY_NOTE_LOOKED)
    expect(texts[1]).not.toContain(SWEEP_RETRY_NOTE)
  })

  it('a failing crm_leads falls back to the model looking, as before', async () => {
    const texts: string[] = []
    const { d } = deps({
      leads: async () => {
        throw new Error('render 502')
      },
      ask: async (_o, text) => {
        texts.push(text)
        return { текст: 'тихо', инструменты: ['crm_leads'] } as never // cyrillic-ok: pre-existing identifiers
      },
    })
    const r = await sweepOnce(OWNER, d)
    expect(r.did).toBe('idle')
    expect(texts[0]).toBe(SWEEP_PROMPT)
  })

  it('a scoped brief (its own prompt) does not read crm_leads', async () => {
    let fetched = 0
    const { d } = deps({
      leads: async () => {
        fetched += 1
        return []
      },
      answer: { текст: 'тихо', инструменты: ['crm_lead_context'] }, // cyrillic-ok: pre-existing identifiers
    })
    const r = await sweepOnce(OWNER, d, { prompt: 'scoped brief' })
    expect(r.did).toBe('idle')
    expect(fetched).toBe(0)
  })

  it('wired: the live deps fetch the rows through the render MCP', () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), 'src/services/crmProactive.ts'),
      'utf8'
    )
    expect(src).toContain('leads: owner => fetchLeadRows(owner, LOOK_LIMIT)')
  })
})

describe('a card nobody pressed is not evicted', () => {
  it('holds the next sweep, and a press frees it', async () => {
    const { d, calls } = deps()
    expect((await sweepOnce(OWNER, d)).did).toBe('card')
    const held = await sweepOnce(OWNER, d)
    expect(held.did).toBe('held')
    expect(
      calls.filter(c => c === 'ask').length,
      'the agent was asked while a card waited'
    ).toBe(1)
    // A press carries the person who pressed -- a Telegram callback always
    // does. It used to be optional here because the hold was one variable for
    // the whole process; now it names whose hold to free, and an anonymous
    // press deliberately frees nobody rather than everybody.
    noteResolved(OWNER)
    expect((await sweepOnce(OWNER, d)).did).toBe('card')
    expect(calls.filter(c => c === 'ask').length).toBe(2)
  })

  it('the hold expires by itself', async () => {
    let t = 1_000_000
    const { d } = deps({ now: () => t })
    await sweepOnce(OWNER, d)
    t += HOLD_MS_DEFAULT + 1
    expect((await sweepOnce(OWNER, d)).did).toBe('card')
  })

  /*
   * THE TIMER IS SHORTER THAN THE CARD.
   *
   * The backoff starts at two hours; a draft is pressable for twelve. So the
   * sweep came back while the card was still on the owner's screen, drew a
   * second one, and the queue evicted the first -- together with the picture
   * that had already been generated for it. Production, 16.09.2026: four such
   * evictions in a day, each a picture bought and never sent.
   */
  it('a card still alive holds the sweep after the timer has run out', async () => {
    let t = 1_000_000
    const alive = { ...draft, expiresAt: t + 12 * 60 * 60_000 }
    const { d, calls } = deps({
      now: () => t,
      answer: { текст: 'подготовил', proposal: alive }, // cyrillic-ok: pre-existing identifiers
    })
    expect((await sweepOnce(OWNER, d)).did).toBe('card')

    t += HOLD_MS_DEFAULT + 1
    const held = await sweepOnce(OWNER, d)
    expect(held.did).toBe('held')
    expect(held.why).toContain('оплаченной картинкой')
    expect(
      calls.filter(c => c === 'ask').length,
      'the agent was asked while a pressable card was still waiting'
    ).toBe(1)

    // And the hold is the CARD, not a second timer: once it can no longer be
    // pressed there is nothing to evict, so the seller goes back to work.
    t = alive.expiresAt + 1
    expect((await sweepOnce(OWNER, d)).did).toBe('card')
  })

  /*
   * A DEPLOY ERASES THE MEMORY OF A PUSH. IT DOES NOT ERASE THE CARD.
   *
   * Production, 16.09.2026: the fix above shipped at 15:13, and the 15:30
   * tick drew a card over one made at 15:03 that was still pressable. The
   * guard was right; what it consulted -- this process's own memory -- had
   * been wiped by the very deploy that delivered the guard.
   *
   * So with no memory of a push, the sweep asks the queue, which survives.
   */
  it('after a restart it asks the queue, and holds on a live card', async () => {
    const t = 1_000_000
    const { d, calls } = deps({ now: () => t })
    d.pendingCard = async () => {
      calls.push('pendingCard')
      return { expiresAt: t + 6 * 60 * 60_000 }
    }
    const r = await sweepOnce(OWNER, d)
    expect(r.did).toBe('held')
    expect(r.why).toContain('оплаченной картинкой')
    expect(
      calls.filter(c => c === 'ask').length,
      'потратил ход модели, хотя карточка уже ждала'
    ).toBe(0)
  })

  it('asks ONCE: after its own push it remembers instead of asking again', async () => {
    let t = 1_000_000
    const alive = { ...draft, expiresAt: t + 12 * 60 * 60_000 }
    const { d, calls } = deps({
      now: () => t,
      answer: { текст: 'подготовил', proposal: alive }, // cyrillic-ok: pre-existing identifiers
    })
    d.pendingCard = async () => {
      calls.push('pendingCard')
      return null
    }
    expect((await sweepOnce(OWNER, d)).did).toBe('card')
    t += HOLD_MS_DEFAULT + 1
    expect((await sweepOnce(OWNER, d)).did).toBe('held')
    expect(
      calls.filter(c => c === 'pendingCard').length,
      'спрашивает каждый тик — это лишний запрос на ровном месте'
    ).toBe(1)
  })

  it('nothing waiting means the sweep works, as before', async () => {
    const { d } = deps()
    d.pendingCard = async () => null
    expect((await sweepOnce(OWNER, d)).did).toBe('card')
  })

  /*
   * UNKNOWN IS NOT NOTHING (form 71).
   *
   * A failed request parsed leniently becomes "no card waiting" -- the
   * reading that spends money. It must not silence the sweep either: holding
   * forever because the render is unreachable is its own outage.
   */
  it('a question that could not be asked leaves the old timer in charge', async () => {
    const { d, calls } = deps()
    d.pendingCard = async () => {
      calls.push('pendingCard')
      throw new Error('render unreachable')
    }
    const r = await sweepOnce(OWNER, d)
    expect(r.did).toBe('card')
    expect(calls.filter(c => c === 'pendingCard').length).toBe(1)
  })

  it('a card that already died does not hold anything', async () => {
    const t = 1_000_000
    const { d } = deps({ now: () => t })
    d.pendingCard = async () => ({ expiresAt: t - 1 })
    expect((await sweepOnce(OWNER, d)).did).toBe('card')
  })

  it('a press frees it long before the card would have died', async () => {
    let t = 1_000_000
    const alive = { ...draft, expiresAt: t + 12 * 60 * 60_000 }
    const { d } = deps({
      now: () => t,
      answer: { текст: 'подготовил', proposal: alive }, // cyrillic-ok: pre-existing identifiers
    })
    await sweepOnce(OWNER, d)
    noteResolved(OWNER)
    t += 1
    expect((await sweepOnce(OWNER, d)).did).toBe('card')
  })

  /*
   * A CARD THAT DOES NOT SAY WHEN IT DIES LEAVES THE GUARD OFF.
   *
   * The instant comes over the wire from the render. An older render sends
   * none, and inventing one here would hold a seller for twelve hours on a
   * number nobody reported -- the expensive direction of a wrong guess.
   */
  it('without the instant, the old timer still rules', async () => {
    let t = 1_000_000
    const { d } = deps({ now: () => t })
    await sweepOnce(OWNER, d)
    t += HOLD_MS_DEFAULT + 1
    expect((await sweepOnce(OWNER, d)).did).toBe('card')
  })
})

/*
 * THE MESSAGE SAYS THE WAIT THAT ACTUALLY HAPPENED.
 *
 * It used to say "two hours" flat, which is the default. A sweep started from
 * the menu passes MENU_HOLD_MS -- ten minutes -- so the owner waited ten
 * minutes and was told he had waited two hours, about his own system, in the
 * sentence that explains why it stopped.
 */
describe('the stopped sweep names the real wait', () => {
  it('minutes below an hour, hours above', () => {
    expect(waitInWords(MENU_HOLD_MS)).toBe('10 мин')
    expect(waitInWords(HOLD_MS_DEFAULT)).toBe('2 ч')
  })

  /*
   * Plain division gives "0 ч" for anything under an hour, which reads as a
   * bug report rather than a duration.
   */
  it('never says zero', () => {
    expect(waitInWords(1000)).toBe('1 мин')
    expect(waitInWords(0)).toBe('1 мин')
  })

  it('the two known waits do not describe each other', () => {
    expect(waitInWords(MENU_HOLD_MS)).not.toBe(waitInWords(HOLD_MS_DEFAULT))
  })
})

/*
 * PLACED BEFORE A NEIGHBOUR RATHER THAN APPENDED AT THE END OF THE FILE.
 *
 * The end of a file is a shared anchor: three branches that each append their
 * describe there conflict with one another over nothing. A merge rehearsal on
 * 17.09.2026 found it twice in this very file. An insertion point is as much
 * an interface between branches as a function name.
 */
/*
 * A CARD NOBODY PRESSED IS AN ANSWER OF A KIND.
 *
 * Production 16.09.2026: 56 cards over four and a half days went to ten
 * people, three of whom took thirty-seven. Not a targeting defect -- those
 * three write daily and sit at the top of the work queue on every tick, so
 * the owner was shown the same three faces again and again and pressed none.
 *
 * Step 2 of the brief is "take the FIRST whose next is not wait", so the
 * ORDER of the candidate lines is the choice. Moving somebody already offered
 * to the end of that list is the whole mechanism.
 */
describe('somebody already offered goes to the back of the list', () => {
  const A = '900000011'
  const B = '900000022'
  const rows = [
    { lead: A, display: 'первый', next: 'deliver' },
    { lead: B, display: 'второй', next: 'reply' },
  ]

  it('without a cold set the note is exactly what it always was', () => {
    expect(leadsNote(rows, new Set())).toBe(leadsNote(rows))
  })

  it('a cold lead is listed last and named as already offered', () => {
    const note = leadsNote(rows, new Set([A]))
    expect(note.indexOf(B)).toBeLessThan(note.indexOf(A))
    expect(note).toContain('её не нажали')
    // and the fresh one carries no such mark
    const freshLine = note.split('\n').find(l => l.includes(B)) ?? ''
    expect(freshLine).not.toContain('не нажали')
  })

  /*
   * IF EVERYBODY HAS BEEN OFFERED, NOTHING CHANGES.
   *
   * Silence about every candidate is not a reason to go quiet -- that would
   * turn a quiet week into a dead seller.
   */
  it('when all candidates are cold the order is untouched', () => {
    const note = leadsNote(rows, new Set([A, B]))
    expect(note.indexOf(A)).toBeLessThan(note.indexOf(B))
  })

  /*
   * CHECKED THROUGH THE BRIEF, NOT THROUGH A TEST HATCH.
   *
   * The brief is what the model actually reads, so asserting on it proves the
   * mechanism end to end. A getter for the internal map would have proved
   * only that the map was written.
   */
  it('after a card, the next brief puts that person last; a press undoes it', async () => {
    const texts: string[] = []
    let t = 1_000_000
    const { d } = deps({
      now: () => t,
      leads: async () => rows,
      ask: async (_o, text) => {
        texts.push(text)
        return {
          текст: 'подготовил', // cyrillic-ok: pre-existing identifiers
          proposal: { ...draft, lead: A, target: A },
        } as never
      },
    })
    expect((await sweepOnce(OWNER, d)).did).toBe('card')
    expect(texts[0].indexOf(A), 'первый обход уже кого-то двигал').toBeLessThan(
      texts[0].indexOf(B)
    )

    // Second tick, no press in between: the person just offered goes last.
    t += HOLD_MS_DEFAULT + 1
    await sweepOnce(OWNER, d)
    expect(texts[1], 'второй обход предложил того же первым').toContain(
      'её не нажали'
    )
    expect(texts[1].indexOf(B)).toBeLessThan(texts[1].indexOf(A))

    // A press about that card makes the person eligible again at once.
    noteResolved(OWNER, String(draft.id))
    t += HOLD_MS_DEFAULT + 1
    await sweepOnce(OWNER, d)
    expect(texts[2].indexOf(A)).toBeLessThan(texts[2].indexOf(B))
  })

  it('a day later the person comes back on their own', async () => {
    const texts: string[] = []
    let t = 1_000_000
    const { d } = deps({
      now: () => t,
      leads: async () => rows,
      ask: async (_o, text) => {
        texts.push(text)
        return {
          текст: 'подготовил', // cyrillic-ok: pre-existing identifiers
          proposal: { ...draft, lead: A, target: A },
        } as never
      },
    })
    await sweepOnce(OWNER, d)
    t += 24 * 60 * 60_000 + 1
    await sweepOnce(OWNER, d)
    expect(
      texts[1].indexOf(A),
      'через сутки человек так и не вернулся в начало'
    ).toBeLessThan(texts[1].indexOf(B))
  })
})

describe('never two at once', () => {
  it('a sweep started while one runs is busy, not a second turn', async () => {
    let release: (v: unknown) => void = () => {}
    const { d, calls } = deps({
      ask: async () => {
        calls.push('ask')
        await new Promise(res => {
          release = res
        })
        // carries the tool the brief opens with: this case is about
        // concurrency, not about a model that failed to look
        return { текст: 'тихо', инструменты: ['crm_leads'] } as never // cyrillic-ok: pre-existing identifiers
      },
    })
    const first = sweepOnce(OWNER, d)
    await new Promise(res => setTimeout(res, 0))
    const second = await sweepOnce(OWNER, d)
    expect(second.did).toBe('busy')
    release(null)
    expect((await first).did).toBe('idle')
    expect(calls.filter(c => c === 'ask').length).toBe(1)
  })
})

describe('the brief', () => {
  it('asks for memory, at most one action, and forbids sending', () => {
    expect(SWEEP_PROMPT).toContain('crm_leads')
    expect(SWEEP_PROMPT).toContain('crm_lead_context')
    expect(SWEEP_PROMPT).toContain('ОДНО')
    expect(SWEEP_PROMPT).toContain('НИЧЕГО НЕ ОТПРАВЛЯЙ')
    // The owner: the client must want to buy by themselves.
    expect(SWEEP_PROMPT).toContain('next=talk')
    expect(SWEEP_PROMPT).toContain('НЕ ПРЕДЛАГАЙ ОПЛАТУ ПЕРВЫМ')
    expect(SWEEP_PROMPT).toContain('САМ спрашивал цену')
  })
})

describe('the card in the owner chat', () => {
  const tg = (photoFails = false) => {
    const sent: Array<[string, ...unknown[]]> = []
    return {
      sent,
      sendMessage: async (chat: string, text: string, extra?: unknown) => {
        sent.push(['message', chat, text, extra])
      },
      sendPhoto: async (chat: string, photo: string, extra?: unknown) => {
        if (photoFails) throw new Error('wrong file identifier')
        sent.push(['photo', chat, photo, extra])
      },
    }
  }
  it('a text draft is a message with the two buttons', async () => {
    const t = tg()
    await pushCard(t, OWNER, draft as never)
    expect(t.sent[0][0]).toBe('message')
    expect(t.sent[0][1]).toBe(OWNER)
    expect(String(t.sent[0][2])).toContain('привет')
    const data = (t.sent[0][3] as any).reply_markup.inline_keyboard
      .flat()
      .map((b: any) => b.callback_data)
    // Send, cancel, and the autopilot switch: the press that autopilot
    // replaces is made here, so the switch is offered here.
    expect(data).toEqual([`tgp:ok:p1:s`, `tgp:no:p1:s`, 'crm:auto'])
  })
  it('a photo draft is a photo with the caption and the same buttons', async () => {
    const t = tg()
    await pushCard(t, OWNER, {
      ...draft,
      media: { kind: 'photo', url: 'https://s3/x.png' },
      charge: { telegramId: '555', op: 'image_generate', tokens: 2 },
    } as never)
    expect(t.sent[0][0]).toBe('photo')
    expect(t.sent[0][2]).toBe('https://s3/x.png')
    const extra = t.sent[0][3] as any
    expect(String(extra.caption)).toContain('Спишется у получателя: 2')
    expect(
      extra.reply_markup.inline_keyboard.flat().map((b: any) => b.callback_data)
    ).toEqual([`tgp:ok:p1:s`, `tgp:no:p1:s`, 'crm:auto'])
  })
  it('a photo that cannot be shown becomes a message with the link', async () => {
    const t = tg(true)
    await pushCard(t, OWNER, {
      ...draft,
      media: { kind: 'photo', url: 'https://s3/x.png' },
    } as never)
    expect(t.sent[0][0]).toBe('message')
    expect(String(t.sent[0][2])).toContain('https://s3/x.png')
  })
})

describe('wired (source-level: the bot is not booted here)', () => {
  const read = (rel: string) =>
    fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8')
  it('both presses free the next sweep', () => {
    const s = read('navigation/registerCommands.ts')
    const ok = s.indexOf('bot.action(/^tgp:ok:')
    const no = s.indexOf('bot.action(/^tgp:no:')
    expect(ok).toBeGreaterThan(-1)
    expect(no).toBeGreaterThan(-1)
    // The press names the owner and the card, so a scoped sweep can advance.
    expect(s.slice(ok, no)).toMatch(
      /noteResolved\(String\(ctx\.from\?\.id \?\? ''\), id\)/
    )
    expect(s.slice(no, no + 1800)).toMatch(
      /noteResolved\(String\(ctx\.from\?\.id \?\? ''\), id\)/
    )
  })
  it('the ENTRY THAT RUNS starts the sweep unless CRM_PROACTIVE_MINUTES is zero', () => {
    // src/index.ts is what external-hosting starts; src/bot.ts has its own initializer
    // and is not it. The first wiring sat in bot.ts for an hour doing nothing.
    // 2026-09-12: the clock moved to the Inngest cron crm-proactive-sweep;
    // the entry registers the carrier for it and keeps the timer behind
    // CRM_SWEEP_DRIVER=timer.
    const s = read('index.ts')
    expect(s.indexOf('setCrmCarrier(carrier')).toBeGreaterThan(
      s.indexOf('await initializeBots()')
    )
    expect(s).toContain("process.env.CRM_PROACTIVE_MINUTES ?? '30'")
    expect(s).toMatch(/if \(proactiveMinutes > 0/)
    expect(s).toContain('setCrmCarrier(carrier')
    expect(s).toMatch(
      /if \(driver === 'timer'\) \{\s*startCrmProactive\(carrier/
    )
  })
})

/*
 * PLACED BEFORE A NEIGHBOUR, AND BEFORE A DIFFERENT ONE THAN THE SIBLING
 * BRANCH CHOSE.
 *
 * The end of a file is a shared anchor and two branches appending there
 * collide over nothing. So is any single neighbour: two blocks that both
 * chose the same one would collide exactly the same way.
 */
/*
 * SILENCE THAT MEANS NOTHING IS WORSE THAN A LINE NOBODY READS.
 *
 * A holding seller wrote nothing at all, so a held card and a dead cron were
 * the same silence. Production 16.09.2026: four hours and thirteen minutes
 * without a line, and the only way to judge it was arithmetic over a backoff
 * cap. A hold now says it is alive -- rarely, and never on every tick.
 */
describe('a holding seller says it is alive, once in a while', () => {
  const H = 6 * 60 * 60_000
  const T = 1_000_000_000

  it('the first hold after a restart always speaks', () => {
    // Zero is not "spoke at the epoch" -- it is "never spoke", and the first
    // hold after a restart is exactly when somebody is wondering.
    expect(heartbeatDue(0, T)).toBe(true)
  })

  it('a second hold inside the window stays silent', () => {
    expect(heartbeatDue(T, T + H - 1)).toBe(false)
    expect(heartbeatDue(T, T + 60_000)).toBe(false)
  })

  it('once the window has passed it speaks again', () => {
    expect(heartbeatDue(T, T + H)).toBe(true)
    expect(heartbeatDue(T, T + H * 3)).toBe(true)
  })

  /*
   * The pulse must not slow down with the backoff: the hold grows from two
   * hours to twenty-four, and a heartbeat that stretched with it would go
   * quietest exactly when the silence is longest and the doubt greatest.
   */
  it('the window is a constant, not the hold', () => {
    expect(H).toBeLessThan(BACKOFF_CAP_MS)
    expect(heartbeatDue(T, T + H + 1)).toBe(true)
  })
})

describe('alerting on failed sweeps', () => {
  it('first failure and every sixth are errors, the rest warnings, recovery once', () => {
    const levels: string[] = []
    for (let i = 0; i < 7; i++)
      levels.push(reportSweepOutcome({ did: 'failed', why: 'x' }))
    expect(levels).toEqual([
      'error',
      'warn',
      'warn',
      'warn',
      'warn',
      'error',
      'warn',
    ])
    expect(reportSweepOutcome({ did: 'idle', why: 'тихо' })).toBe('info')
    // The streak is over: the next failure is fresh news again.
    expect(reportSweepOutcome({ did: 'failed', why: 'y' })).toBe('error')
  })
})

/*
 * THE LINE THAT DECIDES THE PRESS WAS DEAD AT BOTH ENDS.
 *
 * `because` has been in the queue since the cards were built, with a comment
 * saying it is for the card. Measured 17.09.2026 end to end: no caller passed
 * it into `propose`, and `proposalCard` never read it. The brief now asks for
 * it and the card prints it.
 */
describe('why this person, on the card', () => {
  it('the brief tells the model its line goes on the card', () => {
    expect(SWEEP_PROMPT).toContain('НА КАРТОЧКУ')
    expect(SWEEP_PROMPT).toContain('почему ИМЕННО этот')
  })

  /*
   * THE LINE TRAVELS. Checked through the push the sweep actually performs,
   * because a line the card could show and the sweep never sends is the same
   * dead field in a new place.
   */
  it('the sweep hands its own line to the card', async () => {
    const seen: Array<{ because?: string }> = []
    const { d } = deps({
      answer: {
        текст: 'ему обещали разбор во вторник и он ждёт', // cyrillic-ok: pre-existing identifiers
        proposal: draft,
      },
    })
    d.push = async (_o, _draft, opts) => {
      seen.push({ because: opts?.because })
    }
    expect((await sweepOnce(OWNER, d)).did).toBe('card')
    expect(seen[0]?.because).toBe('ему обещали разбор во вторник и он ждёт')
  })

  it('the card prints it right under the recipient', async () => {
    const { proposalCard } = await import('@/services/telegramProposals')
    const card = proposalCard(
      {
        id: 'p1',
        action: 'send',
        target: '900000033',
        what: 'привет',
        secret: 's',
      } as never,
      true,
      { because: 'спрашивал цену во вторник и замолчал' }
    )
    const lines = card.text.split('\n')
    const to = lines.findIndex(l => l.startsWith('Кому:'))
    expect(to, 'в карточке нет строки «Кому»').toBeGreaterThanOrEqual(0)
    expect(lines[to + 1], 'строка «Почему» не сразу под адресатом').toContain(
      'Почему: спрашивал цену во вторник'
    )
  })

  it('without it the card is exactly what it was', async () => {
    const { proposalCard } = await import('@/services/telegramProposals')
    const bare = {
      id: 'p1',
      action: 'send',
      target: '900000033',
      what: 'привет',
      secret: 's',
    }
    const a = proposalCard(bare as never, true)
    const b = proposalCard(bare as never, true, { because: '' })
    expect(a.text).toBe(b.text)
    expect(a.text).not.toContain('Почему')
  })

  /*
   * A CARD MUST NOT BE ABLE TO GROW A SECOND MESSAGE INSIDE ITSELF.
   * The line is composed on our side, but it is flattened and cut anyway.
   */
  it('a long or multi-line reason cannot take over the card', async () => {
    const { proposalCard } = await import('@/services/telegramProposals')
    const card = proposalCard(
      {
        id: 'p1',
        action: 'send',
        target: '900000033',
        what: 'привет',
        secret: 's',
      } as never,
      true,
      { because: 'строка\nвторая строка\n' + 'я'.repeat(400) }
    )
    const why = card.text.split('\n').find(l => l.startsWith('Почему:')) ?? ''
    expect(why.length).toBeLessThanOrEqual(128)
    expect(
      card.text.split('\n').filter(l => l.startsWith('Почему:')).length
    ).toBe(1)
  })
})

/*
 * THE CARD ANSWERS "ANSWERING WHAT?".
 *
 * After "who is this", the second reason to open the chat is "what are we
 * replying to". The bulk lead query has computed their last words for a
 * while, with a comment saying it is the line the owner reads to remember who
 * this is before deciding anything -- and the card never showed it.
 */
describe('their last message, on the card', () => {
  const bare = {
    id: 'p1',
    action: 'send',
    target: '900000044',
    what: 'наш черновик',
    secret: 's',
  }

  it('is quoted, labelled, and above our own words', async () => {
    const { proposalCard } = await import('@/services/telegramProposals')
    const card = proposalCard(
      { ...bare, theirWords: 'а когда будет готово?' } as never,
      true
    )
    expect(card.text).toContain('Последнее сообщение: «а когда будет готово?»')
    expect(
      card.text.indexOf('Последнее сообщение'),
      'их слова оказались ниже нашего черновика'
    ).toBeLessThan(card.text.indexOf('наш черновик'))
  })

  /*
   * A CUT THAT DOES NOT SAY IT CUT IS A LIE ABOUT WHAT THEY SAID: the quote
   * would end mid-word and read as the whole of their message.
   */
  it('a long message is cut WITH an ellipsis', async () => {
    const { proposalCard } = await import('@/services/telegramProposals')
    const card = proposalCard(
      { ...bare, theirWords: 'я'.repeat(400) } as never,
      true
    )
    const line =
      card.text.split('\n').find(l => l.startsWith('Последнее')) ?? ''
    expect(line).toContain('…')
    expect(line.length).toBeLessThanOrEqual(200)
  })

  it('a multi-line message cannot grow the card', async () => {
    const { proposalCard } = await import('@/services/telegramProposals')
    const card = proposalCard(
      { ...bare, theirWords: 'первая\nвторая\nтретья' } as never,
      true
    )
    expect(
      card.text.split('\n').filter(l => l.startsWith('Последнее')).length
    ).toBe(1)
    expect(card.text).toContain('«первая вторая третья»')
  })

  it('without it the card is exactly what it was', async () => {
    const { proposalCard } = await import('@/services/telegramProposals')
    const a = proposalCard(bare as never, true)
    const b = proposalCard({ ...bare, theirWords: '' } as never, true)
    expect(a.text).toBe(b.text)
    expect(a.text).not.toContain('Последнее сообщение')
  })
})
