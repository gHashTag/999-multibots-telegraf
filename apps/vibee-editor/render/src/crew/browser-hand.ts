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
import type { CrewAnswer } from './routes'

type Door = (line: object) => Promise<CrewAnswer>
interface Line {
  do?: string
  agent?: string
  text?: string
  run?: string
  owner?: string
}

/** One turn of the agent as it comes, line by line, made into one answer. */
export function readTurn(raw: string): CrewAnswer {
  let text = ''
  let error = ''
  const used: string[] = []
  for (const line of raw.split('\n')) {
    let ev: Record<string, unknown>
    try {
      ev = Object(JSON.parse(line))
    } catch {
      continue
    }
    const words = String(ev['текст'] ?? '')
    if (ev['тип'] === 'текст') text += words
    if (ev['тип'] === 'ошибка') error = words || 'failed'
    if (ev['тип'] === 'инструмент') used.push(String(ev['имя'] ?? ''))
  }
  // An answer without one look at the browser is talk, not a step of this hand.
  const looked = used.filter(t => t.startsWith(`${BROWSER_HAND}_`))
  if (!text.trim() || !looked.length)
    return { ok: false, error: error || 'the browser was not used' }
  const tools = [...new Set(looked)].join(', ')
  return {
    ok: true,
    text: `${text.trim()}\n\nTools used in the browser: ${tools}`,
  }
}

export function withBrowser(
  door: Door,
  at: { upstream: string; key: string; fetch?: typeof fetch }
): Door {
  const running = new Map<string, AbortController>()
  return async raw => {
    const line = raw as Line
    if (line.agent !== BROWSER_HAND) return door(raw)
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
    try {
      const r = await (at.fetch ?? fetch)(
        `${at.upstream}/api/agent/chat?telegram_id=${encodeURIComponent(line.owner)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Api-Key': at.key },
          body: JSON.stringify({
            messages: [{ role: 'user', content: line.text }],
            surface: 'agent',
            // A talk of its own: the owner's conversation is not filled with orders.
            conversation: `run${run.slice(0, 12)}`,
          }),
          signal: stop.signal,
        }
      )
      if (!r.ok) return { ok: false, error: `the app answered ${r.status}` }
      return readTurn(await r.text())
    } catch (e) {
      return {
        ok: false,
        error: stop.signal.aborted
          ? 'too slow'
          : ((e as Error)?.name ?? 'Error'),
      }
    } finally {
      clearTimeout(timer)
      if (running.get(run) === stop) running.delete(run)
    }
  }
}
