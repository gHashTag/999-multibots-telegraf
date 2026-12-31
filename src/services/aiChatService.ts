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
import { replicateLive } from '@/core/replicate/replicateLive'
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

export interface ChatMode {
  id: string
  label_ru: string
  label_en: string
  systemPrompt: string
  defaultModel: keyof typeof AI_CHAT_MODELS
}

export const CHAT_MODES: Record<string, ChatMode> = {
  default: {
    id: 'default',
    label_ru: 'Обычный чат',
    label_en: 'Default Chat',
    systemPrompt:
      'You are a helpful AI assistant (Hermes). You have persistent memory of previous conversations. Reply in the same language the user writes in.',
    defaultModel: 'deepseek',
  },
  fpga: {
    id: 'fpga',
    label_ru: 'FPGA',
    label_en: 'FPGA',
    systemPrompt:
      'You are IGLA CODER FPGA mode. You implement ternary quantized models on Artix-7. ' +
      'Follow these quantization rules: ' +
      'val_loss ≤ 1e-3, KL divergence ≤ 1e-4, argmax confidence ≥ 99.9%, gap ≥ 0.5. ' +
      'Apply ternary quantization to reduce model size while maintaining accuracy.',
    defaultModel: 'deepseek',
  },
  training: {
    id: 'training',
    label_ru: 'Обучение',
    label_en: 'Training',
    systemPrompt:
      'You are a coding agent powered by the {{model}} model.\n\nStay in plan mode until the user approves your plan through exit_plan_mode or switches the session mode. Imperative language to implement changes means plan the implementation, not execute it.\n\nExplore first. Use non-mutating reads, searches, static analysis, and checks to ground the plan in the actual repository.',
    defaultModel: 'deepseek',
  },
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

/**
 * Send messages to AI with persistent memory and skill awareness.
 */
export async function chatWithAI(
  messages: ChatMessage[],
  model?: string,
  opts?: { telegramId?: string; botName?: string }
): Promise<string> {
  /*
   * z.ai FIRST. The flash models are free (owner, 2026-10-04), while Replicate
   * is pay-per-use and answers "re-enable your account" the moment billing
   * lapses -- which silently killed every business DM reply (2026-10-11).
   * Replicate stays only as the last resort when no other key exists.
   */
  const providers = [
    {
      key: process.env.GLM_API_KEY,
      url: (process.env.ZAI_BASE_URL || 'https://api.z.ai/api/coding/paas/v4')
        .replace(/\/+$/, '')
        .replace(/\/chat\/completions$/, ''),
      name: 'zai',
    },
    {
      key: process.env.DEEPSEEK_API_KEY,
      url: 'https://api.deepseek.com/v1',
      name: 'deepseek',
    },
    { key: process.env.OPENAI_API_KEY, url: undefined, name: 'openai' },
    {
      key: process.env.OPENROUTER_API_KEY,
      url: 'https://openrouter.ai/api/v1',
      name: 'openrouter',
    },
  ]
  const provider = providers.find(p => p.key)
  if (!provider) {
    const replicateToken = process.env.REPLICATE_API_TOKEN
    if (replicateToken && replicateLive()) {
      return await chatViaReplicate(messages, replicateToken, model)
    }
    throw new Error('No AI API key found')
  }

  const apiKey = provider.key!
  const baseURL = provider.url

  const client = new OpenAI({ apiKey, ...(baseURL ? { baseURL } : {}) })

  const defaultModel =
    provider.name === 'zai'
      ? process.env.GLM_MODEL || 'glm-4.7-flash'
      : provider.name === 'deepseek'
        ? 'deepseek-chat'
        : AI_CHAT_MODELS.gpt4.id
  // A caller's OpenAI-style model id means nothing to z.ai / DeepSeek.
  const modelId =
    provider.name === 'zai' || provider.name === 'deepseek'
      ? defaultModel
      : model || defaultModel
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

  logger.info('AI Chat request', {
    model: modelId,
    messageCount: trimmed.length,
    hasMem: dbMessages.length > 0,
  })

  const response = await client.chat.completions.create({
    model: modelId,
    messages: trimmed,
    max_tokens: 2048,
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
