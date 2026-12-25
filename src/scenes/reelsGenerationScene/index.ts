import { Scenes, Markup, Composer } from 'telegraf'
import { MyContext } from '@/interfaces'
import { SubscriptionType } from '../../interfaces/subscription.interface'
import { checkFullAccess } from '../../handlers/checkFullAccess'
import { getTranslation } from '../../core/supabase/getTranslation'
import { DRAMATIC_MONOLOGUE_SCENES } from './templates/dramaticMonologueTemplate'
import { ACTION_SEQUENCE_SCENES } from './templates/actionSequenceTemplate'
import {
  ARTHOUSE_TEMPLATE_SCENES,
  type ReelsScene,
  type ReelsSubScene,
} from './templates/artHouseTemplate'
import { COCOAGE_BEAUTY_SCENES } from './templates/cosmeticsTemplate'
import {
  getProductAdvertFrameCount,
  getProductAdvertDuration,
} from './templates/productAdvertTemplate'
import { MORPHING_SCENES } from './templates/morphingTemplate'
import { ModeEnum } from '@/interfaces/modes'
import { inngest } from '@/inngest_app/client'
import { logger } from '@/utils/logger'
import { getUserPhotoUrl } from '@/middlewares/getUserPhotoUrl'
import { createHelpCancelKeyboard } from '@/menu'
import { DirectVideoSender } from './services/directVideoSender'
import { FramesDatabaseService } from './services/framesDatabaseService'
import { ImageToVideoComposer } from './services/imageToVideoComposer'

// Интерфейс для шаблонов релсов
interface ReelsTemplate {
  id: string
  title_ru: string
  title_en: string
  description_ru: string
  description_en: string
  scenes: ReelsScene[]
  defaultPrompt_ru: string
  defaultPrompt_en: string
  totalFrames: number
  totalDuration: number
}

// Шаблоны релсов (обновленные с полной структурой сцен)
const REELS_TEMPLATES: ReelsTemplate[] = [
  {
    id: 'cocoage_beauty',
    title_ru: '💄 COCOAGE Beauty',
    title_en: '💄 COCOAGE Beauty',
    description_ru:
      'Косметическая реклама из 6 кадров за 15 секунд\n💄 3 сцены: бренд, продукт, преображение\n✨ Профессиональная косметическая фотография',
    description_en:
      'Cosmetics advertising with 6 frames over 15 seconds\n💄 3 scenes: brand, product, transformation\n✨ Professional cosmetics photography',
    scenes: COCOAGE_BEAUTY_SCENES,
    defaultPrompt_ru:
      'создай элегантную косметическую рекламу с профессиональным макияжем и роскошной эстетикой',
    defaultPrompt_en:
      'create elegant cosmetics advertising with professional makeup and luxury aesthetic',
    totalFrames: 6,
    totalDuration: 15,
  },
  {
    id: 'arthouse_portrait',
    title_ru: '🎭 Артхаус Портрет',
    title_en: '🎭 Arthouse Portrait',
    description_ru:
      'Кинематографический портрет из 18 кадров за 30 секунд\n🎬 6 сцен с профессиональной работой камеры\n💡 Драматичное освещение и артхаусная эстетика',
    description_en:
      'Cinematic portrait with 18 frames over 30 seconds\n🎬 6 scenes with professional camera work\n💡 Dramatic lighting and arthouse aesthetics',
    scenes: ARTHOUSE_TEMPLATE_SCENES,
    defaultPrompt_ru:
      'создай артхаусный кинематографический портрет с глубокой эмоциональностью и профессиональной эстетикой',
    defaultPrompt_en:
      'create an arthouse cinematic portrait with deep emotionality and professional aesthetics',
    totalFrames: 18,
    totalDuration: 30,
  },
  {
    id: 'dramatic_monologue',
    title_ru: '🎭 Драматический Монолог',
    title_en: '🎭 Dramatic Monologue',
    description_ru:
      'Интимный монолог из 18 кадров за 30 секунд\n🎭 6 эмоциональных сцен с глубокими переживаниями\n💫 Психологический реализм и внутренняя драма',
    description_en:
      'Intimate monologue with 18 frames over 30 seconds\n🎭 6 emotional scenes with deep experiences\n💫 Psychological realism and internal drama',
    scenes: DRAMATIC_MONOLOGUE_SCENES,
    defaultPrompt_ru:
      'создай серию эмоциональных кадров для драматического монолога с глубокими переживаниями',
    defaultPrompt_en:
      'create a series of emotional frames for dramatic monologue with deep emotions',
    totalFrames: 18,
    totalDuration: 30,
  },
  {
    id: 'action_sequence',
    title_ru: '⚡ Экшн Последовательность',
    title_en: '⚡ Action Sequence',
    description_ru:
      'Динамичный экшн из 18 кадров за 30 секунд\n⚡ 6 энергичных сцен от подготовки до кульминации\n🔥 Высокий темп и кинематографическая динамика',
    description_en:
      'Dynamic action with 18 frames over 30 seconds\n⚡ 6 energetic scenes from preparation to climax\n🔥 High pace and cinematic dynamics',
    scenes: ACTION_SEQUENCE_SCENES,
    defaultPrompt_ru:
      'создай серию динамичных экшн-кадров с высокой энергетикой и кинематографическими переходами',
    defaultPrompt_en:
      'create a series of dynamic action frames with high energy and cinematic transitions',
    totalFrames: 18,
    totalDuration: 30,
  },
  {
    id: 'product_advert',
    title_ru: '🛍️ Реклама Продукта',
    title_en: '🛍️ Product Advertisement',
    description_ru:
      'Реклама товара из 6 кадров за 15 секунд\n🛍️ 3 сцены: знакомство, применение, результат\n✨ Профессиональная продуктовая фотография с интеграцией товара',
    description_en:
      'Product advertising with 6 frames over 15 seconds\n🛍️ 3 scenes: introduction, application, results\n✨ Professional product photography with product integration',
    scenes: [], // Простой шаблон без сложных сцен
    defaultPrompt_ru:
      'создай элегантную рекламу продукта с демонстрацией применения и результатов',
    defaultPrompt_en:
      'create elegant product advertising with application demonstration and results',
    totalFrames: getProductAdvertFrameCount(),
    totalDuration: getProductAdvertDuration(),
  },
  {
    id: 'morphing',
    title_ru: '🌀 Морфинг',
    title_en: '🌀 Morphing',
    description_ru:
      'Плавные переходы через Kling 1.6 из 5 кадров за 15 секунд\n🌀 5 этапов трансформации: базовый → финальный образ\n✨ Консистентный персонаж с плавным морфингом',
    description_en:
      'Smooth transitions via Kling 1.6 with 5 frames over 15 seconds\n🌀 5 transformation stages: base → final look\n✨ Consistent character with smooth morphing',
    scenes: MORPHING_SCENES,
    defaultPrompt_ru:
      'создай плавную трансформацию образа с консистентным персонажем для Kling 1.6 морфинга',
    defaultPrompt_en:
      'create smooth look transformation with consistent character for Kling 1.6 morphing',
    totalFrames: 5,
    totalDuration: 15,
  },
]

