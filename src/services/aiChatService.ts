/**
 * AI Chat Service
 *
 * Chat completion service using OpenAI-compatible API with persistent memory.
 * Supports multiple models via OpenAI SDK (works with OpenRouter too).
 */

import OpenAI from 'openai'
import { logger } from '@/utils/logger'
import {
  saveMessage,
  loadHistory,
  getUserContext,
} from '@/services/chatMemoryService'
import { listSkills } from '@/services/skillManager'

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export const AI_CHAT_MODELS: Record<
  string,
  { id: string; label_ru: string; label_en: string }
> = {
  gpt4: {
    id: 'gpt-4.1-mini',
    label_ru: 'GPT-4.1 Mini',
    label_en: 'GPT-4.1 Mini',
  },
  claude: {
    id: 'claude-sonnet-4-20250514',
    label_ru: 'Claude Sonnet',
    label_en: 'Claude Sonnet',
  },
  deepseek: { id: 'deepseek-chat', label_ru: 'DeepSeek', label_en: 'DeepSeek' },
}

/** Readable model label for display in responses. */
export function getModelLabel(modelId: string): string {
  const entry = Object.values(AI_CHAT_MODELS).find(m => m.id === modelId)
  return entry ? entry.label_en : modelId
}

const MAX_CONTEXT_MESSAGES = 20

/**
 * Trim conversation history to fit context window
 */
export function trimHistory(messages: ChatMessage[]): ChatMessage[] {
  if (messages.length <= MAX_CONTEXT_MESSAGES) return messages
  // Keep system messages + last N user/assistant messages
  const system = messages.filter(m => m.role === 'system')
  const nonSystem = messages.filter(m => m.role !== 'system')
  const recent = nonSystem.slice(-(MAX_CONTEXT_MESSAGES - system.length))
  return [...system, ...recent]
}

/** Build skill suggestions if user message mentions generation topics. */
async function getSkillHints(userText: string): Promise<string> {
  const patterns: Record<string, string> = {
    'photo|фото|image|картинк': 'neuro_photo',
    'video|видео': 'neuro_video',
    'voice|голос|tts|озвуч': 'text_to_speech',
    'lipsync|lip.?sync|губ': 'lip_sync',
    'music|музык': 'music',
  }
  const matched = Object.entries(patterns)
    .filter(([p]) => new RegExp(p, 'i').test(userText))
    .map(([, svc]) => svc)
  if (matched.length === 0) return ''

  const skills = await listSkills(matched[0])
  if (skills.length === 0) return ''
  const top = skills
    .slice(0, 3)
    .map(s => s.name)
    .join(', ')
  return `\nAvailable platform skills for this topic: ${top}. Mention them if relevant.`
}

/*
 * THE ORDER OF THE CHAT TIERS (fixed 2026-11-28).
 *
 * chatWithAI used to intercept EVERY call with Replicate whenever
 * REPLICATE_API_TOKEN existed -- before any keyed provider was tried -- and
 * even without the token it called only the FIRST keyed provider, with no
 * failover. One dead key plus a busy llama-3-8b silenced the toolless
 * fallback, and the Telegram chat answered the last-resort apology while
 * DeepSeek, OpenAI and OpenRouter stood unused.
 *
 * The tiers are now, in order:
 *   1. Keyed providers, tried in the documented DeepSeek -> OpenAI ->
 *      OpenRouter -> GLM -> GLM-lite order, with failover to the next one
 *      on a call-level failure (dead key, empty answer, HTTP error,
 *      transport death). The GLM tiers (z.ai) were added on the owner's
 *      decision of 2026-12-02 (ADD_GLM_TIER_TO_CHAT_WITH_AI): every paid
 *      chat key in Infisical was rejected (401) and the Replicate account
 *      is disabled (402), so the free z.ai flash rung is the live leg.
 *      Both GLM tiers send `thinking: { type: 'disabled' }` -- measured on
 *      api.z.ai/api/paas/v4 on 2026-12-02, without that switch
 *      glm-4.7-flash and glm-4.5-flash spend the whole token budget on
 *      reasoning_content and answer with empty content, which would read
 *      as a dead provider.
 *   2. Replicate as the LAST tier -- the 2026-09-08 degrade in
 *      src/core/openai/requests.ts relies on chatWithAI still reaching
 *      Replicate when every keyed provider is dead at once.
 */

