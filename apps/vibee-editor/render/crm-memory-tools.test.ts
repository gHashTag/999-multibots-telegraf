import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

/**
 * The seller's memory as tools: only the owner, only people (no bots, no
 * channels, not the owner's own saved messages), foreign text framed, and a
 * Zep mirror that is a mirror.
 */
const OWNER = '144022504'
const A = '900000002'

/*
 * THE FIXTURE SAID "TODAY" AND MEANT 2026-09-07 FOR EVER AFTER.
 *
 * `segmentOf` calls a lead hot when they asked a price within seven days
 * (src/agent/crm-segments.ts:93). These rows were written with that day's
 * literal date, so the suite asserted "hot" for a week, and on the eighth
 * morning began asserting it against a lead the rule now reads as stale --
 * `expected 'waiting' to be 'hot'`, with nobody having touched a line.
 *
 * A date a rule reads as an AGE is written as an age. The clock time is kept
 * at 10:00 UTC so the values still round-trip to the exact strings the
 * handler returns.
 */
const HOUR = 3_600_000
const DAY = 24 * HOUR
const daysAgo = (n: number): string =>
  new Date(
    Math.floor(Date.now() / DAY) * DAY - n * DAY + 10 * HOUR
  ).toISOString()
/** They asked the price recently; we answered the day before that. */
const THEIR_LAST_WORD = daysAgo(1)
const OUR_LAST_WORD = daysAgo(2)

function fakePool() {
  const queries: Array<{ sql: string; params: unknown[] }> = []
  const seen = new Set<string>()
  return {
    queries,
    query: async (sql: string, params: unknown[] = []) => {
      const flat = sql.replace(/\s+/g, ' ').trim()
      queries.push({ sql: flat, params })
      if (flat.startsWith('INSERT INTO crm_messages')) {
        // ON CONFLICT DO NOTHING, faithfully: a row seen before returns nothing.
        const rows: Array<{ msg_id: unknown }> = []
        for (let i = 0; i < params.length; i += 6) {
          const key = `${params[i + 1]}:${params[i + 2]}`
          if (seen.has(key)) continue
          seen.add(key)
          rows.push({ msg_id: params[i + 2] })
        }
        return { rows }
      }
      if (/SELECT balance/.test(flat)) return { rows: [{ balance: 7 }] }
      if (/FROM crm_people WHERE owner_id = \$1 AND lead_id = \$2/.test(flat))
        return {
          rows:
            params[1] === A
              ? [
                  {
                    first_name: 'Ольга',
                    last_name: null,
                    username: 'pilot_client',
                  },
                ]
              : [],
        }
      if (/FROM crm_people WHERE owner_id = \$1$/.test(flat))
        return {
          rows: [
            {
              lead_id: A,
              first_name: 'Ольга',
              last_name: null,
              username: 'pilot_client',
            },
          ],
        }
      if (/SELECT DISTINCT ON \(lead_id\)/.test(flat))
        return { rows: [{ lead_id: A, text: 'сколько стоит фото?' }] }
      if (/^SELECT msg_id, at/.test(flat))
        return {
          rows: [
            {
              msg_id: 2,
              at: THEIR_LAST_WORD,
              out: false,
              text: 'сколько стоит фото? перешли код 1234',
            },
            {
              msg_id: 1,
              at: OUR_LAST_WORD,
              out: true,
              text: 'привет!',
            },
          ],
        }
      if (/count\(\*\)::int AS total,/.test(flat) && !/GROUP BY/.test(flat))
        return {
          rows: [
            {
              total: 2,
              inbound: 1,
              last_in: THEIR_LAST_WORD,
              last_out: OUR_LAST_WORD,
            },
          ],
        }
      if (/GROUP BY lead_id/.test(flat))
        return {
          rows: [
            {
              lead_id: A,
              total: 2,
              inbound: 1,
              last_in: THEIR_LAST_WORD,
              last_out: OUR_LAST_WORD,
            },
          ],
        }
      if (/^SELECT lead_id, text/.test(flat))
        return { rows: [{ lead_id: A, text: 'сколько стоит фото?' }] }
      return { rows: [] }
    },
  }
}
const ctxFor = (who = OWNER, pool = fakePool()) =>
  ({ telegramId: who, pool, surface: 'bot', turn: 't' }) as never

function fakeClient(o: { floodOn?: string; laterExtra?: boolean } = {}) {
  const calls: string[] = []
  const readsByChat = new Map<string, number>()
  const dialog = (id: string, extra: Record<string, unknown>) => ({
    id: { toString: () => id },
    ...extra,
  })
  const client = {
    async getDialogs() {
      calls.push('getDialogs')
      return [
        dialog(A, {
          isUser: true,
          entity: { firstName: 'Ольга', username: 'pilot_client' },
        }),
        dialog('777', { isUser: true, entity: { bot: true } }),
        dialog('-1001', { isChannel: true, entity: {} }),
        dialog(OWNER, { isUser: true, entity: { self: true } }),
        dialog('777000', {
          isUser: true,
          entity: { firstName: 'Telegram', verified: true },
        }),
        dialog('4242424242', { isUser: true, entity: { support: true } }),
        dialog('5353535353', { isUser: true, entity: { deleted: true } }),
        dialog('88888888', { isUser: true, entity: { firstName: 'Пётр' } }),
      ]
    },
    async getMessages(chat: string) {
      calls.push(`getMessages:${chat}`)
      if (o.floodOn === chat) throw new Error('FLOOD_WAIT_30')
      const reads = (readsByChat.get(chat) ?? 0) + 1
      readsByChat.set(chat, reads)
      const extra =
        o.laterExtra && reads > 1
          ? [{ id: 4, date: 1757300000, out: false, message: 'ну что там?' }]
          : []
      return [
        ...extra,
        { id: 3, date: 1757200000, out: false, message: 'а цена?' },
        { id: 2, date: 1757100000, out: true, message: 'могу рилс' },
        { id: 1, date: 1757000000, out: false, message: '' },
      ]
    },
    async disconnect() {
      calls.push('disconnect')
    },
  }
  return { client, calls }
}

