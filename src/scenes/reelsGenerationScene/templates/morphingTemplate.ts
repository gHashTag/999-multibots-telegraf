// 🌀 Шаблон "МОРФИНГ" для создания плавных переходов через Kling 1.6
export interface ReelsSubScene {
  id: string
  duration: number // секунды
  cameraAngle: string
  prompt_ru: string
  prompt_en: string
  lighting: string
  mood: string
  transition?: string
  cinematicMovement?: string
  frameComposition?: string
  morphingType?: 'start_frame' | 'end_frame' | 'transition' // NEW: Тип кадра для морфинга
}

export interface ReelsScene {
  id: string
  title_ru: string
  title_en: string
  description_ru: string
  description_en: string
  duration: number // общая длительность сцены
  subScenes: ReelsSubScene[]
}

// 🎯 МОРФИНГ ШАБЛОН (5 изображений → 5 видео → финальный морфинг)
export const MORPHING_SCENES: ReelsScene[] = [
  {
    id: 'morph_frame_1_base',
    title_ru: 'Базовый образ',
    title_en: 'Base Look',
    description_ru: 'Исходный образ персонажа - отправная точка морфинга',
    description_en: 'Original character look - morphing starting point',
    duration: 3,
    subScenes: [
      {
        id: 'base_look',
        duration: 3,
        cameraAngle: 'front_portrait',
        cinematicMovement: 'static_stable',
        frameComposition: 'consistent_character',
        prompt_ru:
          'естественный базовый образ, консистентная поза, стабильное освещение, исходная точка для морфинга',
        prompt_en:
          'natural base look, consistent pose, stable lighting, morphing starting point',
        lighting: 'consistent_studio',
        mood: 'elegant_evolution',
        morphingType: 'start_frame',
      },
    ],
  },

  {
    id: 'morph_frame_2_subtle',
    title_ru: 'Тонкие изменения',
    title_en: 'Subtle Changes',
    description_ru: 'Легкие изменения в образе - первый шаг трансформации',
    description_en: 'Light changes in appearance - first transformation step',
    duration: 3,
    subScenes: [
      {
        id: 'subtle_change',
        duration: 3,
        cameraAngle: 'front_portrait',
        cinematicMovement: 'static_stable',
        frameComposition: 'consistent_character',
        prompt_ru:
          'тонкие изменения в макияже, слегка другая прическа, та же поза и освещение, готовность к морфингу',
        prompt_en:
          'subtle makeup changes, slightly different hairstyle, same pose and lighting, morphing ready',
        lighting: 'consistent_studio',
        mood: 'gentle_transition',
        morphingType: 'transition',
      },
    ],
  },

  {
    id: 'morph_frame_3_medium',
    title_ru: 'Средние изменения',
    title_en: 'Medium Changes',
    description_ru: 'Заметные изменения в стиле - развитие трансформации',
    description_en: 'Noticeable style changes - transformation development',
    duration: 3,
    subScenes: [
      {
        id: 'medium_change',
        duration: 3,
        cameraAngle: 'front_portrait',
        cinematicMovement: 'static_stable',
        frameComposition: 'consistent_character',
        prompt_ru:
          'заметные изменения в стиле, другой макияж, измененная прическа, консистентная поза, стабильное освещение',
        prompt_en:
          'noticeable style changes, different makeup, altered hairstyle, consistent pose, stable lighting',
        lighting: 'consistent_studio',
        mood: 'confident_transformation',
        morphingType: 'transition',
      },
    ],
  },

  {
    id: 'morph_frame_4_dramatic',
    title_ru: 'Драматические изменения',
    title_en: 'Dramatic Changes',
    description_ru: 'Значительная трансформация образа - кульминация морфинга',
    description_en: 'Significant look transformation - morphing climax',
    duration: 3,
    subScenes: [
      {
        id: 'dramatic_change',
        duration: 3,
        cameraAngle: 'front_portrait',
        cinematicMovement: 'static_stable',
        frameComposition: 'consistent_character',
        prompt_ru:
          'драматическая трансформация, кардинально другой макияж, новая прическа, та же поза и освещение',
        prompt_en:
          'dramatic transformation, radically different makeup, new hairstyle, same pose and lighting',
        lighting: 'consistent_studio',
        mood: 'dramatic_change',
        morphingType: 'transition',
      },
    ],
  },

  {
    id: 'morph_frame_5_final',
    title_ru: 'Финальный образ',
    title_en: 'Final Look',
    description_ru: 'Завершающий образ - конечная точка морфинга',
    description_en: 'Final look - morphing endpoint',
    duration: 3,
    subScenes: [
      {
        id: 'final_look',
        duration: 3,
        cameraAngle: 'front_portrait',
        cinematicMovement: 'static_stable',
        frameComposition: 'consistent_character',
        prompt_ru:
          'финальный трансформированный образ, полностью новый стиль, консистентная поза, стабильное освещение',
        prompt_en:
          'final transformed look, completely new style, consistent pose, stable lighting',
        lighting: 'consistent_studio',
        mood: 'serene_flow',
        morphingType: 'end_frame',
      },
    ],
  },
]

