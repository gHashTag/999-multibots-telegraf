import { useCallback, useEffect, useState } from 'react'
import { API_BASE } from '@/config'
import { authHeaders } from '@/lib/apiFetch'
import type {
  CrewEvent,
  RunState,
} from '../../../packages/vibee-atoms/src/agent-run'
import type { CrewId } from '../../../packages/vibee-atoms/src/chat-studio'

/**
 * HERMES, DSH AND UCZENIY, FROM THE APP (render src/crew/routes.ts). Hermes
 * and DSH live on the server with its files and its shell, so the door opens
 * to admins only; for anyone else, or while one of them is down, the picker
 * shows it asleep. TRI is the app's own agent and is always there. UCZENIY
 * (chat-studio.t27 v5) answers from the render service itself — his awake
 * flag is the status the crew endpoint carries (`scientist.awake`).
 */
export type Awake = Record<CrewId, boolean>
const ALONE: Awake = { tri: true, hermes: false, dsh: false, scientist: false }

/** A goal carried to its end on the server (render src/crew/runs.ts, agent-run.t27). */
export interface RunView {
  id: string
  goal: string
  lead: CrewId
  state: RunState
  /** Who takes the step now, and which. */
  who: string
  what: string
  also?: { who: string; what: string }[]
  lesson?: string
  kept?: boolean
  /** What the supervisor did when a hand fell. */
  mended?: { from: string; to: string; why: string }[]
  steps: { who: string; text: string; why?: string; model?: string }[]
  /** What the boxed hands did, as it happened. */
  work?: CrewEvent[]
  note: string
}
export interface RunAnswer {
  run?: RunView
  error?: string
}
type RunAsk =
  | {
      do: 'start'
      goal: string
      agent: CrewId
      model: string
      first?: string
    }
  | { do: 'stop' | 'keep'; id: string }
  | { do: 'reply'; id: string; text: string }

const answered = async (r: Response): Promise<RunAnswer> => {
  const a = (await r.json()) as RunAnswer & { ok?: boolean }
  return a.ok && a.run ? { run: a.run } : { error: a.error ?? String(r.status) }
}
export const askRun = (ask: RunAsk): Promise<RunAnswer> =>
  fetch(`${API_BASE}/api/crew`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(ask),
  })
    .then(answered)
    .catch(() => ({ error: 'network' }))
export const seeRun = (id: string): Promise<RunAnswer> =>
  fetch(`${API_BASE}/api/crew?run=${encodeURIComponent(id)}`, {
    headers: authHeaders(),
  })
    .then(answered)
    .catch(() => ({ error: 'network' }))

/** The owner's press: what a run committed goes up as a draft pull request. */
export const openPr = (
  id: string,
  repo: string,
  commit: string
): Promise<{ url?: string; error?: string }> =>
  fetch(`${API_BASE}/api/crew`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ do: 'pr', id, repo, commit }),
  })
    .then(async r => {
      const a = (await r.json()) as { url?: string; error?: string }
      return a.url ? { url: a.url } : { error: a.error ?? String(r.status) }
    })
    .catch(() => ({ error: 'network' }))

/** The answer of a line, its steps told on as they arrive. */
async function heard(r: Response, onEvent?: (event: CrewEvent) => void) {
  let rest = ''
  let answer: { ok?: boolean; text?: string } = {}
  const take = (line: string) => {
    if (!line.trim()) return
    const said = JSON.parse(line)
    if (said.ev) onEvent?.(said as CrewEvent)
    else answer = said
  }
  const feed = (part: string) => {
    const lines = (rest + part).split('\n')
    rest = lines.pop() ?? ''
    lines.forEach(take)
  }
  const reader = r.body?.getReader()
  if (reader) {
    const letters = new TextDecoder()
    for (let got = await reader.read(); !got.done; got = await reader.read())
      feed(letters.decode(got.value, { stream: true }))
  } else feed(await r.text())
  take(rest)
  return answer
}

/** `owner`: the door is open to this person, so GODMODE is too. */
export function useCrew(on: boolean): { awake: Awake; owner: boolean } {
  const [awake, setAwake] = useState<Awake>(ALONE)
  const [owner, setOwner] = useState(false)
  useEffect(() => {
    if (!on) return
    let live = true
    fetch(`${API_BASE}/api/crew`, { headers: authHeaders() })
      .then(r => (r.ok ? r.json() : null))
      .then((a: { crew?: Record<string, { awake: boolean }> } | null) => {
        if (!live || !a?.crew) return
        setOwner(true)
        setAwake({
          tri: true,
          hermes: a.crew.hermes?.awake === true,
          dsh: a.crew.dsh?.awake === true,
          scientist: a.crew.scientist?.awake === true,
        })
      })
      .catch(() => {
        // No door is the same as nobody behind it.
      })
    return () => {
      live = false
    }
  }, [on])
  return { awake, owner }
}

/** One line to one of them. Null: it did not answer. */
export function useAskCrew() {
  return useCallback(
    async (
      agent: CrewId,
      text: string,
      signal?: AbortSignal,
      onEvent?: (event: CrewEvent) => void
    ): Promise<string | null> => {
      try {
        const r = await fetch(`${API_BASE}/api/crew`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          body: JSON.stringify({ agent, text, stream: true }),
          signal,
        })
        const a = await heard(r, onEvent)
        return a.ok && a.text ? a.text : null
      } catch {
        return null
      }
    },
    []
  )
}