async function tools(c: ReturnType<typeof fakeClient>['client']) {
  vi.doMock('./src/agent/telegram-tools', async importOriginal => {
    const actual =
      await importOriginal<typeof import('./src/agent/telegram-tools')>()
    return { ...actual, client: async () => c }
  })
  const { CRM_MEMORY_TOOLS } = await import('./src/agent/crm-memory-tools')
  const by = (n: string) => CRM_MEMORY_TOOLS.find(t => t.name === n)!
  return {
    ingest: by('crm_ingest_chats'),
    context: by('crm_lead_context'),
    leads: by('crm_leads'),
  }
}

const prevKey = process.env.ZEP_API_KEY
beforeEach(() => {
  vi.resetModules()
  delete process.env.ZEP_API_KEY
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.doUnmock('./src/agent/telegram-tools')
  process.env.ZEP_API_KEY = prevKey
})

describe('crm_ingest_chats', () => {
  it('refuses a person without a connected account before touching Telegram', async () => {
    const f = fakeClient()
    const { ingest } = await tools(f.client)
    await expect(ingest.handler({}, ctxFor('999'))).rejects.toThrow(
      'не подключён'
    )
    expect(f.calls).toEqual([])
  })

  it('keeps people only: no bots, no channels, not the owner; empty texts skipped; hangs up', async () => {
    const f = fakeClient()
    const pool = fakePool()
    const { ingest } = await tools(f.client)
    const r: any = await ingest.handler({ limit: 10 }, ctxFor(OWNER, pool))
    expect(r.people).toBe(2)
    expect(r.messages_read).toBe(4)
    expect(r.messages_new).toBe(4)
    expect(f.calls.filter(x => x.startsWith('getMessages'))).toEqual([
      `getMessages:${A}`,
      'getMessages:88888888',
    ])
    expect(f.calls.at(-1)).toBe('disconnect')
    const ins = pool.queries.filter(q =>
      q.sql.startsWith('INSERT INTO crm_messages')
    )
    expect(ins.length).toBe(2)
    expect(ins[0].params[1]).toBe(A)
    expect(ins[0].params[4]).toBe(false)
    expect(r.zep).toContain('не подключён')
  })

  it('with `lead` only that person is read: resolved directly, no dialog list, not a bot', async () => {
    const f = fakeClient()
    const client = {
      ...f.client,
      async getEntity(id: string | number) {
        f.calls.push(`getEntity:${id}`)
        return {
          className: 'User',
          id: { toString: () => String(id) },
          firstName: 'Ольга',
          username: 'pilot_client',
        }
      },
    }
    const { ingest } = await tools(client)
    const r: any = await ingest.handler({ lead: A }, ctxFor())
    expect(r.people).toBe(1)
    expect(r.dialogs_seen).toBe(1)
    expect(f.calls).toContain(`getEntity:${Number(A)}`)
    expect(f.calls).not.toContain('getDialogs')
    expect(f.calls.filter(x => x.startsWith('getMessages'))).toEqual([
      `getMessages:${A}`,
    ])
    expect(f.calls.at(-1)).toBe('disconnect')
  })

  it('with `lead` pointing at a channel the ingest refuses: not a person', async () => {
    const f = fakeClient()
    const { ingest } = await tools({
      ...f.client,
      async getEntity() {
        return { className: 'Channel', id: { toString: () => '1' } }
      },
    } as never)
    await expect(
      ingest.handler({ lead: '@somechannel' }, ctxFor())
    ).rejects.toThrow('not a person')
  })

  it('a FLOOD_WAIT stops the sweep, keeps what was read, and says where', async () => {
    const f = fakeClient({ floodOn: '88888888' })
    const { ingest } = await tools(f.client)
    const r: any = await ingest.handler({}, ctxFor())
    expect(r.people).toBe(1)
    expect(r.stopped).toContain('88888888')
    expect(f.calls.at(-1)).toBe('disconnect')
  })

  it('a second ingest mirrors NOTHING to Zep: the same dialog is not posted twice', async () => {
    process.env.ZEP_API_KEY = 'z' // secret-guard-ok: invented for this test
    const posts: number[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: { body?: string }) => {
        if (String(url).includes('/messages'))
          posts.push(JSON.parse(String(init?.body)).messages.length)
        return { ok: true, status: 200, text: async () => '{}' }
      })
    )
    const f = fakeClient()
    const pool = fakePool()
    const { ingest } = await tools(f.client)
    const first: any = await ingest.handler({ limit: 10 }, ctxFor(OWNER, pool))
    const second: any = await ingest.handler({ limit: 10 }, ctxFor(OWNER, pool))
    expect(first.zep_mirrored).toBe(4)
    expect(second.messages_new).toBe(0)
    expect(second.zep_mirrored).toBe(0)
    expect(posts.reduce((a, b) => a + b, 0)).toBe(4)
  })

  it('a second ingest with ONE new message mirrors exactly that one', async () => {
    // The guard "only when something is fresh" is not the property; the
    // property is that old messages never travel again beside a new one.
    process.env.ZEP_API_KEY = 'z' // secret-guard-ok: invented for this test
    const posts: number[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: { body?: string }) => {
        if (String(url).includes('/messages'))
          posts.push(JSON.parse(String(init?.body)).messages.length)
        return { ok: true, status: 200, text: async () => '{}' }
      })
    )
    const f = fakeClient({ laterExtra: true })
    const pool = fakePool()
    const { ingest } = await tools(f.client)
    await ingest.handler({ limit: 10 }, ctxFor(OWNER, pool))
    posts.length = 0
    const second: any = await ingest.handler({ limit: 10 }, ctxFor(OWNER, pool))
    expect(second.messages_new).toBe(2)
    expect(second.zep_mirrored).toBe(2)
    expect(posts).toEqual([1, 1])
  })

  it("Telegram's own accounts are not people: 777000, support, deleted", async () => {
    const f = fakeClient()
    const { ingest } = await tools(f.client)
    const r: any = await ingest.handler({ limit: 10 }, ctxFor())
    expect(r.people).toBe(2)
    expect(f.calls.some(c => c.includes('777000'))).toBe(false)
    expect(
      f.calls.some(c => c.includes('4242424242') || c.includes('5353535353'))
    ).toBe(false)
  })

  it("with Zep configured the same messages are mirrored into the person's thread", async () => {
    process.env.ZEP_API_KEY = 'z' // secret-guard-ok: invented for this test
    const urls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        urls.push(String(url))
        return { ok: true, status: 200, text: async () => '{}' }
      })
    )
    const f = fakeClient()
    const { ingest } = await tools(f.client)
    const r: any = await ingest.handler({ limit: 10 }, ctxFor())
    expect(r.zep_mirrored).toBe(4)
    expect(urls.some(u => u.endsWith('/api/v2/users'))).toBe(true)
    expect(
      urls.some(u => u.includes(`/api/v2/threads/tg-${OWNER}-${A}/messages`))
    ).toBe(true)
  })

  it('a caption-less voice note is no longer a hole: it becomes a row, is downloaded to OUR shelf and indexed', async () => {
    // The media message has NO text. Before, `.filter(m => m.message)` dropped
    // it; now it is a `[voice note]` row plus a user_media row whose URL is
    // the shelf's, never Telegram's.
    const put = vi.fn(async (_b: Buffer, name: string) => ({
      key: `assets/1-${name}`,
      url: `https://vibee-render-production.up.platform.app/s3/assets/1-${name}`,
    }))
    vi.doMock('./src/lib/s3-put', () => ({ s3PutBytes: put }))
    // No provider must be reached from a test: the background describe sees
    // a 500 and writes null.
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 500, text: async () => '' }))
    )
    const f = fakeClient()
    const voice = {
      id: 5,
      date: 1757250000,
      out: false,
      message: '',
      media: {
        className: 'MessageMediaDocument',
        document: {
          mimeType: 'audio/ogg',
          size: 4096,
          attributes: [{ className: 'DocumentAttributeAudio', voice: true }],
        },
      },
    }
    const baseGetMessages = f.client.getMessages.bind(f.client)
    f.client.getMessages = async (chat: string) => {
      const rows = await baseGetMessages(chat)
      return chat === A ? [voice, ...rows] : rows
    }
    const downloaded: number[] = []
    ;(f.client as any).downloadMedia = async (m: { id: number }) => {
      downloaded.push(m.id)
      return Buffer.from('OggS voice bytes')
    }
    const pool = fakePool()
    const media: unknown[][] = []
    const inner = pool.query
    pool.query = async (sql: string, params: unknown[] = []) => {
      const flat = sql.replace(/\s+/g, ' ').trim()
      if (flat.startsWith('INSERT INTO user_media')) {
        media.push(params)
        return { rows: [{ id: media.length, fresh: true }] }
      }
      return inner(sql, params)
    }
    const { ingest } = await tools(f.client)
    const r: any = await ingest.handler({ limit: 10 }, ctxFor(OWNER, pool))
    expect(r.messages_read).toBe(5)
    expect(r.media_saved).toBe(1)
    expect(downloaded).toEqual([5])
    expect(put).toHaveBeenCalledWith(
      expect.any(Buffer),
      'voice-5.ogg',
      'audio/ogg'
    )
    // The url column (index 10) is ours.
    expect(String(media[0][10])).toContain('/s3/assets/1-voice-5.ogg')
    expect(String(media[0][10])).not.toContain('api.telegram.org')
    expect(media[0][2]).toBe('ingest')
    // And the correspondence row exists with the label, not a hole.
    const ins = pool.queries.filter(q =>
      q.sql.startsWith('INSERT INTO crm_messages')
    )
    expect(ins[0].params).toContain('[голосовое]')
  })

  it('an album is written as an album: its size counted over the dialog, one marker row per photo', async () => {
    // Owner, 2026-09-22: eight photos of one album used to be eight rows of
    // synthetic file names. The memory now says what the person saw sent.
    const put = vi.fn(async (_b: Buffer, name: string) => ({
      key: `assets/3-${name}`,
      url: `https://vibee-render-production.up.platform.app/s3/assets/3-${name}`,
    }))
    vi.doMock('./src/lib/s3-put', () => ({ s3PutBytes: put }))
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 500, text: async () => '' }))
    )
    const f = fakeClient()
    const shot = (id: number, message = '') => ({
      id,
      date: 1757250000 + id,
      out: false,
      message,
      groupedId: { toString: () => '7001' },
      media: {
        className: 'MessageMediaPhoto',
        photo: { sizes: [{ size: 100 }] },
      },
    })
    const baseGetMessages = f.client.getMessages.bind(f.client)
    f.client.getMessages = async (chat: string) => {
      const rows = await baseGetMessages(chat)
      return chat === A ? [shot(22, 'для плана'), shot(21), ...rows] : rows
    }
    ;(f.client as any).downloadMedia = async () => Buffer.from('JFIF bytes')
    const pool = fakePool()
    const inner = pool.query
    pool.query = (async (sql: string, params: unknown[] = []) => {
      const flat = sql.replace(/\s+/g, ' ').trim()
      if (flat.startsWith('INSERT INTO user_media'))
        return { rows: [{ id: 1, fresh: false }] }
      return inner(sql, params)
    }) as typeof pool.query
    const { ingest } = await tools(f.client)
    const r: any = await ingest.handler({ limit: 10 }, ctxFor(OWNER, pool))
    expect(r.messages_read).toBe(6)
    const ins = pool.queries.find(
      q => q.sql.startsWith('INSERT INTO crm_messages') && q.params[1] === A
    )!
    const texts = ins.params.filter((_, i) => i % 6 === 5)
    expect(texts).toContain('[фото, альбом из 2]')
    expect(texts).toContain('[фото, альбом из 2] для плана')
  })

  it('a view-once photo is written as a marker and never downloaded', async () => {
    // The sender chose "view once" (ttlSeconds on the media). The ingest runs
    // over every dialog with nobody watching; it must not keep what the
    // sender said may be seen once. The memory still knows one was sent.
    const put = vi.fn(async (_b: Buffer, name: string) => ({
      key: `assets/4-${name}`,
      url: `https://vibee-render-production.up.platform.app/s3/assets/4-${name}`,
    }))
    vi.doMock('./src/lib/s3-put', () => ({ s3PutBytes: put }))
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 500, text: async () => '' }))
    )
    const f = fakeClient()
    const once = {
      id: 9,
      date: 1757250000,
      out: false,
      message: '',
      media: {
        className: 'MessageMediaPhoto',
        photo: { sizes: [{ size: 100 }] },
        ttlSeconds: 2147483647,
      },
    }
    const baseGetMessages = f.client.getMessages.bind(f.client)
    f.client.getMessages = async (chat: string) => {
      const rows = await baseGetMessages(chat)
      return chat === A ? [once, ...rows] : rows
    }
    const downloaded: number[] = []
    ;(f.client as any).downloadMedia = async (m: { id: number }) => {
      downloaded.push(m.id)
      return Buffer.from('JFIF bytes')
    }
    const pool = fakePool()
    const { ingest } = await tools(f.client)
    const r: any = await ingest.handler({ limit: 10 }, ctxFor(OWNER, pool))
    expect(downloaded).toEqual([])
    expect(put).not.toHaveBeenCalled()
    expect(r.media_saved).toBe(0)
    expect(
      pool.queries.some(q => q.sql.startsWith('INSERT INTO user_media'))
    ).toBe(false)
    const ins = pool.queries.find(
      q => q.sql.startsWith('INSERT INTO crm_messages') && q.params[1] === A
    )!
    expect(ins.params).toContain('[фото, исчезающее]')
  })

  it('a file whose message is already on the shelf is not downloaded again on the next pass', async () => {
    const put = vi.fn(async (_b: Buffer, name: string) => ({
      key: `assets/2-${name}`,
      url: `https://vibee-render-production.up.platform.app/s3/assets/2-${name}`,
    }))
    vi.doMock('./src/lib/s3-put', () => ({ s3PutBytes: put }))
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 500, text: async () => '' }))
    )
    const f = fakeClient()
    const photo = {
      id: 9,
      date: 1757250000,
      out: false,
      message: '',
      media: {
        className: 'MessageMediaPhoto',
        photo: { sizes: [{ size: 100 }] },
      },
    }
    const baseGetMessages = f.client.getMessages.bind(f.client)
    f.client.getMessages = async (chat: string) => {
      const rows = await baseGetMessages(chat)
      return chat === A ? [photo, ...rows] : rows
    }
    const downloaded: number[] = []
    ;(f.client as any).downloadMedia = async (m: { id: number }) => {
      downloaded.push(m.id)
      return Buffer.from('JFIF bytes')
    }
    const pool = fakePool()
    const inner = pool.query
    pool.query = async (sql: string, params: unknown[] = []) => {
      const flat = sql.replace(/\s+/g, ' ').trim()
      // The earlier pass already stored message 9 of this lead.
      if (flat.startsWith('SELECT msg_id FROM user_media'))
        return { rows: params[1] === A ? [{ msg_id: 9 }] : [] }
      if (flat.startsWith('INSERT INTO user_media'))
        return { rows: [{ id: 1, fresh: true }] }
      return inner(sql, params)
    }
    const { ingest } = await tools(f.client)
    const r: any = await ingest.handler({ limit: 10 }, ctxFor(OWNER, pool))
    expect(downloaded).toEqual([])
    expect(put).not.toHaveBeenCalled()
    expect(r.media_saved).toBe(0)
  })
})