const reelsTemplates = {
  cocoage_beauty: {
    id: 'cocoage_beauty',
    title_ru: '💄 Косметика Cocoage',
    title_en: '💄 Cocoage Cosmetics',
    scenes: COCOAGE_BEAUTY_SCENES,
    totalFrames: 6,
    totalDuration: 30,
  },
  product_advert: {
    id: 'product_advert',
    title_ru: '🛍️ Реклама продукта',
    title_en: '🛍️ Product Advertisement',
    scenes: [], // Простой шаблон без сложных сцен
    totalFrames: getProductAdvertFrameCount(),
    totalDuration: getProductAdvertDuration(),
  },
}

export const reelsGenerationScene = new Scenes.BaseScene<MyContext>(
  'reels_generation_scene'
)

// Вход в сцену - показываем главное меню
reelsGenerationScene.enter(async (ctx: MyContext) => {
  const isRu = ctx.from?.language_code === 'ru'

  // Подписка уже проверена в checkBalanceScene, показываем главное меню
  await showMainMenu(ctx, isRu)
})

// Функция показа выбора шаблонов
async function showTemplateSelection(ctx: MyContext, isRu: boolean) {
  const title = isRu
    ? '🎬 AI Рилсы - Выбор Шаблона\n\nВыберите стиль для создания вашего рилса:'
    : '🎬 AI Reels - Template Selection\n\nChoose a style for creating your reel:'

  const templateButtons = REELS_TEMPLATES.map(template => [
    {
      text: isRu ? template.title_ru : template.title_en,
      callback_data: `select_template_${template.id}`,
    },
  ])

  const keyboard = [
    ...templateButtons,
    [
      {
        text: isRu ? '📤 Отправить готовое видео' : '📤 Send ready video',
        callback_data: 'send_existing_video',
      },
    ],
    [
      {
        text: isRu ? '🏠 Главное меню' : '🏠 Main Menu',
        callback_data: 'go_main_menu',
      },
    ],
  ]

  await ctx.reply(title, {
    reply_markup: {
      inline_keyboard: keyboard,
    },
  })
}

// Обработка выбора шаблона
reelsGenerationScene.action(
  /^select_template_(.+)$/,
  async (ctx: MyContext & { match: RegExpMatchArray }) => {
    const templateId = ctx.match[1]
    const template = REELS_TEMPLATES.find(t => t.id === templateId)
    const isRu = ctx.from?.language_code === 'ru'

    if (!template) {
      await ctx.answerCbQuery(isRu ? 'Шаблон не найден' : 'Template not found')
      return
    }

    // Сохраняем выбранный шаблон в сессии
    ctx.session.selectedReelsTemplate = template.id
    ctx.session.reelsStep = 'photo_upload'

    const description = isRu ? template.description_ru : template.description_en
    const message = isRu
      ? `✨ Выбран шаблон: ${template.title_ru}\n\n${description}\n\n📸 Загрузите фотографию для создания консистентного аватара в рилсе:`
      : `✨ Selected template: ${template.title_en}\n\n${description}\n\n📸 Upload a photo to create a consistent avatar in the reel:`

    await ctx.editMessageText(message, {
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: isRu ? '🔙 Назад к шаблонам' : '🔙 Back to templates',
              callback_data: 'back_to_templates',
            },
          ],
          [
            {
              text: isRu ? '🏠 Главное меню' : '🏠 Main Menu',
              callback_data: 'go_main_menu',
            },
          ],
        ],
      },
    })

    await ctx.answerCbQuery()
  }
)

// Возврат к выбору шаблонов
reelsGenerationScene.action('back_to_templates', async (ctx: MyContext) => {
  const isRu = ctx.from?.language_code === 'ru'

  // Сбрасываем состояние
  ctx.session.selectedReelsTemplate = undefined
  ctx.session.reelsStep = undefined
  ctx.session.reelsPhoto = undefined

  await ctx.deleteMessage()
  await showTemplateSelection(ctx, isRu)
  await ctx.answerCbQuery()
})

// Обработка загрузки фото
reelsGenerationScene.on('photo', async (ctx: MyContext) => {
  const isRu = ctx.from?.language_code === 'ru'

  if (ctx.session.reelsStep !== 'photo_upload') {
    await ctx.reply(
      isRu
        ? '❌ Сначала выберите шаблон рилса'
        : '❌ Please select a reel template first'
    )
    return
  }

  // Получаем фото
  if (!('photo' in ctx.message)) return
  const photo = ctx.message.photo[ctx.message.photo.length - 1]
  const fileId = photo.file_id

  // Сохраняем в сессии
  ctx.session.reelsPhoto = fileId
  ctx.session.reelsStep = 'prompt_input'

  const template = REELS_TEMPLATES.find(
    t => t.id === ctx.session.selectedReelsTemplate
  )
  if (!template) return

  const defaultPrompt = isRu
    ? template.defaultPrompt_ru
    : template.defaultPrompt_en
  const message = isRu
    ? `✅ Фотография загружена!\n\n🎨 Теперь опишите, какой рилс вы хотите создать.\n\n💡 Пример: "${defaultPrompt}"\n\n✍️ Введите ваш промпт:`
    : `✅ Photo uploaded!\n\n🎨 Now describe what kind of reel you want to create.\n\n💡 Example: "${defaultPrompt}"\n\n✍️ Enter your prompt:`

  await ctx.reply(message, {
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: isRu ? '🎭 Использовать пример' : '🎭 Use example',
            callback_data: 'use_default_prompt',
          },
        ],
        [
          {
            text: isRu ? '🔙 Назад к шаблонам' : '🔙 Back to templates',
            callback_data: 'back_to_templates',
          },
        ],
      ],
    },
  })
})

