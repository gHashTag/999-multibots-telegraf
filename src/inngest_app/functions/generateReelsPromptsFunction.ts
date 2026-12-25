/**
 * 🕉️ GENERATE REELS PROMPTS FUNCTION
 *
 * Первая функция AI Reels Framework
 * Генерирует логически связанные промпты для AI Reels
 */

import { Inngest } from 'inngest'
import { getBotByName } from '@/core/bot'
import { ReelsSessionManager } from '../utils/ReelsSessionManager'
import type {
  GeneratePromptsEvent,
  ReelsStyle,
  AspectRatio,
  PromptsGenerationConfig,
} from '../types/reelsTypes'

// Создаем локальный экземпляр Inngest (избегаем циклических зависимостей)
const inngest = new Inngest({
  name: '999-multibots-telegraf',
  id: '999-multibots-telegraf',
  eventKey: process.env.INNGEST_EVENT_KEY,
})

/**
 * 📝 Функция генерации промптов для AI Reels
 */
export const generateReelsPromptsFunction = inngest.createFunction(
  {
    id: 'generate-reels-prompts',
    name: 'Generate AI Reels Prompts',
  },
  { event: 'reels/generate-prompts' },
  async ({ event, step }) => {
    const startTime = Date.now()

    try {
      console.log('🎬 [AI REELS] Начинаем генерацию промптов...', {
        telegram_id: event.data.telegram_id,
        task_description: event.data.task_description,
        prompts_count: event.data.prompts_count || 6,
      })

      // Шаг 1: Создаем или получаем сессию
      const session = await step.run('create-session', async () => {
        const sessionResult = await ReelsSessionManager.createSession({
          telegram_id: event.data.telegram_id,
          bot_name: event.data.bot_name,
          task_description: event.data.task_description,
          style: event.data.style || 'cinematic',
          aspect_ratio: event.data.aspect_ratio || '9:16',
          prompts_count: event.data.prompts_count || 6,
        })

        if (!sessionResult.success) {
          throw new Error(`Ошибка создания сессии: ${sessionResult.error}`)
        }

        return sessionResult.data!
      })

      console.log('✅ [AI REELS] Сессия создана:', session.session_id)

      // Шаг 2: Обновляем статус на "generating_prompts"
      await step.run('update-status-generating', async () => {
        await ReelsSessionManager.updateSessionStatus(
          session.session_id,
          'generating_prompts'
        )
      })

      // Шаг 3: Генерируем промпты с помощью AI
      const prompts = await step.run('generate-prompts-ai', async () => {
        const config: PromptsGenerationConfig = {
          style: session.style,
          prompts_count: session.prompts_count,
          aspect_ratio: session.aspect_ratio,
          include_camera_angles: true,
          include_lighting: true,
          include_transitions: true,
          consistency_character: true,
        }

        return await generateAIPrompts(session.task_description, config)
      })

      console.log('🎨 [AI REELS] Промпты сгенерированы:', prompts.length)

      // Шаг 4: Сохраняем промпты в сессии
      const updatedSession = await step.run('save-prompts', async () => {
        const saveResult = await ReelsSessionManager.savePrompts(
          session.session_id,
          prompts
        )

        if (!saveResult.success) {
          throw new Error(`Ошибка сохранения промптов: ${saveResult.error}`)
        }

        return saveResult.data!
      })

      // Шаг 5: Отправляем промпты клиенту в Telegram
      await step.run('send-prompts-to-client', async () => {
        console.log('🔍 [AI REELS] Отладка bot_name:', {
          received_bot_name: event.data.bot_name,
          event_data: event.data,
        })

        const { bot } = getBotByName(event.data.bot_name)

        if (!bot) {
          throw new Error(`Бот ${event.data.bot_name} не найден`)
        }

        // Формируем красивое сообщение с промптами
        const message = formatPromptsMessage(
          prompts,
          session.style,
          session.task_description
        )

        await bot.telegram.sendMessage(event.data.telegram_id, message, {
          parse_mode: 'HTML',
        })

        console.log('📤 [AI REELS] Промпты отправлены клиенту')
      })

      // Шаг 6: Запускаем следующую функцию (генерацию изображений)
      await step.run('trigger-next-function', async () => {
        await inngest.send({
          name: 'reels/generate-images',
          data: {
            session_id: session.session_id,
            telegram_id: event.data.telegram_id,
            bot_name: event.data.bot_name,
            prompts: prompts,
            image_model: 'flux-kontext', // По умолчанию используем FLUX Kontext
          },
        })

        console.log('🔄 [AI REELS] Запущена генерация изображений')
      })

      const executionTime = (Date.now() - startTime) / 1000

      return {
        success: true,
        session_id: session.session_id,
        prompts_count: prompts.length,
        execution_time: executionTime,
        message: 'Промпты успешно сгенерированы и отправлены клиенту',
      }
    } catch (error) {
      console.error('❌ [AI REELS] Ошибка генерации промптов:', error)

      const executionTime = (Date.now() - startTime) / 1000

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Неизвестная ошибка',
        execution_time: executionTime,
      }
    }
  }
)

/**
 * 🤖 Генерация промптов с помощью AI
 */
async function generateAIPrompts(
  taskDescription: string,
  config: PromptsGenerationConfig
): Promise<string[]> {
  // Создаем системный промпт для AI
  const systemPrompt = createSystemPrompt(config)

  // Создаем пользовательский промпт
  const userPrompt = createUserPrompt(taskDescription, config)

  console.log(
    `🧠 [AI REELS] Генерация промптов: ${config.style}, ${config.prompts_count} кадров`
  )

  // TODO: Здесь будет интеграция с OpenAI/DeepSeek
  // Пока возвращаем заглушку с качественными промптами
  return generateMockPrompts(taskDescription, config)
}