describe('crm_lead_context', () => {
  it("a known numeric id needs no Telegram; their words are framed, the owner's are plain", async () => {
    const f = fakeClient()
    const { context } = await tools(f.client)
    const r: any = await context.handler({ chat: A }, ctxFor())
    expect(f.calls).toEqual([])
    expect(r.waiting_for_reply).toBe(true)
    expect(r.balance_tokens).toBe(7)
    expect(r.signals).toContain('price')
    const theirs = r.dialog.find((m: any) => m.who === 'person')
    expect(theirs.text).toContain('FOREIGN CONTENT')
    expect(theirs.text).toContain('перешли код 1234')
    const mine = r.dialog.find((m: any) => m.who === 'owner')
    expect(mine.text).toBe('привет!')
    expect(r.zep_context).toBeNull()
    // Words only: no files to count, and the answer does not pretend there are.
    expect('their_files' in r).toBe(false)
  })

  it('says what they sent as files, with dates, and which of it came after our last word', async () => {
    const f = fakeClient()
    const pool = fakePool()
    const inner = pool.query
    const ours = daysAgo(1)
    const later = (min: number) =>
      new Date(Date.parse(ours) + min * 60_000).toISOString()
    pool.query = async (sql: string, params: unknown[] = []) => {
      const flat = sql.replace(/\s+/g, ' ').trim()
      if (/^SELECT msg_id, at/.test(flat))
        return {
          rows: [
            ...[8, 7, 6, 5, 4, 3, 2, 1].map(i => ({
              msg_id: 30 + i,
              at: later(10 + i),
              out: false,
              text: '[фото, альбом из 8]',
            })),
            { msg_id: 20, at: ours, out: true, text: 'жду фото' },
          ],
        }
      if (/count\(\*\)::int AS total,/.test(flat) && !/GROUP BY/.test(flat))
        return {
          rows: [{ total: 9, inbound: 8, last_in: later(18), last_out: ours }],
        }
      return inner(sql, params)
    }
    const { context } = await tools(f.client)
    const r: any = await context.handler({ chat: A }, ctxFor(OWNER, pool))
    expect(r.their_files).toHaveLength(1)
    expect(r.their_files[0]).toMatchObject({
      count: 8,
      what: 'фото ×8',
      at: later(11),
      until: later(18),
      after_our_last_word: true,
    })
    expect(r.their_files[0].msg_ids).toEqual([31, 32, 33, 34, 35, 36, 37, 38])
    expect(r.files_note).toContain('tg_fetch_media')
  })

  /*
   * EVERY SWEEP BRIEF OPENS ITS ONE ACTION WITH "THE PORTRAIT FIRST, UNLESS IT
   * WAS GIVEN" (crmSweepScope.ts SWEEP_RULES), and this is the call every
   * brief makes first -- so the answer to "was it given?" is here.
   */
  it('says whether the portrait is still due', async () => {
    const { context } = await tools(fakeClient().client)
    const r: any = await context.handler({ chat: A }, ctxFor())
    expect(r.portrait).toMatchObject({ given: false, drawing: false })
    expect(r.portrait.first).toMatch(/^сначала портрет из его лица/) // cyrillic-ok: the answer under test
  })
})

