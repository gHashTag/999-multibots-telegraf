#!/usr/bin/env node
/**
 * HOW MUCH WENT OUT WITHOUT THE OWNER -- FROM A TERMINAL.
 *
 * The same figure the app shows under the AUTO switch, counted on the server
 * from journal rows that already exist (render outcomes-tool.ts). Here for the
 * night shift: after a cycle it answers "did anything actually leave?" without
 * opening a phone.
 *
 * Read-only, and the key never leaves a variable.
 */
const { execFileSync } = require('child_process')

const BASE =
  process.env.RENDER_BASE_URL ||
  (() => {
    throw new Error(
      'RENDER_BASE_URL is required but not set (outcomes-state.cjs). ' +
        'It derives from PUBLIC_BASE_URL, e.g. https://app.t27.ai/api'
    )
  })()

function agentKey() {
  const fromEnv = (
    process.env.RENDER_AGENT_KEY ||
    process.env.AGENT_KEY ||
    ''
  ).trim()
  if (fromEnv) return fromEnv.split(',')[0].split(':')[0].trim()
  try {
    const kv = execFileSync(
      'railway',
      ['variables', '--service', 'vibee-render', '--kv'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    )
    const line = kv.split('\n').find(l => l.startsWith('AGENT_KEYS='))
    return line
      ? line.slice('AGENT_KEYS='.length).split(',')[0].split(':')[0].trim()
      : ''
  } catch {
    return ''
  }
}

async function main() {
  const days = Number(process.argv[2]) || 7
  const key = agentKey()
  if (!key) {
    console.error(
      'ключа нет: запусти из основной копии (там привязан railway) ' + // cyrillic-ok: operator-facing
        'или задай RENDER_AGENT_KEY.' // cyrillic-ok: operator-facing
    )
    process.exitCode = 2
    return
  }
  let out
  try {
    const r = await fetch(`${BASE}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Agent-Key': key },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'crm_outcomes', arguments: { days } },
      }),
      signal: AbortSignal.timeout(30_000),
    })
    const body = await r.json()
    const text = body?.result?.content?.[0]?.text
    out = text ? JSON.parse(text) : body?.result?.structuredContent
  } catch (e) {
    console.error(`рендер не ответил: ${String(e).slice(0, 120)}`) // cyrillic-ok: operator-facing
    process.exitCode = 2
    return
  }
  if (!out || typeof out.auto_sent !== 'number') {
    console.error('ответ без чисел — скорее всего отказ доступа.') // cyrillic-ok: operator-facing
    process.exitCode = 2
    return
  }
  if (out.note) {
    console.log(`За ${out.days} дн.: ${out.note}.`) // cyrillic-ok: operator-facing
  } else {
    const share =
      out.without_you_percent === null ? '—' : `${out.without_you_percent}%`
    console.log(
      `За ${out.days} дн.: ответов в чатах ${out.dm_answered}, карточек само ${out.auto_sent}, ` + // cyrillic-ok: operator-facing
        `отправил сам ${out.pressed_sent}, отменено ${out.cancelled} — без тебя ${share}.` // cyrillic-ok: operator-facing
    )
  }
  if (out.before) {
    const was =
      out.before.without_you_percent === null
        ? '—'
        : `${out.before.without_you_percent}%`
    console.log(
      `   неделей раньше: всего ${out.before.left} (ответов ${out.before.dm_answered}), без тебя ${was}.` // cyrillic-ok: operator-facing
    )
  }
  console.log(
    `   обходы: карточек ${out.cards_drawn}, тихо ${out.quiet}, упало ${out.failed}.` // cyrillic-ok: operator-facing
  )
  /*
   * WITH WHOM, not just how often. A share of 95% says the assistant is
   * carrying the work; the five percent names the conversations where its
   * words were not good enough, and that list is the only place the next
   * improvement can come from.
   */
  if (Array.isArray(out.stepped_in) && out.stepped_in.length) {
    const who = out.stepped_in.map(s => `${s.lead} (${s.times})`).join(', ')
    console.log(`   вмешивался: ${who}.`) // cyrillic-ok: operator-facing
  }
  if (out.stepped_in_unreadable) {
    // Silence here would read as "nobody needed you", which is the pleasant
    // half of an ambiguity the reader cannot see.
    console.log(
      '   с кем вмешивался — прочитать не смог: колонки ещё нет в базе.' // cyrillic-ok: operator-facing
    )
  }
  if (out.stepped_in_unknown) {
    console.log(
      `   ещё ${out.stepped_in_unknown} нажатий без клиента — записаны до 24.09.` // cyrillic-ok: operator-facing
    )
  }
}

void main()