/**
 * 📝 Создание системного промпта для AI
 */
function createSystemPrompt(config: PromptsGenerationConfig): string {
  return `You are an expert at creating cinematic multi-shot video prompts for AI video generation.

TASK: Create ${config.prompts_count} connected prompts for a ${config.style} style AI Reels video.

PROMPT FORMAT RULES:
- Use cinematic shot language: [Wide shot], [Close-up], [Tracking shot], [Cut to], [Over-the-shoulder], [Low-angle]
- Keep each shot simple - describe 1 key action per prompt
- Maximum 2-4 actions total across all shots
- Use consistent character/object throughout
- Each prompt should be 10-20 words maximum

SHOT TYPES TO USE:
- [Wide shot] - Shows full body and environment
- [Close-up] - Focuses on face, hands, or details  
- [Tracking shot] - Camera follows character movement
- [Cut to] - Indicates new shot begins
- [Over-the-shoulder] - Behind character perspective
- [Low-angle] - Camera looks up for drama

STYLE GUIDELINES:
${config.style === 'luxury' ? '- Elegant movements, premium products, sophisticated lighting' : ''}
${config.style === 'cocoage' ? '- Natural movements, organic products, soft natural lighting' : ''}
${config.style === 'cinematic' ? '- Dramatic movements, storytelling, cinematic lighting' : ''}

EXAMPLE FORMAT:
"[Wide shot] Character walks through location.
[Cut to] They stop and interact with object.
[Close-up] Detail shot of emotion or action."

RETURN FORMAT: Return ONLY a JSON array of strings, nothing else:
["prompt 1", "prompt 2", "prompt 3"]

AVOID:
- Dialogue or sound descriptions
- Complex VFX or fantasy elements  
- Multiple actions in one sentence
- Shots longer than 10 seconds`
}

/**
 * 👤 Создание пользовательского промпта
 */
function createUserPrompt(
  taskDescription: string,
  config: PromptsGenerationConfig
): string {
  return `Create ${config.prompts_count} cinematic prompts for ${config.style} style AI Reels.

TASK DESCRIPTION: ${taskDescription}

REQUIREMENTS:
- Use proper shot notation: [Wide shot], [Close-up], [Tracking shot], [Cut to]
- Keep each prompt under 15 words
- Create a cohesive story flow
- Style: ${config.style}
- Aspect ratio: ${config.aspect_ratio}

Return ONLY a JSON array of ${config.prompts_count} prompts.`
}

/**
 * 🎭 Генерация заглушки промптов (временно, до интеграции с AI)
 */
function generateMockPrompts(
  taskDescription: string,
  config: PromptsGenerationConfig
): string[] {
  const basePrompts = {
    luxury: [
      '[Wide shot] Elegant woman approaches luxury product on marble surface',
      '[Close-up] Her hands gracefully touch premium packaging',
      '[Tracking shot] Camera follows as she examines product details',
      '[Cut to] She smiles with satisfaction and confidence',
    ],
    cocoage: [
      '[Wide shot] Woman walks through natural garden setting',
      '[Close-up] She picks up COCOAGE cream jar from wooden surface',
      '[Cut to] Her hands gently apply natural cream',
      '[Close-up] Her face glows with natural beauty and health',
    ],
    cinematic: [
      '[Wide shot] Character walks through atmospheric environment',
      '[Tracking shot] Camera follows their determined movement',
      '[Close-up] Emotional moment of realization or discovery',
      '[Cut to] Final dramatic reveal or transformation',
    ],
  }

  const stylePrompts = basePrompts[config.style] || basePrompts.cinematic

  // Возвращаем нужное количество промптов
  if (config.prompts_count <= stylePrompts.length) {
    return stylePrompts.slice(0, config.prompts_count)
  } else {
    // Если нужно больше промптов, дублируем с вариациями
    const result = [...stylePrompts]
    while (result.length < config.prompts_count) {
      const baseIndex = result.length % stylePrompts.length
      result.push(
        stylePrompts[baseIndex].replace('[Cut to]', '[Over-the-shoulder]')
      )
    }
    return result.slice(0, config.prompts_count)
  }
}

/**
 * 💬 Форматирование сообщения с промптами для Telegram
 */
function formatPromptsMessage(
  prompts: string[],
  style: ReelsStyle,
  taskDescription: string
): string {
  const styleEmojis = {
    luxury: '💎',
    fitness: '💪',
    cocoage: '🌿',
    minimal: '⚪',
    dramatic: '🎭',
    cinematic: '🎬',
    fashion: '👗',
    tech: '🚀',
  }

  const emoji = styleEmojis[style] || '🎬'

  let message = `${emoji} <b>AI REELS ПРОМПТЫ ГОТОВЫ!</b>\n\n`
  message += `📝 <b>Задача:</b> ${taskDescription}\n`
  message += `🎨 <b>Стиль:</b> ${style}\n`
  message += `📊 <b>Количество кадров:</b> ${prompts.length}\n\n`
  message += `<b>🎬 РАСКАДРОВКА:</b>\n\n`

  prompts.forEach((prompt, index) => {
    message += `<b>Кадр ${index + 1}:</b>\n${prompt}\n\n`
  })

  message += `✅ <i>Далее будут сгенерированы изображения по этим промптам...</i>`

  return message
}
