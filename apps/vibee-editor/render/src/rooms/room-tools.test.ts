import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { forgetRoomTools, handleRoomTool } from './room-tools'
import * as RT from '../../../packages/vibee-atoms/src/room-tools'

describe('room tools: fixed list and allowlist (no database)', () => {
  const db = { query: async () => ({ rows: [] }) } as any
  it('offers only the three tools of room-tools.t27', async () => {
    expect(RT.TOOL_NAMES).toEqual([
      'room_project_read',
      'room_project_write',
      'run_checks',
    ])
    await expect(handleRoomTool('deploy', {}, '1', { db })).rejects.toThrow(
      'unknown_tool'
    )
  })
  it('refuses a caller that is not one of the room agents', async () => {
    await expect(
      handleRoomTool('room_project_read', { room: 'rt-alpha' }, '1', { db })
    ).rejects.toThrow('agent_name')
    await expect(
      handleRoomTool(
        'room_project_read',
        { room: 'rt-alpha', agent_name: 'someone' },
        '1',
        { db }
      )
    ).rejects.toThrow('agent_name')
  })
  it('refuses deploy, migration, secret, env, shell, command and exec arguments', async () => {
    for (const key of RT.DENIED)
      await expect(
        handleRoomTool(
          'room_project_write',
          {
            room: 'rt-alpha',
            agent_name: 'builder',
            files: { 'index.html': '<h1>x</h1>' },
            [key]: 'rm -rf /',
          },
          '1',
          { db }
        )
      ).rejects.toThrow('capability_not_allowed')
  })
  it('refuses an argument that is not part of the tool', async () => {
    await expect(
      handleRoomTool(
        'room_project_read',
        { room: 'rt-alpha', agent_name: 'builder', extra: 1 },
        '1',
        { db }
      )
    ).rejects.toThrow('unknown_argument')
  })
})

/*
 * The tools run on a real Postgres: ROOMS_DB is a connection string for psql.
 * The rooms here use ids 101/102/103/109 so they never collide with the seed
 * rooms of rooms.test.ts (ids 1/2/3).
 */
const DB = process.env.ROOMS_DB
const quote = (v: unknown) =>
  v === null || v === undefined
    ? 'NULL'
    : typeof v === 'number'
      ? String(v)
      : `'${String(v).replace(/'/g, "''")}'`
const query = async (sql: string, params: unknown[] = []) => {
  const text = sql.replace(/\$(\d+)/g, (_, i) => quote(params[Number(i) - 1]))
  const gives = /^\s*select|returning/i.test(text)
  const out = execFileSync('psql', [
    DB!,
    '-qAtX',
    '-v',
    'ON_ERROR_STOP=1',
    '-c',
    gives ? `WITH q AS (${text}) SELECT json_agg(q) FROM q` : text,
  ]).toString()
  return { rows: gives ? (JSON.parse(out.trim() || 'null') ?? []) : [] }
}
const sqlFile = (name: string) =>
  readFileSync(
    new URL(`../../../../../sql/migrations/${name}`, import.meta.url),
    'utf8'
  )

