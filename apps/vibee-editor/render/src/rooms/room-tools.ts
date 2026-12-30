/**
 * BUILDER AS ORCHESTRATOR: the room tools of /mcp (automation/room-tools.t27).
 *
 *   room_project_read   read the project of one room (members only)
 *   room_project_write  save files into it through the same guard as the HTTP route
 *   run_checks          static checks of the saved project; no shell, no network
 *
 * Every call checks membership in that room (a stranger or a foreign room gets
 * no_room), writes one row to OPEN TRACE (`open_trace`) with agent_name, counts
 * against RATE_MAX per RATE_WINDOW_S and ends at TIMEOUT_S. No deploy,
 * migration, secret or shell capability exists on these tools.
 */
import * as RT from '../../../packages/vibee-atoms/src/room-tools'
import * as PROJECT from '../../../packages/vibee-atoms/src/spec/room-project.gen'
import {
  cleanRoomProject,
  projectFileOk,
  readRoomProject,
  readRoomProjectHistory,
  writeRoomProject,
  type RoomProjectPayload,
} from './rooms'

interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>
}
export interface RoomToolDeps {
  db: Db
  /** For tests: replace TIMEOUT_S with a shorter bound. */
  timeoutMs?: number
}

export const ROOM_TOOLS: readonly string[] = RT.TOOL_NAMES

const OPEN_TRACE_SQL = `CREATE TABLE IF NOT EXISTS ${RT.TRACE_TABLE} (
  id BIGSERIAL PRIMARY KEY,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  agent_name TEXT NOT NULL,
  tool TEXT NOT NULL,
  room TEXT,
  actor TEXT,
  ok BOOLEAN NOT NULL,
  error TEXT,
  ms INT NOT NULL DEFAULT 0
)`

let traceReady: Promise<unknown> | null = null
/** For tests, where every case has a database of its own. */
export const forgetRoomTools = () => {
  traceReady = null
}
const readyTrace = (db: Db) =>
  (traceReady ??= db.query(OPEN_TRACE_SQL).catch(e => {
    traceReady = null
    throw e
  }))

// t27-plumbing: the argument shape of three fixed MCP tools; limits are in room-tools.t27
const ALLOWED_ARGS: Record<string, readonly string[]> = {
  [RT.TOOL_READ]: ['room', 'agent_name'],
  [RT.TOOL_WRITE]: ['room', 'agent_name', 'files', 'entry', 'confirm'],
  [RT.TOOL_CHECKS]: ['room', 'agent_name'],
}

/** Why these arguments cannot be used for this tool, or null when they can. */
// t27-plumbing: shape guard over MCP transport, not a rule
function badArgs(tool: string, args: Record<string, unknown>): string | null {
  for (const key of Object.keys(args)) {
    if ((RT.DENIED as readonly string[]).includes(key.toLowerCase()))
      return 'capability_not_allowed'
    if (!ALLOWED_ARGS[tool]?.includes(key)) return 'unknown_argument'
  }
  const room = args.room
  if (
    typeof room !== 'string' ||
    room.length < 1 ||
    room.length > RT.ROOM_MAX ||
    !/^[A-Za-z0-9_-]+$/.test(room)
  )
    return 'room'
  if (
    tool === RT.TOOL_WRITE &&
    (typeof args.files !== 'object' ||
      args.files === null ||
      Array.isArray(args.files))
  )
    return 'project'
  return null
}

interface TraceRow {
  agent: string
  tool: string
  room: string | null
  actor: string
  ok: boolean
  error: string | null
  ms: number
}

