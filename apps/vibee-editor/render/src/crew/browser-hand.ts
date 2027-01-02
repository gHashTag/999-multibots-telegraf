/**
 * THE THIRD HAND OF A RUN: the app's own agent with the owner's one browser
 * (agent-run.t27 v3). It has no program behind the gate, so its line goes to
 * the chat door of the render server the way the bot's lines go: the key of
 * our own server and the person named openly. The owner sees every press in
 * /browser and can take the wheel; what needs a yes there still needs it here.
 */
import {
  BROWSER_HAND,
  BROWSER_WAIT_S,
} from '../../../packages/vibee-atoms/src/spec/agent-run.gen'
import { showsEvidence, waitsForYes } from '../browser/errand'
import { bareUrl } from '../browser/journal'
import { EVIDENCE_WORD, PAGES_SHOWN } from '../spec/browser-errand.gen'
import { asksAgain } from '../spec/browser-errand.logic'
import type { CrewAnswer, CrewDoor } from './routes'

class Refused extends Error {}

type Door = CrewDoor
interface Line {
  do?: string
  agent?: string
  text?: string
  run?: string
  owner?: string
}

interface Page {
  title: string
  url: string
}
export interface Turn {
  text: string
  error: string
  /** The browser tools it used. */
  looked: string[]
  /** What the tools saw, in order: not the words of the agent. */
  pages: Page[]
}

/** One turn of the agent as it comes, line by line. */
export function readTurn(raw: string): Turn {
  const turn: Turn = { text: '', error: '', looked: [], pages: [] }
  for (const line of raw.split('\n')) {
    let ev: Record<string, unknown>
    try {
      ev = Object(JSON.parse(line))
    } catch {
      continue
    }
    const words = String(ev['текст'] ?? '') // cyrillic-ok: event envelope
    const tool = String(ev['имя'] ?? '') // cyrillic-ok: event envelope
    if (ev['тип'] === 'текст') turn.text += words // cyrillic-ok: event envelope
    if (ev['тип'] === 'ошибка') turn.error = words || 'failed' // cyrillic-ok: event envelope
    if (!tool.startsWith(`${BROWSER_HAND}_`)) continue
    if (ev['тип'] === 'инструмент') turn.looked.push(tool) // cyrillic-ok: event envelope
    // cyrillic-ok-next-line
    if (ev['тип'] === 'результат' && tool === `${BROWSER_HAND}_read`) {
      const seen = Object(ev['значение']) as Record<string, unknown> // cyrillic-ok: event envelope
      const url = bareUrl(seen.url)
      if (url)
        turn.pages.push({
          url,
          title: String(seen.title ?? '')
            .replace(/\s+/g, ' ')
            .slice(0, 120),
        })
    }
  }
  return turn
}

const pagesOf = (turn: Turn): string =>
  [...new Set(turn.pages.map(p => `- "${p.title}" ${p.url}`))]
    .slice(-PAGES_SHOWN)
    .join('\n')

/** A step of this hand; talk without one look at the browser is not one. */
export function answerOf(turn: Turn): CrewAnswer {
  if (!turn.text.trim() || !turn.looked.length)
    return { ok: false, error: turn.error || 'the browser was not used' }
  const pages = pagesOf(turn)
  return {
    ok: true,
    text:
      `${turn.text.trim()}\n\nTools used in the browser: ${[...new Set(turn.looked)].join(', ')}` +
      (pages
        ? `\nPages the browser showed, written down by the app itself:\n${pages}`
        : ''),
  }
}

const askAgain = (turn: Turn) =>
  `You used the browser and ended without the answer to the task.${turn.pages.length ? ` These pages were shown to you:\n${pagesOf(turn)}\n` : ' '}Do not open them again: the last one is still open in your tab, read it if you need its words. Finish what is missing and write the answer now. End with ${EVIDENCE_WORD}: the address and the exact words you saw. If it cannot be done, say why.`

export function withBrowser(
  door: Door,
  at: { upstream: string; key: string; fetch?: typeof fetch }
): Door {
  const running = new Map<string, AbortController>()
  return async (raw, onEvent) => {
    const line = raw as Line
    if (line.agent !== BROWSER_HAND) return door(raw, onEvent)
    const run = line.run ?? ''
    if (line.do === 'stop') {
      running.get(run)?.abort()
      return { ok: true }
    }
    if (line.do !== 'ask' || !line.text || !line.owner || !at.key)
      return { ok: false, error: 'bad request' }
    const stop = new AbortController()
    running.set(run, stop)
    const timer = setTimeout(() => stop.abort(), BROWSER_WAIT_S * 1000)
    const take = async (messages: object[]): Promise<Turn> => {
      const r = await (at.fetch ?? fetch)(
        `${at.upstream}/api/agent/chat?telegram_id=${encodeURIComponent(line.owner ?? '')}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Api-Key': at.key },
          body: JSON.stringify({
            messages,
            surface: 'agent',
            // A talk of its own: the owner's conversation is not filled with orders.
            conversation: `run${run.slice(0, 12)}`,
            // Its spare tabs close when the step ends (browser/errand.ts).
            errand: true,
          }),
          signal: stop.signal,
        }
      )
      if (!r.ok) throw new Refused(`the app answered ${r.status}`)
      return readTurn(await r.text())
    }
    try {
      const task = { role: 'user', content: line.text }
      let turn = await take([task])
      for (
        let asked = 0;
        asksAgain(
          turn.looked.length > 0,
          showsEvidence(turn.text),
          waitsForYes(turn.text),
          asked
        );
        asked++
      ) {
        const more = await take([
          task,
          { role: 'assistant', content: turn.text.trim() || '...' },
          { role: 'user', content: askAgain(turn) },
        ]).catch(e => {
          // The first answer is still an answer, unless the run was stopped.
          if (stop.signal.aborted) throw e
          return null
        })
        if (!more) break
        turn = {
          text: more.text.trim() ? more.text : turn.text,
          error: more.error || turn.error,
          looked: [...turn.looked, ...more.looked],
          pages: [...turn.pages, ...more.pages],
        }
      }
      return answerOf(turn)
    } catch (e) {
      return {
        ok: false,
        error: stop.signal.aborted
          ? 'too slow'
          : e instanceof Refused
            ? e.message
            : ((e as Error)?.name ?? 'Error'),
      }
    } finally {
      clearTimeout(timer)
      if (running.get(run) === stop) running.delete(run)
    }
  }
}