describe.skipIf(!DB)('room tools, on a real database', () => {
  const A = 'rt-alpha'
  const B = 'rt-beta'
  const O = 'rt-other'
  const E = 'rt-empty'
  const OWNER = '101'
  const GUEST = '102'
  const INVITED = '103'
  const STRANGER = '109'
  const tool = (
    name: string,
    args: Record<string, unknown>,
    who: string,
    extra: { timeoutMs?: number } = {}
  ) => handleRoomTool(name, args, who, { db: { query }, ...extra })
  const read = (room: string, who = OWNER, agent = 'builder') =>
    tool('room_project_read', { room, agent_name: agent }, who)
  const write = (
    room: string,
    files: Record<string, string>,
    who = OWNER,
    agent = 'builder',
    extra: Record<string, unknown> = {}
  ) =>
    tool(
      'room_project_write',
      { room, agent_name: agent, files, ...extra },
      who
    )
  const checks = (room: string, who = OWNER, agent = 'builder') =>
    tool('run_checks', { room, agent_name: agent }, who)
  const trace = async (where: string) =>
    (
      await query(
        `SELECT agent_name, tool, room, actor, ok, error, ms FROM open_trace WHERE ${where} ORDER BY id`
      )
    ).rows

  beforeAll(async () => {
    forgetRoomTools()
    await query(
      'DROP TABLE IF EXISTS open_trace, team_room_project_versions, team_room_projects, team_room_people, team_rooms CASCADE'
    )
    await query(sqlFile('20261230_team_room_projects.sql'))
    await query(sqlFile('20261230_open_trace.sql'))
    // Same shape as rooms.ts ready(): the room people the membership check reads.
    await query(
      `CREATE TABLE IF NOT EXISTS team_room_people (
         n BIGSERIAL PRIMARY KEY, room TEXT NOT NULL, username TEXT, telegram_id TEXT,
         place TEXT NOT NULL, role TEXT NOT NULL, name TEXT, photo TEXT, called_by TEXT,
         called_at TIMESTAMPTZ NOT NULL DEFAULT now(), joined_at BIGINT NOT NULL DEFAULT 0)`
    )
    await query(
      `INSERT INTO team_rooms (id, name, owner) VALUES
         ('${A}', 'Alpha', '${OWNER}'), ('${B}', 'Beta', '${OWNER}'),
         ('${O}', 'Other', '${OWNER}'), ('${E}', 'Empty', '${OWNER}')`
    )
    await query(
      `INSERT INTO team_room_people (room, username, telegram_id, place, role, name) VALUES
         ('${A}', 'rt_owner', '${OWNER}', 'member', 'owner', 'Owner'),
         ('${B}', 'rt_owner', '${OWNER}', 'member', 'owner', 'Owner'),
         ('${B}', 'rt_guest', '${GUEST}', 'member', 'member', 'Guest'),
         ('${A}', 'rt_guest', '${GUEST}', 'member', 'member', 'Guest'),
         ('${A}', 'rt_invited', NULL, 'invited', 'member', 'Invited'),
         ('${O}', 'rt_owner', '${OWNER}', 'member', 'owner', 'Owner'),
         ('${E}', 'rt_owner', '${OWNER}', 'member', 'owner', 'Owner')`
    )
  })

  it('a member writes and reads the project of one room only', async () => {
    const saved = (await write(A, {
      'index.html': '<h1>alpha</h1>',
    })) as any
    expect(saved).toMatchObject({
      room: A,
      removed: [],
      project: {
        entry: 'index.html',
        rev: 1,
        files: { 'index.html': '<h1>alpha</h1>' },
      },
    })
    const seen = (await read(A)) as any
    expect(seen.project.files).toEqual({ 'index.html': '<h1>alpha</h1>' })
    expect(seen.history).toEqual([])
    // The page went into this room, not into another one.
    expect(((await read(B)) as any).project).toBeNull()
    const rows = await trace(
      `tool IN ('room_project_read', 'room_project_write') AND room = '${A}' AND actor = '${OWNER}'`
    )
    expect(rows.length).toBeGreaterThanOrEqual(2)
    expect(
      rows.every((r: any) => r.agent_name === 'builder' && r.ok === true)
    ).toBe(true)
  })

  it('a stranger, an invited person and a foreign room get no_room', async () => {
    // Stranger: no line in the room at all.
    await expect(read(A, STRANGER, 'hermes')).rejects.toThrow('no_room')
    // Invited but not accepted (place != member).
    await expect(read(A, INVITED, 'hermes')).rejects.toThrow('no_room')
    // A member of another room, not of this one.
    await expect(
      write(O, { 'index.html': '<h1>x</h1>' }, GUEST, 'hermes')
    ).rejects.toThrow('no_room')
    expect(((await read(O)) as any).project).toBeNull()
    const rows = await trace(
      "agent_name = 'hermes' AND ok = false AND error = 'no_room'"
    )
    expect(rows).toHaveLength(3)
  })

  it('a path out and an unlisted file ending are refused', async () => {
    await expect(write(A, { '../index.html': '<h1>x</h1>' })).rejects.toThrow(
      'project'
    )
    await expect(
      write(A, { 'index.html': '<h1>x</h1>', 'run.sh': 'rm -rf /' })
    ).rejects.toThrow('project')
    await expect(
      write(A, { 'index.html': '<h1>x</h1>', 'a/../../b.js': 'x' })
    ).rejects.toThrow('project')
    // The saved project of the room is unchanged.
    expect(((await read(A)) as any).project.files).toEqual({
      'index.html': '<h1>alpha</h1>',
    })
    const rows = await trace(
      `room = '${A}' AND ok = false AND error = 'project'`
    )
    expect(rows).toHaveLength(3)
    expect(
      rows.every(
        (r: any) =>
          r.agent_name === 'builder' && r.tool === 'room_project_write'
      )
    ).toBe(true)
  })

  it('removing a file needs the room owner and confirm true', async () => {
    await write(B, {
      'index.html': '<h1>beta</h1>',
      'style.css': 'body{background:#000}',
    })
    // No confirm: refused even for the owner.
    await expect(write(B, { 'index.html': '<h1>beta</h1>' })).rejects.toThrow(
      'owner_confirm_required'
    )
    // Confirm from a plain member: refused.
    await expect(
      write(B, { 'index.html': '<h1>beta</h1>' }, GUEST, 'builder', {
        confirm: true,
      })
    ).rejects.toThrow('owner_only')
    // Still both files.
    expect(Object.keys(((await read(B)) as any).project.files).sort()).toEqual([
      'index.html',
      'style.css',
    ])
    // Owner with confirm true: the removal is allowed and reported.
    const done = (await write(
      B,
      { 'index.html': '<h1>beta</h1>' },
      OWNER,
      'builder',
      { confirm: true }
    )) as any
    expect(done.removed).toEqual(['style.css'])
    expect(Object.keys(((await read(B)) as any).project.files)).toEqual([
      'index.html',
    ])
    const rows = await trace(
      `room = '${B}' AND tool = 'room_project_write' AND ok = false`
    )
    expect(rows.map((r: any) => r.error)).toEqual([
      'owner_confirm_required',
      'owner_only',
    ])
  })

  it('run_checks checks the saved project and finds external code', async () => {
    const good = (await checks(A)) as any
    expect(good.ok).toBe(true)
    expect(good.checks.map((c: any) => c.name)).toEqual([
      'entry',
      'paths',
      'limits',
      'no_external',
    ])
    expect(good.checks.every((c: any) => c.ok)).toBe(true)
    await write(A, {
      'index.html':
        '<script src="https://evil.example/x.js"></script><h1>a</h1>',
    })
    const bad = (await checks(A)) as any
    expect(bad.ok).toBe(false)
    expect(bad.checks.find((c: any) => c.name === 'no_external').ok).toBe(false)
    await expect(checks(E)).rejects.toThrow('no_project')
    // Back to a clean page for the following cases.
    await write(A, { 'index.html': '<h1>alpha</h1>' })
  })

  it('deploy, shell and unknown arguments leave no trace of success', async () => {
    await expect(
      write(A, { 'index.html': '<h1>x</h1>' }, OWNER, 'builder', {
        shell: 'whoami',
      })
    ).rejects.toThrow('capability_not_allowed')
    await expect(
      write(A, { 'index.html': '<h1>x</h1>' }, OWNER, 'hermes', {
        deploy: true,
      })
    ).rejects.toThrow('capability_not_allowed')
    await expect(
      write(A, { 'index.html': '<h1>x</h1>' }, OWNER, 'hermes', {
        note: 'hi',
      })
    ).rejects.toThrow('unknown_argument')
    const rows = await trace(
      "tool = 'room_project_write' AND error IN ('capability_not_allowed', 'unknown_argument')"
    )
    expect(rows.map((r: any) => r.error)).toEqual([
      'capability_not_allowed',
      'capability_not_allowed',
      'unknown_argument',
    ])
    expect(rows.every((r: any) => r.ok === false)).toBe(true)
  })

  it('every call writes one row to OPEN TRACE with agent_name', async () => {
    const before = (await query('SELECT count(*)::int AS n FROM open_trace'))
      .rows[0].n
    await read(A, OWNER, 'hermes')
    const after = (await query('SELECT count(*)::int AS n FROM open_trace'))
      .rows[0].n
    expect(after - before).toBe(1)
    const last = (
      await query(
        'SELECT agent_name, tool, room, actor, ok, error, ms FROM open_trace ORDER BY id DESC LIMIT 1'
      )
    ).rows[0]
    expect(last).toMatchObject({
      agent_name: 'hermes',
      tool: 'room_project_read',
      room: A,
      actor: OWNER,
      ok: true,
      error: null,
    })
    expect(typeof last.ms).toBe('number')
    // No row exists without a name.
    const empty = (
      await query(
        "SELECT count(*)::int AS n FROM open_trace WHERE agent_name = '' OR agent_name IS NULL"
      )
    ).rows[0].n
    expect(empty).toBe(0)
  })

  it('the rate limit stops an agent after RATE_MAX calls in the window', async () => {
    for (let i = 0; i < RT.RATE_MAX; i++) await read(A, OWNER, 'dsh')
    await expect(read(A, OWNER, 'dsh')).rejects.toThrow('rate_limited')
    const rows = (
      await query(
        "SELECT agent_name, tool, room, actor, ok, error, ms FROM open_trace WHERE agent_name = 'dsh' ORDER BY id DESC LIMIT 1"
      )
    ).rows
    expect(rows[0]).toMatchObject({
      agent_name: 'dsh',
      tool: 'room_project_read',
      ok: false,
      error: 'rate_limited',
    })
    // Another agent is not slowed down by it.
    expect(((await read(A, OWNER, 'tri')) as any).project).not.toBeNull()
  }, 30_000)

  it('a call that runs past the timeout ends as timeout and is traced', async () => {
    forgetRoomTools()
    const inserts: unknown[][] = []
    const slowDb = {
      query: async (sql: string, params?: unknown[]) => {
        if (/INSERT INTO open_trace/.test(sql)) {
          inserts.push((params ?? []) as unknown[])
          return { rows: [] }
        }
        if (/SELECT role FROM team_room_people/.test(sql))
          return { rows: [{ role: 'member' }] }
        if (/SELECT files::text AS files/.test(sql))
          return new Promise<{ rows: any[] }>(() => {})
        return { rows: [] }
      },
    }
    await expect(
      handleRoomTool(
        'room_project_read',
        { room: A, agent_name: 'tri' },
        OWNER,
        { db: slowDb, timeoutMs: 30 }
      )
    ).rejects.toThrow('timeout')
    const last = inserts.at(-1) as unknown[]
    expect(last.slice(0, 6)).toEqual([
      'tri',
      'room_project_read',
      A,
      OWNER,
      false,
      'timeout',
    ])
    expect(typeof last[6]).toBe('number')
  })
})
