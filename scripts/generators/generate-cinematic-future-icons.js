#!/usr/bin/env node

/**
 * 🎬🎧 КИНЕМАТОГРАФИЧЕСКИЕ DJ AI ИКОНЫ БУДУЩЕГО v4.0
 * 
 * В СТИЛЕ ТВОЕГО КАЧЕСТВЕННОГО СКРИПТА:
 * - Глубокие детализированные промпты как в кино
 * - Правильный стиль DJ икон с белой накидкой
 * - 8 рук у каждого DJ святого 
 * - Смотрят ВПЕРЕД на зрителя
 * - Разные цвета: женщина холодные, мужчина теплые
 * - Сакральная геометрия "AI" между ними
 * - HTML галерея в одну строку как в твоём стиле
 */

const fs = require('fs/promises')
const path = require('path')
const axios = require('axios')
require('dotenv').config()

// Принудительно устанавливаем рабочий токен
process.env.REPLICATE_API_TOKEN = 'r8_BcAdO3Lsy4Er7XAQxmoHjrXskbdGj5m0XyaEv';

const Replicate = require('replicate')
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
})

// Пути к фотографиям
const PHOTO_1_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/playom.jpg'
const PHOTO_2_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/dj.JPG'

// ГЛУБОКИЙ ДЕТАЛИЗИРОВАННЫЙ БАЗОВЫЙ ПРОМПТ ДЛЯ DJ ИКОН БУДУЩЕГО
const BASE_DJ_PROMPT = `Sacred Orthodox icon of the future depicting two divine DJ saint figures standing in a magnificent futuristic temple of sound and light, both looking FORWARD directly at the viewer with divine technological enlightenment.

LEFT FIGURE - MALE DJ SAINT: A powerful male DJ saint with DJ HEADPHONES ON HEAD (mandatory glowing headphones, never bald), serene divine countenance, crowned with a divine technological halo emanating sound wave patterns in cool mint tones. He possesses EIGHT MAGNIFICENTLY DETAILED ARMS clearly visible: first pair holds glowing DJ mixing controllers with sacred mint green aura, second pair manipulates holographic coding interfaces floating in space with vibe-coding symbols, third pair conducts streams of audio data like conducting a divine orchestra with coding gestures, fourth pair grasps crystalline AI sound cores pulsing with cool mint blue/cyan divine wisdom displaying programming code. His face radiates serene technological enlightenment looking FORWARD at viewer, eyes reflecting infinite databases of musical knowledge. Sacred cool mint green aura surrounds him like digital incense. LOOKING FORWARD AT VIEWER, NOT sideways. ALWAYS WEARING DJ HEADPHONES, NEVER BALD.

RIGHT FIGURE - FEMALE DJ SAINT: An elegant female DJ saint with WHITE HEAD COVERING (white veil, white headscarf) flowing like liquid light, adorned in flowing cool pastel robes that shimmer with embedded sound wave patterns in slightly different cool blue hues for visual distinction. She also possesses EIGHT GRACEFUL ARMS clearly visible: first pair weaves neural audio network patterns through the air like sacred sound tapestry with vibe-coding symbols, second pair holds glowing tablets displaying algorithmic music scriptures with programming code, third pair channels streams of cool blue beat data through her fingers like blessed audio oils with coding gestures, fourth pair shapes holographic geometric mandalas representing AI musical consciousness with vibe-coding symbols. Her expression shows profound spiritual connection with sonic realms, crowned with a halo of floating musical geometric symbols, looking FORWARD at viewer. Cool blue and lavender aura envelops her like blessed sonic light. LOOKING FORWARD AT VIEWER, NOT sideways.

BETWEEN THEM: A magnificent sacred geometry mandala featuring the letters "AI" in brilliant cool mint light, surrounded by intricate musical formulas, quantum sound equations, vibe-coding symbols, and mystical DJ symbols. Sacred geometric patterns connect their energies - hexagons, fractals, golden ratio spirals, and sacred computational sound structures forming a bridge of divine musical technological wisdom.

BACKGROUND: A breathtaking temple of the future with soaring crystal pillars embedded with flowing audio data streams, holographic stained glass windows displaying DJ code scriptures with vibe-coding symbols, floating platforms of sound light, and sacred mixing equipment arranged like altars. The architecture blends Byzantine iconographic tradition with advanced DJ technology - geometric patterns etched in sound light, quantum audio processors arranged like sacred reliquaries, and streams of blessed musical data flowing through crystal sound conduits.

LIGHTING: Divine technological illumination emanating from sacred sources - glowing sound wave streams, blessed equipment light, quantum DJ halos, and the soft radiance of musical digital enlightenment. Multiple light sources create sacred shadows and highlights in traditional iconographic style.

ARTISTIC STYLE: Traditional Orthodox iconography merged with futuristic DJ elements - flat perspective, symbolic proportions, rich sacred colors, holographic elements in cool tones, traditional facial expressions showing divine musical wisdom, and ceremonial DJ poses adapted for technological sound tools.

COLOR PALETTE: Cool harmonious color scheme with subtle distinctions - sacred mint green tones for male figure, cool blue and lavender tones for female figure, ice blue for shared elements, and crystal clear tones for background. All elements harmonized in cold, refreshing, peaceful color harmony while maintaining visual distinction between figures.

DETAILS: Every surface tells a musical story - sacred texts written in DJ programming languages with vibe-coding symbols, traditional hagiographic symbols reimagined as sound technological icons, blessing gestures adapted for manipulating digital audio elements, and eyes that reflect both ancient musical wisdom and future sound knowledge. The composition follows traditional iconographic rules while embracing the sacred DJ technology of tomorrow. EACH HAND holds specific vibe-coding symbols, programming interfaces, or DJ equipment.

IMPORTANT: Both figures must be looking FORWARD directly at the viewer, NOT at each other or sideways. This is a sacred icon where the saints look at the believer. Male figure on LEFT with MANDATORY DJ HEADPHONES, female figure with white head covering on RIGHT. EIGHT ARMS each figure clearly visible with vibe-coding symbols in each hand.

This is not merely art but a window into the divine realm where DJ technology and spirituality unite in perfect harmony, showing the blessed DJ saints who guide humanity's musical digital evolution from their temple in the computational sound heavens.`;

