/**
 * THE REPLY THAT FAILED MUST NOT LOOK LIKE ONE THAT WAS SENT.
 *
 * Measured 2026-12-15 (issue #4173): `sendReplyMessage` swallows every
 * failure and returns false, and `handleReplySubmit` closed nothing and said
 * nothing on that path -- the spinner stopped, the modal stayed, and a person
 * reading the quiet screen concluded the reply was delivered. A lost message
 * to a lead is a lost client, and the screen must say what happened.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { getDefaultStore } from 'jotai'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { activeSessionAtom, replyModalAtom } from '@/atoms/leads'
import { toastsAtom } from '@/atoms/toast'
import { LeadsSections } from './LeadsSections'

// The send itself is replaced: this test is about what the screen does when
// it answers false, not about the HTTP call behind it.
const sendReply = vi.fn<
  (s: string, c: number, t: string, r?: number) => Promise<boolean>
>(async () => false)
vi.mock('@/atoms/leads', async importOriginal => {
  const actual = await importOriginal<typeof import('@/atoms/leads')>()
  return {
    ...actual,
    sendReplyMessage: (
      session: string,
      chatId: number,
      text: string,
      replyTo?: number
    ) => sendReply(session, chatId, text, replyTo),
  }
})
vi.mock('@/hooks/useLeadsWebSocket', () => ({
  useLeadsWebSocket: () => ({ isConnected: true }),
}))
// The other children of this screen fetch on mount; none of that is this
// test's business, so nothing answers.
vi.stubGlobal(
  'fetch',
  vi.fn(async () => {
    throw new Error('offline')
  }) as never
)

let host: HTMLDivElement
let root: Root
const store = getDefaultStore()

beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  store.set(activeSessionAtom, 'sess-1')
  store.set(replyModalAtom, { leadId: 'lead-1', chatId: 42, messageId: 7 })
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  store.set(replyModalAtom, null)
  // The toast shelf is the jotai default store, shared across tests: the
  // failure test's note must not haunt the success test.
  store.set(toastsAtom, [])
  vi.clearAllMocks()
})

async function drawAndSend(text: string) {
  await act(async () => {
    root.render(<LeadsSections section="leads" />)
  })
  const input = host.querySelector(
    '.leads-reply-input'
  ) as HTMLTextAreaElement | null
  if (!input) throw new Error('reply modal did not open')
  // React owns this textarea, so the value goes through the native setter:
  // a direct assignment does not trip React's onChange.
  const setter = Object.getOwnPropertyDescriptor(
    HTMLTextAreaElement.prototype,
    'value'
  )?.set
  await act(async () => {
    setter?.call(input, text)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const send = host.querySelector(
    '.leads-reply-send'
  ) as HTMLButtonElement | null
  await act(async () => {
    send?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

describe('the reply that failed', () => {
  it('names the failure and keeps the draft when the send returns false', async () => {
    await drawAndSend('does the plan include hosting?')
    const toasts = store.get(toastsAtom)
    expect(toasts.some(t => t.type === 'error')).toBe(true)
    // The draft survives: a person retries, they do not retype.
    expect(
      (host.querySelector('.leads-reply-input') as HTMLTextAreaElement).value
    ).toBe('does the plan include hosting?')
    expect(sendReply).toHaveBeenCalledOnce()
  })

  it('closes the modal and keeps no error when the send succeeds', async () => {
    sendReply.mockResolvedValueOnce(true)
    await drawAndSend('yes, sending the link now')
    expect(store.get(replyModalAtom)).toBeNull()
    expect(store.get(toastsAtom).some(t => t.type === 'error')).toBe(false)
  })
})
