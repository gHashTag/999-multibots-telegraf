import {
  ReelsScene,
  CAMERA_ANGLES,
  LIGHTING_SETUPS,
  generateSubScenePrompt,
} from './artHouseTemplate'

// Шаблон "Драматический монолог" - более интимный и эмоциональный
export const DRAMATIC_MONOLOGUE_SCENES: ReelsScene[] = [
  {
    id: 'scene_1_silence',
    title_ru: 'Тишина',
    title_en: 'Silence',
    description_ru: 'Момент тишины перед откровением',
    description_en: 'Moment of silence before revelation',
    duration: 5,
    subScenes: [
      {
        id: 'silence_1',
        duration: 2,
        cameraAngle: 'wide_shot',
        prompt_ru:
          'одиночная фигура в тишине, подготовка к откровению, момент перед бурей',
        prompt_en:
          'solitary figure in silence, preparing for revelation, calm before the storm',
        lighting: 'soft_natural',
        mood: 'contemplative_silence',
      },
      {
        id: 'silence_2',
        duration: 2,
        cameraAngle: 'medium_shot',
        prompt_ru: 'внутренняя концентрация, сбор мыслей, глубокое дыхание',
        prompt_en: 'inner concentration, gathering thoughts, deep breathing',
        lighting: 'golden_hour',
        mood: 'focused_preparation',
      },
      {
        id: 'silence_3',
        duration: 1,
        cameraAngle: 'close_up',
        prompt_ru: 'решимость в глазах, готовность говорить правду',
        prompt_en: 'determination in eyes, readiness to speak truth',
        lighting: 'dramatic',
        mood: 'determined_resolve',
      },
    ],
  },

  {
    id: 'scene_2_first_words',
    title_ru: 'Первые слова',
    title_en: 'First Words',
    description_ru: 'Начало важного разговора',
    description_en: 'Beginning of important conversation',
    duration: 5,
    subScenes: [
      {
        id: 'words_1',
        duration: 1.5,
        cameraAngle: 'extreme_close_up',
        prompt_ru: 'первые слова на губах, трепет перед признанием',
        prompt_en: 'first words on lips, trembling before confession',
        lighting: 'candlelight',
        mood: 'vulnerable_beginning',
      },
      {
        id: 'words_2',
        duration: 2,
        cameraAngle: 'three_quarter',
        prompt_ru: 'открытая поза, честность в жестах, искренность',
        prompt_en: 'open posture, honesty in gestures, sincerity',
        lighting: 'morning',
        mood: 'honest_openness',
      },
      {
        id: 'words_3',
        duration: 1.5,
        cameraAngle: 'profile_shot',
        prompt_ru: 'профиль говорящего, сила убеждения, красота истины',
        prompt_en: "speaker's profile, power of conviction, beauty of truth",
        lighting: 'sunset',
        mood: 'powerful_truth',
      },
    ],
  },

  {
    id: 'scene_3_emotional_build',
    title_ru: 'Нарастание эмоций',
    title_en: 'Emotional Build',
    description_ru: 'Постепенное усиление чувств',
    description_en: 'Gradual intensification of feelings',
    duration: 5,
    subScenes: [
      {
        id: 'build_1',
        duration: 1,
        cameraAngle: 'low_angle',
        prompt_ru: 'растущая сила, уверенность набирает обороты',
        prompt_en: 'growing strength, confidence gaining momentum',
        lighting: 'dramatic',
        mood: 'rising_power',
      },
      {
        id: 'build_2',
        duration: 2,
        cameraAngle: 'dutch_angle',
        prompt_ru: 'эмоциональный дисбаланс, страсть берет верх',
        prompt_en: 'emotional imbalance, passion taking over',
        lighting: 'neon_noir',
        mood: 'passionate_chaos',
      },
      {
        id: 'build_3',
        duration: 1.5,
        cameraAngle: 'over_shoulder',
        prompt_ru: 'интимная перспектива чувств, близость переживания',
        prompt_en: 'intimate perspective of feelings, closeness of experience',
        lighting: 'candlelight',
        mood: 'intimate_intensity',
      },
      {
        id: 'build_4',
        duration: 0.5,
        cameraAngle: 'extreme_close_up',
        prompt_ru: 'момент взрыва эмоций, кульминация чувств',
        prompt_en: 'moment of emotional explosion, climax of feelings',
        lighting: 'dramatic',
        mood: 'emotional_explosion',
      },
    ],
  },

  {
    id: 'scene_4_climax_moment',
    title_ru: 'Кульминация',
    title_en: 'Climax',
    description_ru: 'Пик эмоционального напряжения',
    description_en: 'Peak of emotional tension',
    duration: 5,
    subScenes: [
      {
        id: 'climax_1',
        duration: 2.5,
        cameraAngle: 'close_up',
        prompt_ru: 'максимальная эмоциональная отдача, душа нараспашку',
        prompt_en: 'maximum emotional output, soul wide open',
        lighting: 'dramatic',
        mood: 'soul_revelation',
      },
      {
        id: 'climax_2',
        duration: 1.5,
        cameraAngle: 'high_angle',
        prompt_ru: 'уязвимость в момент пика, красота человеческой слабости',
        prompt_en: 'vulnerability at peak moment, beauty of human weakness',
        lighting: 'soft_natural',
        mood: 'beautiful_vulnerability',
      },
      {
        id: 'climax_3',
        duration: 1,
        cameraAngle: 'bird_eye',
        prompt_ru: 'момент истины с высоты, перспектива вечности',
        prompt_en: 'moment of truth from above, perspective of eternity',
        lighting: 'golden_hour',
        mood: 'eternal_truth',
      },
    ],
  },

  {
    id: 'scene_5_aftermath',
    title_ru: 'Последствия',
    title_en: 'Aftermath',
    description_ru: 'Что остается после откровения',
    description_en: 'What remains after revelation',
    duration: 5,
    subScenes: [
      {
        id: 'aftermath_1',
        duration: 2,
        cameraAngle: 'medium_close_up',
        prompt_ru:
          'опустошение после эмоционального выплеска, катартическое облегчение',
        prompt_en: 'emptiness after emotional outburst, cathartic relief',
        lighting: 'morning',
        mood: 'cathartic_emptiness',
      },
      {
        id: 'aftermath_2',
        duration: 2,
        cameraAngle: 'profile_shot',
        prompt_ru: 'новое понимание себя, изменившийся взгляд на мир',
        prompt_en: 'new self-understanding, changed view of the world',
        lighting: 'soft_natural',
        mood: 'transformed_perspective',
      },
      {
        id: 'aftermath_3',
        duration: 1,
        cameraAngle: 'medium_wide',
        prompt_ru: 'принятие новой реальности, готовность к переменам',
        prompt_en: 'acceptance of new reality, readiness for change',
        lighting: 'sunset',
        mood: 'accepting_change',
      },
    ],
  },

  {
    id: 'scene_6_new_beginning',
    title_ru: 'Новое начало',
    title_en: 'New Beginning',
    description_ru: 'Рождение из пепла прошлого',
    description_en: 'Birth from ashes of the past',
    duration: 5,
    subScenes: [
      {
        id: 'beginning_1',
        duration: 1.5,
        cameraAngle: 'close_up',
        prompt_ru: 'новая надежда в глазах, свет будущего',
        prompt_en: 'new hope in eyes, light of the future',
        lighting: 'golden_hour',
        mood: 'hopeful_dawn',
      },
      {
        id: 'beginning_2',
        duration: 2,
        cameraAngle: 'three_quarter',
        prompt_ru: 'уверенная поза нового человека, сила изменений',
        prompt_en: 'confident pose of new person, power of transformation',
        lighting: 'studio',
        mood: 'confident_transformation',
      },
      {
        id: 'beginning_3',
        duration: 1.5,
        cameraAngle: 'extreme_wide',
        prompt_ru: 'готовность к новому пути, безграничные возможности',
        prompt_en: 'readiness for new path, limitless possibilities',
        lighting: 'morning',
        mood: 'limitless_future',
        transition: 'fade_out',
      },
    ],
  },
]

// Функции для работы с шаблоном драматического монолога
export function getDramaticMonologueFrameCount(): number {
  return DRAMATIC_MONOLOGUE_SCENES.reduce((total, scene) => {
    return total + scene.subScenes.length
  }, 0)
}

export function getDramaticMonologueDuration(): number {
  return DRAMATIC_MONOLOGUE_SCENES.reduce((total, scene) => {
    return total + scene.duration
  }, 0)
}
