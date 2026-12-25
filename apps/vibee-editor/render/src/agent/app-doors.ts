import { Readable } from 'node:stream'
import type { IncomingMessage, ServerResponse } from 'node:http'
import * as SPEC from '../spec/app-doors.gen'
import type { AgentTool, ToolContext } from './tools'

/**
 * THE APP'S ROUTES THAT HAD NO TOOL, AT THE SAME /mcp
 * (gHashTag/t27 specs/automation/app-doors.t27, vendored in src/spec/).
 *
 * The spec's table declares every tool: its name, route, parameters, and
 * whether it writes. This file only calls the route's own handler as the
 * caller, so a tool and a screen cannot disagree about what a person may see.
 *
 * `ctx.telegramId` was proven by the dispatcher. It is handed to a handler as
 * its identity and is never read from the arguments.
 */
type Door = (typeof SPEC.DOOR_TOOL)[number]
type Args = Record<string, any>
type Reply = { status: number; body: any }
type Queryable = ToolContext['pool']
type Open = (args: Args, ctx: ToolContext) => Promise<Reply>

export interface AppDoorDeps {
  /** A call to this service with its own server key (tools.ts selfFetch). */
  self: (path: string) => Promise<Response>
}

const routeOf = (tool: Door) => SPEC.DOOR_ROUTE[SPEC.DOOR_TOOL.indexOf(tool)]

/** Run a route's handler in this process and read the JSON it answers with. */
async function inProcess(
  request: { method: string; path: string; body?: unknown },
  handle: (req: IncomingMessage, res: ServerResponse) => Promise<unknown>
): Promise<Reply> {
  const raw = request.body === undefined ? '' : JSON.stringify(request.body)
  const req = Object.assign(Readable.from(raw ? [Buffer.from(raw)] : []), {
    method: request.method,
    url: request.path,
    headers: raw ? { 'content-type': 'application/json' } : {},
  }) as unknown as IncomingMessage
  let status = 200
  let text = ''
  const res: Record<string, unknown> = {
    headersSent: false,
    setHeader() {},
    writeHead(code: number) {
      status = code
      res.headersSent = true
      return res
    },
    end(chunk?: unknown) {
      if (chunk !== undefined) text = String(chunk)
    },
    destroy() {},
  }
  await handle(req, res as unknown as ServerResponse)
  return { status, body: text ? JSON.parse(text) : null }
}

const query = (path: string, args: Args) =>
  `${path}?${new URLSearchParams(
    Object.entries(args).map(([k, v]) => [k, String(v)])
  )}`

async function askQueen(path: string): Promise<Reply> {
  const { queenPublic } = await import('../hive/queen-client')
  return { status: 200, body: await queenPublic(path) }
}

const passport =
  (method: 'GET' | 'PUT', tool: Door) =>
  async (args: Args, ctx: ToolContext): Promise<Reply> => {
    const { passportDeps } = await import('../../project-routes')
    const { handlePassportRoute } = await import('../passport/routes')
    return inProcess(
      {
        method,
        path: routeOf(tool),
        body: method === 'PUT' ? args : undefined,
      },
      (req, res) =>
        handlePassportRoute(
          req,
          res,
          passportDeps(
            () => ctx.telegramId,
            () => ctx.pool
          )
        )
    )
  }

/** The switches an agent asked to OPEN: the person does that, on the page. */
export const opened = (args: Args): string[] =>
  SPEC.SWITCHES.filter(
    (name, i) => name in args && args[name] !== SPEC.CLOSING_VALUE[i]
  )

