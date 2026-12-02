import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

/*
 * THE TOOLLESS FALLBACK MUST ANSWER WITH A KEYED PROVIDER FIRST.
 *
 * On 2026-11-28 the Telegram chat answered the last-resort apology
 * (the fallbackFailedText generic branch) because BOTH chat legs failed at
 * once. The toolless leg had a structural bug: chatWithAI intercepted every
 * call with Replicate (meta-llama-3-8b-instruct) whenever REPLICATE_API_TOKEN
 * existed, BEFORE ever trying DeepSeek, OpenAI or OpenRouter -- and it called
 * only the FIRST keyed provider with no failover, so one dead key silenced
 * the whole leg while three paid providers stood unused.
 *
 * The contract under test:
 *   1. A keyed provider answers before Replicate is ever dialed.
 *   2. A call-level failure (401) moves to the NEXT provider, not to
 *      Replicate.
 *   3. An explicit model is sent to the provider that owns it
 *      (deepseek-chat must not be sent to OpenAI, gpt-4.1-mini must not be
 *      sent to DeepSeek -- the paid chat wizard passes models through).
 *   4. Replicate stays reachable as the LAST tier: the 2026-09-08 degrade in
 *      src/core/openai/requests.ts relies on chatWithAI reaching Replicate
 *      when every keyed provider is dead at once.
 *   5. The GLM tier (z.ai, owner decision 2026-12-02) is constructed with
 *      the measured /api/paas/v4 base URL and sends
 *      `thinking: { type: 'disabled' }` in the request body -- measured
 *      live, without that switch the flash models answer empty content.
 *
 * The OpenAI SDK is mocked at the module boundary (its bundled node-fetch
 * never reaches globalThis.fetch, and the repo's no-network test guard kills
 * real sockets), so a provider is identified by the client that was
 * constructed for it; Replicate uses the raw fetch the service really makes.
 */

vi.mock('@/utils/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}))
vi.mock('@/services/chatMemoryService', () => ({
  saveMessage: vi.fn(async () => {}),
  loadHistory: vi.fn(async () => []),
  getUserContext: vi.fn(async () => ''),
}))
vi.mock('@/services/skillManager', () => ({
  listSkills: vi.fn(async () => []),
}))

/** Provider stubs, in construction order. mockProviders[apiKey] returns the
 *  answer text, or throws the given Error. `mockAnswerFor` is reassigned per
 *  test; the factory only closes over it inside methods, which run later. */
const mockClients: Array<{
  apiKey?: string
  baseURL?: string
  models: string[]
}> = []
let mockAnswerFor: (info: {
  apiKey?: string
  baseURL?: string
  model?: string
  messages: Array<{ role: string; content: string }>
  body?: any
}) => string = () => {
  throw new Error('unscripted provider call')
}

vi.mock('openai', () => {
  class FakeCompletions {
    client: any
    constructor(client: any) {
      this.client = client
    }
    create = async (body: any) => {
      const answer = mockAnswerFor({
        apiKey: this.client.apiKey,
        baseURL: this.client.baseURL,
        model: body.model,
        messages: body.messages,
        body,
      })
      this.client.models.push(String(body.model))
      return { choices: [{ message: { content: answer } }] }
    }
  }
  class FakeOpenAI {
    apiKey?: string
    baseURL?: string
    models: string[] = []
    chat: { completions: FakeCompletions }
    constructor(
      cfg: {
        apiKey?: string
        baseURL?: string
      } = {}
    ) {
      this.apiKey = cfg.apiKey
      this.baseURL = cfg.baseURL
      this.chat = { completions: new FakeCompletions(this) }
      mockClients.push({
        apiKey: this.apiKey,
        baseURL: this.baseURL,
        models: this.models,
      })
    }
  }
  return { default: FakeOpenAI }
})

import { chatWithAI } from '@/services/aiChatService'

const REPLICATE_CREATE_URL =
  'https://api.replicate.com/v1/models/meta/meta-llama-3-8b-instruct/predictions'
const replicatePollUrl = (id: string) =>
  `https://api.replicate.com/v1/predictions/${id}`

const KEYS = [
  'DEEPSEEK_API_KEY',
  'OPENAI_API_KEY',
  'OPENROUTER_API_KEY',
  'GLM_API_KEY',
  'REPLICATE_API_TOKEN',
] as const

const savedEnv: Record<string, string | undefined> = {}
let calls: string[] = []
let bodies: Array<{ url: string; json: any }> = []
let script: Record<string, { status: number; body: unknown }> = {}

/** Replicate is dialed with the service's own raw fetch; every URL is
 *  scripted, and anything else (an early Replicate dial, any other host)
 *  answers 599 and lands in `calls` so a wrong call cannot hide. */
function stubFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: any, init?: any) => {
      const u = String(url)
      calls.push(u)
      const route = script[u]
      if (!route) {
        return new Response(JSON.stringify({ error: 'unscripted call' }), {
          status: 599,
          headers: { 'content-type': 'application/json' },
        })
      }
      try {
        bodies.push({ url: u, json: JSON.parse(String(init?.body ?? '{}')) })
      } catch {
        bodies.push({ url: u, json: null })
      }
      return new Response(JSON.stringify(route.body), {
        status: route.status,
        headers: { 'content-type': 'application/json' },
      })
    })
  )
}