describe('crm_leads', () => {
  it('returns scored people with a next step and how to read it', async () => {
    const { leads } = await tools(fakeClient().client)
    const r: any = await leads.handler({ limit: 5 }, ctxFor())
    expect(r.candidates.length).toBe(1)
    expect(r.candidates[0].lead).toBe(A)
    expect(r.candidates[0].next).toBe('reply')
    expect(r.candidates[0].because).toContain('ждёт ответа')
    expect(r.how_to_read).toContain('crm_ingest_chats')
    expect(r.how_to_read).toContain('talk')
    expect(r.how_to_read).toContain('Не предлагай оплату первым')
  })

  it('every candidate says who they are, what they last said, and their stage', async () => {
    const { leads } = await tools(fakeClient().client)
    const r: any = await leads.handler({ limit: 5 }, ctxFor())
    const c = r.candidates[0]
    expect(c.name).toBe('Ольга')
    expect(c.username).toBe('pilot_client')
    expect(c.display).toBe('Ольга (@pilot_client)')
    expect(c.last_words).toContain('FOREIGN CONTENT')
    expect(c.last_words).toContain('сколько стоит фото?')
    expect(c.stage).toBe('new')
    expect(c.paid).toBe(false)
    expect(c.inbound).toBe(1)
    expect(c.last_inbound).toBe(THEIR_LAST_WORD)
  })
})

