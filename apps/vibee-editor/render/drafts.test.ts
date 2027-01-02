/** DRAFTS THROUGH THE DATABASE: empty DB, re-run, dedup, first run.
 *
 * The fake DB is deliberately stupid: it dispatches on query text and
 * enforces nothing itself. Invariants must hold in the code under test.
 */
import { describe, it, expect, vi } from 'vitest'
import {
  createDraft,
  createDraftForTopic,
  draftText,
  deliverDraft,
  getDraft,
  listNewDrafts,
  approveDraft,
  rejectDraft,
  regenerateDraft,
  xIntentLink,
  MAX_DRAFT_CHARS,
  DRAFTS_TABLE,
  INSERT_DRAFT,
  DRAFT_BY_ID,
  NEW_DRAFTS_FOR_OWNER,
  MARK_DELIVERED,
  SET_STATUS,
  DRAFT_EXISTS_FOR_TOPIC,
} from './src/drafts'
import { draftSender } from './src/draft-delivery'

const OWNER = '144022504'

function fakeDb(rows: any[] = [], calls: string[] = []) {
  return {
    rows,
    calls,
    async query(sql: string, params?: unknown[]) {
      calls.push(sql)
      const s = sql.replace(/\s+/g, ' ').trim()
      const p = params ?? []

      if (/^CREATE TABLE IF NOT EXISTS drafts/i.test(s)) return { rows: [] }

      // INSERT_DRAFT ... RETURNING
      if (/^INSERT INTO drafts/i.test(s) && /RETURNING/i.test(s)) {
        const row = {
          id: rows.length + 1,
          owner_telegram_id: p[0],
          kind: p[1],
          text: p[2],
          status: 'new',
          x_intent_link: p[3],
          delivered_at: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }
        rows.push(row)
        return { rows: [row] }
      }

      // DRAFT_EXISTS_FOR_TOPIC
      if (/^SELECT id FROM drafts WHERE owner_telegram_id/i.test(s)) {
        const found = rows.find(
          r =>
            r.owner_telegram_id === p[0] && r.kind === p[1] && r.text === p[2]
        )
        return { rows: found ? [{ id: found.id }] : [] }
      }

      // DRAFT_BY_ID
      if (
        /^SELECT id, owner_telegram_id, kind, text, status, x_intent_link, delivered_at, created_at, updated_at FROM drafts WHERE id =/i.test(
          s
        )
      ) {
        const row = rows.find(r => r.id === p[0])
        return { rows: row ? [row] : [] }
      }

      // NEW_DRAFTS_FOR_OWNER
      if (
        /^SELECT id, owner_telegram_id, kind, text, status, x_intent_link, delivered_at, created_at, updated_at FROM drafts WHERE owner_telegram_id/i.test(
          s
        )
      ) {
        const open = rows.filter(
          r => r.status === 'new' && r.delivered_at === null
        )
        const cap = Number(p[1]) || 1
        return { rows: open.slice(0, cap) }
      }

      // MARK_DELIVERED
      if (/^UPDATE drafts SET delivered_at/i.test(s)) {
        const row = rows.find(r => r.id === p[0])
        if (row) {
          row.delivered_at = new Date().toISOString()
          row.updated_at = row.delivered_at
        }
        return { rows: [] }
      }

      // SET_STATUS
      if (/^UPDATE drafts SET status/i.test(s)) {
        const row = rows.find(
          r => r.id === p[0] && r.owner_telegram_id === p[2]
        )
        if (row) {
          row.status = p[1]
          row.updated_at = new Date().toISOString()
        }
        return { rows: row ? [row] : [] }
      }

      return { rows: [] }
    },
  }
}