/**
 * 🌀 Генерирует промпт для морфинг-кадра с акцентом на консистентность
 */
export function generateMorphingPrompt(params: {
  scene: any
  subScene: any
  additional_prompt?: string
  userPrompt?: string
  frameNumber?: number
  totalFrames?: number
}): string {
  const {
    scene,
    subScene,
    additional_prompt,
    userPrompt,
    frameNumber = 1,
    totalFrames = 5,
  } = params

  // 🎯 Если есть пользовательский промпт - используем его как базу
  if (userPrompt) {
    return `${userPrompt}. Consistent character positioning, same model, stable lighting, morphing ready, professional photography, 4K quality.`
  }

  // 🌀 Создаем консистентный промпт для морфинга
  let morphPrompt = ''

  if (frameNumber === 1) {
    morphPrompt =
      'Beautiful woman with natural makeup, base look, front facing portrait'
  } else if (frameNumber === 2) {
    morphPrompt =
      'Same woman with slightly enhanced makeup, subtle style change, front facing portrait'
  } else if (frameNumber === 3) {
    morphPrompt =
      'Same woman with noticeable makeup transformation, style evolution, front facing portrait'
  } else if (frameNumber === 4) {
    morphPrompt =
      'Same woman with dramatic makeup change, significant style shift, front facing portrait'
  } else {
    morphPrompt =
      'Same woman with complete style transformation, final glamorous look, front facing portrait'
  }

  // 📝 Финальный промпт с акцентом на консистентность для морфинга
  const finalPrompt = `${morphPrompt}, consistent character positioning, same model identity, stable lighting setup, morphing ready, professional studio photography, 4K quality`

  return finalPrompt
}

// 🌀 Специальная функция для создания морфинг-последовательности
export function getMorphingSequence(): Array<{
  frameNumber: number
  morphingType: string
  description_ru: string
  description_en: string
}> {
  return [
    {
      frameNumber: 1,
      morphingType: 'start_frame',
      description_ru: 'Базовый образ - исходная точка',
      description_en: 'Base look - starting point',
    },
    {
      frameNumber: 2,
      morphingType: 'transition',
      description_ru: 'Тонкие изменения - первый переход',
      description_en: 'Subtle changes - first transition',
    },
    {
      frameNumber: 3,
      morphingType: 'transition',
      description_ru: 'Средние изменения - развитие',
      description_en: 'Medium changes - development',
    },
    {
      frameNumber: 4,
      morphingType: 'transition',
      description_ru: 'Драматические изменения - кульминация',
      description_en: 'Dramatic changes - climax',
    },
    {
      frameNumber: 5,
      morphingType: 'end_frame',
      description_ru: 'Финальный образ - конечная точка',
      description_en: 'Final look - endpoint',
    },
  ]
}