interface ChatProvider {
  name: string
  envKey: string
  baseURL?: string
  defaultModel: string
  /** Extra request-body keys sent verbatim (e.g. the z.ai thinking switch). */
  extraBody?: Record<string, unknown>
}

const CHAT_PROVIDERS: ChatProvider[] = [
  {
    name: 'deepseek',
    envKey: 'DEEPSEEK_API_KEY',
    baseURL: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
  },
  {
    name: 'openai',
    envKey: 'OPENAI_API_KEY',
    defaultModel: AI_CHAT_MODELS.gpt4.id,
  },
  {
    name: 'openrouter',
    envKey: 'OPENROUTER_API_KEY',
    baseURL: 'https://openrouter.ai/api/v1',
    defaultModel: AI_CHAT_MODELS.gpt4.id,
  },
  {
    /*
     * z.ai free flash rung (owner decision 2026-12-02: GLM tier in
     * chatWithAI). Measured live on 2026-12-02: /api/paas/v4 answers 200
     * while the /api/coding/paas/v4 base used elsewhere answers 429, and
     * `thinking: { type: 'disabled' }` is required for non-empty content.
     * The lite tier mirrors the ladder's zai -> zai-lite rotation.
     */
    name: 'glm',
    envKey: 'GLM_API_KEY',
    baseURL: 'https://api.z.ai/api/paas/v4',
    defaultModel: 'glm-4.7-flash',
    extraBody: { thinking: { type: 'disabled' } },
  },
  {
    name: 'glm-lite',
    envKey: 'GLM_API_KEY',
    baseURL: 'https://api.z.ai/api/paas/v4',
    defaultModel: 'glm-4.5-flash',
    extraBody: { thinking: { type: 'disabled' } },
  },
]

/*
 * The provider that owns a model id. The paid chat wizard passes model ids
 * through, so an explicit model must reach the provider that serves it:
 * deepseek-chat must not be sent to OpenAI, gpt-4.1-mini must not be sent to
 * DeepSeek. Returns null for model ids with no owner in this chain.
 */
function owningChatProvider(model?: string): ChatProvider | null {
  if (!model) return null
  if (model.startsWith('deepseek')) return CHAT_PROVIDERS[0]
  if (
    model.startsWith('gpt') ||
    model.startsWith('o1') ||
    model.startsWith('chatgpt')
  ) {
    return CHAT_PROVIDERS[1]
  }
  if (model.startsWith('claude')) return CHAT_PROVIDERS[2]
  if (model.startsWith('glm')) return CHAT_PROVIDERS[3]
  return null
}

/**
 * Send messages to AI with persistent memory and skill awareness.
 */
