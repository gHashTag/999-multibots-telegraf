/**
 * THE GATE OF /mcp: the render server's tools and ours behind one address.
 *
 * The render server on the VPS is a build this repository may not replace, so
 * tools written after it cannot be added inside it. This gate stands in front:
 * every request goes to the render server unchanged, tools/list gets our rows
 * appended, and only a call of one of OUR names is answered here. Identity is
 * the render server's rule: the hash of an agent key, or a present person.
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { TOOL_GROUPS } from '../../../packages/vibee-atoms/src/agent-packages'
import {
  GROUP_ID,
  GROUP_TOOLS,
} from '../../../packages/vibee-atoms/src/spec/tool-groups.gen'
import * as GROUPS from '../../../packages/vibee-atoms/src/spec/tool-groups.gen'
import { answersHere } from '../../../packages/vibee-atoms/src/spec/tool-groups.logic'
import { DOOR_IDS } from '../../../packages/vibee-atoms/src/welcome-doors'
import { keyHash } from '../agent/agent-keys'
import {
  groupAllowed,
  isAgentRole,
  isAdminRole,
  type AgentRole,
} from '../agent/agent-roles'
import { crewDoor, crewName, type CrewAnswer } from '../crew/routes'
import { TALK_STEPS_MAX, TALK_WAIT_S } from '../spec/onboarding-road.gen'
import { stepsOf, walkBot } from './bot-walk'
import type { Db } from './road'
import { mapFor } from './routes'
import {
  listFiles,
  oneTimeLink,
  putFromUrl,
  putPart,
  type ShelfDeps,
} from '../files/shelf'
import { inviteView } from '../invite/invite'
import { promoStatus, type PromoDeps } from '../promo/promo'
import { callRead } from './tg-api'
import { walkClient, withTelegram } from './tg-session'

export interface GateDeps {
  db: Db
  upstream: string
  who: (req: IncomingMessage) => string | null
  isAdmin: (id: string) => Promise<boolean>
  /** Session role; agent keys carry their role in the database. Defaults to builder. */
  roleOf?: (subject: string) => string | null | Promise<string | null>
  telegram?: typeof withTelegram
  crew?: (line: object) => Promise<CrewAnswer>
  /** The factory of promotion; without it its tool says nothing. */
  promo?: PromoDeps
  files?: ShelfDeps
}

const MAX_BODY = 8 * 1024 * 1024 // t27-plumbing: a transport bound, files travel as base64

