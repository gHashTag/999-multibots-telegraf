// The door for agents. A conductor sees tools that hand out work and none that does it; a worker sees the opposite.
// The owner's yes is in neither list: it is given in the browser or in the terminal.
import { createInterface } from 'node:readline'
import { LAW } from './spec.mjs'
import { Refused, mask, terminal } from './store.mjs'

const VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05']
const S = { type: 'string' },
  N = { type: 'integer' },
  L = { type: 'array', items: S }
const shape = (properties, required = []) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
})

export const brief = t => ({
  id: t.id,
  goal: t.goal,
  title: t.title,
  state: t.state,
  agent: t.agent,
  worker: t.worker,
  paths: t.paths,
  after: t.after,
  checks: t.checks,
  attempt: t.attempt,
  gate: t.gate || undefined,
  note: t.note ? t.note.slice(0, 600) : undefined,
  evidence: t.evidence ?? undefined,
  trace: t.trace,
  issue: t.issue ?? undefined,
})

/** One line for a conductor: the whole board is read often, a task in full only when it is needed. */
const line = t => ({
  id: t.id,
  title: t.title,
  state: t.state,
  agent: t.worker ?? t.agent,
  attempt: t.attempt,
  ...(t.state === 'waiting' ? { note: t.note.slice(0, 300) } : {}),
  ...(t.state === 'review'
    ? { files: t.evidence?.files, proof: t.evidence?.proof }
    : {}),
})