// Использование дефолтного промпта
reelsGenerationScene.action('use_default_prompt', async (ctx: MyContext) => {
  const isRu = ctx.from?.language_code === 'ru'
  const template = REELS_TEMPLATES.find(
    t => t.id === ctx.session.selectedReelsTemplate
  )

  if (!template) return

  const defaultPrompt = isRu
    ? template.defaultPrompt_ru
    : template.defaultPrompt_en
  ctx.session.reelsPrompt = defaultPrompt

  await ctx.answerCbQuery()
  await startReelsGeneration(ctx, isRu, defaultPrompt)
})

// 🌀 Согласование морфинг сценария
reelsGenerationScene.action(
  'approve_morphing_scenario',
  async (ctx: MyContext) => {
    const isRu = ctx.from?.language_code === 'ru'

    if (!ctx.session.reelsPrompt) {
      await ctx.answerCbQuery(isRu ? 'Промпт не найден' : 'Prompt not found')
      return
    }

    await ctx.answerCbQuery(
      isRu ? '✅ Сценарий согласован!' : '✅ Scenario approved!'
    )
    await startMorphingGeneration(ctx, isRu, ctx.session.reelsPrompt)
  }
)

// 🌀 Отклонение морфинг сценария
reelsGenerationScene.action(
  'reject_morphing_scenario',
  async (ctx: MyContext) => {
    const isRu = ctx.from?.language_code === 'ru'

    const template = REELS_TEMPLATES.find(
      t => t.id === ctx.session.selectedReelsTemplate
    )
    if (!template) return

    const message = isRu
      ? `🔄 Изменение сценария морфинга\n\n✍️ Введите новый промпт для создания другого сценария:\n\n💡 Пример: "${template.defaultPrompt_ru}"`
      : `🔄 Changing morphing scenario\n\n✍️ Enter a new prompt to create different scenario:\n\n💡 Example: "${template.defaultPrompt_en}"`

    ctx.session.reelsStep = 'prompt_input' // Возвращаем к вводу промпта

    await ctx.editMessageText(message, {
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: isRu ? '🎭 Использовать пример' : '🎭 Use example',
              callback_data: 'use_default_prompt',
            },
          ],
          [
            {
              text: isRu ? '🔙 Назад к шаблонам' : '🔙 Back to templates',
              callback_data: 'back_to_templates',
            },
          ],
        ],
      },
    })

    await ctx.answerCbQuery()
  }
)

// Обработка текстового промпта
reelsGenerationScene.on('text', async (ctx: MyContext) => {
  const isRu = ctx.from?.language_code === 'ru'

  if (ctx.session.reelsStep !== 'prompt_input') {
    return // Игнорируем текст если не ожидаем промпт
  }

  if (!('text' in ctx.message)) return
  const prompt = ctx.message.text
  if (!prompt) return

  ctx.session.reelsPrompt = prompt

  await startReelsGeneration(ctx, isRu, prompt)
})

// 🌀 Показ сценария морфинга для согласования
async function showMorphingScenario(
  ctx: MyContext,
  template: ReelsTemplate,
  prompt: string,
  isRu: boolean
) {
  // Генерируем сценарий морфинга на основе промпта
  const morphingScenario = generateMorphingScenario(prompt, isRu)

  const scenarioMessage = isRu
    ? `🎭 **СЦЕНАРИЙ МОРФИНГА**\n\n🌀 **Шаблон:** ${template.title_ru}\n📝 **Ваш промпт:** "${prompt}"\n\n🎬 **Планируемые 5 кадров:**\n\n${morphingScenario}\n\n⏱️ **Время:** ~${template.totalDuration} секунд\n🎵 **Музыка:** Автоматически добавится\n\n**Согласовываете этот сценарий?**`
    : `🎭 **MORPHING SCENARIO**\n\n🌀 **Template:** ${template.title_en}\n📝 **Your prompt:** "${prompt}"\n\n🎬 **Planned 5 frames:**\n\n${morphingScenario}\n\n⏱️ **Duration:** ~${template.totalDuration} seconds\n🎵 **Music:** Auto-added\n\n**Do you approve this scenario?**`

  await ctx.reply(scenarioMessage, {
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: isRu ? '✅ Согласовать' : '✅ Approve',
            callback_data: 'approve_morphing_scenario',
          },
          {
            text: isRu ? '❌ Изменить' : '❌ Change',
            callback_data: 'reject_morphing_scenario',
          },
        ],
        [
          {
            text: isRu ? '🔙 Назад к шаблонам' : '🔙 Back to templates',
            callback_data: 'back_to_templates',
          },
        ],
      ],
    },
  })
}

// 🌀 Генерация сценария морфинга
function generateMorphingScenario(prompt: string, isRu: boolean): string {
  const frames = isRu
    ? [
        '1️⃣ **Базовый образ** - естественный вид с вашими чертами',
        '2️⃣ **Тонкие изменения** - легкие модификации согласно промпту',
        '3️⃣ **Средние изменения** - более выраженные трансформации',
        '4️⃣ **Драматические изменения** - значительные изменения образа',
        '5️⃣ **Финальный образ** - полная реализация: ' + prompt,
      ]
    : [
        '1️⃣ **Base look** - natural appearance with your features',
        '2️⃣ **Subtle changes** - light modifications according to prompt',
        '3️⃣ **Medium changes** - more pronounced transformations',
        '4️⃣ **Dramatic changes** - significant image modifications',
        '5️⃣ **Final look** - full realization: ' + prompt,
      ]

  return frames.join('\n\n')
}