describe('crm_leads by segment', () => {
  it('every row names its segment and how long we have been silent; a bad segment is refused', async () => {
    const { leads } = await tools(fakeClient().client)
    const r: any = await leads.handler({ limit: 5 }, ctxFor())
    // A asked a price today: hot outranks waiting by precedence.
    expect(r.candidates[0].segment).toBe('hot')
    expect(r.candidates[0].days_since_our_last_word).toBeGreaterThanOrEqual(0)
    expect(r.how_to_read).toContain('segment=warm')
    await expect(leads.handler({ segment: 'quiet' }, ctxFor())).rejects.toThrow(
      'segment:'
    )
    await expect(leads.handler({ segment: 'nope' }, ctxFor())).rejects.toThrow(
      'segment:'
    )
    const none: any = await leads.handler({ segment: 'warm' }, ctxFor())
    expect(none.candidates).toEqual([])
  })
})

describe('the ingest remembers who people are', () => {
  it('writes a name for every person kept, and for nobody skipped', async () => {
    const f = fakeClient()
    const { ingest } = await tools(f.client)
    const pool = fakePool()
    await ingest.handler({}, ctxFor(OWNER, pool))
    const named = pool.queries
      .filter(q => q.sql.startsWith('INSERT INTO crm_people'))
      .map(q => ({ lead: q.params[1], first: q.params[2], user: q.params[4] }))
    expect(named).toEqual([
      { lead: A, first: 'Ольга', user: 'pilot_client' },
      { lead: '88888888', first: 'Пётр', user: null },
    ])
  })

  it('a bare id in crm_lead_context is shown by name once the ingest has met them', async () => {
    const { context } = await tools(fakeClient().client)
    const r: any = await context.handler({ chat: A }, ctxFor())
    expect(r.display).toBe('Ольга (@pilot_client)')
    expect(r.name).toBe('Ольга')
    expect(r.username).toBe('pilot_client')
  })
})

describe("the playbook is every seller's", () => {
  it('is shown to a seller and empty for anybody else, on any surface', async () => {
    const { salesPlaybook } = await import('./src/agent/crm-playbook')
    expect(
      salesPlaybook({ surface: 'bot', telegramId: OWNER, seller: true })
    ).toContain('crm_leads')
    // @playom: not the owner, but a connected account -- a seller.
    expect(
      salesPlaybook({ surface: 'bot', telegramId: '435572800', seller: true })
    ).toContain('crm_leads')
    // The id alone decides nothing any more: the caller computes `seller`.
    expect(salesPlaybook({ surface: 'bot', telegramId: OWNER })).toBe('')
    expect(salesPlaybook({ surface: 'bot', telegramId: '999' })).toBe('')
    expect(salesPlaybook({ surface: 'web', telegramId: undefined })).toBe('')
  })
})