export function createMcp({ config, store, git }, role = 'conductor') {
  const item = {
    title: S,
    brief: {
      ...S,
      description: 'Everything the agent needs: he does not ask back',
    },
    kind: { ...S, enum: LAW.TASK_KINDS },
    agent: { ...S, enum: ['any', ...Object.keys(config.agents)] },
    paths: {
      ...L,
      description:
        'Files or folders it may change; tasks with common paths never run together',
    },
    checks: {
      type: 'array',
      items: { ...S, enum: Object.keys(config.checks) },
    },
    after: { type: 'array', items: N },
    gate: { ...S, enum: ['', ...LAW.GATED] },
    priority: { ...S, enum: LAW.PRIORITIES },
    must: {
      type: 'array',
      items: S,
      description:
        'Texts that have to stand in the changed files, such as the name of a test. The desk looks for them itself',
    },
  }
  const conductor = {
    desk_board: [
      'Goals, tasks with their states and evidence, agents and checks. Look here before handing out work.',
      shape({ goal: N }),
      a => ({
        law: {
          tasks_at_once: LAW.TASKS_AT_ONCE,
          retries: LAW.RETRY_MAX,
          gated: LAW.GATED,
        },
        agents: Object.keys(config.agents),
        checks: config.checks,
        stopped: store.halted() ?? undefined,
        waiting_rate_limit: Object.keys(config.agents).filter(store.resting),
        goals: store.goals().filter(g => !a.goal || g.id === a.goal),
        tasks: store
          .tasks()
          .filter(t => (a.goal ? t.goal === a.goal : !terminal(t.state)))
          .map(line),
      }),
    ],
    desk_wait: [
      `Sleep until a task needs you or all of them are finished, at most ${LAW.WAIT_MAX_S} seconds. Cheaper than asking desk_board again and again.`,
      shape({ goal: N, seconds: N }),
      async a => {
        const end =
          Date.now() +
          1000 * Math.min(a.seconds ?? LAW.WAIT_MAX_S, LAW.WAIT_MAX_S)
        for (;;) {
          const all = store.tasks().filter(t => !a.goal || t.goal === a.goal),
            need = all.filter(t => ['review', 'waiting'].includes(t.state)),
            busy = all.filter(t => !terminal(t.state)).length - need.length
          if (need.length || !busy || store.halted() || Date.now() >= end)
            return {
              need: need.map(line),
              busy,
              stopped: store.halted() ?? undefined,
            }
          await new Promise(r => setTimeout(r, 500))
        }
      },
    ],
    desk_diff: [
      'What a task changes, before you accept it.',
      shape({ id: N }, ['id']),
      async a => {
        const t = store.task(a.id)
        if (!t.head) throw new Refused(`task ${a.id} has no commit`)
        const d = mask(await git.diff(t.head))
        return {
          diff: d.slice(0, LAW.DIFF_MAX),
          cut: d.length > LAW.DIFF_MAX ? d.length : undefined,
        }
      },
    ],
    desk_accept: [
      'Accept a task in review. "proof" comes from its evidence, "why" says what you have looked at. The checks run once more, then it is merged.',
      shape({ id: N, proof: S, why: S }, ['id', 'proof', 'why']),
      a => line(store.accept(a.id, a.proof, a.why, 'conductor')),
    ],
    desk_reject: [
      'Send a task in review back. The agent reads "why": say what is wrong and what you want to see.',
      shape({ id: N, why: S }, ['id', 'why']),
      a => line(store.reject(a.id, a.why, 'conductor')),
    ],
    desk_recheck: [
      'Run the checks of finished work again. When they are red, its acceptance is taken back.',
      shape({ id: N }, ['id']),
      a => line(store.askAgain(a.id, 'conductor')),
    ],
    desk_halt: [
      'Stop the whole crew at once. Only the owner starts it again.',
      shape({ why: S }, ['why']),
      a => store.halt(a.why, 'conductor'),
    ],
    desk_goal: [
      'Put a goal on the desk, inside its GitHub milestone (https://github.com/OWNER/REPO/milestone/N). Split it with desk_plan.',
      shape({ text: S, milestone: S }, ['text', 'milestone']),
      a => store.putGoal(a.text, a.milestone, { by: 'conductor' }),
    ],
    desk_plan: [
      'Give the tasks of a goal, all or none. "after" holds numbers of earlier tasks of this list, from 1. Agents start by themselves.',
      shape(
        {
          goal: N,
          tasks: { type: 'array', items: shape(item, ['title', 'brief']) },
        },
        ['goal', 'tasks']
      ),
      a => ({ tasks: store.addPlan(a.goal, a.tasks) }),
    ],
    desk_task: [
      'One task in full, with the output of its checks and its history.',
      shape({ id: N }, ['id']),
      a => ({
        ...brief(store.task(a.id)),
        brief: store.task(a.id).brief,
        note: store.task(a.id).note,
        history: store
          .events(0, 5000)
          .filter(e => e.task === a.id)
          .map(e => `${e.kind}: ${e.text}`),
      }),
    ],
    desk_stop: [
      'Stop a task. Its agent is ended, its commits stay.',
      shape({ id: N }, ['id']),
      a => brief(store.stop(a.id, 'conductor')),
    ],
    desk_lessons: [
      'What went wrong and how often. Only the owner makes a rule of it.',
      shape({}),
      () => store.lessons(),
    ],
  }
  const worker = {
    work_claim: [
      'Take the next free task. You get a folder of your own: write only there and only under your paths.',
      shape({ worker: S, agent: S }, ['worker']),
      async a => {
        const t = store.claim({ worker: a.worker, agent: a.agent ?? 'any' })
        if (!t) return { task: null, why: 'nothing free now' }
        try {
          const at = store.place(t.id, t.lease, await git.place(t))
          return {
            task: { ...brief(at), brief: at.brief, answer: at.answer },
            lease: t.lease,
            folder: at.tree,
            seconds: LAW.LEASE_S,
            rules: store.rules().map(r => r.text),
          }
        } catch (e) {
          store.fail(t.id, t.lease, e.message)
          throw e
        }
      },
    ],
    work_beat: [
      `Say that you are alive, at least every ${LAW.LEASE_S} seconds.`,
      shape({ id: N, lease: S }, ['id', 'lease']),
      a => ({ ok: store.beat(a.id, a.lease) }),
    ],
    work_submit: [
      'Hand the work in. The desk commits it, merges it aside and runs the checks.',
      shape({ id: N, lease: S, note: S }, ['id', 'lease', 'note']),
      a => brief(store.submit(a.id, a.lease, a.note)),
    ],
    work_ask: [
      'Stop and ask the owner: a gated action or a missing decision.',
      shape({ id: N, lease: S, question: S }, ['id', 'lease', 'question']),
      a => brief(store.ask(a.id, a.lease, a.question)),
    ],
  }
  const tools = role === 'worker' ? worker : conductor

  function check(schema, a, at = 'arguments') {
    if (schema.type === 'object') {
      if (!a || typeof a !== 'object' || Array.isArray(a))
        throw new Refused(`${at}: an object`)
      for (const k of schema.required)
        if (a[k] === undefined) throw new Refused(`${at}.${k} is missing`)
      for (const k of Object.keys(a)) {
        if (!Object.hasOwn(schema.properties, k))
          throw new Refused(`${at}.${k}: no such field`)
        check(schema.properties[k], a[k], `${at}.${k}`)
      }
    } else if (schema.type === 'array') {
      if (!Array.isArray(a)) throw new Refused(`${at}: a list`)
      a.forEach((x, i) => check(schema.items, x, `${at}[${i}]`))
    } else if (
      schema.type === 'integer' ? !Number.isInteger(a) : typeof a !== 'string'
    )
      throw new Refused(`${at}: ${schema.type}`)
  }

  async function answer(q) {
    const id = q?.id,
      ok = result => ({ jsonrpc: '2.0', id, result }),
      bad = (code, message) => ({
        jsonrpc: '2.0',
        id: id ?? null,
        error: { code, message },
      })
    if (!q || q.jsonrpc !== '2.0' || typeof q.method !== 'string')
      return bad(-32600, 'not a JSON-RPC request')
    if (id === undefined) return null
    if (q.method === 'initialize')
      return ok({
        protocolVersion: VERSIONS.includes(q.params?.protocolVersion)
          ? q.params.protocolVersion
          : VERSIONS[0],
        capabilities: { tools: {} },
        serverInfo: { name: `t27-crew-${role}`, version: '0.1.0' },
        instructions:
          role === 'worker'
            ? 'Claim a task, work in its folder, submit. The desk checks the result.'
            : 'You only hand out tasks and accept them. Read desk_board, put a goal, give a plan, desk_wait, read desk_diff and the evidence, then desk_accept or desk_reject. Agents do the work; the owner approves gated tasks himself.',
      })
    if (q.method === 'ping') return ok({})
    if (q.method === 'tools/list')
      return ok({
        tools: Object.entries(tools).map(
          ([name, [description, inputSchema]]) => ({
            name,
            description,
            inputSchema,
          })
        ),
      })
    if (q.method !== 'tools/call') return bad(-32601, `no method ${q.method}`)
    const tool = Object.hasOwn(tools, q.params?.name) && tools[q.params.name]
    if (!tool) return bad(-32602, `no tool ${q.params?.name}`)
    try {
      const a = q.params.arguments ?? {}
      check(tool[1], a)
      return ok({
        content: [
          { type: 'text', text: JSON.stringify(await tool[2](a), null, 1) },
        ],
      })
    } catch (e) {
      return ok({ content: [{ type: 'text', text: e.message }], isError: true })
    }
  }

  return {
    answer,
    async stdio(input = process.stdin, output = process.stdout) {
      for await (const line of createInterface({ input })) {
        if (!line.trim()) continue
        let q
        try {
          q = JSON.parse(line)
        } catch {
          output.write(
            `${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'not JSON' } })}\n`
          )
          continue
        }
        const r = await answer(q)
        if (r) output.write(`${JSON.stringify(r)}\n`)
      }
    },
  }
}