// 🌀 Запуск генерации морфинга (после согласования)
async function startMorphingGeneration(
  ctx: MyContext,
  isRu: boolean,
  prompt: string
) {
  const template = REELS_TEMPLATES.find(
    t => t.id === ctx.session.selectedReelsTemplate
  )
  if (!template) return

  // Проверяем что фото загружено
  if (!ctx.session.reelsPhoto) {
    const errorMessage = isRu
      ? '❌ Фото не загружено. Сначала загрузите ваше фото.'
      : '❌ Photo not uploaded. Please upload your photo first.'
    await ctx.reply(errorMessage)
    return
  }

  ctx.session.reelsStep = 'generating'

  const morphingIntroMessage = isRu
    ? `🌀 Начинаю создание МОРФИНГ рилса с плавными переходами!\n\n🎭 Шаблон: ${template.title_ru}\n📝 Промпт: "${prompt}"\n📸 Фото: ✅ Загружено\n\n📊 Морфинг структура:\n• 5 консистентных изображений\n• Плавные переходы через Kling 1.6\n• ${template.totalDuration} секунд морфинга\n• Базовый → Финальный образ\n\n⏳ Запускаю генерацию 5 кадров для морфинга...`
    : `🌀 Starting MORPHING reel creation with smooth transitions!\n\n🎭 Template: ${template.title_en}\n📝 Prompt: "${prompt}"\n📸 Photo: ✅ Uploaded\n\n📊 Morphing structure:\n• 5 consistent images\n• Smooth transitions via Kling 1.6\n• ${template.totalDuration} seconds morphing\n• Base → Final look\n\n⏳ Starting generation of 5 frames for morphing...`

  await ctx.reply(morphingIntroMessage)

  try {
    // Получаем URL загруженного фото
    let userPhotoUrl: string
    if (ctx.session.reelsPhoto) {
      const photoFile = await ctx.telegram.getFile(ctx.session.reelsPhoto)
      userPhotoUrl = `https://api.telegram.org/file/bot${ctx.telegram.token}/${photoFile.file_path}`
    } else {
      userPhotoUrl = await getUserPhotoUrl(ctx, ctx.from?.id || 0)
    }

    if (!userPhotoUrl) {
      await ctx.reply(
        isRu
          ? '❌ Не удалось получить ваше фото. Пожалуйста, загрузите фото для создания морфинга.'
          : '❌ Could not get your photo. Please upload a photo to create morphing.',
        createHelpCancelKeyboard(isRu)
      )
      return
    }

    logger.info('🌀 Sending Inngest event for MORPHING generation', {
      telegram_id: ctx.from.id,
      username: ctx.from.username || 'unknown',
      template_id: 'morphing',
      user_photo_url: userPhotoUrl,
      additional_prompt: prompt,
      is_ru: isRu,
      morphing_mode: true,
    })

    // Отправляем специальное событие для морфинга - ТОЛЬКО ПРОМПТЫ
    await inngest.send({
      name: 'reels/generate-morphing-prompts',
      data: {
        telegram_id: ctx.from.id,
        username: ctx.from.username || 'unknown',
        bot_name: ctx.botInfo.username,
        template_id: 'morphing',
        user_photo_url: userPhotoUrl,
        additional_prompt: prompt,
        is_ru: isRu,
        morphing_mode: true,
        total_frames: 5,
      },
    })

    const morphingConfirmMessage = isRu
      ? `✅ МОРФИНГ запущен - ШАГ 1!\n\n🎨 Генерируются 5 промптов для морфинга:\n1️⃣ Базовый образ\n2️⃣ Тонкие изменения\n3️⃣ Средние изменения\n4️⃣ Драматические изменения\n5️⃣ Финальный образ\n\n⏱️ Примерное время: 30 секунд\n📝 Затем покажу промпты для согласования\n\n🌀 Следите за обновлениями!`
      : `✅ MORPHING started - STEP 1!\n\n🎨 Generating 5 morphing prompts:\n1️⃣ Base look\n2️⃣ Subtle changes\n3️⃣ Medium changes\n4️⃣ Dramatic changes\n5️⃣ Final look\n\n⏱️ Estimated time: 30 seconds\n📝 Then showing prompts for approval\n\n🌀 Stay tuned!`

    await ctx.reply(morphingConfirmMessage, {
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: isRu ? '🏠 Главное меню' : '🏠 Main Menu',
              callback_data: 'go_main_menu',
            },
          ],
        ],
      },
    })
  } catch (error) {
    logger.error('Failed to start MORPHING generation', {
      error: error instanceof Error ? error.message : 'Unknown error',
      telegram_id: ctx.from?.id,
      template_id: 'morphing',
    })

    const errorMessage = isRu
      ? '❌ Не удалось запустить генерацию морфинга. Попробуйте позже.'
      : '❌ Failed to start morphing generation. Please try again later.'

    await ctx.reply(errorMessage)
  }
}