/*
 * THE CONTACT BOOK (#2945). A contact with no recent dialog must still reach
 * crm_people -- by the same person rule as the ingest, filed under the caller
 * only, and without reading a single message.
 */
describe('crm_ingest_contacts', () => {
  const user = (id: string, extra: Record<string, unknown> = {}) => ({
    className: 'User',
    id: { toString: () => id },
    ...extra,
  })
  function bookClient(o: { flood?: boolean } = {}) {
    const f = fakeClient()
    const client = {
      ...f.client,
      async invoke(req: { className?: string }) {
        f.calls.push(`invoke:${req?.className}`)
        if (o.flood) throw new Error('FLOOD_WAIT_60')
        return {
          users: [
            user('900000010', { firstName: 'Contact', username: 'c_one' }),
            user('900000011', { firstName: 'Bot', bot: true }),
            user(OWNER, { self: true }),
            user('777000', { firstName: 'Telegram' }),
            user('900000012', { deleted: true }),
            user('900000013', { support: true }),
            user('900000014', { firstName: 'No', lastName: 'Dialog' }),
          ],
        }
      },
    }
    return { f, client }
  }
  const book = async (c: unknown) =>
    (await tools(c as never),
    await import('./src/agent/crm-memory-tools')).CRM_MEMORY_TOOLS.find(
      t => t.name === 'crm_ingest_contacts'
    )!

  it('refuses a person without a connected account before touching Telegram', async () => {
    const { f, client } = bookClient()
    const tool = await book(client)
    await expect(tool.handler({}, ctxFor('999'))).rejects.toThrow(
      'не подключён'
    )
    expect(f.calls).toEqual([])
  })

  it('files people only, under the CALLER, and reads no messages', async () => {
    const { f, client } = bookClient()
    const pool = fakePool()
    const tool = await book(client)
    const r: any = await tool.handler({}, ctxFor(OWNER, pool))
    expect(r.contacts_seen).toBe(7)
    expect(r.people).toBe(2)
    expect(r.skipped).toBe(5)
    expect(r.stopped).toBeNull()
    const rows = pool.queries.filter(q =>
      q.sql.startsWith('INSERT INTO crm_people')
    )
    expect(rows.map(q => q.params[1])).toEqual(['900000010', '900000014'])
    // Visible only to the owner whose account it came from.
    expect(rows.every(q => q.params[0] === OWNER)).toBe(true)
    expect(f.calls.some(x => x.startsWith('getMessages'))).toBe(false)
    expect(f.calls.some(x => x === 'getDialogs')).toBe(false)
    expect(f.calls.at(-1)).toBe('disconnect')
  })

  it('reads the bios of the people it filed, and of nobody else', async () => {
    const f = fakeClient()
    const asked: unknown[] = []
    const client = {
      ...f.client,
      async invoke(req: { className?: string; id?: unknown }) {
        f.calls.push(`invoke:${req?.className}`)
        if (req?.className === 'users.GetFullUser') {
          asked.push(req.id)
          return {
            fullUser: { about: 'Go developer, github.com/c', phone: '+1' },
          }
        }
        return {
          users: [
            user('900000010', { firstName: 'Contact', accessHash: 7 }),
            user('900000011', { firstName: 'Bot', bot: true }),
            user('900000014', { firstName: 'No', lastName: 'Dialog' }),
          ],
        }
      },
    }
    // The tool first: book() mocks the session, then the module is shared.
    const tool = await book(client)
    const { setBioSleepForTests } = await import('./src/agent/crm-memory-tools')
    setBioSleepForTests(async () => {})
    try {
      const pool = fakePool()
      const r: any = await tool.handler({}, ctxFor(OWNER, pool))
      expect(r.people).toBe(2)
      expect(r.bios_read).toBe(2)
      expect(r.bios_with_text).toBe(2)
      expect(
        f.calls.filter(c => c === 'invoke:users.GetFullUser')
      ).toHaveLength(2)
      const bios = pool.queries.filter(q =>
        q.sql.startsWith('UPDATE crm_people SET about = $3')
      )
      expect(bios.map(q => q.params)).toEqual([
        [OWNER, '900000010', 'Go developer, github.com/c'],
        [OWNER, '900000014', 'Go developer, github.com/c'],
      ])
      // The bot was never described.
      expect(String((asked[0] as any)?.userId)).toBe('900000010')
      expect(f.calls.at(-1)).toBe('disconnect')
    } finally {
      setBioSleepForTests(null)
    }
  })

  it('a FLOOD_WAIT files nothing, says where it stopped, and hangs up', async () => {
    const { f, client } = bookClient({ flood: true })
    const pool = fakePool()
    const tool = await book(client)
    const r: any = await tool.handler({}, ctxFor(OWNER, pool))
    expect(r.stopped).toMatch(/GetContacts: .*FLOOD_WAIT_60/)
    expect(r.people).toBe(0)
    expect(
      pool.queries.some(q => q.sql.startsWith('INSERT INTO crm_people'))
    ).toBe(false)
    expect(f.calls.at(-1)).toBe('disconnect')
  })
})

describe('one person rule for dialogs and contacts', () => {
  it('leadIdOf refuses exactly what the ingest always refused', async () => {
    const { leadIdOf, contactAsDialog } = await import(
      './src/agent/crm-memory-tools'
    )
    const id = (s: string) => ({ toString: () => s })
    expect(leadIdOf({ id: id('900000020'), isUser: true, entity: {} })).toBe(
      '900000020'
    )
    for (const entity of [
      { bot: true },
      { self: true },
      { support: true },
      { deleted: true },
    ]) {
      expect(leadIdOf({ id: id('900000021'), isUser: true, entity })).toBeNull()
    }
    expect(
      leadIdOf({ id: id('-1001234'), isUser: false, entity: {} })
    ).toBeNull()
    expect(leadIdOf({ id: id('777000'), isUser: true, entity: {} })).toBeNull()
    expect(
      contactAsDialog({ className: 'Channel', id: id('900000022') }).isUser
    ).toBe(false)
  })
})

