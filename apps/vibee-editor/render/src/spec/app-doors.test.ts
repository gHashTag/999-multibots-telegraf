import { afterEach, describe, expect, it, vi } from 'vitest'
import * as SPEC from './app-doors.gen'
import * as TABS from './app-tabs.gen'
import { makeAppDoorTools, opened } from '../agent/app-doors'
import {
  DIRECT_CALL_ONLY,
  TOOLS_BY_NAME,
  toMcpTools,
  toOpenAITools,
} from '../agent/tools'
import { passportTestPool } from '../passport/test-pool'

/**
 * THE APP'S DOORS ARE DECLARED IN t27 FIRST (specs/automation/app-doors.t27).
 * Each `test` of the spec runs against the generated values, then the table
 * runs against the host that builds the tools from it.
 */
describe('app-doors.t27, its own tests', () => {
  it('only the card move and the passport switches write', () => {
    expect(SPEC.DOOR_WRITES[1]).toBe(true)
    expect(SPEC.DOOR_WRITES[13]).toBe(true)
    expect(SPEC.DOOR_WRITES.filter(Boolean)).toHaveLength(2)
  })

  it('an agent can take a passport down and cannot put one up', () => {
    expect([...SPEC.SWITCHES]).toEqual([
      'paused',
      'is_public',
      'show_face',
      'show_voice',
    ])
    expect([...SPEC.CLOSING_VALUE]).toEqual([true, false, false, false])
  })

  it('every parameter belongs to a door that exists', () => {
    for (const door of SPEC.PARAM_DOOR)
      expect(door).toBeLessThan(SPEC.DOOR_COUNT)
  })

  it('the wallet and the provider keys stay with the person', () => {
    expect(SPEC.CLOSED_COUNT).toBe(2)
    expect([...SPEC.CLOSED_ROUTES]).toEqual([
      '/api/tri/wallet',
      '/api/hive/keys',
    ])
    expect(SPEC.DIRECT_CALL_ONLY).toBe(true)
  })
})

const ME = '900000001'
const ctxWith = (rows: any[] = []) => {
  const query = vi.fn(async (_sql: string, _params?: unknown[]) => ({ rows }))
  return { query, ctx: { telegramId: ME, pool: { query } } as any }
}

describe('the doors at /mcp', () => {
  afterEach(() => void vi.unstubAllEnvs())

  it('every column of the tables has a value for every row', () => {
    for (const column of [
      SPEC.DOOR_TOOL,
      SPEC.DOOR_METHOD,
      SPEC.DOOR_ROUTE,
      SPEC.DOOR_WRITES,
      SPEC.DOOR_ABOUT,
    ])
      expect(column).toHaveLength(SPEC.DOOR_COUNT)
    for (const column of [
      SPEC.PARAM_DOOR,
      SPEC.PARAM_NAME,
      SPEC.PARAM_TYPE,
      SPEC.PARAM_REQUIRED,
      SPEC.PARAM_ABOUT,
    ])
      expect(column).toHaveLength(SPEC.PARAM_COUNT)
  })

  it('each one is listed, belongs to a tab, and never reaches a model turn', () => {
    const listed = toMcpTools().map(t => t.name)
    const offered = toOpenAITools().map(t => t.function.name)
    for (const name of SPEC.DOOR_TOOL) {
      expect(listed).toContain(name)
      expect(TABS.LINK_TOOL).toContain(name)
      expect(DIRECT_CALL_ONLY.has(name)).toBe(true)
      expect(offered).not.toContain(name)
    }
  })

  it('no door opens a route that stays closed', () => {
    for (const route of SPEC.CLOSED_ROUTES)
      expect(SPEC.DOOR_ROUTE.some(r => r.startsWith(route))).toBe(false)
    expect([...TABS.GAP_ROUTE]).toEqual([...SPEC.CLOSED_ROUTES])
  })

  it('asks for the pending posts as the caller, whatever the arguments say', async () => {
    const self = vi.fn(
      async (_path: string) => new Response('{"success":true,"templates":[]}')
    )
    const tool = makeAppDoorTools({ self }).find(
      t => t.name === 'feed_pending'
    )!
    const r: any = await tool.handler({ telegram_id: '1' }, ctxWith().ctx)
    expect(self.mock.calls[0][0]).toBe(`/api/feed/pending?telegram_id=${ME}`)
    expect(r).toEqual({ status: 200, success: true, templates: [] })
  })

  it('says whether Telegram is connected and never hands the session over', async () => {
    const { ctx } = ctxWith([{ session: 'a-secret-session' }])
    const r = await TOOLS_BY_NAME.get('telegram_connected')!.handler({}, ctx)
    expect(r).toEqual({ status: 200, ok: true, connected: true })
  })

  it('refuses to open a passport, and touches nothing while refusing', async () => {
    const { ctx, query } = ctxWith()
    const set = TOOLS_BY_NAME.get('passport_set')!
    for (const args of [
      { is_public: true },
      { show_face: true },
      { show_voice: true },
      { paused: false },
      { paused: true, is_public: true },
    ]) {
      const r: any = await set.handler(args, ctx)
      expect(r.status).toBe(403)
      expect(r.switches).toEqual(opened(args))
    }
    expect(query).not.toHaveBeenCalled()
    expect(
      opened({ paused: true, is_public: false, show_face: false })
    ).toEqual([])
  })

  it("reads and closes the caller's own passport through the real route", async () => {
    vi.stubEnv('SESSION_SIGNING_KEY', 'k'.repeat(64))
    const { pool, close } = await passportTestPool()
    const ctx = { telegramId: ME, pool } as any
    const get = TOOLS_BY_NAME.get('passport_get')!
    const set = TOOLS_BY_NAME.get('passport_set')!
    try {
      vi.stubEnv('DIGITAL_PASSPORT', '')
      expect(await get.handler({}, ctx)).toEqual({
        status: 404,
        ok: false,
        error: 'closed',
      })
      vi.stubEnv('DIGITAL_PASSPORT', 'on')
      const before: any = await get.handler({}, ctx)
      expect(before.status).toBe(200)
      expect(before.passport.status).toBe('draft')
      expect(JSON.stringify(before)).not.toContain(ME)
      const after: any = await set.handler({ paused: true }, ctx)
      expect(after.status).toBe(200)
      expect(after.passport.status).toBe('paused')
      expect(after.passport.number).toBe(before.passport.number)
    } finally {
      await close()
    }
  })

  it('keeps the card move for keepers of the hive', async () => {
    const r: any = await TOOLS_BY_NAME.get('card_move')!.handler(
      { number: 1, from: 'backlog', to: 'dropped' },
      ctxWith().ctx
    )
    expect(r.status).toBe(403)
    expect(r.moved).toBe(false)
  })

  it('says a card it cannot read is a bad card', async () => {
    const r: any = await TOOLS_BY_NAME.get('card_status')!.handler(
      { task: 'nonsense' },
      ctxWith().ctx
    )
    expect(r).toEqual({ status: 400, error: 'bad_task' })
  })

  it('answers nobody without an identity', async () => {
    for (const name of SPEC.DOOR_TOOL) {
      const r: any = await TOOLS_BY_NAME.get(name)!.handler({}, {} as any)
      expect(r.status).toBe(401)
    }
  })
})
