/*
 * THE PAPER CLIENT (chat-studio.t27 v5, PAPER_IN; paper.t27). The LaTeX source
 * of the UCZENIY chat lives on the server beside the conversation; this file
 * is the only door to it: GET reads the doc, POST writes the source and asks
 * for the compile. The panel (PaperPanel.tsx) and the tests drive the same
 * functions, so a write from a hand and a write from the agent are one path.
 */
import { API_BASE } from '@/config'
import { authHeaders } from '@/lib/apiFetch'

export interface PaperLint {
  rule: string
  line: number
}

export interface PaperDoc {
  rev: number
  tex: string
  pdfUrl: string | null
  pages: number
  compiled: boolean
  mainfont: string | null
  lint: PaperLint[]
}

export interface PaperSaveResult {
  ok: boolean
  doc?: PaperDoc
  reason?: string
  logTail?: string
}

export const PAPER = 'scientist'

/** The chat's crew that lives with a paper panel (chat-studio.t27 v5: PAPER_IN). */
export const isPaperCrew = (crew: string): boolean => crew === PAPER

const paperUrl = (base: string, agent: string, conv: string): string =>
  `${base}/api/agent/paper?agent=${encodeURIComponent(agent)}&conversation=${encodeURIComponent(conv)}`

/**
 * The paper client, apart from the component so the tests can drive it
 * without a React tree. `fetch` is injected by the tests.
 */
export async function fetchPaperDoc(
  agent: string,
  conversation: string,
  fetchImpl: typeof fetch = fetch,
  base: string = API_BASE
): Promise<PaperDoc | null> {
  const res = await fetchImpl(paperUrl(base, agent, conversation), {
    headers: authHeaders(),
  })
  if (!res.ok) return null
  const body = await res.json()
  return (body?.doc as PaperDoc) ?? null
}

export async function savePaperDoc(
  agent: string,
  conversation: string,
  tex: string,
  fetchImpl: typeof fetch = fetch,
  base: string = API_BASE
): Promise<PaperSaveResult> {
  const res = await fetchImpl(paperUrl(base, agent, conversation), {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ agent, conversation, tex }),
  })
  const body = await res.json().catch(() => ({}))
  return {
    ok: Boolean(body?.ok),
    doc: (body?.doc as PaperDoc) ?? undefined,
    reason: body?.reason,
    logTail: body?.log_tail ?? body?.logTail,
  }
}
