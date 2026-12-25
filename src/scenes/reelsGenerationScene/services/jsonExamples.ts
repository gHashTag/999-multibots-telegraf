/**
 * 📊 Примеры JSON структур для генерации AI релсов
 *
 * Этот файл демонстрирует техническую логику создания JSON
 * для каждого этапа генерации AI релса
 */

// 🎭 Пример данных шаблона Arthouse Portrait
export const EXAMPLE_TEMPLATE_DATA = {
  id: 'arthouse_portrait',
  title_ru: '🎭 Артхаус Портрет',
  title_en: '🎭 Arthouse Portrait',
  totalFrames: 18,
  totalDuration: 30,
  scenes: [
    {
      id: 'introduction',
      title_ru: 'Знакомство',
      title_en: 'Introduction',
      duration: 5,
      subScenes: [
        {
          id: 'intro_1',
          cameraAngle: 'extreme_wide',
          lighting: 'golden_hour',
          mood: 'mysterious_anticipation',
          duration: 2.0,
          transitionEffect: 'fade_in',
        },
        {
          id: 'intro_2',
          cameraAngle: 'medium_shot',
          lighting: 'dramatic',
          mood: 'contemplative_calm',
          duration: 2.0,
          transitionEffect: 'motion_blur',
        },
        {
          id: 'intro_3',
          cameraAngle: 'close_up',
          lighting: 'soft_natural',
          mood: 'introspective_depth',
          duration: 1.0,
          transitionEffect: 'slow_motion',
        },
      ],
    },
  ],
}

// 📋 Пример JSON параметров для FLUX Kontext (кадр 1)
export const EXAMPLE_FLUX_PARAMS_FRAME_1 = {
  prompt:
    '[camera: extreme wide shot, cinematic composition, environmental context] [lighting: golden hour, warm sunset glow, dramatic shadows] A person in mysterious anticipation mood, cinematic portrait, professional photography. Создать кинематографический портрет с драматическим освещением. Maintain character identity from uploaded photo.',
  mode: 'single',
  imageA:
    'https://api.telegram.org/file/bot123456789:AAHdqTcvbXbxHSVGe-user-avatar.jpg',
  modelType: 'pro',
  telegram_id: '987654321',
  username: 'user_example',
  is_ru: true,
  ctx: 'MyContext_object',
}

// 📋 Пример JSON параметров для FLUX Kontext (кадр 2)
export const EXAMPLE_FLUX_PARAMS_FRAME_2 = {
  prompt:
    '[camera: medium shot, balanced composition, character focus] [lighting: dramatic, high contrast, artistic shadows] A person in contemplative calm mood, cinematic portrait, professional photography. Создать кинематографический портрет с драматическим освещением. Maintain character identity from uploaded photo.',
  mode: 'single',
  imageA:
    'https://api.telegram.org/file/bot123456789:AAHdqTcvbXbxHSVGe-user-avatar.jpg',
  modelType: 'pro',
  telegram_id: '987654321',
  username: 'user_example',
  is_ru: true,
  ctx: 'MyContext_object',
}

// 📋 Пример JSON параметров для FLUX Kontext (кадр 3)
export const EXAMPLE_FLUX_PARAMS_FRAME_3 = {
  prompt:
    '[camera: close-up shot, shallow depth of field, intimate framing] [lighting: soft natural, gentle illumination, subtle highlights] A person in introspective depth mood, cinematic portrait, professional photography. Создать кинематографический портрет с драматическим освещением. Maintain character identity from uploaded photo.',
  mode: 'single',
  imageA:
    'https://api.telegram.org/file/bot123456789:AAHdqTcvbXbxHSVGe-user-avatar.jpg',
  modelType: 'pro',
  telegram_id: '987654321',
  username: 'user_example',
  is_ru: true,
  ctx: 'MyContext_object',
}

// 🖼️ Пример результата генерации кадра
export const EXAMPLE_GENERATED_FRAME = {
  sceneId: 'introduction',
  subSceneId: 'intro_1',
  frameNumber: 1,
  imageUrl: '/uploads/987654321/reels/frame_001.jpg',
  prompt:
    '[camera: extreme wide shot, cinematic composition, environmental context] [lighting: golden hour, warm sunset glow, dramatic shadows] A person in mysterious anticipation mood, cinematic portrait, professional photography. Создать кинематографический портрет с драматическим освещением. Maintain character identity from uploaded photo.',
  cameraAngle: 'extreme_wide',
  lighting: 'golden_hour',
  mood: 'mysterious_anticipation',
  duration: 2.0,
  timestamp: 0, // Начало релса
}

