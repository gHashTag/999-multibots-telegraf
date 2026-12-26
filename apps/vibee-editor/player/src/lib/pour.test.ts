import { afterEach, describe, expect, it, vi } from 'vitest'
import { pour } from './pour'

const job = { task: 'ask', lang: 'ru', topic: 'x' } as const
const served = (
  pieces: string[],
  type = 'application/x-ndjson',
  hang = false
) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_: string, init: RequestInit) => {
      let i = 0
      return {
        headers: { get: () => type },
        json: async () => JSON.parse(pieces.join('')),
        body: {
          getReader: () => ({
            read: () =>
              i < pieces.length
                ? Promise.resolve({
                    done: false,
                    value: new TextEncoder().encode(pieces[i++]),
                  })
                : hang
                  ? new Promise((_, no) =>
                      init.signal?.addEventListener('abort', () =>
                        no(new Error('AbortError'))
                      )
                    )
                  : Promise.resolve({ done: true }),
          }),
        },
      }
    })
  )
afterEach(() => void vi.unstubAllGlobals())
const live = () => new AbortController()

describe('an answer as it is written', () => {
  it('joins pieces that were cut anywhere', async () => {
    served([
      '{"t":"Al',
      'pha"}\n{"t":" beta"}\n',
      '{"ok":true,"model":"GLM"}\n',
    ])
    expect(await pour(job, 'auto', () => {}, live().signal)).toEqual({
      text: 'Alpha beta',
      model: 'GLM',
      cut: false,
    })
  })
  it('a server without the stream still answers', async () => {
    served(['{"ok":true,"text":"whole","model":"GLM"}'], 'application/json')
    expect((await pour(job, 'auto', () => {}, live().signal))?.text).toBe(
      'whole'
    )
  })
  it('a stop keeps what was said', async () => {
    served(['{"t":"half"}\n'], undefined, true)
    const stop = live()
    setTimeout(() => stop.abort(), 20)
    expect(await pour(job, 'auto', () => {}, stop.signal)).toEqual({
      text: 'half',
      model: '',
      cut: true,
    })
  })
})
