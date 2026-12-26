/**
 * A WALK THROUGH A BOT WITH THE PERSON'S OWN TELEGRAM ACCOUNT.
 *
 * Owner, 2026-12-26: test the bots end to end through MCP with userbots. The
 * walk writes to a bot, presses its buttons, waits for its answers and says
 * step by step what came back.
 *
 * BOTS ONLY. Telegram itself says whether the other side is a bot, and anybody
 * else is refused before a word is sent: a message to a person goes through
 * tg_send, which the owner confirms. A payment button is refused too, and so
 * is a link: its address is told, it is not opened.
 */
import {
  TALK_BUDGET_S,
  TALK_STEPS_MAX,
  TALK_WAIT_S,
  TALK_WAIT_S_MAX,
} from '../spec/onboarding-road.gen'

export interface WalkStep {
  /** Write this text to the bot (a command too). */
  send?: string
  /** Press the button with this text, on the bot's newest message that has it. */
  press?: string
  /** The answers since the last send or press must contain this text. */
  expect?: string
  /** How long to wait for the bot, in seconds. */
  wait?: number
}

export interface BotMessage {
  id: number
  text: string
  buttons: string[]
  media?: string
}

/** The slice of a GramJS client the walk touches, so a test can stand in for it. */
export interface WalkClient {
  isBot(bot: string): Promise<boolean>
  send(bot: string, text: string): Promise<number>
  /** The bot's own messages, newest last. */
  read(bot: string): Promise<Array<BotMessage & { edited: number }>>
  /** null: the button is a kind that is not pressed; the string says which. */
  press(bot: string, message: number, text: string): Promise<string | null>
  sleep(ms: number): Promise<void>
}

export function stepsOf(raw: unknown): WalkStep[] {
  if (!Array.isArray(raw) || !raw.length)
    throw new Error('steps: a list of {send|press|expect}')
  if (raw.length > TALK_STEPS_MAX)
    throw new Error(`steps: at most ${TALK_STEPS_MAX}`)
  return raw.map((r, i) => {
    const s = (r ?? {}) as Record<string, unknown>
    const said = (['send', 'press', 'expect'] as const).filter(
      k => typeof s[k] === 'string' && s[k]
    )
    if (said.length !== 1)
      throw new Error(`steps[${i}]: exactly one of send, press, expect`)
    return {
      [said[0]]: String(s[said[0]]).slice(0, 4000),
      wait: Math.min(
        Math.max(1, Number(s.wait) || TALK_WAIT_S),
        TALK_WAIT_S_MAX
      ),
    }
  })
}

export async function walkBot(
  c: WalkClient,
  bot: string,
  steps: WalkStep[],
  now: () => number = Date.now
) {
  if (!(await c.isBot(bot)))
    throw new Error(
      `${bot} is not a bot: this tool talks to bots only, use tg_send for people`
    )
  const print = (m: BotMessage & { edited: number }) => `${m.id}:${m.edited}`
  const end = now() + TALK_BUDGET_S * 1000
  let fresh: BotMessage[] = []
  const report: Array<Record<string, unknown>> = []
  let ok = true

  /** New or edited messages of the bot, once it has been quiet for two looks. */
  const answers = async (before: Set<string>, wait: number) => {
    const until = Math.min(end, now() + wait * 1000)
    let got: Array<BotMessage & { edited: number }> = []
    let quiet = 0
    while (now() < until && quiet < 2) {
      await c.sleep(1200)
      const next = (await c.read(bot)).filter(m => !before.has(print(m)))
      quiet =
        next.length && next.map(print).join() === got.map(print).join()
          ? quiet + 1
          : 0
      got = next
    }
    return got.map(({ edited: _e, ...m }) => m)
  }

  for (const s of steps) {
    const started = now()
    if (s.expect !== undefined) {
      const all = fresh.map(m => [m.text, ...m.buttons].join('\n')).join('\n')
      const found = all.toLowerCase().includes(s.expect.toLowerCase())
      report.push({ expect: s.expect, ok: found })
      if (!found) {
        ok = false
        break
      }
      continue
    }
    const seen = await c.read(bot)
    const before = new Set(seen.map(print))
    if (s.send !== undefined) await c.send(bot, s.send)
    else {
      const want = s.press!.toLowerCase()
      const on = [...seen]
        .reverse()
        .find(m => m.buttons.some(b => b.toLowerCase().includes(want)))
      if (!on) {
        report.push({ press: s.press, ok: false, why: 'no such button' })
        ok = false
        break
      }
      const text = on.buttons.find(b => b.toLowerCase().includes(want))!
      const refused = await c.press(bot, on.id, text)
      if (refused) {
        report.push({ press: text, ok: false, why: refused })
        ok = false
        break
      }
    }
    fresh = await answers(before, s.wait ?? TALK_WAIT_S)
    const answered = fresh.length > 0
    report.push({
      ...(s.send !== undefined ? { send: s.send } : { press: s.press }),
      ok: answered,
      seconds: Math.round((now() - started) / 100) / 10,
      answers: fresh,
      ...(answered ? {} : { why: 'the bot did not answer in time' }),
    })
    if (!answered) {
      ok = false
      break
    }
  }
  return { ok, bot, done: report.length, of: steps.length, steps: report }
}
