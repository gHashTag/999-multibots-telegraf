/**
 * AN ANSWER AS IT IS WRITTEN (deploy/t27-services/agent-gate.py, "stream").
 * One JSON a line: pieces of text, then who answered. The pieces are shown at
 * the pace of the screen, not of the network, so the text grows evenly; a stop
 * hangs up, and the gate ends the model's work with it.
 */
import { API_BASE } from '@/config'
import type { Job } from '../vendor/t27-chat/lib/homeAgent'

export interface Poured {
  text: string
  model: string
  /** The answer ended before its end. */
  cut?: boolean
}

export async function pour(
  job: Job,
  model: string,
  onText: (text: string) => void,
  signal: AbortSignal
): Promise<Poured | null> {
  let text = ''
  let shown = 0
  let frame = 0
  const step = () => {
    frame = 0
    const left = text.length - shown
    if (left <= 0) return
    // A sixth of what waits, so a burst catches up and a drip stays a drip.
    shown += Math.max(1, Math.ceil(left / 6))
    onText(text.slice(0, shown))
    if (shown < text.length) frame = requestAnimationFrame(step)
  }
  const done = (end: Poured | null) => {
    cancelAnimationFrame(frame)
    return end
  }
  try {
    const r = await fetch(`${API_BASE}/api/agent/run`, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...job, model, stream: true }),
      signal,
    })
    if (!r.headers.get('content-type')?.includes('ndjson') || !r.body) {
      const a = (await r.json()) as {
        ok?: boolean
        text?: string
        model?: string
      }
      return a.ok && a.text ? { text: a.text, model: a.model ?? '' } : null
    }
    const reader = r.body.getReader()
    const read = new TextDecoder()
    let rest = ''
    let last: { ok?: boolean; model?: string } = {}
    for (;;) {
      const { done: end, value } = await reader.read()
      if (end) break
      rest += read.decode(value, { stream: true })
      const lines = rest.split('\n')
      rest = lines.pop() ?? ''
      for (const line of lines) {
        if (!line.trim()) continue
        const a = JSON.parse(line) as {
          t?: string
          ok?: boolean
          model?: string
        }
        if (typeof a.t === 'string') {
          text += a.t
          frame ||= requestAnimationFrame(step)
        } else last = a
      }
    }
    return done(text ? { text, model: last.model ?? '', cut: !last.ok } : null)
  } catch {
    // Stopped, or the line fell: what was said stays.
    return done(text ? { text, model: '', cut: true } : null)
  }
}
