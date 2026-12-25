// 💄 Косметический шаблон "COCOAGE Beauty" для рекламы косметики
export interface ReelsSubScene {
  id: string
  duration: number // секунды
  cameraAngle: string
  prompt_ru: string
  prompt_en: string
  lighting: string
  mood: string
  transition?: string
  cinematicMovement?: string // NEW: Cinematic camera movement
  frameComposition?: string // NEW: Professional frame composition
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

// 🎬 LUXURY CINEMATIC CAMERA MOVEMENTS (Professional Film Techniques)
export const LUXURY_CAMERA_MOVEMENTS = {
  dolly_in_intimate:
    '[cinematic: slow dolly in, intimate beauty reveal, professional tracking shot]',
  crane_down_majestic:
    '[cinematic: elegant crane down movement, majestic reveal, luxury cinematography]',
  gimbal_float_ethereal:
    '[cinematic: smooth gimbal float around subject, ethereal movement, weightless beauty]',
  rack_focus_dramatic:
    '[cinematic: rack focus pull, dramatic depth transition, luxury film technique]',
  slider_glide_silky:
    '[cinematic: horizontal slider glide, silky smooth movement, premium cinematography]',
  tilt_up_empowering:
    '[cinematic: slow tilt up reveal, empowering angle, confident beauty cinematography]',
  orbit_360_mesmerizing:
    '[cinematic: 360-degree orbital movement, mesmerizing flow, high-end film production]',
  push_in_intense:
    '[cinematic: intense push-in shot, emotional connection, luxury commercial style]',
  pull_back_reveal:
    '[cinematic: dramatic pull back reveal, grand unveiling, premium brand cinematography]',
  whip_pan_dynamic:
    '[cinematic: controlled whip pan transition, dynamic energy, modern luxury aesthetic]',
}

// 🎭 PROFESSIONAL FRAME COMPOSITIONS (Luxury Brand Standards)
export const LUXURY_COMPOSITIONS = {
  golden_ratio_portrait:
    '[composition: golden ratio portrait, luxury brand framing, premium aesthetic balance]',
  rule_thirds_dynamic:
    '[composition: rule of thirds dynamic, professional commercial framing, high-end layout]',
  center_weighted_power:
    '[composition: center-weighted power composition, luxury brand dominance, premium focus]',
  negative_space_elegant:
    '[composition: elegant negative space, minimalist luxury, sophisticated framing]',
  symmetrical_perfection:
    '[composition: perfect symmetrical balance, luxury brand precision, flawless geometry]',
  leading_lines_flow:
    '[composition: leading lines flow, premium visual journey, luxury brand storytelling]',
}

// 💄 LUXURY BEAUTY CAMERA ANGLES (Enhanced Cinematic)
export const COSMETICS_CAMERA_ANGLES = {
  macro_beauty_extreme:
    '[camera: extreme macro beauty shot, skin texture perfection, luxury cosmetics detail]',
  dutch_angle_editorial:
    '[camera: subtle dutch angle, editorial luxury style, high-fashion beauty cinematography]',
  low_angle_empowering:
    '[camera: low angle empowering shot, confident beauty, luxury brand authority]',
  high_angle_ethereal:
    '[camera: high angle ethereal beauty, dreamy luxury aesthetic, premium brand mystique]',
  profile_silhouette_dramatic:
    '[camera: dramatic profile silhouette, luxury brand sophistication, cinematic beauty]',
  over_shoulder_intimate:
    '[camera: over shoulder intimate angle, personal luxury experience, premium connection]',
  reflection_mirror_artistic:
    '[camera: artistic mirror reflection, luxury beauty ritual, sophisticated cinematography]',
  product_hero_luxurious:
    '[camera: hero product shot, luxurious presentation, premium brand showcase]',
  lifestyle_aspirational:
    '[camera: aspirational lifestyle angle, luxury living, premium brand lifestyle]',
  close_up_mesmerizing:
    '[camera: mesmerizing close-up, hypnotic beauty, luxury brand enchantment]',
}

// ✨ LUXURY LIGHTING SETUPS (Professional Cinematography)
export const COSMETICS_LIGHTING = {
  rembrandt_classic:
    'Rembrandt lighting setup, classic luxury portrait, professional beauty cinematography, premium brand elegance',
  butterfly_glamour:
    'butterfly lighting glamour, Hollywood luxury style, high-end beauty cinematography, premium sophistication',
  rim_light_ethereal:
    'ethereal rim lighting, luxury brand mystique, premium beauty cinematography, sophisticated glow',
  three_point_perfect:
    'perfect three-point lighting, luxury commercial standard, premium beauty cinematography, flawless illumination',
  natural_luxury_soft:
    'soft natural luxury lighting, premium organic beauty, high-end cinematography, sophisticated naturalness',
  dramatic_chiaroscuro:
    'dramatic chiaroscuro lighting, luxury brand intensity, premium beauty cinematography, artistic sophistication',
  golden_hour_premium:
    'premium golden hour lighting, luxury brand warmth, high-end beauty cinematography, expensive glow',
  studio_perfection:
    'studio perfection lighting, luxury commercial grade, premium beauty cinematography, flawless precision',
}

// 🎯 LUXURY COCOAGE CINEMATIC TEMPLATE (6 кадров за 15 секунд)
export const COCOAGE_BEAUTY_SCENES: ReelsScene[] = [
  {
    id: 'scene_1_grand_entrance',
    title_ru: 'Грандиозное появление',
    title_en: 'Grand Entrance',
    description_ru: 'Кинематографическое представление COCOAGE',
    description_en: 'Cinematic COCOAGE presentation',
    duration: 5,
    subScenes: [
      {
        id: 'entrance_1_majestic',
        duration: 2.5,
        cameraAngle: 'low_angle_empowering',
        cinematicMovement: 'crane_down_majestic',
        frameComposition: 'center_weighted_power',
        prompt_ru:
          'величественная модель в роскошном черном наряде COCOAGE, королевская осанка, безупречный макияж, аура власти и элегантности',
        prompt_en:
          'majestic model in luxurious black COCOAGE attire, regal posture, flawless makeup, aura of power and elegance',
        lighting: 'dramatic_chiaroscuro',
        mood: 'imperial_luxury',
        transition: 'cinematic_fade_in',
      },
      {
        id: 'entrance_2_intimate',
        duration: 2.5,
        cameraAngle: 'macro_beauty_extreme',
        cinematicMovement: 'dolly_in_intimate',
        frameComposition: 'golden_ratio_portrait',
        prompt_ru:
          'гипнотический крупный план глаз, совершенная кожа как шелк, драгоценный макияж COCOAGE, магнетический взгляд',
        prompt_en:
          'hypnotic extreme close-up of eyes, silk-perfect skin, precious COCOAGE makeup, magnetic gaze',
        lighting: 'butterfly_glamour',
        mood: 'mesmerizing_beauty',
      },
    ],
  },

  {
    id: 'scene_2_artistic_ritual',
    title_ru: 'Художественный ритуал',
    title_en: 'Artistic Ritual',
    description_ru: 'Кинематографический процесс преображения',
    description_en: 'Cinematic transformation process',
    duration: 5,
    subScenes: [
      {
        id: 'ritual_1_product_ballet',
        duration: 2.5,
        cameraAngle: 'product_hero_luxurious',
        cinematicMovement: 'gimbal_float_ethereal',
        frameComposition: 'negative_space_elegant',
        prompt_ru:
          'балет косметических продуктов COCOAGE в воздухе, золотые текстуры, левитирующая красота, магия роскоши',
        prompt_en:
          'ballet of COCOAGE cosmetic products in air, golden textures, levitating beauty, luxury magic',
        lighting: 'rim_light_ethereal',
        mood: 'ethereal_luxury',
      },
      {
        id: 'ritual_2_mirror_poetry',
        duration: 2.5,
        cameraAngle: 'reflection_mirror_artistic',
        cinematicMovement: 'slider_glide_silky',
        frameComposition: 'symmetrical_perfection',
        prompt_ru:
          'поэзия отражений в зеркале, изящные руки создают искусство макияжа, танец кистей COCOAGE, симфония красоты',
        prompt_en:
          'poetry of mirror reflections, graceful hands creating makeup art, COCOAGE brush dance, beauty symphony',
        lighting: 'three_point_perfect',
        mood: 'artistic_elegance',
      },
    ],
  },

  {
    id: 'scene_3_triumphant_reveal',
    title_ru: 'Триумфальное откровение',
    title_en: 'Triumphant Revelation',
    description_ru: 'Кинематографический финал преображения',
    description_en: 'Cinematic transformation finale',
    duration: 5,
    subScenes: [
      {
        id: 'reveal_1_goddess',
        duration: 2.5,
        cameraAngle: 'profile_silhouette_dramatic',
        cinematicMovement: 'orbit_360_mesmerizing',
        frameComposition: 'rule_thirds_dynamic',
        prompt_ru:
          'силуэт богини красоты, драматический профиль, скульптурные скулы, COCOAGE как корона совершенства',
        prompt_en:
          'goddess of beauty silhouette, dramatic profile, sculptural cheekbones, COCOAGE as crown of perfection',
        lighting: 'rembrandt_classic',
        mood: 'divine_transformation',
      },
      {
        id: 'reveal_2_apotheosis',
        duration: 2.5,
        cameraAngle: 'close_up_mesmerizing',
        cinematicMovement: 'pull_back_reveal',
        frameComposition: 'golden_ratio_portrait',
        prompt_ru:
          'апофеоз красоты, лучезарное лицо как произведение искусства, логотип COCOAGE в золотом сиянии, торжество совершенства',
        prompt_en:
          'apotheosis of beauty, radiant face as masterpiece art, COCOAGE logo in golden radiance, triumph of perfection',
        lighting: 'golden_hour_premium',
        mood: 'triumphant_perfection',
        transition: 'luxury_fade_out',
      },
    ],
  },
]

/**
 * 🎬 Генерирует кинематографический промпт в стиле Enhancor Multi-Shot для косметической рекламы COCOAGE
 * Работает ТОЛЬКО с фото модели (без логотипа)
 */
export function generateCosmeticsPrompt(params: {
  scene: any
  subScene: any
  additional_prompt?: string
  userPrompt?: string // Пользовательский промпт имеет приоритет
  frameNumber?: number
  totalFrames?: number
}): string {
  const {
    scene,
    subScene,
    additional_prompt,
    userPrompt,
    frameNumber = 1,
    totalFrames = 6,
  } = params

  // 🎯 Если есть пользовательский промпт в формате Multi-Shot - используем его
  if (
    userPrompt &&
    (userPrompt.includes('[Cut to]') || userPrompt.includes('Multiple shots'))
  ) {
    return `${userPrompt}. Professional luxury COCOAGE cosmetics, maintain character identity from uploaded photo.`
  }

  // 🎬 Создаем уникальный кадр в последовательности Multi-Shot
  let multiShotPrompt = ''

  // 🎯 КАЖДЫЙ КАДР = ОДНА ДЕВУШКА в ОДНОМ ракурсе (НЕ коллаж!)
  let promptRu = ''
  let promptEn = ''

  if (frameNumber === 1) {
    promptRu = `Красивая девушка наносит тональный крем кистью, средний план`
    promptEn = `Beautiful woman applying foundation with makeup brush, medium shot`
  } else if (frameNumber === 2) {
    promptRu = `Та же девушка наносит тени с точностью, крупный план`
    promptEn = `Same woman applying eyeshadow with precision, close-up shot`
  } else if (frameNumber === 3) {
    promptRu = `Та же девушка смотрит в зеркало, план через плечо`
    promptEn = `Same woman looking in mirror, over-shoulder shot`
  } else if (frameNumber === 4) {
    promptRu = `Та же девушка нежно касается лица, профиль`
    promptEn = `Same woman touching her face gently, profile shot`
  } else if (frameNumber === 5) {
    promptRu = `Та же девушка грациозно поворачивается, три четверти`
    promptEn = `Same woman turning gracefully, three-quarter view shot`
  } else {
    promptRu = `Та же девушка с идеальным макияжем, крупный план красоты`
    promptEn = `Same woman's face with perfect makeup, beauty close-up shot`
  }

  // 📝 Финальный промпт (ТОЛЬКО АНГЛИЙСКИЙ для API)
  const finalPrompt = `${promptEn}, ${subScene.cameraAngle}, ${subScene.lighting}, ${subScene.mood}, luxury cosmetics photography, professional studio lighting, 4K quality`

  console.log(`
🎬 КАДР ${frameNumber}/${totalFrames} - СОГЛАСОВАНИЕ ПРОМПТА:

📝 РУССКИЙ: ${promptRu}
📝 ENGLISH: ${promptEn}

🎥 КИНЕМАТОГРАФИЯ: ${subScene.cameraAngle}, ${subScene.lighting}, ${subScene.mood}
🎨 ФИНАЛЬНЫЙ ПРОМПТ: ${finalPrompt}

⚠️  ВАЖНО: Один кадр = одна девушка!
  `)

  multiShotPrompt = finalPrompt

  // 🎭 Добавляем кинематографические детали
  const cameraDetails = getCameraDetailsForSubScene(subScene)
  const lightingMood = `in ${subScene.lighting} lighting with ${subScene.mood} mood`

  return `${multiShotPrompt} ${cameraDetails} ${lightingMood}. Professional luxury cosmetics photography, maintain character identity from uploaded photo.`
}

/**
 * 🎭 Получает действие для сцены в Multi-Shot формате
 */
function getActionForScene(scene: any, subScene: any): string {
  const actions = {
    scene_1_grand_entrance: [
      'applies luxurious COCOAGE foundation with elegant movements',
      'looks confidently in the mirror with perfect skin',
    ],
    scene_2_artistic_ritual: [
      'delicately applies COCOAGE eyeshadow with precision',
      'touches her face admiring the flawless makeup',
    ],
    scene_3_triumphant_reveal: [
      'turns gracefully showing her transformed beauty',
      'smiles radiantly with complete COCOAGE look',
    ],
  }

  const sceneActions = actions[scene.id as keyof typeof actions] || [
    'poses elegantly',
  ]
  const randomAction =
    sceneActions[Math.floor(Math.random() * sceneActions.length)]

  return randomAction
}

/**
 * 🎥 Получает детали камеры для подсцены
 */
function getCameraDetailsForSubScene(subScene: any): string {
  const cameraMap = {
    low_angle_empowering: '[Low-angle shot]',
    macro_beauty_extreme: '[Extreme close-up]',
    product_hero_luxurious: '[Wide shot]',
    reflection_mirror_artistic: '[Over-the-shoulder]',
    profile_silhouette_dramatic: '[Tracking shot]',
    close_up_mesmerizing: '[Close-up]',
  }

  return (
    cameraMap[subScene.cameraAngle as keyof typeof cameraMap] || '[Medium shot]'
  )
}

// 📊 Функции подсчета
export function getCosmeticsFrameCount(): number {
  return COCOAGE_BEAUTY_SCENES.reduce((total, scene) => {
    return total + scene.subScenes.length
  }, 0)
}

export function getCosmeticsDuration(): number {
  return COCOAGE_BEAUTY_SCENES.reduce((total, scene) => {
    return total + scene.duration
  }, 0)
}
