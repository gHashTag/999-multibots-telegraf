import { API_BASE } from '@/config'
import { authHeaders } from '@/lib/apiFetch'
import { currentDoor } from '@/lib/door'
import type { WelcomeStep } from '@/components/Profile/welcomeSteps'

/**
 * WHERE THIS PERSON STANDS ON THE WELCOME ROAD, told to the server.
 *
 * The road screen says "seen" when a step opens and "done" when it is over;
 * the server knows who it is from the signature or the session. Reporting is
 * never a reason to wait: a failed call is dropped.
 */
export type RoadState = 'seen' | 'done' | 'skipped' | 'trouble'

const said = new Set<string>()

export function forgetRoadForTests(): void {
  said.clear()
}

export function reportRoad(
  step: WelcomeStep,
  state: RoadState,
  note?: string
): void {
  const key = `${step}:${state}:${note ?? ''}`
  if (said.has(key)) return
  const headers = authHeaders({ 'Content-Type': 'application/json' })
  if (!hasProof(headers)) return
  said.add(key)
  void fetch(`${API_BASE}/api/onboarding/step`, {
    method: 'POST',
    headers,
    keepalive: true,
    body: JSON.stringify({
      step,
      state,
      door: currentDoor().id,
      ...(note ? { note } : {}),
    }),
  }).catch(() => undefined)
}

/** Nobody is signed in: the server would only answer 401. */
export function hasProof(headers: Headers): boolean {
  return headers.has('Authorization') || headers.has('X-Telegram-Init-Data')
}

export interface RoadNext {
  step: WelcomeStep | null
  index: number | null
  total: number
}

export async function loadRoadNext(): Promise<RoadNext | null> {
  const headers = authHeaders()
  if (!hasProof(headers)) return null
  try {
    const r = await fetch(`${API_BASE}/api/onboarding/next`, { headers })
    return r.ok ? ((await r.json()) as RoadNext) : null
  } catch {
    return null
  }
}

export interface SoulDraft {
  who: string
  sell: string
  voice: string
  forbidden: string
  /** profile, channel, bot: where the words came from. */
  from: string[]
  channel?: string
}

/** The first draft of the person's own SOUL.md, or null when there is none. */
export async function loadSoulDraft(lang: string): Promise<SoulDraft | null> {
  const headers = authHeaders()
  if (!hasProof(headers)) return null
  try {
    const r = await fetch(
      `${API_BASE}/api/onboarding/soul?lang=${lang === 'ru' ? 'ru' : 'en'}`,
      { headers }
    )
    return r.ok ? ((await r.json()) as SoulDraft) : null
  } catch {
    return null
  }
}

export interface RoadPerson {
  id: string
  name?: string
  username?: string
  step: WelcomeStep
  since: string
  trouble?: string
  calls: number
  calledAt?: string
  admin: boolean
  /** Why this person is not called right now, or null. */
  wait: string | null
}

export interface RoadMapData {
  days: number
  steps: Array<{
    step: WelcomeStep
    seen: number
    done: number
    here: number
    trouble: number
    medianSeconds: number | null
  }>
  bot: Array<{ event: string; people: number }>
  standing: RoadPerson[]
  texts: Record<string, string>
}

export class RoadRefused extends Error {
  constructor(public status: number) {
    super(`HTTP ${status}`)
  }
}

export async function loadRoadMap(
  days: number,
  admins: boolean,
  door: string | null = null
): Promise<RoadMapData> {
  const r = await fetch(
    `${API_BASE}/api/onboarding/map?days=${days}${admins ? '&admins=1' : ''}${door ? `&door=${door}` : ''}`,
    { headers: authHeaders() }
  )
  if (!r.ok) throw new RoadRefused(r.status)
  return (await r.json()) as RoadMapData
}

export interface CallResult {
  sent: number
  no_chat: number
  failed: number
  waiting: number
}

export async function callOn(
  who: { id: string } | { step: string; door?: string }
): Promise<CallResult> {
  const r = await fetch(`${API_BASE}/api/onboarding/call`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(who),
  })
  if (!r.ok) throw new RoadRefused(r.status)
  return (await r.json()) as CallResult
}
