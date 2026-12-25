// Продвинутый шаблон "Артхаус Портрет" для 30-секундных релсов
export interface ReelsSubScene {
  id: string
  duration: number // секунды
  cameraAngle: string
  prompt_ru: string
  prompt_en: string
  lighting: string
  mood: string
  transition?: string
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

// Расширенные углы камеры
export const CAMERA_ANGLES = {
  extreme_close_up:
    '[camera: extreme close-up shot, shallow depth of field, dramatic lighting]',
  close_up:
    '[camera: close-up shot, cinematic lighting, shallow depth of field]',
  medium_close_up:
    '[camera: medium close-up shot, upper body, professional framing]',
  medium_shot:
    '[camera: medium shot, balanced composition, professional lighting]',
  medium_wide:
    '[camera: medium wide shot, contextual environment, dynamic framing]',
  wide_shot:
    '[camera: wide establishing shot, environmental context, cinematic composition]',
  extreme_wide: '[camera: extreme wide shot, full environment, epic scale]',
  bird_eye: "[camera: bird's eye view, top-down angle, artistic perspective]",
  low_angle:
    '[camera: low angle shot, dramatic upward perspective, powerful composition]',
  high_angle: '[camera: high angle shot, looking down, intimate perspective]',
  dutch_angle: '[camera: dutch angle, tilted composition, dynamic tension]',
  over_shoulder: '[camera: over shoulder shot, intimate conversation angle]',
  profile_shot: '[camera: profile shot, side angle, elegant silhouette]',
  three_quarter: '[camera: three quarter angle, classic portrait composition]',
}

// Настройки освещения
export const LIGHTING_SETUPS = {
  golden_hour: 'golden hour lighting, warm amber tones, soft shadows',
  dramatic: 'dramatic chiaroscuro lighting, strong contrast, deep shadows',
  soft_natural: 'soft natural lighting, diffused sunlight, gentle shadows',
  neon_noir: 'neon noir lighting, colorful city lights, moody atmosphere',
  studio: 'professional studio lighting, clean setup, balanced exposure',
  sunset: 'sunset backlighting, rim light, romantic atmosphere',
  morning: 'early morning light, fresh and bright, optimistic mood',
  candlelight: 'warm candlelight, intimate atmosphere, flickering shadows',
}

// 6 основных сцен для 30-секундного релса
export const ARTHOUSE_TEMPLATE_SCENES: ReelsScene[] = [
  {
    id: 'scene_1_introduction',
    title_ru: 'Знакомство',
    title_en: 'Introduction',
    description_ru: 'Первое впечатление и установление характера',
    description_en: 'First impression and character establishment',
    duration: 5,
    subScenes: [
      {
        id: 'intro_1',
        duration: 1.5,
        cameraAngle: 'extreme_wide',
        prompt_ru:
          'устанавливающий кадр, персонаж в окружении, создание атмосферы',
        prompt_en:
          'establishing shot, character in environment, setting the mood',
        lighting: 'golden_hour',
        mood: 'mysterious_introduction',
        transition: 'fade_in',
      },
      {
        id: 'intro_2',
        duration: 2,
        cameraAngle: 'medium_shot',
        prompt_ru:
          'первый взгляд на персонажа, уверенная поза, харизматичный образ',
        prompt_en:
          'first look at character, confident pose, charismatic presence',
        lighting: 'dramatic',
        mood: 'confident_reveal',
      },
      {
        id: 'intro_3',
        duration: 1.5,
        cameraAngle: 'close_up',
        prompt_ru: 'выразительные глаза, легкая улыбка, притягательный взгляд',
        prompt_en: 'expressive eyes, subtle smile, captivating gaze',
        lighting: 'soft_natural',
        mood: 'intimate_connection',
      },
    ],
  },

  {
    id: 'scene_2_character_depth',
    title_ru: 'Глубина характера',
    title_en: 'Character Depth',
    description_ru: 'Раскрытие внутреннего мира персонажа',
    description_en: "Revealing character's inner world",
    duration: 5,
    subScenes: [
      {
        id: 'depth_1',
        duration: 1.5,
        cameraAngle: 'profile_shot',
        prompt_ru:
          'задумчивый профиль, взгляд в сторону, философское настроение',
        prompt_en: 'thoughtful profile, looking away, philosophical mood',
        lighting: 'sunset',
        mood: 'contemplative',
      },
      {
        id: 'depth_2',
        duration: 2,
        cameraAngle: 'three_quarter',
        prompt_ru: 'сложные эмоции на лице, внутренняя борьба, человечность',
        prompt_en: 'complex emotions on face, inner struggle, humanity',
        lighting: 'dramatic',
        mood: 'emotional_complexity',
      },
      {
        id: 'depth_3',
        duration: 1.5,
        cameraAngle: 'extreme_close_up',
        prompt_ru: 'микроэмоции, тонкие изменения выражения, душевная глубина',
        prompt_en: 'micro-expressions, subtle facial changes, emotional depth',
        lighting: 'candlelight',
        mood: 'intimate_vulnerability',
      },
    ],
  },

  {
    id: 'scene_3_dynamic_movement',
    title_ru: 'Динамичное движение',
    title_en: 'Dynamic Movement',
    description_ru: 'Энергичная сцена с движением и действием',
    description_en: 'Energetic scene with movement and action',
    duration: 5,
    subScenes: [
      {
        id: 'movement_1',
        duration: 1,
        cameraAngle: 'low_angle',
        prompt_ru: 'динамичное движение, мощная поза, энергия снизу вверх',
        prompt_en: 'dynamic movement, powerful pose, energy from below',
        lighting: 'dramatic',
        mood: 'powerful_energy',
      },
      {
        id: 'movement_2',
        duration: 2,
        cameraAngle: 'dutch_angle',
        prompt_ru:
          'креативный наклон, нестандартная композиция, художественное движение',
        prompt_en:
          'creative tilt, unconventional composition, artistic movement',
        lighting: 'neon_noir',
        mood: 'creative_chaos',
      },
      {
        id: 'movement_3',
        duration: 1.5,
        cameraAngle: 'medium_wide',
        prompt_ru:
          'плавный переход движения, грациозность, контролируемая энергия',
        prompt_en:
          'smooth movement transition, gracefulness, controlled energy',
        lighting: 'studio',
        mood: 'elegant_control',
      },
      {
        id: 'movement_4',
        duration: 0.5,
        cameraAngle: 'bird_eye',
        prompt_ru: 'завершающий взгляд сверху, художественная точка',
        prompt_en: 'final overhead view, artistic punctuation',
        lighting: 'golden_hour',
        mood: 'artistic_conclusion',
      },
    ],
  },

  {
    id: 'scene_4_emotional_peak',
    title_ru: 'Эмоциональный пик',
    title_en: 'Emotional Peak',
    description_ru: 'Кульминационный момент с максимальной эмоциональностью',
    description_en: 'Climactic moment with maximum emotional intensity',
    duration: 5,
    subScenes: [
      {
        id: 'peak_1',
        duration: 2,
        cameraAngle: 'close_up',
        prompt_ru:
          'пиковая эмоция, интенсивный взгляд, максимальная выразительность',
        prompt_en: 'peak emotion, intense gaze, maximum expressiveness',
        lighting: 'dramatic',
        mood: 'emotional_climax',
      },
      {
        id: 'peak_2',
        duration: 1.5,
        cameraAngle: 'extreme_close_up',
        prompt_ru:
          'детали эмоции, слезы радости или печали, человеческая правда',
        prompt_en: 'emotion details, tears of joy or sorrow, human truth',
        lighting: 'soft_natural',
        mood: 'raw_humanity',
      },
      {
        id: 'peak_3',
        duration: 1.5,
        cameraAngle: 'medium_close_up',
        prompt_ru: 'освобождение эмоции, катарсис, внутреннее преображение',
        prompt_en: 'emotional release, catharsis, inner transformation',
        lighting: 'golden_hour',
        mood: 'transformative_release',
      },
    ],
  },

  {
    id: 'scene_5_artistic_interlude',
    title_ru: 'Художественная интерлюдия',
    title_en: 'Artistic Interlude',
    description_ru: 'Творческая пауза с необычными ракурсами',
    description_en: 'Creative pause with unusual angles',
    duration: 5,
    subScenes: [
      {
        id: 'artistic_1',
        duration: 1.5,
        cameraAngle: 'high_angle',
        prompt_ru: 'взгляд сверху вниз, уязвимость и сила одновременно',
        prompt_en: 'looking down, vulnerability and strength combined',
        lighting: 'morning',
        mood: 'vulnerable_strength',
      },
      {
        id: 'artistic_2',
        duration: 2,
        cameraAngle: 'over_shoulder',
        prompt_ru: 'таинственная перспектива, что скрывается за плечом',
        prompt_en: 'mysterious perspective, what hides behind the shoulder',
        lighting: 'neon_noir',
        mood: 'mysterious_depth',
      },
      {
        id: 'artistic_3',
        duration: 1.5,
        cameraAngle: 'profile_shot',
        prompt_ru:
          'идеальный силуэт, скульптурная красота, вечная элегантность',
        prompt_en: 'perfect silhouette, sculptural beauty, timeless elegance',
        lighting: 'sunset',
        mood: 'timeless_beauty',
      },
    ],
  },

  {
    id: 'scene_6_resolution',
    title_ru: 'Завершение',
    title_en: 'Resolution',
    description_ru: 'Финальный аккорд и завершение истории',
    description_en: 'Final chord and story conclusion',
    duration: 5,
    subScenes: [
      {
        id: 'resolution_1',
        duration: 2,
        cameraAngle: 'medium_shot',
        prompt_ru:
          'спокойная уверенность, достигнутая гармония, внутренний покой',
        prompt_en: 'calm confidence, achieved harmony, inner peace',
        lighting: 'soft_natural',
        mood: 'peaceful_resolution',
      },
      {
        id: 'resolution_2',
        duration: 1.5,
        cameraAngle: 'close_up',
        prompt_ru: 'мудрая улыбка, понимание жизни, завершенность пути',
        prompt_en: 'wise smile, life understanding, completed journey',
        lighting: 'golden_hour',
        mood: 'wise_completion',
      },
      {
        id: 'resolution_3',
        duration: 1.5,
        cameraAngle: 'wide_shot',
        prompt_ru:
          'финальный кадр, персонаж в гармонии с миром, вечность момента',
        prompt_en:
          'final frame, character in harmony with world, eternal moment',
        lighting: 'sunset',
        mood: 'eternal_harmony',
        transition: 'fade_out',
      },
    ],
  },
]

// Функция генерации полного промпта для подсцены
export function generateSubScenePrompt(
  subScene: ReelsSubScene,
  basePrompt: string,
  isRu: boolean
): string {
  const cameraPrefix =
    CAMERA_ANGLES[subScene.cameraAngle as keyof typeof CAMERA_ANGLES] ||
    CAMERA_ANGLES.medium_shot
  const lighting =
    LIGHTING_SETUPS[subScene.lighting as keyof typeof LIGHTING_SETUPS] ||
    LIGHTING_SETUPS.soft_natural
  const scenePrompt = isRu ? subScene.prompt_ru : subScene.prompt_en

  return `${cameraPrefix} consistent character from reference photo, ${scenePrompt}. ${lighting}. ${basePrompt}. Cinematic quality, professional photography, arthouse aesthetic, film grain, color graded.`
}

// Функция подсчета общего количества кадров
export function getTotalFrameCount(): number {
  return ARTHOUSE_TEMPLATE_SCENES.reduce((total, scene) => {
    return total + scene.subScenes.length
  }, 0)
}

// Функция получения общей длительности
export function getTotalDuration(): number {
  return ARTHOUSE_TEMPLATE_SCENES.reduce((total, scene) => {
    return total + scene.duration
  }, 0)
}
