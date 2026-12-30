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
import * as GROUPS from '../../../packages/vibee-atoms/src/spec/tool-groups.gen'
import {
  answersHere,
  groupShown,
} from '../../../packages/vibee-atoms/src/spec/tool-groups.logic'
import { DOOR_IDS } from '../../../packages/vibee-atoms/src/welcome-doors'
import { keyHash } from '../agent/agent-keys'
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
import { handleRoomTool, ROOM_TOOLS } from '../rooms/room-tools'
import * as ROOM_TOOLS_SPEC from '../../../packages/vibee-atoms/src/room-tools'

export interface GateDeps {
  db: Db
  upstream: string
  who: (req: IncomingMessage) => string | null
  isAdmin: (id: string) => Promise<boolean>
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
    name: ROOM_TOOLS_SPEC.TOOL_READ,
    description:
      'Read the project of ONE team chat: its files, entry, rev, history. Members of that room only; another room answers no_room. Every call is written to OPEN TRACE with agent_name.',
    inputSchema: {
      type: 'object',
      properties: {
        room: {
          type: 'string',
          description: 'The room id, as in /chat?room=<id>',
        },
        agent_name: {
          type: 'string',
          enum: [...ROOM_TOOLS_SPEC.AGENTS],
          description: 'The agent that makes this call',
        },
      },
      required: ['room', 'agent_name'],
    },
  },
  {
    name: ROOM_TOOLS_SPEC.TOOL_WRITE,
    description:
      'Save files into the project of ONE team chat. Same guard as the HTTP route: relative safe paths only, endings html/css/js/svg/txt/json, entry index.html, size and file count limits. A call that REMOVES an existing file is destructive: the room owner must set confirm true. No deploy, migration, secret or shell. Every call is written to OPEN TRACE with agent_name.',
    inputSchema: {
      type: 'object',
      properties: {
        room: {
          type: 'string',
          description: 'The room id, as in /chat?room=<id>',
        },
        agent_name: {
          type: 'string',
          enum: [...ROOM_TOOLS_SPEC.AGENTS],
          description: 'The agent that makes this call',
        },
        files: {
          type: 'object',
          description: 'The complete set of files of the project: path -> text',
        },
        entry: {
          type: 'string',
          description: 'The .html file the preview opens',
        },
        confirm: {
          type: 'boolean',
          description:
            'Owner only: true allows a call that removes an existing file',
        },
      },
      required: ['room', 'agent_name', 'files'],
    },
  },
  {
    name: ROOM_TOOLS_SPEC.TOOL_CHECKS,
    description:
      'Run static checks on the saved project of ONE team chat: entry is an .html file, paths are safe, limits hold, no external script or stylesheet. No shell and no network. Members of that room only. Every call is written to OPEN TRACE with agent_name.',
    inputSchema: {
      type: 'object',
      properties: {
        room: {
          type: 'string',
          description: 'The room id, as in /chat?room=<id>',
        },
        agent_name: {
          type: 'string',
          enum: [...ROOM_TOOLS_SPEC.AGENTS],
          description: 'The agent that makes this call',
        },
      },
      required: ['room', 'agent_name'],
    },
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
const homeOf = (tool: string): string =>
  TOOL_GROUPS.find(g => g.tools.includes(tool))?.id ?? ''

const groupList = (isAdmin: boolean) =>
  TOOL_GROUPS.filter(g => groupShown(g.admin, isAdmin)).map(g => ({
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
  who: string,
  deps: GateDeps
): Promise<unknown> {
  if (ROOM_TOOLS.includes(name))
    return handleRoomTool(name, args, who, { db: deps.db })
  const telegram = deps.telegram ?? withTelegram
  if (name === 'groups')
    return { all: GROUPS.MCP_BASE, groups: groupList(await deps.isAdmin(who)) }
  if (name === 'bot_walk') {
    const bot = botName(args.bot)
    const steps = stepsOf(args.steps)
    return telegram(deps.db, who, (c, Api) =>
      walkBot(walkClient(c, Api), bot, steps)
    )
  }
  if (name === 'bot_read') {
    const bot = botName(args.bot)
    return telegram(deps.db, who, async (c, Api) => {
      const w = walkClient(c, Api)
      if (!(await w.isBot(bot))) throw new Error(`${bot} is not a bot`)
      return { bot, messages: await w.read(bot) }
    })
  }
  if (name === 'tg_api')
    return telegram(deps.db, who, (c, Api) =>
      callRead(c, Api, String(args.method ?? ''), args.args ?? {})
    )
  if (deps.files)
    switch (name) {
      case 'file_link':
        return oneTimeLink(deps.files, who)
      case 'file_from_url':
        return putFromUrl(
          deps.files,
          who,
          String(args.url ?? ''),
          args.name ? String(args.name) : undefined
        )
      case 'file_put':
        return putPart(deps.files, who, {
          upload: args.upload ? String(args.upload) : undefined,
          name: args.name ? String(args.name) : undefined,
          n: Number(args.n),
          data: String(args.data ?? ''),
          last: args.last === true,
        })
      case 'files_list':
        return { files: await listFiles(deps.files, who) }
    }
  if (name === 'invite_status') return inviteView(deps.db, who)
  if (name === 'promo_status' && deps.promo) return promoStatus(deps.promo, who)
  if (!(await deps.isAdmin(who))) throw new Error('admins only')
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
): Promise<string | null> {
  const key = String(req.headers['x-agent-key'] ?? '')
  if (!key) return deps.who(req)
  try {
    const { rows } = await deps.db.query(
      'SELECT telegram_id FROM agent_keys WHERE key_hash = $1 AND revoked = FALSE LIMIT 1',
      [keyHash(key)]
    )
    return rows[0]?.telegram_id ? String(rows[0].telegram_id) : null
  } catch {
    return null
  }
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
  if (!url || (!group && url.pathname !== '/mcp'))
    return answerJson(404, {
      error: 'unknown_group',
      all: GROUPS.MCP_BASE,
      groups: groupList(false),
    })
  let rpc: any = null
  try {
    rpc = JSON.parse(body.toString('utf8'))
  } catch {
    // Not ours to judge: the render server answers it in its own words.
  }

  if (asked !== null && req.method === 'POST') {
    // A group lets through only what it has read itself: no batch, no unread body.
    if (typeof rpc?.method !== 'string')
      return answerJson(400, {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32600, message: 'Invalid JSON-RPC request' },
      })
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

  if (rpc?.method === 'tools/call' && GATE_TOOLS.includes(rpc.params?.name)) {
    const who = await callerOf(req, deps)
    if (who) {
      const say = (part: object) => {
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        })
        res.end(JSON.stringify({ jsonrpc: '2.0', id: rpc.id ?? null, ...part }))
      }
      try {
        const value = await run(
          rpc.params.name,
          rpc.params.arguments ?? {},
          who,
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
      // A scoped or game credential sees a short list; ours are not on it.
      const names: string[] = listed.result.tools.map((t: any) => t.name)
      if (names.includes('tg_dialogs')) {
        listed.result.tools.push(...TOOLS.filter(t => !names.includes(t.name)))
        out = Buffer.from(JSON.stringify(listed))
      }
    } catch {
      // An answer of another shape goes through as it is.
    }
  }
  if (asked !== null && answer.ok && rpc?.method === 'tools/list') {
    try {
      const listed = JSON.parse(out.toString('utf8'))
      listed.result.tools = listed.result.tools.filter((t: any) =>
        answersHere(asked, homeOf(t.name))
      )
      out = Buffer.from(JSON.stringify(listed))
    } catch {
      // A list that cannot be narrowed is not handed out under a group.
      return answerJson(502, { error: 'bad_upstream_list' })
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