const BOT = {
  type: 'string',
  description: 'The bot, as @name. Bots only: a person is refused.',
}
const TOOLS = [
  {
    name: 'groups',
    description:
      'The tools of this server by groups, each at its own address /mcp/<group> with the same key: connect one or several instead of the whole list.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'bot_walk',
    description:
      'Test a Telegram bot end to end with YOUR OWN connected account (a userbot): write to it, press its buttons, wait for the answers and check them. Returns every answer with its text, buttons and time. Bots only, no payment buttons. Example steps: [{"send":"/start"},{"expect":"menu"},{"press":"Balance"},{"expect":"tokens"}].',
    inputSchema: {
      type: 'object',
      properties: {
        bot: BOT,
        steps: {
          type: 'array',
          maxItems: TALK_STEPS_MAX,
          description: `In order; each has exactly one of send, press, expect. wait: seconds to wait for the bot (${TALK_WAIT_S} by default).`,
          items: {
            type: 'object',
            properties: {
              send: { type: 'string' },
              press: { type: 'string' },
              expect: { type: 'string' },
              wait: { type: 'number' },
            },
          },
        },
      },
      required: ['bot', 'steps'],
    },
  },
  {
    name: 'bot_read',
    description:
      'The last messages of a bot in your own Telegram, with their buttons. Sends nothing.',
    inputSchema: {
      type: 'object',
      properties: { bot: BOT },
      required: ['bot'],
    },
  },
  {
    name: 'tg_api',
    description:
      'Any READING method of the Telegram API from your own account, by name: messages.getHistory, channels.getFullChannel, users.getFullUser, stats.getBroadcastStats... Peers may be given as @name. Writing methods, account, auth and payments are refused: use tg_send for people and bot_walk for bots.',
    inputSchema: {
      type: 'object',
      properties: {
        method: { type: 'string', description: 'As in messages.getHistory' },
        args: { type: 'object', description: 'The arguments of the method' },
      },
      required: ['method'],
    },
  },
  {
    name: 'crew_ask',
    description:
      'Admins only. Give a task to Hermes or DSH, the two agents that live on the t27 server, and get the answer. Without a text: who of them answers right now. Hermes talks, searches and remembers; DSH works with code and files.',
    inputSchema: {
      type: 'object',
      properties: {
        agent: { type: 'string', enum: ['hermes', 'dsh'] },
        text: { type: 'string', description: 'The task, complete in itself' },
      },
    },
  },
  {
    name: 'file_link',
    description:
      'A link that takes ONE file of up to 200 MB within an hour, straight to the server, from any computer or phone: curl -T video.mp4 -H "X-Filename: video.mp4" "<url>". The answer holds the address of the file. The best way for a big file.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'file_from_url',
    description:
      'The server reads a public address by itself and keeps the file (up to 200 MB). Pictures, video, sound, PDF, zip and plain text; a page or a program is refused by its content.',
    inputSchema: {
      type: 'object',
      properties: { url: { type: 'string' }, name: { type: 'string' } },
      required: ['url'],
    },
  },
  {
    name: 'file_put',
    description:
      'Sends a file inside the messages, in parts of up to 4 MB before base64. First part: n 0, without upload; the answer gives upload, pass it with every next part. The last one has last true and answers with the address. A small file is one part with last true.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        data: { type: 'string', description: 'base64' },
        n: { type: 'number' },
        upload: { type: 'string' },
        last: { type: 'boolean' },
      },
      required: ['data', 'n', 'last'],
    },
  },
  {
    name: 'files_list',
    description:
      'My files on the server, the newest first, with their addresses.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'invite_status',
    description:
      'The link of the person who asks and its count: how many opened it, how many new people came, how many of them paid and how many tokens they bought. Reads only. The picture for a story with the QR of this link is at https://app.t27.ai/invite.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'promo_status',
    description:
      'The factory of promotion of the person who asks: is it running, where it posts, what goes out and when in the next seven days, what was sent, what was refused and why, and how many people came by the links. Reads only: it is started, paused and changed by a press in the chat of the Telegram agent, https://app.t27.ai/chat?c=tabtelegram.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'onboarding_map',
    description:
      'Admins only. The heat map of the onboarding: how many people reached, passed and stopped at each step, how long a step takes, who stands where. Reads only; people are called on by a press at https://app.t27.ai/welcome/map.',
    inputSchema: {
      type: 'object',
      properties: {
        days: { type: 'number' },
        admins: { type: 'boolean', description: 'Count admins too' },
        door: {
          type: 'string',
          enum: [...DOOR_IDS],
          description: 'Only people of this entrance',
        },
      },
    },
  },
]
export const GATE_TOOL_ROWS: readonly { name: string }[] = TOOLS
export const GATE_TOOLS: readonly string[] = TOOLS.map(t => t.name)

/** The group a tool lives in; '' for a name the spec does not know. */
export const homeOf = (tool: string): string => {
  const index = GROUP_TOOLS.findIndex(tools => tools.split(' ').includes(tool))
  return index >= 0 ? (GROUP_ID[index] ?? '') : ''
}

/** The caller behind a key or a session. The role is the least privilege. */
interface Caller {
  subject: string
  role: AgentRole
}

function roleOrBuilder(value: unknown): AgentRole {
  return isAgentRole(value) ? value : 'builder'
}

const groupList = (role: AgentRole) =>
  TOOL_GROUPS.filter(g => groupAllowed(role, g.id)).map(g => ({
    id: g.id,
    title: g.title,
    about: g.about,
    url: `${GROUPS.MCP_BASE}/${g.id}`,
    tools: g.tools.length,
  }))