describe('draftText', () => {
  it('caps at 280 chars', () => {
    const t = draftText('T', 's'.repeat(400), 'lesson')
    expect(t.length).toBeLessThanOrEqual(MAX_DRAFT_CHARS)
    expect(t.endsWith('…')).toBe(true)
  })

  it('contains no URL', () => {
    const t = draftText('Title', 'subtitle', 'lesson')
    expect(t).not.toMatch(/https?:\/\//)
    expect(t).toContain('Assembled by the Trinity agent.')
  })
})

describe('xIntentLink', () => {
  it('builds a prefilled X intent link', () => {
    expect(xIntentLink('hello world')).toBe(
      'https://x.com/intent/post?text=hello%20world'
    )
  })
})

describe('createDraft', () => {
  it('creates a draft with status new on empty DB', async () => {
    const db = fakeDb()
    const d = await createDraft(db, OWNER, 'Title', 'sub', 'lesson')
    expect(d?.status).toBe('new')
    expect(d?.ownerTelegramId).toBe(OWNER)
    expect(d?.xIntentLink).toContain('x.com/intent/post')
    expect(
      db.calls.some(c => /CREATE TABLE IF NOT EXISTS drafts/i.test(c))
    ).toBe(true)
  })

  it('does not duplicate the same topic text', async () => {
    const db = fakeDb()
    const first = await createDraft(db, OWNER, 'Title', 'sub', 'lesson')
    const second = await createDraft(db, OWNER, 'Title', 'sub', 'lesson')
    expect(second?.id).toBe(first?.id)
    expect(db.calls.filter(c => /^INSERT INTO drafts/i.test(c))).toHaveLength(1)
  })

  it('allows a different topic text', async () => {
    const db = fakeDb()
    const first = await createDraft(db, OWNER, 'Title A', 'sub', 'lesson')
    const second = await createDraft(db, OWNER, 'Title B', 'sub', 'lesson')
    expect(second?.id).not.toBe(first?.id)
  })

  it('differs by owner', async () => {
    const db = fakeDb()
    const a = await createDraft(db, 'user-1', 'Title', 'sub', 'lesson')
    const b = await createDraft(db, 'user-2', 'Title', 'sub', 'lesson')
    expect(a?.id).not.toBe(b?.id)
  })

  it('createDraftForTopic dedupes across re-runs', async () => {
    const db = fakeDb()
    const first = await createDraftForTopic(db, OWNER, 'Title', 'sub', 'lesson')
    const second = await createDraftForTopic(
      db,
      OWNER,
      'Title',
      'sub',
      'lesson'
    )
    expect(first?.id).toBe(1)
    expect(second).toBeNull() // deduped: no new draft created
    expect(db.calls.filter(c => /^INSERT INTO drafts/i.test(c))).toHaveLength(1)
  })
})

describe('get / list / approve / reject / regenerate', () => {
  it('approve and reject flip status', async () => {
    const db = fakeDb()
    const d = await createDraft(db, OWNER, 'Title', 'sub', 'lesson')
    const id = d!.id
    const approved = await approveDraft(db, id, OWNER)
    expect(approved.ok).toBe(true)
    expect((await getDraft(db, id))?.status).toBe('approved')
    const rejected = await rejectDraft(db, id, OWNER)
    expect(rejected.ok).toBe(true)
    expect((await getDraft(db, id))?.status).toBe('rejected')
  })

  it('rejecting for another owner is a no-op', async () => {
    const db = fakeDb()
    const d = await createDraft(db, OWNER, 'Title', 'sub', 'lesson')
    const r = await rejectDraft(db, d!.id, 'other-owner')
    expect(r.ok).toBe(false)
    expect((await getDraft(db, d!.id))?.status).toBe('new')
  })

  it('regenerate rejects old and creates new', async () => {
    const db = fakeDb()
    const d = await createDraft(db, OWNER, 'Title A', 'sub', 'lesson')
    const result = await regenerateDraft(
      db,
      d!.id,
      OWNER,
      'Title B',
      'sub2',
      'lesson2'
    )
    expect(result.replaced?.status).toBe('rejected')
    expect(result.draft?.status).toBe('new')
    expect(result.draft?.text).toContain('Title B')
    expect(result.draft?.id).not.toBe(d!.id)
  })

  it('listNewDrafts returns only new undelivered', async () => {
    const db = fakeDb()
    await createDraft(db, OWNER, 'A', 'sub', 'lesson')
    await createDraft(db, OWNER, 'B', 'sub', 'lesson')
    const [first] = db.rows
    await deliverDraft(db, first.id)
    const listed = await listNewDrafts(db, OWNER)
    expect(listed.length).toBe(1)
    expect(listed[0].text).toContain('B')
  })
})

describe('draftSender: a draft can only ever reach the owner DM', () => {
  it('refuses a chat that is not the owner — no network call at all', async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    const send = draftSender({
      OWNER_TELEGRAM_ID: '111',
      TELEGRAM_CHANNEL_BOT_TOKEN: 'tok',
    })
    const res = await send({ chatId: '222', text: 'x' })
    expect(res.ok).toBe(false)
    expect(fetchSpy).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it('fails without a bot token; with one it posts to the owner chat', async () => {
    const noToken = draftSender({ OWNER_TELEGRAM_ID: '111' })
    expect((await noToken({ chatId: '111', text: 'x' })).ok).toBe(false)

    const calls: { url: string; body: any }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init: any) => {
        calls.push({ url, body: JSON.parse(init.body) })
        return { json: async () => ({ ok: true }) }
      })
    )
    const send = draftSender({
      OWNER_TELEGRAM_ID: '111',
      TELEGRAM_CHANNEL_BOT_TOKEN: 'tok',
    })
    expect((await send({ chatId: '111', text: 'hello' })).ok).toBe(true)
    expect(calls[0].body.chat_id).toBe('111')
    expect(calls[0].url).toContain('/bottok/sendMessage')
    vi.unstubAllGlobals()
  })
})