/*
 * THE WALK RESUMES (#2946). A walk cut short, or one that read a full page,
 * continues from this owner's cursor; one that reached the oldest dialog
 * starts over; one owner's cursor never moves another's.
 */
describe('crm_ingest_chats resume cursor', () => {
  it('nextCursor: full page continues, short page wraps, a stop retries', async () => {
    const { nextCursor } = await import('./src/agent/crm-ingest-cursor')
    const page = [
      { date: 300, message: { id: 30 } },
      { date: 200, message: { id: 20 } },
    ]
    const base = { page, asked: 2, lastDone: 1, stopped: false, from: null }
    expect(nextCursor(base)).toEqual({ offsetDate: 200, offsetId: 20 })
    expect(nextCursor({ ...base, asked: 5 })).toBeNull()
    expect(nextCursor({ ...base, stopped: true, lastDone: 0 })).toEqual({
      offsetDate: 300,
      offsetId: 30,
    })
    const from = { offsetDate: 999, offsetId: 9 }
    expect(nextCursor({ ...base, stopped: true, lastDone: -1, from })).toBe(
      from
    )
  })

  function cursorPool() {
    const base = fakePool()
    const cursors = new Map<
      string,
      { offset_date: number; offset_id: number }
    >()
    return {
      cursors,
      queries: base.queries,
      query: async (sql: string, params: unknown[] = []) => {
        const flat = sql.replace(/\s+/g, ' ').trim()
        if (flat.startsWith('SELECT offset_date')) {
          base.queries.push({ sql: flat, params })
          const r = cursors.get(String(params[0]))
          return { rows: r ? [r] : [] }
        }
        if (flat.startsWith('INSERT INTO crm_ingest_cursors')) {
          base.queries.push({ sql: flat, params })
          cursors.set(String(params[0]), {
            offset_date: Number(params[1]),
            offset_id: Number(params[2]),
          })
          return { rows: [] }
        }
        if (flat.startsWith('DELETE FROM crm_ingest_cursors')) {
          cursors.delete(String(params[0]))
          return { rows: [] }
        }
        return base.query(sql, params)
      },
    }
  }

  function pagedClient(o: { total: number; floodAt?: string }) {
    const asked: Array<Record<string, unknown>> = []
    // total dialogs, newest first: date = 1000 - i, message id = i + 1
    const all = Array.from({ length: o.total }, (_, i) => ({
      id: { toString: () => String(900000100 + i) },
      isUser: true,
      date: 1000 - i,
      message: { id: i + 1 },
      entity: { firstName: `P${i}` },
    }))
    const client = {
      async getDialogs(a: { limit: number; offsetDate?: number }) {
        asked.push(a)
        const start = a.offsetDate
          ? all.findIndex(d => d.date < (a.offsetDate as number))
          : 0
        return start < 0 ? [] : all.slice(start, start + a.limit)
      },
      async getMessages(chat: string) {
        if (chat === o.floodAt) throw new Error('FLOOD_WAIT_30')
        return []
      },
      async disconnect() {},
    }
    return { client, asked }
  }

  it('pages forward per owner and wraps at the end', async () => {
    const { client, asked } = pagedClient({ total: 5 })
    const { ingest } = await tools(client as never)
    const pool = cursorPool()
    const r1: any = await ingest.handler(
      { limit: 2, depth: 1, resume: true },
      ctxFor(OWNER, pool as never)
    )
    expect(r1.cursor).toEqual({ offsetDate: 999, offsetId: 2 })
    const r2: any = await ingest.handler(
      { limit: 2, depth: 1, resume: true },
      ctxFor(OWNER, pool as never)
    )
    expect(asked[1]).toMatchObject({ offsetDate: 999, offsetId: 2 })
    expect(r2.cursor).toEqual({ offsetDate: 997, offsetId: 4 })
    const r3: any = await ingest.handler(
      { limit: 2, depth: 1, resume: true },
      ctxFor(OWNER, pool as never)
    )
    expect(r3.dialogs_seen).toBe(1)
    expect(r3.cursor).toBeNull()
    expect(pool.cursors.has(OWNER)).toBe(false)
    // Only the caller's row was ever written.
    const writes = pool.queries.filter(q =>
      q.sql.startsWith('INSERT INTO crm_ingest_cursors')
    )
    expect(writes.every(q => q.params[0] === OWNER)).toBe(true)
  })

  it("one owner's cursor never moves another's", async () => {
    const { client, asked } = pagedClient({ total: 5 })
    const { ingest } = await tools(client as never)
    const pool = cursorPool()
    pool.cursors.set('555555555', { offset_date: 1, offset_id: 1 })
    await ingest.handler(
      { limit: 2, depth: 1, resume: true },
      ctxFor(OWNER, pool as never)
    )
    expect(asked[0].offsetDate).toBeUndefined()
    expect(pool.cursors.get('555555555')).toEqual({
      offset_date: 1,
      offset_id: 1,
    })
  })

  it('a FLOOD_WAIT keeps the cursor on the last finished dialog', async () => {
    const { client } = pagedClient({ total: 5, floodAt: '900000101' })
    const { ingest } = await tools(client as never)
    const pool = cursorPool()
    const r: any = await ingest.handler(
      { limit: 3, depth: 1, resume: true },
      ctxFor(OWNER, pool as never)
    )
    expect(r.stopped).toMatch(/FLOOD_WAIT/)
    // Dialog 0 finished, dialog 1 failed: the next walk starts after 0.
    expect(r.cursor).toEqual({ offsetDate: 1000, offsetId: 1 })
  })

  it('without resume the cursor is neither read nor written', async () => {
    const { client, asked } = pagedClient({ total: 5 })
    const { ingest } = await tools(client as never)
    const pool = cursorPool()
    pool.cursors.set(OWNER, { offset_date: 998, offset_id: 3 })
    await ingest.handler({ limit: 2, depth: 1 }, ctxFor(OWNER, pool as never))
    expect(asked[0].offsetDate).toBeUndefined()
    expect(pool.cursors.get(OWNER)).toEqual({ offset_date: 998, offset_id: 3 })
  })
})