// 📊 Пример полного результата генерации релса
export const EXAMPLE_REEL_RESULT = {
  success: true,
  frames: [
    {
      sceneId: 'introduction',
      subSceneId: 'intro_1',
      frameNumber: 1,
      imageUrl: '/uploads/987654321/reels/frame_001.jpg',
      prompt:
        '[camera: extreme wide shot] [lighting: golden hour] mysterious anticipation mood...',
      cameraAngle: 'extreme_wide',
      lighting: 'golden_hour',
      mood: 'mysterious_anticipation',
      duration: 2.0,
      timestamp: 0,
    },
    {
      sceneId: 'introduction',
      subSceneId: 'intro_2',
      frameNumber: 2,
      imageUrl: '/uploads/987654321/reels/frame_002.jpg',
      prompt:
        '[camera: medium shot] [lighting: dramatic] contemplative calm mood...',
      cameraAngle: 'medium_shot',
      lighting: 'dramatic',
      mood: 'contemplative_calm',
      duration: 2.0,
      timestamp: 2.0,
    },
    {
      sceneId: 'introduction',
      subSceneId: 'intro_3',
      frameNumber: 3,
      imageUrl: '/uploads/987654321/reels/frame_003.jpg',
      prompt:
        '[camera: close-up shot] [lighting: soft natural] introspective depth mood...',
      cameraAngle: 'close_up',
      lighting: 'soft_natural',
      mood: 'introspective_depth',
      duration: 1.0,
      timestamp: 4.0,
    },
    // ... остальные 15 кадров
  ],
  totalFrames: 18,
  totalDuration: 30,
}

// 🔧 Пример технических метаданных шаблона
export const EXAMPLE_TEMPLATE_ANALYSIS = {
  totalFrames: 18,
  totalDuration: 30,
  scenesCount: 6,
  uniqueCameraAngles: [
    'extreme_wide',
    'medium_shot',
    'close_up',
    'extreme_close_up',
    'bird_eye',
    'low_angle',
    'high_angle',
    'dutch_angle',
    'over_shoulder',
    'profile_shot',
    'three_quarter',
    'medium_close_up',
    'medium_wide',
    'wide_shot',
  ],
  uniqueLightingSetups: [
    'golden_hour',
    'dramatic',
    'soft_natural',
    'neon_noir',
    'studio',
    'sunset',
    'morning',
    'candlelight',
  ],
  averageFramesPerScene: 3,
  averageDurationPerFrame: 1.67,
}

// 📡 Пример запроса к Replicate API (как он выглядит внутри)
export const EXAMPLE_REPLICATE_API_REQUEST = {
  version: '2b9fb2b77c3c4b78b8b4b5c9d6f8a0e1c3d5e7f9',
  input: {
    prompt:
      '[camera: extreme wide shot, cinematic composition, environmental context] [lighting: golden hour, warm sunset glow, dramatic shadows] A person in mysterious anticipation mood, cinematic portrait, professional photography. Создать кинематографический портрет с драматическим освещением. Maintain character identity from uploaded photo.',
    input_image:
      'https://api.telegram.org/file/bot123456789:AAHdqTcvbXbxHSVGe-user-avatar.jpg',
    num_outputs: 1,
    aspect_ratio: '9:16', // Формат для релсов
    output_format: 'webp',
    guidance_scale: 3.5,
    num_inference_steps: 28,
    seed: null,
    strength: 0.8,
    output_quality: 90,
  },
}

// 📱 Пример ответа от Replicate API
export const EXAMPLE_REPLICATE_API_RESPONSE = {
  id: 'abc123def456ghi789',
  version: '2b9fb2b77c3c4b78b8b4b5c9d6f8a0e1c3d5e7f9',
  input: {
    prompt:
      '[camera: extreme wide shot, cinematic composition, environmental context] [lighting: golden hour, warm sunset glow, dramatic shadows] A person in mysterious anticipation mood, cinematic portrait, professional photography. Создать кинематографический портрет с драматическим освещением. Maintain character identity from uploaded photo.',
    input_image:
      'https://api.telegram.org/file/bot123456789:AAHdqTcvbXbxHSVGe-user-avatar.jpg',
  },
  output: ['https://replicate.delivery/pbxt/abc123def456/generated_image.webp'],
  status: 'succeeded',
  created_at: '2024-01-15T10:30:00.000Z',
  started_at: '2024-01-15T10:30:05.000Z',
  completed_at: '2024-01-15T10:30:25.000Z',
  logs: 'Starting prediction...\nGenerating image...\nCompleted successfully',
  metrics: {
    predict_time: 20.5,
  },
}

// 🎞️ Пример структуры для сборки видео
export const EXAMPLE_VIDEO_ASSEMBLY_CONFIG = {
  outputPath: '/uploads/987654321/reels/final_reel.mp4',
  format: 'mp4',
  resolution: '1080x1920', // 9:16 для релсов
  fps: 30,
  frames: [
    {
      imagePath: '/uploads/987654321/reels/frame_001.jpg',
      duration: 2.0,
      transitionEffect: 'fade_in',
    },
    {
      imagePath: '/uploads/987654321/reels/frame_002.jpg',
      duration: 2.0,
      transitionEffect: 'motion_blur',
    },
    {
      imagePath: '/uploads/987654321/reels/frame_003.jpg',
      duration: 1.0,
      transitionEffect: 'slow_motion',
    },
    // ... остальные кадры
  ],
  audioTrack: {
    path: '/assets/music/cinematic_background.mp3',
    volume: 0.3,
    fadeIn: 1.0,
    fadeOut: 2.0,
  },
}
