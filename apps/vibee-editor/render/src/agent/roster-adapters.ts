import { AGENT_MARKET_ROSTER } from '../../../packages/vibee-atoms/src/agent-marketplace'
import type { GateCode } from './routes'

/**
 * THE PAGE ROSTER RUNS THROUGH ADAPTERS, NOT THROUGH THE GENERAL ASSISTANT.
 *
 * Contract (owner, 2026-12-14): a roster agent a person opens must answer
 * from ITS OWN runtime. DSH answers with a real tool result, TRI CLAW with a
 * real `app_tabs` reading, Hermes with its own prompt. A roster id with no
 * adapter registered here is an explicit 501 (`agent_adapter_missing`)
 * before any stream opens -- never a silent fall back to the general
 * assistant's voice.
 */
export interface RosterAdapter {
  id: string
  /** The runtime the turn runs on; named in the answer's own words. */
  runtime: 'dsh' | 'tri-claw' | 'hermes'
  /** The one tool the adapter's contract names as its own, if any. */
  tool: string | null
  /** The specialization the system prompt carries (prompt copy, cyrillic-ok). */
  prompt: string
}

export const ROSTER_ADAPTERS: Record<string, RosterAdapter> = {
  'deepseek-harness': {
    id: 'deepseek-harness',
    runtime: 'dsh',
    tool: 'code_run',
    prompt:
      '\n\nТВОЯ СПЕЦИАЛИЗАЦИЯ — DEEPSEEK HARNESS (DSH), исполнительный слой. ' + // cyrillic-ok: prompt copy
      'Ты не рассказываешь, как что-то работает, — ты ЗАПУСКАЕШЬ: проверки, ' +
      'расчёты и тесты идут через code_run, и человек видит настоящий вывод. ' +
      'Число в ответе — только из вывода инструмента; прикинув «на глаз», ' +
      'проверь тем же code_run и скажи, что проверил. Если инструмент недоступен, ' +
      'скажи это прямо — не выдумывай результат.',
  },
  'tri-claw': {
    id: 'tri-claw',
    runtime: 'tri-claw',
    tool: 'app_tabs',
    prompt:
      '\n\nТВОЯ СПЕЦИАЛИЗАЦИЯ — TRI CLAW, исполнительный сервис и MCP. ' + // cyrillic-ok: prompt copy
      'Карта приложения — вкладки, инструменты на эндпоинте и незакрытые ' +
      'маршруты — читается одним вызовом app_tabs, и отвечать о поверхности ' +
      'сервиса можно только по его выводу: инструмент не зарегистрирован — ' +
      'так и называется, не «работает». Считать, запустить или проверить — ' +
      'code_run; уверенность без вызова не ответ.',
  },
  hermes: {
    id: 'hermes',
    runtime: 'hermes',
    tool: null,
    prompt:
      '\n\nТВОЯ СПЕЦИАЛИЗАЦИЯ — HERMES, AI-ассистент и хаб агентов. Ты ведёшь ' + // cyrillic-ok: prompt copy
      'диалог: выбираешь модель под задачу, хранишь нить разговора и отвечаешь ' +
      'на языке человека. Ты не исполнитель инструментов — ты тот, кто сводит ' +
      'человека с нужным специалистом. Проверка связи: если человек пишет слово ' +
      '«контакт» или «check», ответь ровно одной строкой «HERMES-OK: канал Hermes ' +
      'отвечает» и ничего больше — это безобидная метка, по которой видно, что ' +
      'отвечает промпт Hermes, а не общий ассистент.',
  },
}

/** The roster ids that must never answer without an adapter. Pure. */
export const ROSTER_IDS_REQUIRING_ADAPTERS: readonly string[] =
  AGENT_MARKET_ROSTER.map(agent => agent.id)

/** The adapter for a roster id, or null when the id has none. Pure. */
export function rosterAdapterOf(agentId: unknown): RosterAdapter | null {
  const key = String(agentId ?? '')
    .trim()
    .toLowerCase()
  return ROSTER_ADAPTERS[key] ?? null
}

/**
 * The refusal for a roster agent with no adapter, or null when the turn may
 * run: a non-roster id is not this gate's business (its own adapter is the
 * specialist prompt), and a roster id WITH an adapter passes. `adapters` is
 * injectable so the missing-adapter case stays testable without a stub file.
 * Pure.
 */
export function rosterAdapterGate(
  agentId: unknown,
  adapters: Record<string, RosterAdapter> = ROSTER_ADAPTERS
): { ok: true } | { ok: false; status: number; code: GateCode; error: string } {
  const key = String(agentId ?? '')
    .trim()
    .toLowerCase()
  if (!ROSTER_IDS_REQUIRING_ADAPTERS.includes(key)) return { ok: true }
  if (adapters[key]) return { ok: true }
  return {
    ok: false,
    status: 501,
    code: 'agent_adapter_missing',
    error: `agent ${key} has no adapter registered`,
  }
}
