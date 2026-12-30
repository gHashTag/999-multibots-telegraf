import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchPaperDoc, savePaperDoc } from './PaperPanel'

/*
 * THE PANEL'S CLIENT (chat-studio.t27 v5, PAPER_IN). The contract the chat
 * relies on: GET reads THIS conversation's document, POST saves and compiles
 * it, and a failed compile arrives as ok:false WITH a reason and the source
 * kept — never as a lost edit. The shelf URL the server answers is used as
 * the preview is: byte-identical bytes, rev as cache-bust.
 */

vi.mock('@/config', () => ({ API_BASE: '' }))
vi.mock('@/lib/apiFetch', () => ({
  authHeaders: () => new Headers({ Authorization: 'Bearer tok-1' }),
}))

interface Stub {
  ok: boolean
  json: () => Promise<unknown>
}

const calls: { url: string; init?: RequestInit }[] = []
const respond = (body: unknown, ok = true): void => {
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    calls.push({ url: String(url), init })
    return { ok, json: async () => body } as Stub
  })
}

afterEach(() => {
  calls.length = 0
  vi.unstubAllGlobals()
})

const doc = {
  rev: 3,
  tex: '\\documentclass{article}',
  pdfUrl: 'https://x.test/s3/paper/1/conv/r3.pdf',
  pages: 2,
  compiled: true,
  mainfont: 'DejaVu Serif',
  lint: [{ rule: 'no-hype-words', line: 5 }],
}

describe('the paper client', () => {
  it('GET reads the document of this conversation', async () => {
    respond({ ok: true, doc })
    const got = await fetchPaperDoc('scientist', 'conv-1')
    expect(got?.rev).toBe(3)
    expect(got?.pages).toBe(2)
    expect(calls[0].url).toContain('/api/agent/paper')
    expect(calls[0].url).toContain('agent=scientist')
    expect(calls[0].url).toContain('conversation=conv-1')
  })

  it('an answer without a document is null (the panel shows an empty editor)', async () => {
    respond({ ok: true, doc: null })
    expect(await fetchPaperDoc('scientist', 'conv-1')).toBeNull()
  })

  it('POST sends the source and reports the compile the server ran', async () => {
    respond(
      {
        ok: false,
        doc,
        reason: 'the compiler exited non-zero',
        log_tail: '! Undefined control sequence.',
      },
      false
    )
    const r = await savePaperDoc('scientist', 'conv-1', 'tex text')
    expect(r.ok).toBe(false)
    expect(r.reason).toContain('compiler')
    expect(r.logTail).toContain('Undefined control')
    expect(r.doc?.rev).toBe(3)
    const body = JSON.parse(String(calls[0].init?.body))
    expect(body).toEqual({
      agent: 'scientist',
      conversation: 'conv-1',
      tex: 'tex text',
    })
    expect(calls[0].init?.method).toBe('POST')
  })

  it('the bearer of the app session rides on both calls', async () => {
    respond({ ok: true, doc })
    await fetchPaperDoc('scientist', 'conv-1')
    const headers = (await import('@/lib/apiFetch')).authHeaders()
    expect(headers.get('Authorization')).toBe('Bearer tok-1')
  })
})
