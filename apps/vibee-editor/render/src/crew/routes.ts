/**
 *   GET  /api/crew   who of Hermes and DSH answers right now
 *   POST /api/crew   {agent, text}   one line to one of them, and its answer
 *
 *        {do: "start" | "stop" | "reply", ...}   a run to the end (runs.ts)
 *   GET  /api/crew?run=<id>   where that run is
 *
 * Admins only: the two agents work on the server itself, with its files and its
 * shell. They are reached through a unix socket (deploy/t27-services/
 * crew-gate.py), so neither has a port or a key of its own.
 */
import { randomBytes } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { connect } from 'node:net'
import { CREW } from '../../../packages/vibee-atoms/src/spec/chat-studio.gen'
import {
  findRun,
  keepLesson,
  replyRun,
  shown,
  startRun,
  stopRun,
  type RunDeps,
} from './runs'

export interface CrewDeps {
  who: (req: IncomingMessage) => string | null
  isAdmin: (id: string) => Promise<boolean>
  /** Where runs are written down; without it there are no runs. */
  db?: RunDeps['db']
  door?: (line: object) => Promise<CrewAnswer>
}
export interface CrewAnswer {
  ok: boolean
  text?: string
  error?: string
  model?: string
  crew?: Record<string, { awake: boolean }>
}

const SOCKET = process.env.CREW_SOCKET || '/run/t27-crew/crew.sock'
const WAIT_MS = 920_000 // t27-plumbing: a network timeout, a little over the gate's own
const MAX_BODY = 40_000 // t27-plumbing: a transport bound on a text body

/** One line to the gate, one line back; a gate that is not there is an answer too. */
export const crewDoor = (line: object): Promise<CrewAnswer> =>
  new Promise(done => {
    let got = ''
    const socket = connect(SOCKET)
    const end = (a: CrewAnswer) => {
      socket.destroy()
      done(a)
    }
    socket.setTimeout(WAIT_MS, () => end({ ok: false, error: 'too slow' }))
    socket.on('connect', () => socket.write(`${JSON.stringify(line)}\n`))
    socket.on('data', part => {
      got += part.toString('utf8')
    })
    socket.on('error', () => end({ ok: false, error: 'no gate' }))
    socket.on('end', () => {
      try {
        end(JSON.parse(got) as CrewAnswer)
      } catch {
        end({ ok: false, error: 'no answer' })
      }
    })
  })

/** The agents behind the gate; TRI is the app's own and is not one of them. */
export const crewName = (raw: unknown): string | null =>
  CREW.slice(1).find(id => id === raw) ?? null

export async function handleCrew(
  req: IncomingMessage,
  res: ServerResponse,
  deps: CrewDeps
): Promise<boolean> {
  const json = (code: number, body: unknown) => {
    res.writeHead(code, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    res.end(JSON.stringify(body))
    return true
  }
  const who = deps.who(req)
  if (!who) return json(401, { ok: false, error: 'unauthorized' })
  if (!(await deps.isAdmin(who)))
    return json(403, { ok: false, error: 'admins_only' })
  const door = deps.door ?? crewDoor
  const runs: RunDeps | null = deps.db ? { db: deps.db, door } : null
  if (req.method === 'GET') {
    const id = new URL(req.url ?? '/', 'http://x').searchParams.get('run')
    if (!id) return json(200, await door({ do: 'status' }))
    const run = runs && (await findRun(runs.db, who, id))
    return run
      ? json(200, { ok: true, run: shown(run) })
      : json(404, { ok: false, error: 'no run' })
  }
  if (req.method !== 'POST')
    return json(405, { ok: false, error: 'GET or POST' })
  let raw = ''
  for await (const part of req) {
    raw += part
    if (raw.length > MAX_BODY) return json(413, { ok: false, error: 'long' })
  }
  let body: Record<string, unknown> = {}
  try {
    body = Object(JSON.parse(raw))
  } catch {
    // An unreadable body has neither an agent nor a text.
  }
  if (runs && body.do) {
    const words = (x: unknown) => (typeof x === 'string' ? x.trim() : '')
    if (body.do === 'start') {
      const lead = CREW.find(id => id === body.agent)
      const goal = words(body.goal)
      if (!lead || !goal)
        return json(400, { ok: false, error: 'agent and goal' })
      const run = await startRun(
        runs,
        who,
        goal,
        lead,
        words(body.model),
        words(body.first)
      )
      return run
        ? json(200, { ok: true, run: shown(run) })
        : json(409, { ok: false, error: 'running' })
    }
    const run = await findRun(runs.db, who, words(body.id))
    if (!run) return json(404, { ok: false, error: 'no run' })
    if (body.do === 'stop') await stopRun(runs, run)
    else if (body.do === 'keep') await keepLesson(runs, run)
    else if (body.do === 'reply' && words(body.text))
      await replyRun(runs, run, words(body.text))
    else return json(400, { ok: false, error: 'start, stop or reply' })
    return json(200, { ok: true, run: shown(run) })
  }
  const agent = crewName(body.agent)
  const text = typeof body.text === 'string' ? body.text.trim() : ''
  if (!agent || !text) return json(400, { ok: false, error: 'agent and text' })
  // Hanging up is a stop: the program of this very line is ended, no other.
  const run = `talk-${randomBytes(6).toString('hex')}`
  let gone = false
  res.on('close', () => {
    if (res.writableFinished) return
    gone = true
    void door({ do: 'stop', agent, run })
  })
  const said = await door({ do: 'ask', agent, text, run, owner: who })
  return gone || json(200, said)
}