const writeTrace = (db: Db, row: TraceRow) =>
  db.query(
    `INSERT INTO ${RT.TRACE_TABLE} (agent_name, tool, room, actor, ok, error, ms)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [row.agent, row.tool, row.room, row.actor, row.ok, row.error, row.ms]
  )

// t27-plumbing: a transport bound on one MCP tool call
async function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const guard = new Promise<never>((_, fail) => {
    timer = setTimeout(() => fail(new Error('timeout')), ms)
  })
  try {
    return await Promise.race([work, guard])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

const EXT_HTML = /(?:src|href)\s*=\s*["']\s*(?:https?:)?\/\//i
const EXT_CSS = /(?:url\(\s*["']?|@import\s+["']?)\s*(?:https?:)?\/\//i

/** Static checks of one saved project: entry, paths, limits, no external code. */
// t27-plumbing: report shape of fixed checks; all numbers come from room-project.t27
function projectChecks(project: RoomProjectPayload) {
  const files = project.files
  const paths = Object.keys(files)
  const total = paths.reduce((n, p) => n + files[p].length, 0)
  const biggest = paths.reduce((n, p) => Math.max(n, files[p].length), 0)
  const html = paths.filter(p => p.toLowerCase().endsWith('.html'))
  const css = paths.filter(p => p.toLowerCase().endsWith('.css'))
  const checks = [
    {
      name: 'entry',
      ok: project.entry.endsWith('.html') && files[project.entry] !== undefined,
    },
    { name: 'paths', ok: paths.every(projectFileOk) },
    {
      name: 'limits',
      ok:
        paths.length <= PROJECT.FILES_MAX &&
        biggest <= PROJECT.FILE_BYTES_MAX &&
        total <= PROJECT.TOTAL_BYTES_MAX,
    },
    {
      name: 'no_external',
      ok:
        html.every(p => !EXT_HTML.test(files[p])) &&
        css.every(p => !EXT_CSS.test(files[p])),
    },
  ]
  return {
    ok: checks.every(c => c.ok),
    rev: project.rev ?? 1,
    checks,
  }
}

async function dispatch(
  tool: string,
  args: Record<string, unknown>,
  who: string,
  db: Db
): Promise<unknown> {
  const room = String(args.room)
  // The same rule as /api/rooms/<room>/project: a member, and no other.
  const { rows } = await db.query(
    `SELECT role FROM team_room_people
      WHERE room = $1 AND telegram_id = $2 AND place = 'member' LIMIT 1`,
    [room, who]
  )
  const member = rows[0]
  if (!member) throw new Error('no_room')
  const role = String(member.role ?? 'member')

  if (tool === RT.TOOL_READ)
    return {
      room,
      project: await readRoomProject(db, room),
      history: await readRoomProjectHistory(db, room),
    }

  if (tool === RT.TOOL_CHECKS) {
    const project = await readRoomProject(db, room)
    if (!project) throw new Error('no_project')
    return { room, ...projectChecks(project) }
  }

  // room_project_write: the same cleanRoomProject as POST /project (paths,
  // endings, sizes, entry .html). Removing a file that exists now is the one
  // destructive change: the room owner must set confirm: true.
  const clean = cleanRoomProject(args.files, args.entry)
  if (!clean) throw new Error('project')
  const current = await readRoomProject(db, room)
  const removed = current
    ? Object.keys(current.files).filter(p => clean.files[p] === undefined)
    : []
  if (removed.length) {
    if (role !== 'owner') throw new Error('owner_only')
    if (args[RT.CONFIRM_ARG] !== true) throw new Error('owner_confirm_required')
  }
  const saved = await writeRoomProject(db, room, who, clean)
  return { room, project: saved, removed }
}

/** One MCP call: validate, rate-limit, run with a timeout, trace both ways. */
export async function handleRoomTool(
  name: string,
  rawArgs: unknown,
  who: string,
  deps: RoomToolDeps
): Promise<unknown> {
  const args = (
    rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs)
      ? rawArgs
      : {}
  ) as Record<string, unknown>
  const agentRaw = String(args.agent_name ?? '').slice(0, RT.AGENT_MAX)
  const agent = (RT.AGENTS as readonly string[]).includes(agentRaw)
    ? agentRaw
    : ''
  const tool = (RT.TOOL_NAMES as readonly string[]).includes(name) ? name : ''
  const room =
    typeof args.room === 'string' ? args.room.slice(0, RT.ROOM_MAX) : null
  const started = Date.now()
  try {
    await readyTrace(deps.db)
    if (!tool) throw new Error('unknown_tool')
    if (!agent) throw new Error('agent_name')
    const shape = badArgs(tool, args)
    if (shape) throw new Error(shape)
    const { rows } = await deps.db.query(
      `SELECT count(*)::int AS n FROM ${RT.TRACE_TABLE}
        WHERE agent_name = $1 AND at > now() - make_interval(secs => $2)`,
      [agent, RT.RATE_WINDOW_S]
    )
    if (Number(rows[0]?.n ?? 0) >= RT.RATE_MAX) throw new Error('rate_limited')
    const ms = deps.timeoutMs ?? RT.TIMEOUT_S * 1000
    const value = await withTimeout(dispatch(tool, args, who, deps.db), ms)
    await writeTrace(deps.db, {
      agent,
      tool,
      room,
      actor: who,
      ok: true,
      error: null,
      ms: Date.now() - started,
    })
    return value
  } catch (e) {
    const code = String((e as Error)?.message ?? 'error').slice(0, 80)
    await writeTrace(deps.db, {
      agent: agent || 'unknown',
      tool: tool || 'unknown',
      room,
      actor: who,
      ok: false,
      error: code,
      ms: Date.now() - started,
    }).catch(() => {})
    throw new Error(code)
  }
}