// Начало генерации релса
async function startReelsGeneration(
  ctx: MyContext,
  isRu: boolean,
  prompt: string
) {
  const template = REELS_TEMPLATES.find(
    t => t.id === ctx.session.selectedReelsTemplate
  )
  if (!template) return

  // Проверяем что фото загружено
  if (!ctx.session.reelsPhoto) {
    const errorMessage = isRu
      ? '❌ Фото не загружено. Сначала загрузите ваше фото.'
      : '❌ Photo not uploaded. Please upload your photo first.'
    await ctx.reply(errorMessage)
    return
  }

  ctx.session.reelsStep = 'generating'

  // 🌀 Специальная логика для МОРФИНГ шаблона
  if (template.id === 'morphing') {
    // Показать сценарий морфинга для согласования
    await showMorphingScenario(ctx, template, prompt, isRu)
    return
  }

  // 🎬 Стандартная логика для других шаблонов
  const introMessage = isRu
    ? `🎬 Начинаю создание AI рилса с вашим лицом!\n\n🎭 Шаблон: ${template.title_ru}\n📝 Промпт: "${prompt}"\n📸 Фото: ✅ Загружено\n\n📊 Структура рилса:\n• ${template.totalFrames} кадров с вашим лицом\n• ${template.totalDuration} секунд\n• ${template.scenes.length} кинематографических сцен\n\n⏳ Запускаю FLUX Kontext генерацию...`
    : `🎬 Starting AI reel creation with your face!\n\n🎭 Template: ${template.title_en}\n📝 Prompt: "${prompt}"\n📸 Photo: ✅ Uploaded\n\n📊 Reel structure:\n• ${template.totalFrames} frames with your face\n• ${template.totalDuration} seconds\n• ${template.scenes.length} cinematic scenes\n\n⏳ Starting FLUX Kontext generation...`

  await ctx.reply(introMessage)

  try {
    // ✅ ИСПРАВЛЕНО: Используем ЗАГРУЖЕННОЕ пользователем фото, а не фото профиля!
    let userPhotoUrl: string

    if (ctx.session.reelsPhoto) {
      // Получаем URL загруженного фото из Telegram
      const photoFile = await ctx.telegram.getFile(ctx.session.reelsPhoto)
      userPhotoUrl = `https://api.telegram.org/file/bot${ctx.telegram.token}/${photoFile.file_path}`
    } else {
      // Fallback: если почему-то нет загруженного фото, берём из профиля
      userPhotoUrl = await getUserPhotoUrl(ctx, ctx.from?.id || 0)
    }

    if (!userPhotoUrl) {
      await ctx.reply(
        isRu
          ? '❌ Не удалось получить ваше фото. Пожалуйста, загрузите фото для создания AI Reels.'
          : '❌ Could not get your photo. Please upload a photo to create AI Reels.',
        createHelpCancelKeyboard(isRu)
      )
      return
    }

    // ❌ УБРАЛИ логотип - работаем только с фото модели!

    logger.info('🎬 Sending Inngest event for full AI Reels generation', {
      telegram_id: ctx.from.id,
      username: ctx.from.username || 'unknown',
      template_id: template.id,
      user_photo_url: userPhotoUrl,
      // ❌ УБРАЛИ brand_logo_url
      additional_prompt: prompt,
      is_ru: isRu,
    })

    // Отправляем событие в Inngest для полной генерации
    await inngest.send({
      name: 'reels/generate',
      data: {
        telegram_id: ctx.from.id,
        username: ctx.from.username || 'unknown',
        bot_name: ctx.botInfo.username,
        template_id: template.id,
        user_photo_url: userPhotoUrl,
        // ❌ УБРАЛИ brand_logo_url
        additional_prompt: prompt,
        is_ru: isRu,
      },
    })

    const confirmMessage = isRu
      ? `✅ AI Рилс запущен!\n\n🎯 Ваши 18 кадров генерируются с помощью FLUX Kontext\n⏱️ Примерное время: 5-10 минут\n📱 Кадры будут приходить по мере готовности\n\n🎬 Следите за обновлениями!`
      : `✅ AI Reel started!\n\n🎯 Your 18 frames are being generated using FLUX Kontext\n⏱️ Estimated time: 5-10 minutes\n📱 Frames will arrive as they're ready\n\n🎬 Stay tuned!`

    await ctx.reply(confirmMessage, {
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: isRu ? '🏠 Главное меню' : '🏠 Main Menu',
              callback_data: 'go_main_menu',
            },
          ],
        ],
      },
    })
  } catch (error) {
    logger.error('Failed to start AI Reels generation', {
      error: error instanceof Error ? error.message : 'Unknown error',
      telegram_id: ctx.from?.id,
      template_id: template.id,
    })

    const errorMessage = isRu
      ? '❌ Не удалось запустить генерацию AI рилса. Попробуйте позже.'
      : '❌ Failed to start AI reel generation. Please try again later.'

    await ctx.reply(errorMessage)
  }
}

// Функция создания превью сцен
function generateScenePreview(scenes: ReelsScene[], isRu: boolean): string {
  let preview = isRu ? '🎬 План съемки:\n\n' : '🎬 Shooting plan:\n\n'

  scenes.forEach((scene, index) => {
    const title = isRu ? scene.title_ru : scene.title_en
    const description = isRu ? scene.description_ru : scene.description_en

    preview += `${index + 1}. ${title} (${scene.duration}s)\n`
    preview += `   ${description}\n`
    preview += `   ${scene.subScenes.length} ${isRu ? 'кадров' : 'frames'}\n\n`
  })

  return preview
}

// Симуляция генерации по сценам
async function simulateSceneGeneration(
  ctx: MyContext,
  template: ReelsTemplate,
  prompt: string,
  isRu: boolean
) {
  let processMessage = isRu
    ? '🎥 Процесс генерации:\n\n'
    : '🎥 Generation process:\n\n'

  const statusMsg = await ctx.reply(processMessage)

  for (let i = 0; i < template.scenes.length; i++) {
    const scene = template.scenes[i]
    const sceneTitle = isRu ? scene.title_ru : scene.title_en

    // Обновляем статус для каждой сцены
    processMessage += `${i + 1}. ${sceneTitle} ⏳\n`

    // Показываем подсцены
    for (let j = 0; j < scene.subScenes.length; j++) {
      const subScene = scene.subScenes[j]
      await new Promise(resolve => setTimeout(resolve, 1500)) // Имитация генерации

      processMessage += `   ${j + 1}.${j + 1} ${subScene.cameraAngle} ✅\n`

      try {
        await ctx.telegram.editMessageText(
          ctx.chat?.id,
          statusMsg.message_id,
          undefined,
          processMessage
        )
      } catch (error) {
        // Игнорируем ошибки редактирования
      }
    }

    processMessage = processMessage.replace('⏳', '✅')
    processMessage += '\n'
  }

  // Финальное сообщение
  setTimeout(async () => {
    const completionMessage = isRu
      ? `🎉 AI рилс готов!\n\n📊 Сгенерировано:\n• ${template.totalFrames} уникальных кадров\n• ${template.scenes.length} сцен с разными настроениями\n• ${template.totalDuration} секунд кинематографического контента\n\n✅ Интеграция с FLUX Kontext активна`
      : `🎉 AI reel is ready!\n\n📊 Generated:\n• ${template.totalFrames} unique frames\n• ${template.scenes.length} scenes with different moods\n• ${template.totalDuration} seconds of cinematic content\n\n⚠️ FLUX Kontext integration in development`

    await ctx.reply(completionMessage, {
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: isRu ? '🎬 Создать еще один' : '🎬 Create another',
              callback_data: 'back_to_templates',
            },
          ],
          [
            {
              text: isRu ? '🏠 Главное меню' : '🏠 Main Menu',
              callback_data: 'go_main_menu',
            },
          ],
        ],
      },
    })
  }, 2000)
}