export async function chatWithAI(
  messages: ChatMessage[],
  model?: string,
  opts?: { telegramId?: string; botName?: string }
): Promise<string> {
  // Keyed provider candidates in failover order; an explicit model routes to
  // its owning provider first.
  const owner = owningChatProvider(model)
  const candidates = owner
    ? [owner, ...CHAT_PROVIDERS.filter(p => p !== owner)]
    : CHAT_PROVIDERS

  if (!candidates.some(p => process.env[p.envKey])) {
    // No keyed provider at all: Replicate is the only tier left.
    const replicateToken = process.env.REPLICATE_API_TOKEN
    if (!replicateToken) throw new Error('No AI API key found')
    return await chatViaReplicate(messages, replicateToken, model)
  }

  const tid = opts?.telegramId ?? ''
  const bot = opts?.botName ?? 'default'

  // --- Persistent memory: load DB history and user context ---
  let dbMessages: ChatMessage[] = []
  let contextAddition = ''
  if (tid) {
    const [history, userCtx] = await Promise.all([
      loadHistory(tid, bot),
      getUserContext(tid, bot),
    ])
    dbMessages = history.map(h => ({ role: h.role, content: h.content }))
    contextAddition = userCtx

    // Find latest user message to check for skill suggestions
    const lastUser = messages.filter(m => m.role === 'user').pop()
    if (lastUser) {
      const hints = await getSkillHints(lastUser.content)
      if (hints) contextAddition += hints
    }
  }

  // Build final message array: system prompts, DB history, then current turn
  const systemMsgs = messages.filter(m => m.role === 'system')
  if (contextAddition) {
    systemMsgs.push({ role: 'system', content: contextAddition })
  }
  const currentTurn = messages.filter(m => m.role !== 'system')
  const allMessages = [...systemMsgs, ...dbMessages, ...currentTurn]
  const trimmed = trimHistory(allMessages)

  let lastError: unknown = new Error('No AI provider answered')
  for (const provider of candidates) {
    const apiKey = process.env[provider.envKey]
    if (!apiKey) continue

    /*
     * An explicit model goes to its owner verbatim; any other provider in
     * the chain answers with its own default, so a wizard that asked for
     * deepseek-chat still gets a real answer from OpenAI when the DeepSeek
     * key is dead.
     */
    const modelId = provider === owner && model ? model : provider.defaultModel

    logger.info('AI Chat request', {
      provider: provider.name,
      model: modelId,
      messageCount: trimmed.length,
      hasMem: dbMessages.length > 0,
    })

    const client = new OpenAI({
      apiKey,
      ...(provider.baseURL ? { baseURL: provider.baseURL } : {}),
    })

    try {
      const response = await client.chat.completions.create({
        model: modelId,
        messages: trimmed,
        max_tokens: 2048,
        /*
         * Provider-specific body keys pass through the OpenAI SDK verbatim
         * (SDK 4.x has no extra_body option); z.ai needs the thinking
         * switch to answer with content instead of reasoning only.
         */
        ...(provider.extraBody ?? {}),
      })

      const content = response.choices?.[0]?.message?.content
      if (!content) {
        throw new Error('Empty response from AI')
      }

      // --- Persist both user and assistant messages ---
      if (tid) {
        const lastUser = currentTurn.filter(m => m.role === 'user').pop()
        if (lastUser) {
          await saveMessage(tid, bot, 'user', lastUser.content, modelId)
        }
        await saveMessage(tid, bot, 'assistant', content, modelId)
      }

      return content
    } catch (error) {
      // A call-level failure moves to the NEXT provider, not to silence.
      lastError = error
      logger.warn('AI Chat provider failed, trying the next tier', {
        provider: provider.name,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  // EVERY keyed provider failed: Replicate stays reachable as the last tier.
  const replicateToken = process.env.REPLICATE_API_TOKEN
  if (replicateToken) {
    return await chatViaReplicate(messages, replicateToken, model)
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('All AI providers failed')
}

async function chatViaReplicate(
  messages: ChatMessage[],
  token: string,
  _model?: string
): Promise<string> {
  const prompt =
    messages
      .map(m =>
        m.role === 'system'
          ? `[System] ${m.content}`
          : m.role === 'user'
            ? `User: ${m.content}`
            : `Assistant: ${m.content}`
      )
      .join('\n') + '\nAssistant:'

  logger.info('AI Chat via Replicate', { promptLength: prompt.length })

  const resp = await fetch(
    'https://api.replicate.com/v1/models/meta/meta-llama-3-8b-instruct/predictions',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        input: { prompt, max_tokens: 512, temperature: 0.7 },
      }),
    }
  )
  const pred = (await resp.json()) as any
  if (!pred.id) throw new Error(pred.detail || 'Replicate prediction failed')

  // Poll for result (max 30s)
  for (let i = 0; i < 15; i++) {
    await new Promise(r => setTimeout(r, 2000))
    const poll = await fetch(
      `https://api.replicate.com/v1/predictions/${pred.id}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    )
    const result = (await poll.json()) as any
    if (result.status === 'succeeded') {
      const output = Array.isArray(result.output)
        ? result.output.join('')
        : String(result.output || '')
      /*
       * AN EMPTY OUTPUT IS A FAILURE, NOT A RUSSIAN SENTENCE.
       *
       * It used to come back as "could not generate an answer" in Russian,
       * returned as if the model had said it -- so every caller delivered it
       * as an answer, to English speakers too, and the bot chat's fallback
       * could not tell it from a reply. The OpenAI path above already throws
       * on an empty answer; both paths now fail the same way, and each caller
       * says so in the person's language.
       */
      const text = output.trim()
      if (!text) throw new Error('Empty response from AI')
      return text
    }
    if (result.status === 'failed')
      throw new Error(result.error || 'Generation failed')
  }
  throw new Error('Replicate timeout')
}