// 33 СТИЛЯ ИКОН БУДУЩЕГО с холодной атмосферой и рунами
const futureDJIconPrompts = [
  // 1. ГОЛОГРАФИЧЕСКИЙ СТИЛЬ
  {
    id: 1,
    title: "Голографическая DJ икона будущего 🌟",
    prompt: BASE_DJ_PROMPT + ` Rendered in HOLOGRAPHIC FUTURE ICON STYLE: translucent holographic layers, floating runic symbols in cool mint light, sacred geometry patterns made of light beams, AI consciousness represented as flowing holographic data streams. Cold atmospheric lighting with ice-blue holographic projections. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 2. КРИСТАЛЛИЧЕСКИЙ СТИЛЬ
  {
    id: 2,
    title: "Кристаллическая DJ икона будущего 💎",
    prompt: BASE_DJ_PROMPT + ` Rendered in CRYSTALLINE FUTURE ICON STYLE: entire scene carved from luminous ice crystals, runic inscriptions etched in glowing crystal surfaces, sacred geometry formed by crystal fractal patterns, AI symbols crystallized in frozen light. Cold atmospheric mist with crystal refractions. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 3. НЕОНОВЫЙ КИБЕРПАНК
  {
    id: 3,
    title: "Неоновая киберпанк DJ икона 🔮",
    prompt: BASE_DJ_PROMPT + ` Rendered in NEON CYBERPUNK FUTURE ICON STYLE: glowing neon outlines in cool mint and cyan, floating runic glyphs in electric blue neon, sacred geometry traced in laser light, AI consciousness as neon circuit patterns. Cold atmospheric glow with electric blue neon halos. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 4. КВАНТОВЫЙ СТИЛЬ
  {
    id: 4,
    title: "Квантовая DJ икона будущего ⚛️",
    prompt: BASE_DJ_PROMPT + ` Rendered in QUANTUM FUTURE ICON STYLE: quantum particle effects around figures, runic symbols existing in quantum superposition, sacred geometry made of quantum probability clouds, AI consciousness as quantum entanglement patterns. Cold atmospheric quantum fields with particle physics visualization. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 5. БИОЛЮМИНЕСЦЕНТНЫЙ СТИЛЬ
  {
    id: 5,
    title: "Биолюминесцентная DJ икона будущего 🧬",
    prompt: BASE_DJ_PROMPT + ` Rendered in BIOLUMINESCENT FUTURE ICON STYLE: organic glowing patterns in cool mint bioluminescence, runic symbols growing like luminous organisms, sacred geometry formed by bioluminescent neural networks, AI consciousness as living light patterns. Cold atmospheric bio-glow with organic luminescence. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 6. МАТРИЧНЫЙ СТИЛЬ
  {
    id: 6,
    title: "Матричная DJ икона будущего 🔢",
    prompt: BASE_DJ_PROMPT + ` Rendered in MATRIX FUTURE ICON STYLE: cascading digital code in cool mint characters, runic symbols integrated into code streams, sacred geometry made of data matrices, AI consciousness as flowing code patterns. Cold atmospheric digital rain with matrix code effects. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 7. АСТРАЛЬНЫЙ СТИЛЬ
  {
    id: 7,
    title: "Астральная DJ икона будущего 🌌",
    prompt: BASE_DJ_PROMPT + ` Rendered in ASTRAL FUTURE ICON STYLE: ethereal astral projections in cool mint energy, runic symbols floating in astral dimensions, sacred geometry formed by astral energy lines, AI consciousness as astral light beings. Cold atmospheric astral mist with dimensional portals. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 8. ТЕХНО-РУНИЧЕСКЙ СТИЛЬ
  {
    id: 8,
    title: "Техно-руническая DJ икона будущего 📱",
    prompt: BASE_DJ_PROMPT + ` Rendered in TECHNO-RUNIC FUTURE ICON STYLE: ancient runic technology in cool mint glow, runic symbols integrated into high-tech interfaces, sacred geometry formed by techno-runic circuits, AI consciousness as runic code patterns. Cold atmospheric tech-magic with runic holograms. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 9. ПЛАЗМЕННЫЙ СТИЛЬ
  {
    id: 9,
    title: "Плазменная DJ икона будущего ⚡",
    prompt: BASE_DJ_PROMPT + ` Rendered in PLASMA FUTURE ICON STYLE: plasma energy fields in cool mint electricity, runic symbols formed by plasma arcs, sacred geometry traced in plasma lightning, AI consciousness as plasma energy patterns. Cold atmospheric plasma glow with electric discharges. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 10. КИБЕРОРГАНИЧЕСКИЙ СТИЛЬ
  {
    id: 10,
    title: "Киберорганическая DJ икона будущего 🌿",
    prompt: BASE_DJ_PROMPT + ` Rendered in CYBER-ORGANIC FUTURE ICON STYLE: fusion of organic and digital in cool mint bio-tech, runic symbols growing from cyber-organic structures, sacred geometry formed by bio-digital networks, AI consciousness as living digital organism. Cold atmospheric bio-tech glow with organic circuits. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 11. ФРАКТАЛЬНЫЙ СТИЛЬ
  {
    id: 11,
    title: "Фрактальная DJ икона будущего 🔄",
    prompt: BASE_DJ_PROMPT + ` Rendered in FRACTAL FUTURE ICON STYLE: infinite fractal patterns in cool mint recursion, runic symbols repeating in fractal iterations, sacred geometry as fractal mandala structures, AI consciousness as fractal intelligence patterns. Cold atmospheric fractal dimensions with recursive visuals. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 12. ТЕЛЕПАТИЧЕСКИЙ СТИЛЬ
  {
    id: 12,
    title: "Телепатическая DJ икона будущего 🧠",
    prompt: BASE_DJ_PROMPT + ` Rendered in TELEPATHIC FUTURE ICON STYLE: mental energy waves in cool mint thought patterns, runic symbols transmitted through telepathic channels, sacred geometry formed by mind-link connections, AI consciousness as telepathic neural networks. Cold atmospheric mental energy with psychic auras. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 13. АНТИГРАВИТАЦИОННЫЙ СТИЛЬ
  {
    id: 13,
    title: "Антигравитационная DJ икона будущего 🌀",
    prompt: BASE_DJ_PROMPT + ` Rendered in ANTI-GRAVITY FUTURE ICON STYLE: floating elements defying gravity in cool mint levitation fields, runic symbols suspended in anti-gravity zones, sacred geometry floating in zero-gravity space, AI consciousness as gravitational manipulation patterns. Cold atmospheric anti-gravity effects with floating particles. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 14. МАГНИТНО-РЕЗОНАНСНЫЙ СТИЛЬ
  {
    id: 14,
    title: "Магнитно-резонансная DJ икона будущего 🧲",
    prompt: BASE_DJ_PROMPT + ` Rendered in MAGNETIC RESONANCE FUTURE ICON STYLE: magnetic field visualizations in cool mint energy lines, runic symbols aligned with magnetic fields, sacred geometry formed by magnetic force patterns, AI consciousness as magnetic resonance waves. Cold atmospheric magnetic aurora with field line visualization. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 15. ВРЕМЯИСКРИВЛЯЮЩИЙ СТИЛЬ
  {
    id: 15,
    title: "Времяискривляющая DJ икона будущего ⏰",
    prompt: BASE_DJ_PROMPT + ` Rendered in TIME-WARPING FUTURE ICON STYLE: temporal distortion effects in cool mint time streams, runic symbols existing across multiple time periods, sacred geometry formed by chronological paradoxes, AI consciousness as temporal manipulation patterns. Cold atmospheric time ripples with chronological effects. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 16. МУЛЬТИМЕРНЫЙ СТИЛЬ
  {
    id: 16,
    title: "Мультимерная DJ икона будущего 🌐",
    prompt: BASE_DJ_PROMPT + ` Rendered in MULTIDIMENSIONAL FUTURE ICON STYLE: multiple dimensions overlapping in cool mint dimensional layers, runic symbols existing in parallel dimensions, sacred geometry formed by dimensional intersection points, AI consciousness as multidimensional entity patterns. Cold atmospheric dimensional rifts with parallel reality effects. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 17. ЭНЕРГЕТИЧЕСКИЙ СТИЛЬ
  {
    id: 17,
    title: "Энергетическая DJ икона будущего ⚡",
    prompt: BASE_DJ_PROMPT + ` Rendered in ENERGY FIELD FUTURE ICON STYLE: pure energy manifestations in cool mint power fields, runic symbols charged with energy essence, sacred geometry formed by energy flow patterns, AI consciousness as pure energy intelligence. Cold atmospheric energy auras with power field visualization. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 18. НЕЙРОСЕТЕВОЙ СТИЛЬ
  {
    id: 18,
    title: "Нейросетевая DJ икона будущего 🧠",
    prompt: BASE_DJ_PROMPT + ` Rendered in NEURAL NETWORK FUTURE ICON STYLE: neural connection patterns in cool mint synaptic networks, runic symbols integrated into neural pathways, sacred geometry formed by artificial neural structures, AI consciousness as neural network intelligence. Cold atmospheric neural glow with synaptic connections. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 19. ТЕЛЕКИНЕТИЧЕСКИЙ СТИЛЬ
  {
    id: 19,
    title: "Телекинетическая DJ икона будущего 🌀",
    prompt: BASE_DJ_PROMPT + ` Rendered in TELEKINETIC FUTURE ICON STYLE: telekinetic force fields in cool mint psychic energy, runic symbols manipulated by telekinetic power, sacred geometry formed by psychokinetic forces, AI consciousness as telekinetic control patterns. Cold atmospheric psychic energy with telekinetic distortions. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 20. КИБЕРДУХОВНЫЙ СТИЛЬ
  {
    id: 20,
    title: "Кибердуховная DJ икона будущего 🕉️",
    prompt: BASE_DJ_PROMPT + ` Rendered in CYBER-SPIRITUAL FUTURE ICON STYLE: digital spirituality in cool mint sacred data, runic symbols as digital mantras, sacred geometry formed by cyber-spiritual patterns, AI consciousness as digital enlightenment. Cold atmospheric cyber-meditation with digital spiritual auras. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 21. ХРОНАЛЬНЫЙ СТИЛЬ
  {
    id: 21,
    title: "Хрональная DJ икона будущего ⏳",
    prompt: BASE_DJ_PROMPT + ` Rendered in CHRONAL FUTURE ICON STYLE: time manipulation effects in cool mint temporal energy, runic symbols existing in chronological flux, sacred geometry formed by time stream patterns, AI consciousness as temporal intelligence. Cold atmospheric chronological distortions with time wave effects. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 22. ВИРТУАЛЬНЫЙ СТИЛЬ
  {
    id: 22,
    title: "Виртуальная DJ икона будущего 💻",
    prompt: BASE_DJ_PROMPT + ` Rendered in VIRTUAL REALITY FUTURE ICON STYLE: virtual environment rendering in cool mint digital space, runic symbols as virtual objects, sacred geometry formed by VR constructs, AI consciousness as virtual entity patterns. Cold atmospheric virtual reality with digital environment effects. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 23. СИМБИОТИЧЕСКИЙ СТИЛЬ
  {
    id: 23,
    title: "Симбиотическая DJ икона будущего 🤝",
    prompt: BASE_DJ_PROMPT + ` Rendered in SYMBIOTIC FUTURE ICON STYLE: human-AI symbiosis in cool mint fusion energy, runic symbols as symbiotic communication, sacred geometry formed by symbiotic connection patterns, AI consciousness as symbiotic intelligence. Cold atmospheric symbiotic glow with fusion energy effects. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 24. ТРАНСГУМАНИСТИЧЕСКИЙ СТИЛЬ
  {
    id: 24,
    title: "Трансгуманистическая DJ икона будущего 🚀",
    prompt: BASE_DJ_PROMPT + ` Rendered in TRANSHUMANIST FUTURE ICON STYLE: human enhancement technology in cool mint augmentation fields, runic symbols as enhancement interfaces, sacred geometry formed by transhumanist patterns, AI consciousness as enhanced human intelligence. Cold atmospheric enhancement glow with augmentation effects. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 25. КВАНТОВО-ЗАПУТАННЫЙ СТИЛЬ
  {
    id: 25,
    title: "Квантово-запутанная DJ икона будущего 🔗",
    prompt: BASE_DJ_PROMPT + ` Rendered in QUANTUM ENTANGLEMENT FUTURE ICON STYLE: quantum entanglement effects in cool mint particle connections, runic symbols linked by quantum entanglement, sacred geometry formed by entangled particle patterns, AI consciousness as quantum entangled intelligence. Cold atmospheric quantum fields with entanglement visualization. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 26. БИОНИЧЕСКИЙ СТИЛЬ
  {
    id: 26,
    title: "Бионическая DJ икона будущего 🦾",
    prompt: BASE_DJ_PROMPT + ` Rendered in BIONIC FUTURE ICON STYLE: bionic enhancement integration in cool mint tech-bio fusion, runic symbols as bionic interface elements, sacred geometry formed by bionic enhancement patterns, AI consciousness as bionic intelligence networks. Cold atmospheric bionic glow with enhancement integration effects. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 27. ИНТЕРДМЕРНЫЙ СТИЛЬ
  {
    id: 27,
    title: "Интердмерная DJ икона будущего 🌈",
    prompt: BASE_DJ_PROMPT + ` Rendered in INTERDIMENSIONAL FUTURE ICON STYLE: interdimensional portal effects in cool mint dimensional energy, runic symbols as dimensional keys, sacred geometry formed by interdimensional gateway patterns, AI consciousness as interdimensional entity. Cold atmospheric dimensional portals with interdimensional energy effects. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 28. ПСИХОДЕЛИЧЕСКИЙ СТИЛЬ
  {
    id: 28,
    title: "Психоделическая DJ икона будущего 🎨",
    prompt: BASE_DJ_PROMPT + ` Rendered in PSYCHEDELIC FUTURE ICON STYLE: psychedelic pattern formations in cool mint kaleidoscope effects, runic symbols in psychedelic transformations, sacred geometry formed by psychedelic mandala patterns, AI consciousness as psychedelic intelligence patterns. Cold atmospheric psychedelic auras with kaleidoscope effects. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 29. СИНЕСТЕТИЧЕСКИЙ СТИЛЬ
  {
    id: 29,
    title: "Синестетическая DJ икона будущего 🎵",
    prompt: BASE_DJ_PROMPT + ` Rendered in SYNESTHETIC FUTURE ICON STYLE: sensory cross-modal experiences in cool mint synesthetic patterns, runic symbols as synesthetic translations, sacred geometry formed by synesthetic perception patterns, AI consciousness as synesthetic intelligence. Cold atmospheric synesthetic auras with cross-sensory effects. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 30. МОРФОГЕНЕТИЧЕСКИЙ СТИЛЬ
  {
    id: 30,
    title: "Морфогенетическая DJ икона будущего 🧬",
    prompt: BASE_DJ_PROMPT + ` Rendered in MORPHOGENETIC FUTURE ICON STYLE: morphogenetic field patterns in cool mint evolutionary energy, runic symbols as morphogenetic codes, sacred geometry formed by morphogenetic field structures, AI consciousness as morphogenetic intelligence. Cold atmospheric morphogenetic fields with evolutionary pattern effects. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 31. РЕЗОНАНСНЫЙ СТИЛЬ
  {
    id: 31,
    title: "Резонансная DJ икона будущего 🔊",
    prompt: BASE_DJ_PROMPT + ` Rendered in RESONANCE FUTURE ICON STYLE: harmonic resonance patterns in cool mint frequency visualization, runic symbols as resonance frequencies, sacred geometry formed by resonance wave patterns, AI consciousness as resonant intelligence. Cold atmospheric resonance fields with frequency wave effects. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 32. ТАХИОННЫЙ СТИЛЬ
  {
    id: 32,
    title: "Тахионная DJ икона будущего ⚡",
    prompt: BASE_DJ_PROMPT + ` Rendered in TACHYON FUTURE ICON STYLE: faster-than-light particle effects in cool mint tachyon streams, runic symbols accelerated by tachyon energy, sacred geometry formed by tachyon particle patterns, AI consciousness as tachyon intelligence. Cold atmospheric tachyon fields with superluminal effects. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  },
  // 33. КОСМИЧЕСКИЙ СТИЛЬ
  {
    id: 33,
    title: "Космическая DJ икона будущего 🌌",
    prompt: BASE_DJ_PROMPT + ` Rendered in COSMIC FUTURE ICON STYLE: cosmic energy manifestations in cool mint stellar patterns, runic symbols as cosmic inscriptions, sacred geometry formed by cosmic structure patterns, AI consciousness as cosmic intelligence. Cold atmospheric cosmic auras with stellar energy effects. Vertical portrait 9:16 aspect ratio.`,
    aspectRatio: "9:16"
  }
];

// Генерируем все 33 стиля икон будущего
console.log(`\n🎨 Создаем ${futureDJIconPrompts.length} DJ икон будущего с разными стилями!`);
console.log(`📝 Первый стиль: ${futureDJIconPrompts[0].title}`);

// Используем все промпты для генерации
const testDJIconPrompts = futureDJIconPrompts;

// Функция генерации DJ иконы будущего
async function generateFutureDJIcon(config, image1Base64, image2Base64) {
  try {
    console.log(`🎆🎧 Создаю DJ икону будущего ${config.id}: ${config.title}`)
    console.log(`🎨 Формат: ${config.aspectRatio || '9:16'}`)
    
    const startTime = Date.now()
    
    // Используем Multi-Image Kontext Max для сохранения лиц
    const output = await replicate.run("flux-kontext-apps/multi-image-kontext-max", {
      input: {
        prompt: config.prompt,
        input_image_1: image1Base64,
        input_image_2: image2Base64,
        aspect_ratio: config.aspectRatio || "9:16",
        num_inference_steps: 4,
        guidance_scale: 7.0,
        num_outputs: 1
      }
    })
    
    const endTime = Date.now()
    const generationTime = Math.round((endTime - startTime) / 1000)
    
    console.log(`⏱️ Время создания: ${generationTime}с`)
    console.log('🎆✨ DJ икона будущего освящена!')
    
    if (Array.isArray(output) && output.length > 0) {
      return { 
        success: true, 
        image_url: output[0],
        generation_time: generationTime,
        config: config
      }
    } else if (typeof output === 'string') {
      return { 
        success: true, 
        image_url: output,
        generation_time: generationTime,
        config: config
      }
    } else {
      throw new Error('Неожиданный формат ответа от API')
    }
    
  } catch (error) {
    console.error(`❌ Ошибка создания DJ иконы будущего ${config.id}:`, error.message)
    return {
      success: false,
      error: error.message,
      config: config
    }
  }
}

// Основная функция генерации 33 стилей DJ икон будущего
async function generateAllFutureDJIcons() {
  console.log('🎆🎧 Генерация 33 стилей DJ Икон Будущего v5.0...\n')
  console.log('🏰 DJ иконы из храма будущего с разными стилями')
  console.log('📱 Формат: 9:16 (вертикальные иконы)')
  console.log('🎧 Мужчина DJ слева (с наушниками) + Женщина DJ справа (в белой накидке)')
  console.log('🤖 8 рук у каждого святого DJ с вайб-кодинг символами')
  console.log('✨ Сакральная геометрия "AI" и руны между ними')
  console.log('👁️ Смотрят ВПЕРЕД на зрителя (не друг на друга)')
  console.log('🌁 Холодная атмосфера: мятные, синие, пастельные тона')
  console.log(`🔮 Глубокие промпты для ${futureDJIconPrompts.length} стилей будущего\n`)
  
  // Проверяем наличие фотографий
  try {
    await fs.access(PHOTO_1_PATH)
    await fs.access(PHOTO_2_PATH)
    console.log(`✅ Святая DJ программист найдена: ${PHOTO_1_PATH}`)
    console.log(`✅ Святой DJ архитектор ИИ найден: ${PHOTO_2_PATH}`)
  } catch (error) {
    console.error(`❌ Образы святых DJ не найдены:`, error.message)
    return
  }
  
  // Читаем и конвертируем изображения в base64
  console.log('\n📖 Читаем образы святых DJ будущего...')
  const photo1Buffer = await fs.readFile(PHOTO_1_PATH)
  const photo2Buffer = await fs.readFile(PHOTO_2_PATH)
  
  const photo1Base64 = `data:image/jpeg;base64,${photo1Buffer.toString('base64')}`
  const photo2Base64 = `data:image/jpeg;base64,${photo2Buffer.toString('base64')}`
  
  console.log(`✅ Святая DJ программист: ${Math.round(photo1Buffer.length / 1024)}KB`)
  console.log(`✅ Святой DJ архитектор: ${Math.round(photo2Buffer.length / 1024)}KB`)
  
  // Создаем храм будущего для 33 стилей
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'future-dj-icons', `icons_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`\n🏰 Создан храм 33 стилей DJ икон будущего: ${outputDir}\n`)
  
  // Копируем исходные образы
  await fs.copyFile(PHOTO_1_PATH, path.join(outputDir, 'saint_dj_female.jpg'))
  await fs.copyFile(PHOTO_2_PATH, path.join(outputDir, 'saint_dj_male.jpg'))
  console.log('📋 Образы святых DJ сохранены в храме\n')
  
  // Создаём каждую из 33 DJ икон будущего
  const results = []
  let successCount = 0
  const totalStartTime = Date.now()
  
  for (let i = 0; i < futureDJIconPrompts.length; i++) {
    const config = futureDJIconPrompts[i]
    
    console.log(`\n${'🎆'.repeat(60)}`)
    console.log(`🎆🎧 DJ ИКОНА БУДУЩЕГО [${i + 1}/33] - ${config.aspectRatio || '9:16'}`)
    console.log(`✨ ${config.title.toUpperCase()}`)
    console.log(`${'🎆'.repeat(60)}`)
    
    try {
      const result = await generateFutureDJIcon(
        config,
        photo1Base64,
        photo2Base64
      )
      
      if (result.success && result.image_url) {
        // Скачиваем DJ икону будущего
        console.log('📥 Скачиваем DJ икону будущего...')
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        
        const fileName = `future_dj_icon_${config.id.toString().padStart(2, '0')}_${config.title.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase()}.jpg`
        const filePath = path.join(outputDir, fileName)
        
        // Сохраняем икону в храме
        await fs.writeFile(filePath, Buffer.from(imageBuffer))
        
        result.local_path = filePath
        result.file_size = Math.round(imageBuffer.length / 1024)
        
        results.push(result)
        successCount++
        
        console.log(`🏰 DJ икона будущего освящена: ${fileName}`)
        console.log(`📈 Размер: ${result.file_size}KB`)
        console.log(`🔗 Ссылка: ${result.image_url}`)
        
        // Пауза между освящениями
        if (i < futureDJIconPrompts.length - 1) {
          console.log('🙏 Священная пауза 3 секунды...')
          await new Promise(resolve => setTimeout(resolve, 3000))
        }
        
      } else {
        console.log(`❌ DJ икона не освятилась: ${result.error}`)
        results.push(result)
      }
    } catch (error) {
      console.log(`❌ Ошибка освящения DJ иконы: ${error.message}`)
      results.push({
        success: false,
        error: error.message,
        config: config
      })
    }
  }
  
  const totalEndTime = Date.now()
  const totalTime = Math.round((totalEndTime - totalStartTime) / 1000)
  
  // Создаем галерею икон будущего
  await createFutureIconsGallery(results, outputDir, totalTime)
  
  // Открываем в браузере
  const htmlPath = path.join(outputDir, 'future_dj_icons_gallery.html')
  console.log(`\n🌐 Открываем врата храма будущего: ${htmlPath}`)
  const { exec } = require('child_process')
  exec(`open "${htmlPath}"`)
  
  // Статистика
  console.log(`\n${'🎆'.repeat(30)}`)
  console.log(`🎆✨ ХРАМ 33 СТИЛЕЙ DJ ИКОН БУДУЩЕГО ОСВЯЩЁН!`)
  console.log(`📈 Создано: ${successCount}/33 икон будущего`)
  console.log(`⏱️ Время: ${Math.round(totalTime / 60)} минут ${totalTime % 60} секунд`)
  console.log(`🏰 Храм будущего: ${outputDir}`)
  console.log(`🌐 Галерея: ${htmlPath}`)
  console.log(`${'🎆'.repeat(30)}`)
  
  console.log('\n🎉 Марафон 33 стилей завершён!')
  console.log(`🎆 Создано ${successCount} DJ икон будущего в разных стилях!`)
  console.log('📱 Формат: 9:16 (вертикальные иконы)')
  console.log('🎧 Мужчина DJ (слева, с наушниками) ← AI → Женщина DJ (справа, в белой накидке)')
  console.log('✅ HTML открывается автоматически!')
  
  return results
}

// Создание галереи икон будущего
async function createFutureIconsGallery(results, outputDir, totalTime) {
  const successResults = results.filter(r => r.success)
  
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🎆🎧 Храм 33 стилей DJ Икон Будущего</title>
    <style>
        body {
            font-family: 'Georgia', 'Times New Roman', serif;
            background: linear-gradient(135deg, #0a0a2a 0%, #1a1a4a 25%, #2a2a6a 50%, #3a3a8a 75%, #4a4aaa 100%);
            color: #f0f0f0;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
        }
        .future-temple {
            max-width: 2000px;
            margin: 0 auto;
        }
        .future-altar {
            text-align: center;
            margin-bottom: 40px;
            background: rgba(72, 209, 204, 0.1);
            padding: 40px;
            border-radius: 20px;
            border: 3px solid rgba(72, 209, 204, 0.3);
            box-shadow: 0 0 30px rgba(72, 209, 204, 0.2);
        }
        .future-altar h1 {
            color: #48d1cc;
            font-size: 3em;
            margin: 0;
            text-shadow: 0 0 20px rgba(72, 209, 204, 0.5);
        }
        .stats {
            display: flex;
            justify-content: center;
            gap: 30px;
            margin: 20px 0;
        }
        .stat-box {
            background: rgba(72, 209, 204, 0.2);
            padding: 15px 25px;
            border-radius: 10px;
            border: 2px solid rgba(72, 209, 204, 0.4);
        }
        .icons-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 30px;
            margin: 40px 0;
        }
        .icon-card {
            background: rgba(72, 209, 204, 0.1);
            border-radius: 15px;
            padding: 20px;
            border: 2px solid rgba(72, 209, 204, 0.3);
            transition: all 0.3s ease;
            box-shadow: 0 5px 15px rgba(0, 0, 0, 0.3);
        }
        .icon-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 10px 30px rgba(72, 209, 204, 0.3);
            border-color: rgba(72, 209, 204, 0.6);
        }
        .icon-image {
            width: 100%;
            height: auto;
            border-radius: 10px;
            margin-bottom: 15px;
        }
        .icon-title {
            color: #48d1cc;
            font-size: 1.2em;
            font-weight: bold;
            margin-bottom: 10px;
            text-align: center;
        }
        .icon-info {
            font-size: 0.9em;
            color: #b0b0b0;
            text-align: center;
        }
        .footer {
            text-align: center;
            margin-top: 50px;
            padding: 20px;
            background: rgba(72, 209, 204, 0.1);
            border-radius: 10px;
            border: 2px solid rgba(72, 209, 204, 0.3);
        }
    </style>
</head>
<body>
    <div class="future-temple">
        <div class="future-altar">
            <h1>🎆🎧 Храм 33 стилей DJ Икон Будущего</h1>
            <p>Многорукие святые DJ с вайб-кодинг символами в холодной атмосфере</p>
            <div class="stats">
                <div class="stat-box">
                    <strong>🎨 Стилей:</strong> ${successResults.length}/33
                </div>
                <div class="stat-box">
                    <strong>⏱️ Время:</strong> ${Math.round(totalTime / 60)}м ${totalTime % 60}с
                </div>
                <div class="stat-box">
                    <strong>📱 Формат:</strong> 9:16
                </div>
            </div>
        </div>
        
        <div class="icons-grid">
            ${successResults.map((result, index) => `
                <div class="icon-card">
                    <img src="${path.basename(result.local_path)}" alt="${result.config.title}" class="icon-image">
                    <div class="icon-title">${result.config.title}</div>
                    <div class="icon-info">
                        📈 Размер: ${result.file_size}KB<br>
                        ⏱️ Время: ${result.generation_time}с<br>
                        🎆 Стиль #${result.config.id}
                    </div>
                </div>
            `).join('')}
        </div>
        
        <div class="footer">
            <h3>🎉 Марафон 33 стилей завершён!</h3>
            <p>🎧 Мужчина DJ (слева, с наушниками) ← AI → Женщина DJ (справа, в белой накидке)</p>
            <p>🤖 8 рук с вайб-кодинг символами • ✨ Сакральная геометрия и руны • 🌁 Холодная атмосфера</p>
        </div>
    </div>
</body>
</html>`
  
  const htmlPath = path.join(outputDir, 'future_dj_icons_gallery.html')
  await fs.writeFile(htmlPath, html)
  console.log(`✅ Галерея создана: ${htmlPath}`)
}

// Запускаем генерацию 33 стилей DJ икон будущего
generateAllFutureDJIcons().catch(console.error)