// Обработчик отправки существующего видео
reelsGenerationScene.action('send_existing_video', async (ctx: MyContext) => {
  const isRu = ctx.from?.language_code === 'ru'

  try {
    await ctx.answerCbQuery()

    const processingMessage = isRu
      ? '📤 Ищу готовое видео и отправляю...'
      : '📤 Looking for ready video and sending...'

    const statusMsg = await ctx.reply(processingMessage)

    // Создаем экземпляр DirectVideoSender
    const videoSender = new DirectVideoSender()

    // Отправляем последнее видео пользователю
    await videoSender.sendLatestVideoToUser(ctx.from.id.toString())

    // Обновляем сообщение
    const successMessage = isRu
      ? '✅ Видео успешно отправлено!'
      : '✅ Video sent successfully!'

    try {
      await ctx.telegram.editMessageText(
        ctx.chat?.id,
        statusMsg.message_id,
        undefined,
        successMessage
      )
    } catch (error) {
      // Если не удалось отредактировать, отправляем новое сообщение
      await ctx.reply(successMessage)
    }
  } catch (error) {
    logger.error('❌ Ошибка отправки существующего видео', {
      telegramId: ctx.from.id,
      error: error instanceof Error ? error.message : String(error),
    })

    const errorMessage = isRu
      ? '❌ Не удалось найти или отправить готовое видео. Возможно, у вас еще нет созданных релсов.'
      : '❌ Could not find or send ready video. You might not have any created reels yet.'

    await ctx.reply(errorMessage)
  }
})

// 🌀 Обработчик согласования промптов морфинга
reelsGenerationScene.action(
  /^approve_morphing_prompts_(.+)$/,
  async (ctx: any) => {
    const sessionId = ctx.match[1]
    const isRu = ctx.from?.language_code === 'ru'

    await ctx.answerCbQuery(
      isRu ? '✅ Промпты согласованы!' : '✅ Prompts approved!'
    )

    // Отправляем событие для генерации изображений
    try {
      const eventData = {
        telegram_id: Number(ctx.from!.id),
        bot_name: 'ai_koshey_bot',
        session_id: sessionId,
        user_photo_url:
          'https://api.telegram.org/file/bot6389824290:AAFDrCwCXlW6tXSIvIeSfuHNmHW0hEoUhwo/photos/file_206.jpg',
        is_ru: isRu,
      }

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_APP_URL}/api/inngest`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: 'reels/generate-morphing-images',
            data: eventData,
          }),
        }
      )

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      const result = await response.json()
      console.log('✅ [MORPHING] Images generation event sent:', result)

      const message = isRu
        ? `🎨 **ПРОМПТЫ СОГЛАСОВАНЫ → ГЕНЕРАЦИЯ ИЗОБРАЖЕНИЙ**\n\n🌀 **Сессия:** ${sessionId}\n\n📸 **ШАГ 2:** Генерирую 5 изображений для морфинга...\n\n⏳ *Это может занять 2-3 минуты*`
        : `🎨 **PROMPTS APPROVED → GENERATING IMAGES**\n\n🌀 **Session:** ${sessionId}\n\n📸 **STEP 2:** Generating 5 images for morphing...\n\n⏳ *This may take 2-3 minutes*`

      await ctx.editMessageText(message, { parse_mode: 'Markdown' })
    } catch (error) {
      console.error('❌ [MORPHING] Error sending images event:', error)

      const errorMessage = isRu
        ? `❌ Ошибка запуска генерации изображений: ${error.message}`
        : `❌ Error starting image generation: ${error.message}`

      await ctx.editMessageText(errorMessage)
    }
  }
)

// 🌀 Обработчик отклонения промптов морфинга
reelsGenerationScene.action(
  /^reject_morphing_prompts_(.+)$/,
  async (ctx: any) => {
    const sessionId = ctx.match[1]
    const isRu = ctx.from?.language_code === 'ru'

    await ctx.answerCbQuery(
      isRu ? '❌ Промпты отклонены' : '❌ Prompts rejected'
    )

    const message = isRu
      ? `🔄 **ПРОМПТЫ ОТКЛОНЕНЫ**\n\n🌀 **Сессия:** ${sessionId}\n\n📝 Введите новый промпт для пересоздания сценария морфинга:`
      : `🔄 **PROMPTS REJECTED**\n\n🌀 **Session:** ${sessionId}\n\n📝 Enter new prompt to recreate morphing scenario:`

    await ctx.editMessageText(message, { parse_mode: 'Markdown' })
  }
)

// 🌀 Обработчик согласования изображений морфинга
reelsGenerationScene.action(
  /^approve_morphing_images_(.+)$/,
  async (ctx: any) => {
    const sessionId = ctx.match[1]
    const isRu = ctx.from?.language_code === 'ru'

    await ctx.answerCbQuery(
      isRu ? '✅ Изображения согласованы!' : '✅ Images approved!'
    )

    // Отправляем событие для генерации видео
    try {
      const eventData = {
        telegram_id: Number(ctx.from!.id),
        bot_name: 'ai_koshey_bot',
        session_id: sessionId,
        is_ru: isRu,
      }

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_APP_URL}/api/inngest`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: 'reels/generate-morphing-video',
            data: eventData,
          }),
        }
      )

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      const result = await response.json()
      console.log('✅ [MORPHING] Video generation event sent:', result)

      const message = isRu
        ? `🎬 **ИЗОБРАЖЕНИЯ СОГЛАСОВАНЫ → СОЗДАНИЕ ВИДЕО**\n\n🌀 **Сессия:** ${sessionId}\n\n🎥 **ШАГ 3:** Создаю финальное морфинг-видео...\n\n⏳ *Это может занять 3-5 минут*\n\n📤 **Готовое видео будет отправлено автоматически!**`
        : `🎬 **IMAGES APPROVED → CREATING VIDEO**\n\n🌀 **Session:** ${sessionId}\n\n🎥 **STEP 3:** Creating final morphing video...\n\n⏳ *This may take 3-5 minutes*\n\n📤 **Ready video will be sent automatically!**`

      await ctx.editMessageText(message, { parse_mode: 'Markdown' })
    } catch (error) {
      console.error('❌ [MORPHING] Error sending video event:', error)

      const errorMessage = isRu
        ? `❌ Ошибка запуска создания видео: ${error.message}`
        : `❌ Error starting video creation: ${error.message}`

      await ctx.editMessageText(errorMessage)
    }
  }
)

