import { describe, expect, it } from 'vitest'
import { answerOf, readTurn, withBrowser } from './browser-hand'
import { filesNamed, withShelf } from './hand-over'

const turn = (...events: object[]) =>
  events.map(e => JSON.stringify(e)).join('\n')
const LOOKED = turn(
  { тип: 'инструмент', имя: 'browser_open' }, // cyrillic-ok: event envelope
  { тип: 'текст', текст: 'The page says 27. EVIDENCE: the page' } // cyrillic-ok: event envelope
)

describe('the browser hand', () => {
  it('goes to the app as the owner of the run, others go to the gate', async () => {
    const seen: any[] = []
    const door = withBrowser(async () => ({ ok: true, text: 'gate' }), {
      upstream: 'http://render',
      key: 'k',
      fetch: (async (url: string, init: any) => {
        seen.push([url, init.headers['X-Api-Key'], JSON.parse(init.body)])
        return new Response(LOOKED)
      }) as never,
    })
    const line = {
      do: 'ask',
      text: 'read it',
      run: 'abcdef012345678',
      owner: '1',
    }
    expect((await door({ ...line, agent: 'browser' })).text).toContain(
      'says 27'
    )
    expect((await door({ ...line, agent: 'dsh' })).text).toBe('gate')
    expect(seen).toHaveLength(1)
    expect(seen[0][0]).toBe('http://render/api/agent/chat?telegram_id=1')
    expect(seen[0][2].conversation).toBe('runabcdef012345')
    // Without an owner there is nobody to act for.
    expect((await door({ ...line, agent: 'browser', owner: '' })).ok).toBe(
      false
    )
  })
  it('a stop ends its turn', async () => {
    const door = withBrowser(async () => ({ ok: true }), {
      upstream: 'http://render',
      key: 'k',
      fetch: ((_: string, init: any) =>
        new Promise((_ok, no) =>
          init.signal.addEventListener('abort', () => no(new Error('x')))
        )) as never,
    })
    const asked = door({
      do: 'ask',
      agent: 'browser',
      text: 'x',
      run: 'r',
      owner: '1',
    })
    await door({ do: 'stop', agent: 'browser', run: 'r' })
    expect(await asked).toEqual({ ok: false, error: 'too slow' })
  })
  it('talk without a look at the browser is not a step', () => {
    expect(answerOf(readTurn(LOOKED)).ok).toBe(true)
    const talk = turn({ тип: 'текст', текст: 'I opened it.' }) // cyrillic-ok: event envelope
    expect(answerOf(readTurn(talk)).ok).toBe(false)
    expect(answerOf(readTurn('not json')).ok).toBe(false)
  })
})

describe('a finished file reaches the owner', () => {
  const at = '/var/lib/t27-crew/work'
  it('only files of the workplace are named, each once, a few at most', () => {
    expect(
      filesNamed(
        `made ${at}/r/hermes/a.pdf, see \`${at}/r/hermes/a.pdf\` and /etc/b.txt ${at}/r/key.pem`
      )
    ).toEqual([`${at}/r/hermes/a.pdf`])
    const many = Array.from({ length: 9 }, (_, i) => `${at}/${i}.pdf`).join(' ')
    expect(filesNamed(many)).toHaveLength(4)
  })
  it('its address stands under the answer; a refusal leaves the answer as it was', async () => {
    const kept: string[] = []
    const door = withShelf(
      async line =>
        (line as any).do === 'file'
          ? (line as any).path.includes('good')
            ? { ok: true, data: Buffer.from('%PDF-1').toString('base64') }
            : { ok: false, error: 'closed' }
          : { ok: true, text: `EVIDENCE ${(line as any).text}` },
      async (owner, name, body) => {
        kept.push(`${owner} ${name} ${body}`)
        return 'https://app.t27.ai/api/files/x/good.pdf'
      }
    )
    const ask = (path: string) =>
      door({ do: 'ask', agent: 'hermes', text: path, owner: '1' })
    expect((await ask(`${at}/good.pdf`)).text).toMatch(/\n\nhttps:.*good\.pdf$/)
    expect(kept).toEqual(['1 good.pdf %PDF-1'])
    expect((await ask(`${at}/bad.pdf`)).text).toBe(`EVIDENCE ${at}/bad.pdf`)
  })
})