function doors(deps: AppDoorDeps): Record<Door, Open> {
  const lent = (ctx: ToolContext) => async () => ctx.pool as Queryable & any
  return {
    card_status: async args => {
      const { handleCardStatus } = await import('./card-status')
      const { parseTask } = await import('./task-thread')
      const task = parseTask(args.task)
      if (!task) return { status: 400, body: { error: 'bad_task' } }
      return inProcess(
        {
          method: 'GET',
          path: query(routeOf('card_status'), {
            repo: task.repo,
            n: task.number,
          }),
        },
        (req, res) => handleCardStatus(req, res)
      )
    },
    card_move: async (args, ctx) => {
      const { handleCardMove } = await import('./card-move')
      return inProcess(
        { method: 'POST', path: routeOf('card_move'), body: args },
        (req, res) => handleCardMove(req, res, ctx.telegramId)
      )
    },
    card_work: async (args, ctx) => {
      const { handleCardWork } = await import('./card-work')
      return inProcess(
        {
          method: 'GET',
          path: query(routeOf('card_work'), { task: args.task }),
        },
        (req, res) => handleCardWork(req, res, ctx.telegramId)
      )
    },
    card_thread: async (args, ctx) => {
      const { handleAgentHistory } = await import('./routes')
      const { limit, task } = args
      return inProcess(
        {
          method: 'GET',
          path: query(routeOf('card_thread'), {
            task,
            ...(limit ? { limit } : {}),
          }),
        },
        (req, res) => handleAgentHistory(req, res, ctx.telegramId, lent(ctx))
      )
    },
    hive_factory: () => askQueen(routeOf('hive_factory')),
    hive_research: () => askQueen(routeOf('hive_research')),
    feed_pending: async (_args, ctx) => {
      const r = await deps.self(
        query(routeOf('feed_pending'), { telegram_id: ctx.telegramId })
      )
      return { status: r.status, body: await r.json() }
    },
    agents_acceptance: async (_args, ctx) => {
      const { handleAcceptance } = await import('./agent-acceptance')
      return handleAcceptance(
        { url: routeOf('agents_acceptance'), method: 'GET' },
        {
          getPool: lent(ctx),
          identity: () => ctx.telegramId,
          keepers: () => [],
          readBody: async () => '',
        }
      )
    },
    agent_packages: async (_args, ctx) => {
      const { handleAgentPackageSale } = await import('./agent-package-sale')
      return handleAgentPackageSale(
        { url: routeOf('agent_packages'), method: 'GET' },
        { getPool: lent(ctx), identity: () => ctx.telegramId, botToken: '' }
      )
    },
    voices_list: async () => {
      const { voicesAnswer } = await import('./kie-speech')
      return { status: 200, body: voicesAnswer() }
    },
    telegram_connected: async (_args, ctx) => {
      const connect = await import('./tg-connect')
      const session = await connect.прочитатьСессию(ctx.pool, ctx.telegramId) // cyrillic-ok: existing export name
      return { status: 200, body: { ok: true, connected: !!session } }
    },
    clone_status: async (_args, ctx) => {
      const { accountsOf, handleClone } = await import('./clone-readiness')
      return handleClone(
        { url: routeOf('clone_status'), method: 'GET' },
        {
          getPool: lent(ctx),
          identity: () => ctx.telegramId,
          accounts: async who => {
            const { loginsOfPerson } = await import('../browser/logins')
            const list = await loginsOfPerson(ctx.pool as any, who)
            return list ? accountsOf(list) : null
          },
        }
      )
    },
    passport_get: passport('GET', 'passport_get'),
    passport_set: async (args, ctx) => {
      const refused = opened(args)
      if (refused.length)
        return {
          status: 403,
          body: { ok: false, error: 'person_opens', switches: refused },
        }
      return passport('PUT', 'passport_set')(args, ctx)
    },
  }
}

const schemaOf = (door: number) => {
  const mine = SPEC.PARAM_DOOR.flatMap((d, p) => (d === door ? [p] : []))
  return {
    type: 'object',
    properties: Object.fromEntries(
      mine.map(p => [
        SPEC.PARAM_NAME[p],
        { type: SPEC.PARAM_TYPE[p], description: SPEC.PARAM_ABOUT[p] },
      ])
    ),
    required: mine
      .filter(p => SPEC.PARAM_REQUIRED[p])
      .map(p => SPEC.PARAM_NAME[p]),
    additionalProperties: false,
  }
}

/** One tool per row. A refusal comes back as data, with the route's status. */
export function makeAppDoorTools(deps: AppDoorDeps): AgentTool[] {
  const open = doors(deps)
  return SPEC.DOOR_TOOL.map((name, i) => ({
    name,
    description: SPEC.DOOR_ABOUT[i],
    parameters: schemaOf(i),
    handler: async (args, ctx) => {
      if (!ctx?.telegramId) return { status: 401, error: 'who is asking?' }
      const { status, body } = await open[name](args ?? {}, ctx)
      return { status, ...body }
    },
  }))
}