// 🌀 Обработчик отклонения изображений морфинга
reelsGenerationScene.action(
  /^reject_morphing_images_(.+)$/,
  async (ctx: any) => {
    const sessionId = ctx.match[1]
    const isRu = ctx.from?.language_code === 'ru'

    await ctx.answerCbQuery(
      isRu ? '❌ Изображения отклонены' : '❌ Images rejected'
    )

    const message = isRu
      ? `🔄 **ИЗОБРАЖЕНИЯ ОТКЛОНЕНЫ**\n\n🌀 **Сессия:** ${sessionId}\n\n🎨 Пересоздаю изображения с улучшенными параметрами...`
      : `🔄 **IMAGES REJECTED**\n\n🌀 **Session:** ${sessionId}\n\n🎨 Recreating images with improved parameters...`

    await ctx.editMessageText(message, { parse_mode: 'Markdown' })

    // Здесь можно добавить логику для пересоздания изображений
  }
)

// 🌀 Тестовый обработчик морфинг системы
reelsGenerationScene.action('test_morphing_start', async (ctx: MyContext) => {
  const isRu = ctx.from?.language_code === 'ru'

  await ctx.answerCbQuery(
    isRu ? '🌀 Запускаю тест морфинга...' : '🌀 Starting morphing test...'
  )

  // Переходим в сцену релсов для тестирования
  await ctx.scene.enter('reels_generation_scene')

  // Устанавливаем тестовые данные
  ctx.session.selectedReelsTemplate = 'morphing'
  ctx.session.reelsStep = 'photo_upload'

  // Используем тестовое фото пользователя
  const testPhotoUrl =
    'https://api.telegram.org/file/bot6389824290:AAFDrCwCXlW6tXSIvIeSfuHNmHW0hEoUhwo/photos/file_206.jpg'
  ctx.session.reelsPhoto = testPhotoUrl

  // Тестовый промпт
  const testPrompt = isRu
    ? 'создай сценарий рекламного ролика косметологической медицины'
    : 'create a scenario for cosmetic medicine commercial'

  // Сразу запускаем морфинг тест
  await startMorphingTest(ctx, isRu, testPrompt, testPhotoUrl)
})

// 🧪 Функция для запуска тестирования морфинга
async function startMorphingTest(
  ctx: MyContext,
  isRu: boolean,
  prompt: string,
  photoUrl: string
) {
  const statusMessage = isRu
    ? `🧪 **ТЕСТ МОРФИНГ СИСТЕМЫ ЗАПУЩЕН**\n\n🎯 **Тестируем пошаговую логику:**\n\n1️⃣ Генерация промптов → согласование\n2️⃣ Генерация изображений → согласование  \n3️⃣ Создание видео → доставка\n\n📸 **Фото:** ✅ Тестовое\n📝 **Промпт:** "${prompt}"\n⏱️ **Время:** ~5-7 минут\n\n🚀 **Отправляю событие в Inngest...**`
    : `🧪 **MORPHING SYSTEM TEST STARTED**\n\n🎯 **Testing step-by-step logic:**\n\n1️⃣ Generate prompts → approval\n2️⃣ Generate images → approval\n3️⃣ Create video → delivery\n\n📸 **Photo:** ✅ Test\n📝 **Prompt:** "${prompt}"\n⏱️ **Time:** ~5-7 minutes\n\n🚀 **Sending event to Inngest...**`

  await ctx.editMessageText(statusMessage, {
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: isRu ? '🔄 Статус генерации' : '🔄 Generation status',
            callback_data: 'check_morphing_status',
          },
        ],
        [
          {
            text: isRu ? '🏠 Главное меню' : '🏠 Main Menu',
            callback_data: 'go_main_menu',
          },
        ],
      ],
    },
  })

  // Отправляем событие в Inngest для запуска морфинг системы
  try {
    const eventData = {
      telegram_id: Number(ctx.from!.id),
      username: ctx.from!.username || 'test_user',
      bot_name: 'ai_koshey_bot', // Используем тестового бота
      template_id: 'morphing',
      user_photo_url: photoUrl,
      additional_prompt: prompt,
      is_ru: isRu,
      morphing_mode: true,
      total_frames: 5,
    }

    console.log('🧪 [TEST_MORPHING] Sending event to Inngest:', eventData)

    // Отправляем событие через fetch к API
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_APP_URL}/api/inngest`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'reels/generate-morphing-prompts',
          data: eventData,
        }),
      }
    )

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    }

    const result = await response.json()
    console.log('✅ [TEST_MORPHING] Event sent successfully:', result)

    // Сообщаем пользователю об успешной отправке
    const successMessage = isRu
      ? `✅ **Событие отправлено в Inngest!**\n\n🔄 **Ожидайте уведомления о генерации промптов...**\n\n*Это может занять 30-60 секунд*`
      : `✅ **Event sent to Inngest!**\n\n🔄 **Waiting for prompt generation notification...**\n\n*This may take 30-60 seconds*`

    await ctx.reply(successMessage, { parse_mode: 'Markdown' })
  } catch (error) {
    console.error('❌ [TEST_MORPHING] Error sending event:', error)

    const errorMessage = isRu
      ? `❌ **Ошибка запуска теста:**\n\n\`${error.message}\`\n\nПроверьте что Inngest Dev Server запущен на порту 8288`
      : `❌ **Test launch error:**\n\n\`${error.message}\`\n\nCheck that Inngest Dev Server is running on port 8288`

    await ctx.reply(errorMessage, { parse_mode: 'Markdown' })
  }
}