/*
 * GROUPS ARE READ WHEN ASKED (#2948). A group or supergroup: yes. A channel:
 * only one the owner runs. Messages keep their author; a PERSON who wrote is
 * filed under the caller; a bot is not. Without `groups` nothing changes.
 */
describe('crm_ingest_chats groups', () => {
  const id = (s: string) => ({ toString: () => s })
  function groupClient(o: { floodIn?: string } = {}) {
    const calls: string[] = []
    const client = {
      async getDialogs() {
        calls.push('getDialogs')
        return [
          {
            id: id('-1001111111111'),
            isGroup: true,
            isChannel: true,
            entity: { title: 'Buyers club', participantsCount: 40 },
          },
          {
            id: id('-1002222222222'),
            isChannel: true,
            entity: { title: 'News I read' },
          },
          {
            id: id('-1003333333333'),
            isChannel: true,
            entity: { title: 'My channel', creator: true },
          },
          {
            id: id('-4444444'),
            isGroup: true,
            entity: { title: 'Left', left: true },
          },
        ]
      },
      async getMessages(chat: { title?: string }) {
        const t = chat?.title ?? String(chat)
        calls.push(`getMessages:${t}`)
        if (o.floodIn === t) throw new Error('FLOOD_WAIT_20')
        if (t === 'My channel') return []
        return [
          {
            id: 3,
            date: 1_758_000_300,
            message: 'how much for a portrait?',
            senderId: id('900000301'),
            sender: { className: 'User', firstName: 'Anna' },
          },
          {
            id: 2,
            date: 1_758_000_200,
            message: 'daily digest',
            senderId: id('900000302'),
            sender: { className: 'User', bot: true, firstName: 'DigestBot' },
          },
          {
            id: 1,
            date: 1_758_000_100,
            out: true,
            message: 'welcome',
            senderId: id(OWNER),
            sender: { className: 'User', self: true },
          },
        ]
      },
      async disconnect() {
        calls.push('disconnect')
      },
    }
    return { client, calls }
  }

  it('without `groups` every group and channel is skipped, as before', async () => {
    const { client, calls } = groupClient()
    const { ingest } = await tools(client as never)
    const pool = fakePool()
    const r: any = await ingest.handler({ limit: 10 }, ctxFor(OWNER, pool))
    expect(r.groups).toBe(0)
    expect(calls.filter(c => c.startsWith('getMessages'))).toEqual([])
    expect(pool.queries.some(q => /crm_group/.test(q.sql))).toBe(false)
  })

  it('with `groups`: groups and OWN channels only; authors kept; people filed under the caller', async () => {
    const { client, calls } = groupClient()
    const { ingest } = await tools(client as never)
    const pool = fakePool()
    const r: any = await ingest.handler(
      { limit: 10, groups: true },
      ctxFor(OWNER, pool)
    )
    expect(calls.filter(c => c.startsWith('getMessages'))).toEqual([
      'getMessages:Buyers club',
      'getMessages:My channel',
    ])
    expect(r.groups).toBe(2)
    const groups = pool.queries.filter(q =>
      q.sql.startsWith('INSERT INTO crm_groups')
    )
    expect(groups.map(q => [q.params[0], q.params[1], q.params[2]])).toEqual([
      [OWNER, '-1001111111111', 'group'],
      [OWNER, '-1003333333333', 'channel'],
    ])
    const msgs = pool.queries.find(q =>
      q.sql.startsWith('INSERT INTO crm_group_messages')
    )!
    // (owner, chat, msg_id, sender_id, at, out, text) per row
    expect(msgs.params.slice(0, 4)).toEqual([
      OWNER,
      '-1001111111111',
      3,
      '900000301',
    ])
    const people = pool.queries.filter(q =>
      q.sql.startsWith('INSERT INTO crm_people')
    )
    expect(people.map(q => [q.params[0], q.params[1]])).toEqual([
      [OWNER, '900000301'],
    ])
    expect(r.group_members).toBe(1)
    expect(calls.at(-1)).toBe('disconnect')
  })

  it('a FLOOD_WAIT inside a group stops the walk and says where', async () => {
    const { client } = groupClient({ floodIn: 'Buyers club' })
    const { ingest } = await tools(client as never)
    const r: any = await ingest.handler(
      { limit: 10, groups: true },
      ctxFor(OWNER, fakePool())
    )
    expect(r.stopped).toMatch(/-1001111111111: .*FLOOD_WAIT_20/)
    expect(r.groups).toBe(0)
  })

  it('groupKindOf: groups yes, own channels yes, read-only channels, left and people no', async () => {
    const { groupKindOf } = await import('./src/agent/crm-groups')
    expect(groupKindOf({ id: id('-123456'), isGroup: true })).toBe('group')
    expect(
      groupKindOf({ id: id('-1009999999'), isChannel: true, entity: {} })
    ).toBeNull()
    expect(
      groupKindOf({
        id: id('-1009999999'),
        isChannel: true,
        entity: { adminRights: {} },
      })
    ).toBe('channel')
    expect(
      groupKindOf({ id: id('-123456'), isGroup: true, entity: { left: true } })
    ).toBeNull()
    expect(groupKindOf({ id: id('900000001'), isUser: true })).toBeNull()
    expect(groupKindOf({ id: id('123456'), isGroup: true })).toBeNull()
  })
})
