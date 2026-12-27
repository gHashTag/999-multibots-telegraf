/**
 * WHOSE LINK BROUGHT THIS PERSON (automation/invite-links.t27). The code comes
 * in the start parameter of the app in Telegram, or as ?ref= on the web; it
 * waits on the device until the person is signed in and is then told once.
 */
import { API_BASE } from '@/config'
import { apiFetch } from '@/lib/apiFetch'
import {
  KEEP_DAYS,
  codeOfStart,
  inviteCode,
} from '../../../packages/vibee-atoms/src/invite-links'

const KEPT = 't27-invite'
const DAY_MS = 86_400_000

export interface InviteView {
  code: string
  link: string
  visits: number
  people: number
  paid: number
  tokens: number
  before: number
  reward: number
  last: { at: number; tokens: number }[]
}
export const loadInvite = () => apiFetch<InviteView>(`${API_BASE}/api/invite`)

/** The first link stays: a later one does not take the person away. */
export function rememberInvite(
  start: string | null | undefined,
  search: string
): string | null {
  const code =
    codeOfStart(start) ?? inviteCode(new URLSearchParams(search).get('ref'))
  if (code && !waiting())
    try {
      localStorage.setItem(KEPT, JSON.stringify({ code, at: Date.now() }))
    } catch {
      /* No storage: the person is simply not counted. */
    }
  return code
}

function waiting(): string | null {
  try {
    const x = JSON.parse(localStorage.getItem(KEPT) ?? 'null')
    return x && Date.now() - x.at < KEEP_DAYS * DAY_MS
      ? inviteCode(x.code)
      : null
  } catch {
    return null
  }
}

/** Told once the server knows the person; forgotten after any answer of it. */
export async function claimInvite(): Promise<void> {
  const code = waiting()
  if (!code) return
  try {
    await apiFetch(`${API_BASE}/api/invite/claim`, {
      method: 'POST',
      body: JSON.stringify({ code }),
    })
    localStorage.removeItem(KEPT)
  } catch {
    /* It waits for the next opening. */
  }
}