const botName = (raw: unknown): string => {
  const name = String(raw ?? '')
    .trim()
    .replace(/^(https?:\/\/)?t\.me\//, '')
    .replace(/^@/, '')
  if (!/^[A-Za-z]\w{3,31}$/.test(name)) throw new Error('bot: give it as @name')
  // It hands out the tokens of every bot and deletes them by a button.
  if (name.toLowerCase() === 'botfather')
    throw new Error('BotFather is not walked: use tg_create_bot')
  return `@${name}`
}

async function run(
  name: string,
  args: Record<string, any>,
  caller: Caller,
  deps: GateDeps
): Promise<unknown> {
  const telegram = deps.telegram ?? withTelegram
  if (name === 'groups')
    return { all: GROUPS.MCP_BASE, groups: groupList(caller.role) }
  if (name === 'bot_walk') {
    const bot = botName(args.bot)
    const steps = stepsOf(args.steps)
    return telegram(deps.db, caller.subject, (c, Api) =>
      walkBot(walkClient(c, Api), bot, steps)
    )
  }
  if (name === 'bot_read') {
    const bot = botName(args.bot)
    return telegram(deps.db, caller.subject, async (c, Api) => {
      const w = walkClient(c, Api)
      if (!(await w.isBot(bot))) throw new Error(`${bot} is not a bot`)
      return { bot, messages: await w.read(bot) }
    })
  }
  if (name === 'tg_api')
    return telegram(deps.db, caller.subject, (c, Api) =>
      callRead(c, Api, String(args.method ?? ''), args.args ?? {})
    )
  if (deps.files)
    switch (name) {
      case 'file_link':
        return oneTimeLink(deps.files, caller.subject)
      case 'file_from_url':
        return putFromUrl(
          deps.files,
          caller.subject,
          String(args.url ?? ''),
          args.name ? String(args.name) : undefined
        )
      case 'file_put':
        return putPart(deps.files, caller.subject, {
          upload: args.upload ? String(args.upload) : undefined,
          name: args.name ? String(args.name) : undefined,
          n: Number(args.n),
          data: String(args.data ?? ''),
          last: args.last === true,
        })
      case 'files_list':
        return { files: await listFiles(deps.files, caller.subject) }
    }
  if (name === 'invite_status') return inviteView(deps.db, caller.subject)
  if (name === 'promo_status' && deps.promo)
    return promoStatus(deps.promo, caller.subject)
  if (!isAdminRole(caller.role)) throw new Error('admins only')
  if (name === 'crew_ask') {
    const door = deps.crew ?? crewDoor
    const text = String(args.text ?? '').trim()
    if (!text) return door({ do: 'status' })
    const agent = crewName(args.agent)
    if (!agent) throw new Error('agent: hermes or dsh')
    const got = await door({ do: 'ask', agent, text })
    if (!got.ok) throw new Error(got.error || 'no answer')
    return { agent, text: got.text }
  }
  return mapFor(
    deps.db,
    Number(args.days) || undefined,
    args.admins === true,
    Date.now(),
    args.door
  )
}

async function callerOf(
  req: IncomingMessage,
  deps: GateDeps
): Promise<Caller | null> {
  const key = String(req.headers['x-agent-key'] ?? '')
  if (key) {
    try {
      const { rows } = await deps.db.query(
        'SELECT telegram_id, role FROM agent_keys WHERE key_hash = $1 AND revoked = FALSE LIMIT 1',
        [keyHash(key)]
      )
      const telegramId = rows[0]?.telegram_id
      if (!telegramId) return null
      return {
        subject: String(telegramId),
        role: roleOrBuilder(rows[0]?.role),
      }
    } catch {
      return null
    }
  }
  const subject = deps.who(req)
  if (!subject) return null
  const role = deps.roleOf ? await deps.roleOf(subject) : 'builder'
  return { subject, role: roleOrBuilder(role) }
}

/** Hop-by-hop headers, and those that stop being true once the body is read. */
const DROP = new Set([
  'connection',
  'content-encoding',
  'content-length',
  'host',
  'keep-alive',
  'transfer-encoding',
  'accept-encoding',
  'expect',
  'upgrade',
])

export async function handleMcp(
  req: IncomingMessage,
  res: ServerResponse,
  deps: GateDeps
): Promise<void> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY) {
      res.writeHead(413)
      res.end()
      return
    }
    chunks.push(chunk as Buffer)
  }
  const body = Buffer.concat(chunks)
  // /mcp is the whole list; /mcp/<group> is a narrower view of the same door.
  // Judged by the parsed path, "." and ".." resolved; the raw one goes nowhere.
  const raw = req.url ?? ''
  const url = raw.startsWith('/') ? new URL('http://x' + raw) : null
  const group = TOOL_GROUPS.find(g => url?.pathname === `/mcp/${g.id}`)
  const asked = group?.id ?? null
  const answerJson = (status: number, value: object) => {
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    res.end(JSON.stringify(value))
  }
  let rpc: any = null
  try {
    rpc = JSON.parse(body.toString('utf8'))
  } catch {
    // Not ours to judge: the render server answers it in its own words.
  }
  const caller = await callerOf(req, deps)
  if (!url || (!group && url.pathname !== '/mcp'))
    return answerJson(404, {
      error: 'unknown_group',
      all: GROUPS.MCP_BASE,
      groups: groupList(caller?.role ?? 'builder'),
    })

  if (asked !== null && req.method === 'POST') {
    // A group lets through only what it has read itself: no batch, no unread body.
    if (typeof rpc?.method !== 'string')
      return answerJson(400, {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32600, message: 'Invalid JSON-RPC request' },
      })
    if (caller && !groupAllowed(caller.role, asked))
      return answerJson(403, { error: 'role_forbidden', group: asked })
    const name = String(rpc.params?.name)
    const home = homeOf(name)
    if (rpc.method === 'tools/call' && !answersHere(asked, home))
      return answerJson(200, {
        jsonrpc: '2.0',
        id: rpc.id ?? null,
        error: {
          code: -32602,
          message: `The tool «${name.slice(0, 80)}» is not in the group «${asked}». Call it at ${GROUPS.MCP_BASE}${home ? `/${home}` : ''}.`,
          data: { code: 'wrong_group' },
        },
      })
  }

  const gateName = rpc?.method === 'tools/call' ? String(rpc.params?.name) : ''
  if (rpc?.method === 'tools/call' && GATE_TOOLS.includes(gateName) && caller) {
    if (gateName === 'groups' || groupAllowed(caller.role, homeOf(gateName))) {
      const say = (part: object) => {
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        })
        res.end(JSON.stringify({ jsonrpc: '2.0', id: rpc.id ?? null, ...part }))
      }
      try {
        const value = await run(
          gateName,
          rpc.params.arguments ?? {},
          caller,
          deps
        )
        say({
          result: {
            content: [{ type: 'text', text: JSON.stringify(value, null, 1) }],
            structuredContent: value,
          },
        })
      } catch (e) {
        const text = String(
          (e as any)?.errorMessage || (e as Error)?.message || e
        ).slice(0, 400)
        say({ result: { isError: true, content: [{ type: 'text', text }] } })
      }
      return
    }
    return answerJson(403, {
      error: 'role_forbidden',
      group: homeOf(gateName),
      tool: gateName,
    })
  }

  if (
    rpc?.method === 'tools/call' &&
    asked === null &&
    caller &&
    rpc.params?.name !== 'groups'
  ) {
    const home = homeOf(String(rpc.params?.name))
    if (home !== '' && !groupAllowed(caller.role, home))
      return answerJson(403, {
        error: 'role_forbidden',
        group: home,
        tool: String(rpc.params?.name),
      })
  }

  const headers = new Headers()
  for (const [k, v] of Object.entries(req.headers))
    if (v !== undefined && !DROP.has(k))
      headers.set(k, Array.isArray(v) ? v.join(', ') : v)
  // The render server knows one address only, and only that one is asked for.
  const answer = await fetch(`${deps.upstream}/mcp${url.search}`, {
    method: req.method,
    headers,
    ...(req.method === 'GET' || req.method === 'HEAD' ? {} : { body }),
  })
  let out = Buffer.from(await answer.arrayBuffer())
  if (rpc?.method === 'tools/list' && answer.ok) {
    try {
      const listed = JSON.parse(out.toString('utf8'))
      const upstreamTools: any[] = Array.isArray(listed.result?.tools)
        ? listed.result.tools.filter((t: any) => typeof t?.name === 'string')
        : []
      const visible = (name: string) => {
        if (asked !== null) return answersHere(asked, homeOf(name))
        if (!caller) return true
        return name === 'groups' || groupAllowed(caller.role, homeOf(name))
      }
      let tools = upstreamTools.filter((t: any) => visible(t.name))
      const gateObjects = TOOLS.filter(t => visible(t.name))
      const appended = gateObjects.filter(
        t => !tools.some(u => u.name === t.name)
      )
      tools = [...tools, ...appended]
      listed.result.tools = tools
      out = Buffer.from(JSON.stringify(listed))
    } catch {
      // A list that cannot be narrowed is not handed out under a group.
      if (asked !== null) return answerJson(502, { error: 'bad_upstream_list' })
    }
  }
  if (asked !== null && answer.ok && rpc?.method === 'initialize') {
    try {
      const hello = JSON.parse(out.toString('utf8'))
      hello.result.serverInfo.name = GROUPS.SERVER_PREFIX + asked
      out = Buffer.from(JSON.stringify(hello))
    } catch {
      // A refusal or another shape goes through as it is.
    }
  }
  answer.headers.forEach((v, k) => {
    if (!DROP.has(k)) res.setHeader(k, v)
  })
  res.writeHead(answer.status)
  res.end(out)
}