// Главное меню сцены
async function showMainMenu(ctx: MyContext, isRu: boolean) {
  const menuText = isRu
    ? `🎬 AI Релсы - Создание Кинематографических Роликов\n\n💫 Доступно только для NEUROVIDEO тарифа\n\n✨ Возможности:\n• 🎭 6 профессиональных шаблонов (включая 🌀 Морфинг)\n• 📸 Консистентный аватар (FLUX Kontext)\n• 🎥 18 кадров за 30 секунд\n• 🎨 Кинематографическое качество\n• 🎵 Автоматическая музыка для морфинга\n\nВыберите действие:`
    : `🎬 AI Reels - Cinematic Video Creation\n\n💫 Available only for NEUROVIDEO plan\n\n✨ Features:\n• 🎭 6 professional templates (including 🌀 Morphing)\n• 📸 Consistent avatar (FLUX Kontext)\n• 🎥 18 frames in 30 seconds\n• 🎨 Cinematic quality\n• 🎵 Automatic music for morphing\n\nChoose action:`

  const keyboard = {
    inline_keyboard: [
      [
        {
          text: isRu ? '🎭 Выбрать шаблон' : '🎭 Choose template',
          callback_data: 'select_template',
        },
      ],
      [
        {
          text: isRu
            ? '🎞️ Создать видео из кадров'
            : '🎞️ Create video from frames',
          callback_data: 'create_video_from_frames',
        },
      ],
      [
        {
          text: isRu ? '📤 Отправить готовое видео' : '📤 Send ready video',
          callback_data: 'send_existing_video',
        },
      ],
      [
        {
          text: isRu ? '🏠 Главное меню' : '🏠 Main Menu',
          callback_data: 'go_main_menu',
        },
      ],
    ],
  }

  await ctx.reply(menuText, { reply_markup: keyboard })
}

// Обработчик выбора шаблона из главного меню
reelsGenerationScene.action('select_template', async (ctx: MyContext) => {
  const isRu = ctx.from?.language_code === 'ru'

  await ctx.answerCbQuery()
  await ctx.deleteMessage()
  await showTemplateSelection(ctx, isRu)
})

// Обработчик создания видео из кадров
reelsGenerationScene.action(
  'create_video_from_frames',
  async (ctx: MyContext) => {
    const isRu = ctx.from?.language_code === 'ru'

    try {
      await ctx.answerCbQuery()

      const processingMessage = isRu
        ? '🔍 Ищу ваши кадры в базе данных...'
        : '🔍 Looking for your frames in database...'

      const statusMsg = await ctx.reply(processingMessage)

      // Получаем последние кадры пользователя
      const framesResult = await FramesDatabaseService.getLatestFrames(
        ctx.from.id.toString()
      )

      if (!framesResult.success || framesResult.frames.length === 0) {
        const errorMessage = isRu
          ? '❌ У вас нет сохраненных кадров. Сначала создайте AI релс с помощью шаблонов.'
          : '❌ You have no saved frames. Please create AI reels using templates first.'

        await ctx.telegram.editMessageText(
          ctx.chat?.id,
          statusMsg.message_id,
          undefined,
          errorMessage
        )
        return
      }

      // Обновляем статус
      const foundMessage = isRu
        ? `✅ Найдено ${framesResult.frames.length} кадров!\n\n🎞️ Создаю видео из изображений...`
        : `✅ Found ${framesResult.frames.length} frames!\n\n🎞️ Creating video from images...`

      await ctx.telegram.editMessageText(
        ctx.chat?.id,
        statusMsg.message_id,
        undefined,
        foundMessage
      )

      // Создаем видео из кадров
      const videoResult = await ImageToVideoComposer.createVideoFromImages({
        frames: framesResult.frames,
        telegram_id: ctx.from.id.toString(),
        template_id: framesResult.template_id || 'unknown',
        output_resolution: '1080x1920', // Вертикальный формат для релсов
        fps: 30,
      })

      if (!videoResult.success || !videoResult.video_path) {
        throw new Error(videoResult.error || 'Video creation failed')
      }

      // Обновляем статус
      const sendingMessage = isRu
        ? `🎬 Видео создано! (${videoResult.file_size})\n\n📤 Отправляю в Telegram...`
        : `🎬 Video created! (${videoResult.file_size})\n\n📤 Sending to Telegram...`

      await ctx.telegram.editMessageText(
        ctx.chat?.id,
        statusMsg.message_id,
        undefined,
        sendingMessage
      )

      // Отправляем видео пользователю
      await ctx.replyWithVideo(
        {
          source: videoResult.video_path,
        },
        {
          caption: isRu
            ? `🎬 Ваш AI релс готов!\n\n📊 Статистика:\n• ${framesResult.frames.length} кадров\n• ${videoResult.duration}s длительность\n• ${videoResult.file_size} размер\n\n✨ Создано с помощью FLUX Kontext`
            : `🎬 Your AI reel is ready!\n\n📊 Stats:\n• ${framesResult.frames.length} frames\n• ${videoResult.duration}s duration\n• ${videoResult.file_size} size\n\n✨ Created with FLUX Kontext`,
        }
      )

      // Финальное сообщение
      const successMessage = isRu
        ? '✅ Видео успешно создано и отправлено!'
        : '✅ Video successfully created and sent!'

      await ctx.telegram.editMessageText(
        ctx.chat?.id,
        statusMsg.message_id,
        undefined,
        successMessage
      )
    } catch (error) {
      logger.error('❌ Ошибка создания видео из кадров', {
        telegramId: ctx.from.id,
        error: error instanceof Error ? error.message : String(error),
      })

      const errorMessage = isRu
        ? `❌ Не удалось создать видео из кадров.\n\nОшибка: ${error instanceof Error ? error.message : 'Неизвестная ошибка'}`
        : `❌ Failed to create video from frames.\n\nError: ${error instanceof Error ? error.message : 'Unknown error'}`

      await ctx.reply(errorMessage)
    }
  }
)

// Обработчик возврата в главное меню
reelsGenerationScene.action('go_main_menu', async (ctx: MyContext) => {
  await ctx.answerCbQuery()
  await ctx.scene.enter(ModeEnum.MainMenu)
})

// Выход из сцены
reelsGenerationScene.leave(async (ctx: MyContext) => {
  // Очищаем сессию
  ctx.session.selectedReelsTemplate = undefined
  ctx.session.reelsStep = undefined
  ctx.session.reelsPhoto = undefined
  ctx.session.reelsPrompt = undefined
})
