/**
 * WHAT WAS MADE IN A CHAT IS KEPT BY THE SERVER (automation/chat-keep.t27,
 * render src/chats/chats.ts). Owner, 2026-12-27: "chats are not saved after
 * leaving the chat" -- presentations, talks with Hermes and DSH and the cards
 * of GODMODE runs lived in the storage of one device and in no list.
 *
 * Outside React on purpose: an answer that lands after the person left the
 * page is kept too.
 */
import { API_BASE } from '@/config'
import { apiFetch, authHeaders } from '@/lib/apiFetch'
import {
  ITEMS_AT_ONCE,
  SEND_AFTER_MS,
  isKept,
} from '../../../packages/vibee-atoms/src/chat-keep'
import type { Conversation } from './conversations'
import type { StudioItem } from './studio'

type Items = StudioItem[]
const AT = `${API_BASE}/api/chats`
const STORED = 't27-studio:'

/** An id is `s` + the time in base 36 + four letters: older items hold no `at`. */
const born = (i: StudioItem): number => {
  const t = parseInt(i.id.slice(1, -4), 36)
  return i.at ?? (t > 1.6e12 && t < 4e12 ? t : 1)
}
const dated = (i: StudioItem): StudioItem =>
  i.at && i.rev ? i : { ...i, at: born(i), rev: i.rev ?? born(i) }

/** What changed gets a new time; what did not stays the same object. Pure. */
export function stamped(prev: Items, next: Items, now = Date.now()): Items {
  const had = new Map(prev.map(i => [i.id, i]))
  return next.map(i => {
    const was = had.get(i.id)
    if (was === i) return i
    return {
      ...i,
      at: i.at ?? (was ? born(was) : now),
      rev: Math.max(now, (was?.rev ?? 0) + 1),
    }
  })
}

/** Two copies of a chat as one: the later change wins. Pure. */
export function merged(here: Items, kept: Items): Items {
  const all = new Map(here.map(i => [i.id, dated(i)]))
  for (const k of kept) {
    const mine = all.get(k.id)
    if (!mine || (k.rev ?? 0) > (mine.rev ?? 0)) all.set(k.id, dated(k))
  }
  return [...all.values()].sort((a, b) => born(a) - born(b))
}

/** What the server has not, or has older. Pure. */
export const owed = (here: Items, kept: Items): Items => {
  const revs = new Map(kept.map(k => [k.id, k.rev ?? 0]))
  return here
    .map(dated)
    .filter(i => (i.rev ?? 0) > (revs.get(i.id) ?? -1) && isKept(i.kind))
}

const waiting = new Map<string, Map<string, StudioItem>>()
let timer: ReturnType<typeof setTimeout> | undefined

async function send(last = false): Promise<void> {
  clearTimeout(timer)
  timer = undefined
  for (const [thread, items] of [...waiting]) {
    const batch = [...items.values()].slice(0, ITEMS_AT_ONCE)
    try {
      const init = {
        method: 'POST',
        body: JSON.stringify({ thread, items: batch }),
      }
      if (last)
        // The page is going away: the browser finishes this one by itself.
        void fetch(AT, { ...init, headers: authHeaders(), keepalive: true })
      else await apiFetch(AT, init)
      for (const i of batch) if (items.get(i.id) === i) items.delete(i.id)
      if (!items.size) waiting.delete(thread)
      else if (!last) later()
    } catch {
      // Not signed in or no network. The device has it; the next change, or
      // the next visit (`bring`), sends it again.
    }
  }
}
const later = () => (timer ??= setTimeout(() => void send(), SEND_AFTER_MS))
const put = (thread: string, items: Items) => {
  if (!items.length) return
  const mine = waiting.get(thread) ?? new Map<string, StudioItem>()
  for (const i of items) mine.set(i.id, i)
  waiting.set(thread, mine)
  later()
}
if (typeof window !== 'undefined')
  window.addEventListener('pagehide', () => void send(true))

/** Called at every change: only what changed goes. */
export function keep(thread: string, prev: Items, next: Items): void {
  const had = new Set(prev)
  put(
    thread,
    next.filter(i => !had.has(i) && isKept(i.kind))
  )
}

/** The first visit after an update, or after a time without a network. */
export const bring = (thread: string, here: Items, kept: Items) =>
  put(thread, owed(here, kept))

/** null: it could not be read, which is not the same as nothing. */
export const readKept = (thread: string): Promise<Items | null> =>
  apiFetch<{ items?: Items }>(
    `${AT}?thread=${encodeURIComponent(thread)}`
  ).then(
    a => a.items ?? null,
    () => null
  )

const rowOf = (
  thread: string,
  title: string,
  preview: string,
  turns: number,
  lastAt: string
): Conversation => ({
  conversation: thread.split('~')[1] ?? null,
  title: title.split('\n')[0].slice(0, 80) || null,
  turns,
  lastAt,
  preview: preview.slice(0, 200),
})

/** Chats that only this device knows; the server gets them at the same time. */
function stored(
  base: string,
  known: Set<string>,
  door: boolean
): Conversation[] {
  const rows: Conversation[] = []
  try {
    for (const key of Object.keys(localStorage)) {
      const thread = key.startsWith(STORED) ? key.slice(STORED.length) : ''
      if (thread.split('~')[0] !== base || known.has(thread)) continue
      const items = (
        JSON.parse(localStorage.getItem(key) ?? '[]') as Items
      ).map(dated)
      const last = items[items.length - 1]
      if (!last) continue
      if (door) put(thread, items)
      rows.push(
        rowOf(
          thread,
          items[0].said,
          last.text ?? last.said,
          items.length,
          new Date(born(last)).toISOString()
        )
      )
    }
  } catch {
    // No storage here: nothing to bring.
  }
  return rows
}

/** The chats of one agent that hold something made, from the server and from here. */
export async function listKept(base: string): Promise<Conversation[]> {
  let door = true
  const rows = await apiFetch<{
    chats?: {
      thread: string
      items: number
      lastAt: string
      title: string
      preview: string
    }[]
  }>(AT).then(
    a => a.chats ?? [],
    () => {
      door = false
      return []
    }
  )
  const mine = rows.filter(r => r.thread.split('~')[0] === base)
  return [
    ...mine.map(r => rowOf(r.thread, r.title, r.preview, r.items, r.lastAt)),
    ...stored(base, new Set(mine.map(r => r.thread)), door),
  ]
}

/** The person deleted this chat: hidden on the server, forgotten here. */
export async function hideKept(thread: string): Promise<void> {
  waiting.delete(thread)
  await apiFetch(AT, {
    method: 'POST',
    body: JSON.stringify({ thread, do: 'hide' }),
  }).catch(() => undefined)
  try {
    localStorage.removeItem(STORED + thread)
  } catch {
    // Nothing was stored.
  }
}