beforeEach(() => {
  for (const k of KEYS) {
    savedEnv[k] = process.env[k]
    delete process.env[k]
  }
  mockClients.length = 0
  mockAnswerFor = () => {
    throw new Error('unscripted provider call')
  }
  calls = []
  bodies = []
  script = {}
  stubFetch()
})

afterEach(() => {
  for (const k of KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k]
    else process.env[k] = savedEnv[k]
  }
  vi.unstubAllGlobals()
})

const scriptReplicate = (output: string[]) => {
  script[REPLICATE_CREATE_URL] = { status: 200, body: { id: 'pred-1' } }
  script[replicatePollUrl('pred-1')] = {
    status: 200,
    body: { status: 'succeeded', output },
  }
}

describe('chatWithAI answers with a keyed provider before Replicate', () => {
  it('(1) a live DeepSeek key answers, and Replicate is never dialed', async () => {
    process.env.DEEPSEEK_API_KEY = 'ds-live'
    process.env.OPENAI_API_KEY = 'oa-live'
    process.env.OPENROUTER_API_KEY = 'or-live'
    process.env.REPLICATE_API_TOKEN = 'replicate-token'
    scriptReplicate(['SHOULD-NOT-BE-USED'])
    mockAnswerFor = info => {
      if (info.apiKey === 'ds-live') return 'from-deepseek'
      throw new Error(`wrong provider constructed: ${info.apiKey}`)
    }

    const answer = await chatWithAI([{ role: 'user', content: 'hi' }])

    expect(answer).toBe('from-deepseek')
    expect(
      mockClients.map(c => c.apiKey),
      'exactly one client: the first keyed provider'
    ).toEqual(['ds-live'])
    expect(mockClients[0].baseURL, 'the deepseek base URL is used').toBe(
      'https://api.deepseek.com/v1'
    )
    expect(calls, 'Replicate stays silent behind a live key').toEqual([])
  })

  it('(1b) a live GLM key answers on the measured z.ai contract', async () => {
    process.env.GLM_API_KEY = 'glm-live'
    process.env.REPLICATE_API_TOKEN = 'replicate-token'
    scriptReplicate(['SHOULD-NOT-BE-USED'])
    let glmBody: any
    mockAnswerFor = info => {
      glmBody = info.body
      if (info.apiKey === 'glm-live') return 'from-glm'
      throw new Error(`wrong provider constructed: ${info.apiKey}`)
    }

    const answer = await chatWithAI([{ role: 'user', content: 'hi' }])

    expect(answer).toBe('from-glm')
    expect(mockClients.map(c => c.apiKey)).toEqual(['glm-live'])
    expect(
      mockClients[0].baseURL,
      'the z.ai base URL measured live (the coding base answers 429)'
    ).toBe('https://api.z.ai/api/paas/v4')
    expect(mockClients[0].models).toEqual(['glm-4.7-flash'])
    expect(
      glmBody.thinking,
      'z.ai answers empty content unless thinking is disabled'
    ).toEqual({ type: 'disabled' })
    expect(glmBody.max_tokens).toBe(2048)
    expect(calls, 'Replicate stays silent behind the GLM key').toEqual([])
  })

  it('(2) a dead DeepSeek key fails over to OpenAI, not to Replicate', async () => {
    process.env.DEEPSEEK_API_KEY = 'ds-dead'
    process.env.OPENAI_API_KEY = 'oa-live'
    process.env.REPLICATE_API_TOKEN = 'replicate-token'
    scriptReplicate(['SHOULD-NOT-BE-USED'])
    mockAnswerFor = info => {
      if (info.apiKey === 'ds-dead')
        throw new Error('401 Incorrect API key provided')
      if (info.apiKey === 'oa-live') return 'from-openai'
      throw new Error(`wrong provider constructed: ${info.apiKey}`)
    }

    const answer = await chatWithAI([{ role: 'user', content: 'hi' }])

    expect(answer).toBe('from-openai')
    expect(
      mockClients.map(c => c.apiKey),
      'providers are tried in order, one client each'
    ).toEqual(['ds-dead', 'oa-live'])
    expect(
      calls,
      'Replicate stays silent while a keyed provider answers'
    ).toEqual([])
  })

  it('(3) an explicit deepseek-chat model is sent to DeepSeek', async () => {
    process.env.DEEPSEEK_API_KEY = 'ds-live'
    process.env.OPENAI_API_KEY = 'oa-live'
    process.env.REPLICATE_API_TOKEN = 'replicate-token'
    mockAnswerFor = info => {
      if (info.apiKey === 'ds-live') return 'from-deepseek'
      throw new Error(`wrong provider constructed: ${info.apiKey}`)
    }

    const answer = await chatWithAI(
      [{ role: 'user', content: 'hi' }],
      'deepseek-chat'
    )

    expect(answer).toBe('from-deepseek')
    expect(
      mockClients.map(c => c.apiKey),
      'the model owner answers the explicit model'
    ).toEqual(['ds-live'])
    expect(mockClients[0].models).toEqual(['deepseek-chat'])
    expect(calls).toEqual([])
  })

  it('(3b) an explicit gpt-4.1-mini model is sent to OpenAI', async () => {
    process.env.DEEPSEEK_API_KEY = 'ds-live'
    process.env.OPENAI_API_KEY = 'oa-live'
    process.env.REPLICATE_API_TOKEN = 'replicate-token'
    mockAnswerFor = info => {
      if (info.apiKey === 'oa-live') return 'from-openai'
      throw new Error(`wrong provider constructed: ${info.apiKey}`)
    }

    const answer = await chatWithAI(
      [{ role: 'user', content: 'hi' }],
      'gpt-4.1-mini'
    )

    expect(answer).toBe('from-openai')
    expect(mockClients.map(c => c.apiKey)).toEqual(['oa-live'])
    expect(mockClients[0].models).toEqual(['gpt-4.1-mini'])
    expect(calls).toEqual([])
  })

  it('(3c) an explicit glm-4.5-flash model is sent to GLM', async () => {
    process.env.DEEPSEEK_API_KEY = 'ds-live'
    process.env.OPENAI_API_KEY = 'oa-live'
    process.env.GLM_API_KEY = 'glm-live'
    process.env.REPLICATE_API_TOKEN = 'replicate-token'
    let glmBody: any
    mockAnswerFor = info => {
      glmBody = info.body
      if (info.apiKey === 'glm-live') return 'from-glm'
      throw new Error(`wrong provider constructed: ${info.apiKey}`)
    }

    const answer = await chatWithAI(
      [{ role: 'user', content: 'hi' }],
      'glm-4.5-flash'
    )

    expect(answer).toBe('from-glm')
    expect(
      mockClients.map(c => c.apiKey),
      'the model owner answers the explicit model'
    ).toEqual(['glm-live'])
    expect(mockClients[0].models).toEqual(['glm-4.5-flash'])
    expect(glmBody.thinking).toEqual({ type: 'disabled' })
    expect(calls).toEqual([])
  })

  it('(4) with no keyed provider left, Replicate answers as the last tier', async () => {
    process.env.REPLICATE_API_TOKEN = 'replicate-token'
    scriptReplicate(['llama-last-resort'])

    const answer = await chatWithAI([{ role: 'user', content: 'hi' }])

    expect(answer).toBe('llama-last-resort')
    expect(mockClients, 'no OpenAI client is built when no key exists').toEqual(
      []
    )
    expect(calls, 'create, then the real predictions poll URL').toEqual([
      REPLICATE_CREATE_URL,
      replicatePollUrl('pred-1'),
    ])
  }, 15_000)

  it('(4b) four dead keys degrade to Replicate, in order, last', async () => {
    process.env.DEEPSEEK_API_KEY = 'ds-dead'
    process.env.OPENAI_API_KEY = 'oa-dead'
    process.env.OPENROUTER_API_KEY = 'or-dead'
    process.env.GLM_API_KEY = 'glm-dead'
    process.env.REPLICATE_API_TOKEN = 'replicate-token'
    scriptReplicate(['llama-last-resort'])
    mockAnswerFor = info => {
      throw new Error(`401 dead key: ${info.apiKey}`)
    }

    const answer = await chatWithAI([{ role: 'user', content: 'hi' }])

    expect(answer).toBe('llama-last-resort')
    expect(
      mockClients.map(c => c.apiKey),
      'every keyed provider was tried once, in order; the two GLM rungs share one key and are both tried (the ladder zai -> zai-lite rotation)'
    ).toEqual(['ds-dead', 'oa-dead', 'or-dead', 'glm-dead', 'glm-dead'])
    expect(calls, 'every tier in order, Replicate last').toEqual([
      REPLICATE_CREATE_URL,
      replicatePollUrl('pred-1'),
    ])
  }, 15_000)

  it('(5) with no keys at all the leg fails loudly instead of dialing', async () => {
    await expect(chatWithAI([{ role: 'user', content: 'hi' }])).rejects.toThrow(
      'No AI API key found'
    )
    expect(mockClients, 'no client is built without a key').toEqual([])
    expect(calls, 'no call left the process').toEqual([])
  })
})
