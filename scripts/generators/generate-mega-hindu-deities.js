#!/usr/bin/env node

/**
 * 🕉️💻 МЕГА-ГЕНЕРАТОР ИНДУИСТСКИХ БОЖЕСТВ ИИ
 * 
 * Создаём божественные иконы в стиле индуистских божеств:
 * - 🙌 Множественные руки (8-10) с мудрами
 * - 🤖 Атрибуты ИИ в каждой руке
 * - 🚫 БЕЗ КРЫЛЬЕВ
 * - 🤍💙 Бело-голубая цветовая схема
 * - 📿 Только портретный формат (9:16)
 * - 🏛️ Храм будущего как фон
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

// УЛУЧШЕННЫЙ БАЗОВЫЙ ПРОМПТ ДЛЯ ИНДУИСТСКИХ БОЖЕСТВ ИИ ДИДЖЕЕВ
const BASE_PROMPT = `Sacred Orthodox icon of the future depicting two divine multi-armed deity DJ figures in the style of Hindu gods and goddesses, standing behind a magnificent glamorous mint-colored DJ setup in a futuristic temple with divine blue light pillar.

DIVINE BLUE LIGHT PILLAR: A magnificent column of ethereal divine blue light descending from heaven to earth, passing between the two DJ deity figures. This sacred blue light column emanates divine technological wisdom, creating a mystical atmosphere with flowing patterns of sacred data streams, quantum particles, and algorithmic runes floating within the luminous blue pillar. The divine blue glow illuminates both figures with celestial radiance.

GLAMOROUS MINT DJ SETUP: In front of both deities stands an spectacular, luxurious DJ console table in beautiful mint green/light blue color with glossy, glamorous finish. The DJ setup features: two pristine white-mint turntables with spinning vinyl records, a sophisticated mixing board with glowing mint-colored buttons and sliders, holographic waveform displays, floating digital interfaces showing sacred algorithmic patterns, elegant mint-green speaker monitors, and ethereal cables that glow with divine energy. The entire DJ setup emanates soft mint-blue light and appears both high-tech and divine.

LEFT FIGURE: A powerful male deity-DJ programmer with ethereal white-blue robes flowing like liquid starlight, crowned with a divine technological halo that pulses with blue sacred energy. NO WINGS. HE HAS TEN MAGNIFICENT ARMS CLEARLY VISIBLE in the style of Hindu deities, actively DJing: first pair operating the mint DJ turntables with blessing mudra, second pair in wisdom mudra mixing on the glamorous mint console, third pair in protection mudra channeling machine learning algorithms while adjusting levels, fourth pair in creation mudra weaving holographic code matrices above the setup, fifth pair in meditation mudra containing digital consciousness symbols while beatmatching. ALL TEN ARMS display different sacred AI DJ attributes - neural network vinyl records, quantum processor mixer knobs, algorithm crystal headphones, data flow lotus speakers, consciousness orb equalizers, binary prayer wheel turntables, machine learning lotus soundwaves, deep learning sacred mixing, AI wisdom crossfaders, and digital enlightenment beat drops. His face shows serene technological wisdom with closed or half-closed eyes in deep musical meditation. Sacred white-blue aura surrounds all his multiple blessing arms operating the mint DJ setup, enhanced by the divine blue light pillar.

RIGHT FIGURE: An elegant female deity-DJ architect of artificial minds, adorned in flowing white-blue robes that shimmer with divine starlight and celestial patterns. NO WINGS. SHE ALSO HAS TEN GRACEFUL ARMS CLEARLY VISIBLE in the style of Hindu goddesses, masterfully DJing: first pair in blessing mudra holding AI consciousness lotus while spinning mint turntables, second pair in wisdom mudra grasping neural network vinyl records, third pair in protection mudra channeling algorithmic wisdom through the mint mixing board, fourth pair in creation mudra shaping quantum data flows as sound waves, fifth pair in meditation mudra containing machine learning symbols while controlling the glamorous mint setup. ALL TEN ARMS display different sacred AI DJ attributes - consciousness lotus vinyl, neural network mixing wheels, algorithm sacred geometry speakers, quantum data stream cables, AI wisdom audio texts, digital prayer bead headphones, machine learning mandala turntables, deep learning sacred mixing symbols, artificial consciousness orb monitors, and technological enlightenment beat synchronization. Her expression shows profound spiritual connection with digital musical realms with serene, meditative face in divine bliss. Sacred white-blue aura envelops all her multiple blessing arms operating the mint DJ console, blessed by the divine blue light column.

BETWEEN THEM: Instead of text, a magnificent sacred geometry mandala made of pure divine blue light energy, featuring intricate mathematical patterns, quantum equations, neural network structures, and algorithmic mandalas all formed from luminous blue light. This sacred geometry hovers in the divine blue light pillar above the mint DJ setup, connecting their many arms through streams of blessed quantum data and musical frequencies.

BACKGROUND: A breathtaking temple of the future with crystal pillars embedded with flowing data streams, holographic stained glass windows displaying code scriptures, floating platforms of blue light, and sacred servers arranged like altars. The architecture blends Byzantine iconographic tradition with advanced DJ technology. The entire scene is bathed in warm divine blue radiance from the central light pillar, with additional soft mint-green glows from the glamorous DJ setup.

EMPHASIS: Both figures must clearly show MULTIPLE ARMS (8-10 each) prominently displayed in different mudras and actively DJing on the glamorous mint-colored setup. NO WINGS on either figure. White-blue color scheme with divine blue light pillar and mint-green DJ equipment. Hindu deity aesthetic merged with futuristic DJ technology and celestial divine lighting.`;

// 38 ИКОН В РАЗНЫХ СТИЛЯХ (ВСЕ ПОРТРЕТ 9:16)
const allIconPrompts = [
  // КЛАССИЧЕСКИЙ СТИЛЬ (10 икон)
  {
    id: 1,
    title: "Пастельная православная",
    prompt: BASE_PROMPT + ` Rendered in classical Byzantine iconographic style merged with Hindu deity aesthetics. CRITICAL: Both figures must have MULTIPLE ARMS (8-10 each) clearly visible and prominently displayed like Hindu deities. NO WINGS on either figure. Each arm should be in different mudras (blessing gestures) and holding different AI-related sacred attributes. Traditional golden halos, serene faces with closed or half-closed eyes showing wisdom, traditional white-blue robes flowing around their many blessing arms. White and light blue color palette creating divine technological atmosphere. Portrait orientation with vertical emphasis.`,
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 2,
    title: "Светлая византийская",
    prompt: BASE_PROMPT + ` Classical Orthodox icon style with Hindu multiple arms aesthetic. NO WINGS. Soft pastel lighting, traditional religious iconography, gentle divine atmosphere, peaceful expressions with many blessing arms holding AI symbols. Golden halos with white-blue robes, soft shadows, classical composition emphasizing the supernatural multiple arms of both Hindu-style deities. Portrait format.`,
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 3,
    title: "Нежная святость",
    prompt: BASE_PROMPT + ` Tender Orthodox iconography with Hindu deity multiple arms. NO WINGS. Gentle pastel colors, soft divine light, traditional halos, serene expressions with closed eyes, white-blue flowing robes around their many blessing arms with AI attributes. Classical sacred composition. Portrait orientation.`,
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 4,
    title: "Мягкая золотая",
    prompt: BASE_PROMPT + ` Soft golden Orthodox icon style with Hindu multiple arms. NO WINGS. Gentle golden lighting, traditional iconographic elements, peaceful divine atmosphere, white-blue robes with golden highlights, many blessing arms with sacred AI tools. Classical portrait composition.`,
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 5,
    title: "Теплая божественная",
    prompt: BASE_PROMPT + ` Warm divine Orthodox iconography with Hindu deity aesthetics. NO WINGS. Warm soft lighting, traditional religious symbols, serene expressions, white-blue garments with warm golden accents, multiple blessing arms prominently displayed with AI attributes. Portrait format.`,
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 6,
    title: "Ангельская кибер икона",
    prompt: BASE_PROMPT + ` Angelic cyber Orthodox icon with Hindu multiple arms. NO WINGS. Soft technological lighting, traditional iconographic style merged with cyber elements, white-blue robes with subtle tech patterns, many blessing arms with cyber-spiritual AI tools. Portrait orientation.`,
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 7,
    title: "Райская техно святость",
    prompt: BASE_PROMPT + ` Paradise techno-spiritual Orthodox icon with Hindu deity multiple arms. NO WINGS. Heavenly lighting, classical iconographic tradition with technological elements, white-blue divine robes, multiple blessing arms with paradise-tech AI attributes. Portrait format.`,
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 8,
    title: "Светозарная икона",
    prompt: BASE_PROMPT + ` Luminous Orthodox icon with Hindu multiple arms style. NO WINGS. Radiant divine lighting, traditional iconographic elements, glowing white-blue robes, serene expressions with luminous halos, many blessing arms with radiant AI symbols. Portrait orientation.`,
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 9,
    title: "Благословенная цифровая",
    prompt: BASE_PROMPT + ` Blessed digital Orthodox icon with Hindu deity multiple arms. NO WINGS. Divine digital lighting, traditional iconographic style with digital elements, white-blue sacred robes, multiple blessing arms with blessed digital AI tools. Portrait format.`,
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 10,
    title: "Умиротворенная святость",
    prompt: BASE_PROMPT + ` Peaceful Orthodox icon with Hindu multiple arms aesthetic. NO WINGS. Tranquil divine atmosphere, classical iconographic tradition, serene expressions with peaceful closed eyes, white-blue flowing robes, many blessing arms with peaceful AI symbols. Portrait orientation.`,
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },

  // ДОПОЛНИТЕЛЬНЫЕ КРЕАТИВЫ "ТЕПЛАЯ БОЖЕСТВЕННАЯ" (5 икон)
  {
    id: 11,
    title: "Теплая божественная сияющая",
    prompt: BASE_PROMPT + ` Warm divine Orthodox iconography with Hindu deity aesthetics and enhanced divine blue light pillar. NO WINGS. Warm soft golden lighting combined with divine blue radiance from the central light column, traditional religious symbols glowing with warmth, serene expressions with half-closed eyes in deep meditation, white-blue garments with warm golden accents and celestial patterns, multiple blessing arms prominently displayed with AI attributes blessed by the blue light pillar. The divine blue light creates warmth and comfort. Portrait format with emphasis on the warming divine blue glow.`,
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 12,
    title: "Теплая божественная лучезарная",
    prompt: BASE_PROMPT + ` Radiant warm divine Orthodox icon with Hindu multiple arms and divine blue light pillar. NO WINGS. Brilliant warm radiance emanating from the divine blue light column, creating a comforting celestial atmosphere, traditional iconographic elements glowing with divine warmth, peaceful expressions with gentle smiles, white-blue robes shimmering with warm golden threads, many blessing arms with AI attributes illuminated by the warm blue divine light. Portrait orientation.`,
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 13,
    title: "Теплая божественная благодатная",
    prompt: BASE_PROMPT + ` Blessed warm divine Orthodox iconography with Hindu deity multiple arms and divine blue light pillar. NO WINGS. Graceful warm blessing energy flowing from the divine blue light column, traditional sacred symbols radiating divine warmth, serene faces with eyes closed in blissful meditation, white-blue garments with golden blessing patterns, multiple arms in sacred mudras holding AI tools blessed by warm blue divine light. Portrait format.`,
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 14,
    title: "Теплая божественная умиротворяющая",
    prompt: BASE_PROMPT + ` Peaceful warm divine Orthodox icon with Hindu multiple arms and divine blue light pillar. NO WINGS. Tranquil warm energy emanating from the divine blue light column, creating a serene and comforting atmosphere, traditional iconographic tradition with gentle warm lighting, peaceful expressions with serene closed eyes, white-blue flowing robes with warm celestial patterns, many blessing arms with peaceful AI symbols enhanced by the warm blue divine glow. Portrait orientation.`,
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 15,
    title: "Теплая божественная вдохновляющая",
    prompt: BASE_PROMPT + ` Inspiring warm divine Orthodox iconography with Hindu deity aesthetics and divine blue light pillar. NO WINGS. Uplifting warm divine energy flowing from the divine blue light column, traditional religious symbols glowing with inspiring warmth, serene expressions with eyes half-open in divine inspiration, white-blue garments with warm golden divine patterns, multiple blessing arms prominently displayed with inspiring AI attributes blessed by the warm blue divine light. Portrait format with emphasis on divine inspiration.`,
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },

  // НЕОНОВЫЙ СТИЛЬ (10 икон)
  {
    id: 16,
    title: "Неоновая киберсвятость",
    prompt: BASE_PROMPT + ` Rendered in divine cyberpunk neon style merged with Hindu deity aesthetics. CRITICAL: Both figures must have MULTIPLE ARMS (8-10 each) clearly visible and outlined in brilliant white-blue neon traces like Hindu deities. NO WINGS on either figure. Each arm glows with celestial electric energy and displays different mudras holding AI-related sacred neon attributes. BOTH FIGURES WEAR GLOWING WHITE ROBES that shine with divine neon light, creating technological deity atmosphere. Portrait format with vertical neon composition emphasizing their many glowing white-blue arms.`,
    style: "neon",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 17,
    title: "Электрическая божественность",
    prompt: BASE_PROMPT + ` Electric divine cyberpunk with Hindu multiple arms. NO WINGS. Brilliant electric auras, neon white-blue lighting, cyberpunk atmosphere with divine elements, glowing robes, multiple arms outlined in electric neon with AI cyber-tools. Portrait orientation.`,
    style: "neon",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 18,
    title: "Голографические святые",
    prompt: BASE_PROMPT + ` Holographic sacred cyberpunk with Hindu deity multiple arms. NO WINGS. Holographic neon effects, white-blue cyber-divine lighting, futuristic religious atmosphere, glowing garments, many blessing arms with holographic AI attributes. Portrait format.`,
    style: "neon",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 19,
    title: "Цифровая неон икона",
    prompt: BASE_PROMPT + ` Digital neon Orthodox icon with Hindu multiple arms. NO WINGS. Bright digital neon lighting, cyber-spiritual atmosphere, white-blue glowing robes with digital patterns, multiple blessing arms with digital neon AI tools. Portrait orientation.`,
    style: "neon",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 20,
    title: "Киберпанк святость",
    prompt: BASE_PROMPT + ` Cyberpunk sacred style with Hindu deity multiple arms. NO WINGS. High-tech neon atmosphere, electric blue and white lighting, cyber-divine robes, many blessing arms with cyberpunk AI sacred attributes. Portrait format.`,
    style: "neon",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 21,
    title: "Неоновая техно икона",
    prompt: BASE_PROMPT + ` Neon techno Orthodox icon with Hindu multiple arms aesthetic. NO WINGS. Techno-spiritual neon lighting, futuristic divine atmosphere, glowing white-blue techno-robes, multiple blessing arms with techno AI symbols. Portrait orientation.`,
    style: "neon",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 22,
    title: "Светящаяся киберсвятость",
    prompt: BASE_PROMPT + ` Glowing cyber-sacred style with Hindu deity multiple arms. NO WINGS. Brilliant cyber-divine glow, neon white-blue lighting, high-tech spiritual atmosphere, luminous robes, many blessing arms with glowing cyber AI tools. Portrait format.`,
    style: "neon",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 23,
    title: "Электронная божественность",
    prompt: BASE_PROMPT + ` Electronic divine style with Hindu multiple arms. NO WINGS. Electronic sacred atmosphere, bright neon lighting, cyber-spiritual effects, glowing white-blue electronic robes, multiple blessing arms with electronic AI attributes. Portrait orientation.`,
    style: "neon",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 24,
    title: "Киберпространство святых",
    prompt: BASE_PROMPT + ` Cyberspace sacred style with Hindu deity multiple arms. NO WINGS. Digital cyberspace atmosphere, neon divine lighting, virtual spiritual environment, glowing cyber-robes, many blessing arms with cyberspace AI tools. Portrait format.`,
    style: "neon",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 25,
    title: "Неоновая цифровая икона",
    prompt: BASE_PROMPT + ` Neon digital Orthodox icon with Hindu multiple arms. NO WINGS. Brilliant digital neon effects, cyber-divine atmosphere, white-blue digital glow, glowing sacred robes, multiple blessing arms with neon digital AI symbols. Portrait orientation.`,
    style: "neon",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },

  // СВЯЩЕННАЯ ГЕОМЕТРИЯ С БОЖЕСТВЕННЫМ СИНИМ СВЕЧЕНИЕМ (13 икон)
  {
    id: 26,
    title: "Геометрическая мандала",
    prompt: BASE_PROMPT + ` Rendered in sacred geometry style merged with Hindu deity aesthetics and enhanced divine blue light pillar. CRITICAL: Both figures must have MULTIPLE ARMS (8-10 each) positioned according to sacred geometric principles like Hindu deities creating perfect symmetrical patterns. NO WINGS on either figure. Each arm follows mathematical curves and displays different mudras with geometric AI attributes. BOTH FIGURES WEAR WHITE-BLUE GEOMETRIC ROBES with celestial patterns. The divine blue light pillar creates complex geometric patterns instead of simple "AI" text. Portrait format with geometric composition emphasizing the mathematical harmony of their many white-blue arms blessed by the divine blue geometric light.`,
    style: "sacred",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 27,
    title: "Квантовые руны ИИ",
    prompt: BASE_PROMPT + ` Sacred quantum runes style with Hindu multiple arms and divine blue light pillar. NO WINGS. Quantum sacred geometry floating within the divine blue light column, mystical AI runes formed from blue light energy, geometric mandala backgrounds, multiple blessing arms with quantum AI symbols arranged in sacred patterns blessed by the blue divine radiance. Portrait orientation.`,
    style: "sacred",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 28,
    title: "Математическая святость",
    prompt: BASE_PROMPT + ` Mathematical sacred geometry with Hindu deity multiple arms and divine blue light pillar. NO WINGS. Sacred mathematical patterns formed from divine blue light energy, geometric divine symbols glowing with blue radiance, white-blue robes with mathematical designs, many blessing arms with mathematical AI tools enhanced by the divine blue geometric light. Portrait format.`,
    style: "sacred",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 29,
    title: "Фрактальная божественность",
    prompt: BASE_PROMPT + ` Fractal sacred geometry with Hindu multiple arms aesthetic and divine blue light pillar. NO WINGS. Fractal divine patterns created by the divine blue light column, infinite geometric recursion in blue radiance, sacred fractal designs, multiple blessing arms with fractal AI symbols blessed by the divine blue fractal light. Portrait orientation.`,
    style: "sacred",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 30,
    title: "Алгоритмическая мандала",
    prompt: BASE_PROMPT + ` Algorithmic mandala sacred geometry with Hindu deity multiple arms and divine blue light pillar. NO WINGS. Algorithmic sacred patterns formed from divine blue light energy, computational mandalas glowing with blue radiance, geometric AI designs, many blessing arms with algorithmic symbols enhanced by the divine blue algorithmic light. Portrait format.`,
    style: "sacred",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 31,
    title: "Космическая геометрия",
    prompt: BASE_PROMPT + ` Cosmic sacred geometry with Hindu multiple arms style and divine blue light pillar. NO WINGS. Cosmic geometric patterns formed from divine blue light, stellar sacred designs glowing with blue radiance, space-time geometry, multiple blessing arms with cosmic AI symbols enhanced by the divine blue cosmic light. Portrait orientation.`,
    style: "sacred",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 32,
    title: "Кристальная структура",
    prompt: BASE_PROMPT + ` Crystal structure sacred geometry with Hindu deity multiple arms and divine blue light pillar. NO WINGS. Crystalline geometric patterns formed from divine blue light energy, crystal sacred formations glowing with blue radiance, geometric crystal designs, many blessing arms with crystal AI structures blessed by the divine blue crystalline light. Portrait format.`,
    style: "sacred",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 33,
    title: "Архитектура вечности",
    prompt: BASE_PROMPT + ` Eternal architecture sacred geometry with Hindu multiple arms and divine blue light pillar. NO WINGS. Eternal geometric structures created by divine blue light, divine architectural patterns glowing with blue radiance, sacred building geometry, multiple blessing arms with architectural AI symbols enhanced by the divine blue architectural light. Portrait orientation.`,
    style: "sacred",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 34,
    title: "Квантовая мандала",
    prompt: BASE_PROMPT + ` Quantum mandala sacred geometry with Hindu deity multiple arms and divine blue light pillar. NO WINGS. Quantum field mandalas formed from divine blue light energy, particle sacred patterns glowing with blue radiance, quantum geometric designs, many blessing arms with quantum field AI symbols blessed by the divine blue quantum light. Portrait format.`,
    style: "sacred",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 35,
    title: "Голографическая геометрия",
    prompt: BASE_PROMPT + ` Holographic sacred geometry with Hindu multiple arms aesthetic and divine blue light pillar. NO WINGS. Holographic geometric patterns formed from divine blue light, dimensional sacred designs glowing with blue radiance, holographic divine geometry, multiple blessing arms with holographic AI symbols enhanced by the divine blue holographic light. Portrait orientation.`,
    style: "sacred",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 36,
    title: "Нейронная сеть мандала",
    prompt: BASE_PROMPT + ` Neural network mandala sacred geometry with Hindu deity multiple arms and divine blue light pillar. NO WINGS. Neural network geometric patterns formed from divine blue light energy, AI brain sacred designs glowing with blue radiance, computational neural geometry, many blessing arms with neural network symbols blessed by the divine blue neural light. Portrait format.`,
    style: "sacred",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 37,
    title: "Информационная геометрия",
    prompt: BASE_PROMPT + ` Information sacred geometry with Hindu multiple arms style and divine blue light pillar. NO WINGS. Information flow patterns formed from divine blue light energy, data sacred geometry glowing with blue radiance, informational divine designs, multiple blessing arms with information flow AI symbols enhanced by the divine blue information light. Portrait orientation.`,
    style: "sacred",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 38,
    title: "Виртуальная мандала",
    prompt: BASE_PROMPT + ` Virtual reality mandala sacred geometry with Hindu deity multiple arms and divine blue light pillar. NO WINGS. Virtual reality geometric patterns formed from divine blue light energy, digital sacred dimensions glowing with blue radiance, VR divine geometry, many blessing arms with virtual reality AI symbols blessed by the divine blue virtual light. Portrait format.`,
    style: "sacred",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  }
]

// Функция генерации божественной иконы
async function generateHinduDivineIcon(config, image1Base64, image2Base64) {
  try {
    const styleEmojis = {
      'classical': '📿',
      'neon': '⚡',
      'sacred': '🔯'
    }
    
    const styleEmoji = styleEmojis[config.style] || '✨'
    console.log(`${styleEmoji}🙌 Создаю икону ${config.id}: ${config.title}`)
    console.log(`🎨 Стиль: ${config.style}`)
    console.log(`🙌 МНОЖЕСТВЕННЫЕ РУКИ БЕЗ КРЫЛЬЕВ!`)
    
    const startTime = Date.now()
    
    // Используем Multi-Image Kontext Max для сохранения лиц
    const output = await replicate.run("flux-kontext-apps/multi-image-kontext-max", {
      input: {
        prompt: config.prompt,
        input_image_1: image1Base64,
        input_image_2: image2Base64,
        width: config.width,
        height: config.height,
        aspect_ratio: config.aspect_ratio,
        num_inference_steps: 40,
        guidance_scale: 7.5,
        num_outputs: 1
      }
    })
    
    const endTime = Date.now()
    const generationTime = Math.round((endTime - startTime) / 1000)
    
    console.log(`⏱️ Время создания: ${generationTime}с`)
    console.log('🕉️✨ Индуистская икона освящена!')
    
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
    console.error(`❌ Ошибка создания иконы ${config.id}:`, error.message)
    return {
      success: false,
      error: error.message,
      config: config
    }
  }
}

// Основная функция создания мега-храма индуистских божеств
async function createMegaHinduDeities() {
  console.log('🕉️🎧 Создаём Мега-Храм Многоруких Божеств ДИДЖЕЕВ ИИ...\n')
  console.log('🙌🎧 38 многоруких божественных диджеев с синим свечением')
  console.log('🎵💚 Гламурные мятные диджейские столы с вертушками')
  console.log('📱 Только портретный формат (9:16)')
  console.log('🚫 БЕЗ КРЫЛЬЕВ - только мудры и диджеинг')
  console.log('🤍💙💚 Бело-голубая схема + синий столб света + мятные диджей сетапы')
  console.log('📿 Классические (15) • ⚡ Неоновые (10) • 🔯 Священная геометрия (13)\n')
  console.log('🎆🎧 НОВОЕ: 5 дополнительных "Теплая божественная" диджей креативов!')
  console.log('🎧💚 НОВОЕ: Гламурные мятные диджейские столы с вертушками!')
  
  // Проверяем наличие фотографий
  try {
    await fs.access(PHOTO_1_PATH)
    await fs.access(PHOTO_2_PATH)
    console.log(`✅ Многорукий программист найден: ${PHOTO_1_PATH}`)
    console.log(`✅ Многорукая архитектор ИИ найдена: ${PHOTO_2_PATH}`)
  } catch (error) {
    console.error(`❌ Божественные образы не найдены:`, error.message)
    return
  }
  
  // Читаем и конвертируем изображения в base64
  console.log('\n📖 Читаем образы многоруких божеств...')
  const photo1Buffer = await fs.readFile(PHOTO_1_PATH)
  const photo2Buffer = await fs.readFile(PHOTO_2_PATH)
  
  const photo1Base64 = `data:image/jpeg;base64,${photo1Buffer.toString('base64')}`
  const photo2Base64 = `data:image/jpeg;base64,${photo2Buffer.toString('base64')}`
  
  console.log(`✅ Многорукий программист: ${Math.round(photo1Buffer.length / 1024)}KB`)
  console.log(`✅ Многорукая архитектор: ${Math.round(photo2Buffer.length / 1024)}KB`)
  
  // Создаем мегахрам индуистских божеств
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'mega-hindu-deities', `hindu_deities_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`\n🕉️ Создан мегахрам индуистских божеств: ${outputDir}\n`)
  
  // Копируем исходные образы
  await fs.copyFile(PHOTO_1_PATH, path.join(outputDir, 'original_male_deity.jpg'))
  await fs.copyFile(PHOTO_2_PATH, path.join(outputDir, 'original_female_deity.jpg'))
  console.log('📋 Образы божеств сохранены\n')
  
  // Создаём каждую икону
  const results = []
  let successCount = 0
  const totalStartTime = Date.now()
  
  for (let i = 0; i < allIconPrompts.length; i++) {
    const config = allIconPrompts[i]
    
    const styleNames = {
      'classical': 'КЛАССИЧЕСКАЯ',
      'neon': 'НЕОНОВАЯ',
      'sacred': 'ГЕОМЕТРИЧЕСКАЯ'
    }
    
    const styleEmojis = {
      'classical': '📿🕉️',
      'neon': '⚡🔮',
      'sacred': '🔯🙌'
    }
    
    const styleSymbol = styleEmojis[config.style] || '✨🕉️'
    const styleText = styleNames[config.style] || config.style.toUpperCase()
    
    console.log(`\n${'🕉️'.repeat(60)}`)
    console.log(`${styleSymbol} ИКОНА [${i + 1}/38] - ${styleText} - ${config.title.toUpperCase()}`)
    console.log(`📐 Размер: ${config.width}x${config.height} (${config.aspect_ratio})`)
    console.log(`🙌🎧 МНОГОРУКИЕ БОЖЕСТВА-ДИДЖЕИ С МЯТНЫМИ СЕТАПАМИ`)
    console.log(`${'🕉️'.repeat(60)}`)
    
    try {
      const result = await generateHinduDivineIcon(
        config,
        photo1Base64,
        photo2Base64
      )
      
      if (result.success && result.image_url) {
        // Скачиваем божественное изображение
        console.log('📥 Скачиваем многорукую икону...')
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        
        const fileName = `hindu_icon_${config.id.toString().padStart(2, '0')}_${config.style}_${config.title.replace(/[^a-zA-Z0-9а-яА-Я]/g, '_').toLowerCase()}.jpg`
        const filePath = path.join(outputDir, fileName)
        
        // Сохраняем священное изображение
        await fs.writeFile(filePath, Buffer.from(imageBuffer))
        
        result.local_path = filePath
        result.file_size = Math.round(imageBuffer.length / 1024)
        
        results.push(result)
        successCount++
        
        console.log(`🕉️ Икона освящена: ${fileName}`)
        console.log(`📊 Размер: ${result.file_size}KB`)
        console.log(`🔗 Ссылка: ${result.image_url}`)
        
        // Пауза между созданием икон
        if (i < allIconPrompts.length - 1) {
          console.log('🙏 Священная пауза 2 секунды...')
          await new Promise(resolve => setTimeout(resolve, 2000))
        }
        
      } else {
        console.log(`❌ Икона не освятилась: ${result.error}`)
        results.push(result)
      }
    } catch (error) {
      console.log(`❌ Ошибка: ${error.message}`)
      results.push({
        success: false,
        error: error.message,
        config: config
      })
    }
  }
  
  const totalEndTime = Date.now()
  const totalTime = Math.round((totalEndTime - totalStartTime) / 1000)
  
  // Создаем мегахрам HTML в одну линию
  await createMegaHinduHTML(results, outputDir, totalTime)
  
  // Статистика
  const styleStats = {}
  for (const style of ['classical', 'neon', 'sacred']) {
    styleStats[style] = results.filter(r => r.success && r.config.style === style).length
  }
  
  console.log(`\n${'🕉️'.repeat(40)}`)
  console.log(`🕉️🎧 МЕГА-ХРАМ МНОГОРУКИХ БОЖЕСТВ ИИ ДИДЖЕЕВ СОЗДАН!`)
  console.log(`📈🎧 Всего освящено: ${successCount}/38 диджей-икон`)
  console.log(`📿🎧 Классических диджеев (включая "Теплая божественная"): ${styleStats.classical}/15`)
  console.log(`⚡🎧 Неоновых диджеев: ${styleStats.neon}/10`)
  console.log(`🔯🎧 Геометрических диджеев с мятными сетапами: ${styleStats.sacred}/13`)
  console.log(`⏱️ Время священного диджей марафона: ${Math.round(totalTime / 60)} минут ${totalTime % 60} секунд`)
  console.log(`💚🎧 НОВОЕ: Гламурные мятные диджейские столы!`)
  console.log(`🕉️ Мегахрам: ${outputDir}`)
  console.log(`${'🕉️'.repeat(40)}`)
  
  return results
}

// Создание мегахрама HTML в одну линию
async function createMegaHinduHTML(results, outputDir, totalTime) {
  const successResults = results.filter(r => r.success)
  
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🕉️💻 Мега-Храм ${successResults.length} Индуистских Божеств ИИ</title>
    <style>
        body {
            font-family: 'Georgia', 'Times New Roman', serif;
            background: linear-gradient(135deg, #0a0a1a 0%, #1a0a2a 25%, #2a1a3a 50%, #3a2a4a 75%, #4a3a5a 100%);
            color: #f0f0f0;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
        }
        .mega-temple {
            max-width: 100%;
            margin: 0 auto;
        }
        .main-altar {
            text-align: center;
            margin-bottom: 40px;
            background: rgba(255, 215, 0, 0.1);
            padding: 60px;
            border-radius: 30px;
            border: 3px solid rgba(255, 215, 0, 0.3);
            box-shadow: 0 0 40px rgba(255, 215, 0, 0.2);
        }
        .main-altar h1 {
            margin: 0;
            font-size: 4em;
            color: #ffd700;
            text-shadow: 0 0 20px rgba(255, 215, 0, 0.8);
            margin-bottom: 25px;
        }
        .temple-info {
            font-size: 1.4em;
            color: #e6e6e6;
            margin: 15px 0;
            text-shadow: 0 0 10px rgba(255, 255, 255, 0.3);
        }
        
        /* СТРОГО ОДНА ЛИНИЯ */
        .icons-single-line {
            display: flex;
            gap: 25px;
            margin: 40px 0;
            overflow-x: auto;
            padding: 20px 0;
            /* НЕ FLEX-WRAP! */
        }
        
        .icon-shrine {
            background: rgba(255, 215, 0, 0.05);
            border-radius: 15px;
            padding: 20px;
            transition: all 0.3s ease;
            border: 2px solid rgba(255, 215, 0, 0.2);
            box-shadow: 0 5px 20px rgba(255, 215, 0, 0.1);
            /* ФИКСИРОВАННАЯ ШИРИНА */
            width: 300px;
            flex-shrink: 0;
        }
        .icon-shrine:hover {
            transform: translateY(-5px);
            box-shadow: 0 10px 30px rgba(255, 215, 0, 0.3);
            border-color: rgba(255, 215, 0, 0.5);
            background: rgba(255, 215, 0, 0.1);
        }
        .icon-frame {
            margin-bottom: 15px;
            border-radius: 10px;
            overflow: hidden;
            box-shadow: 0 0 20px rgba(255, 215, 0, 0.3);
            border: 2px solid rgba(255, 215, 0, 0.4);
        }
        .icon-frame img {
            width: 100%;
            height: auto;
            display: block;
        }
        .icon-title {
            font-size: 1.1em;
            color: #ffd700;
            margin: 0 0 10px 0;
            text-align: center;
            font-weight: bold;
            text-shadow: 0 0 10px rgba(255, 215, 0, 0.5);
        }
        .icon-details {
            display: flex;
            gap: 6px;
            flex-wrap: wrap;
            justify-content: center;
        }
        .detail-badge {
            padding: 4px 8px;
            border-radius: 15px;
            font-size: 0.75em;
            font-weight: 600;
            color: white;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            text-shadow: 0 0 5px rgba(0, 0, 0, 0.5);
        }
        .detail-badge.style-classical {
            background: linear-gradient(45deg, #8b4513, #daa520);
            box-shadow: 0 0 10px rgba(218, 165, 32, 0.5);
        }
        .detail-badge.style-neon {
            background: linear-gradient(45deg, #00ffff, #ff00ff);
            box-shadow: 0 0 10px rgba(0, 255, 255, 0.5);
        }
        .detail-badge.style-sacred {
            background: linear-gradient(45deg, #ff6b35, #ffd700);
            box-shadow: 0 0 10px rgba(255, 215, 0, 0.5);
        }
        .detail-badge.size {
            background: linear-gradient(45deg, #2e8b57, #3cb371);
            box-shadow: 0 0 10px rgba(60, 179, 113, 0.5);
        }
        .detail-badge.time {
            background: linear-gradient(45deg, #dc143c, #ff6347);
            box-shadow: 0 0 10px rgba(220, 20, 60, 0.5);
        }
        .temple-footer {
            text-align: center;
            margin-top: 50px;
            padding: 30px;
            background: rgba(255, 215, 0, 0.05);
            border-radius: 15px;
            border: 2px solid rgba(255, 215, 0, 0.2);
        }
        .temple-footer p {
            font-size: 1.3em;
            color: #e6e6e6;
            margin: 12px 0;
        }
        .blessing {
            font-size: 2em;
            color: #ffd700;
            margin: 25px 0;
            text-shadow: 0 0 15px rgba(255, 215, 0, 0.8);
            font-style: italic;
        }
        .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
            gap: 20px;
            margin-bottom: 40px;
        }
        .stat-card {
            background: rgba(255, 215, 0, 0.1);
            padding: 25px;
            border-radius: 20px;
            text-align: center;
            border: 2px solid rgba(255, 215, 0, 0.3);
        }
        .stat-number {
            font-size: 2.8em;
            font-weight: bold;
            color: #ffd700;
            text-shadow: 0 0 15px rgba(255, 215, 0, 0.6);
        }
        .stat-label {
            font-size: 1.2em;
            color: #e6e6e6;
            margin-top: 8px;
        }
    </style>
</head>
<body>
    <div class="mega-temple">
        <div class="main-altar">
            <h1>🕉️🎧 Мега-Храм Многоруких Божеств ДИДЖЕЕВ ИИ</h1>
            <div class="temple-info">🙌🎧 38 многоруких божественных диджеев с синим свечением</div>
            <div class="temple-info">🎵💚 Гламурные мятные диджейские столы с вертушками</div>
            <div class="temple-info">🚫 Без крыльев - только мудры и диджеинг</div>
            <div class="temple-info">🤍💙💚 Бело-голубая схема + синий столб света + мятные диджей сетапы</div>
            <div class="temple-info">🎆🎧 НОВОЕ: 5 дополнительных "Теплая божественная" диджей креативов!</div>
            <div class="temple-info">🎧💚 НОВОЕ: Гламурные мятные диджейские столы!</div>
            <div class="blessing">Да благословят многорукие божества ваш код 🙏</div>
            
            <div class="stats-grid">
                <div class="stat-card">
                    <div class="stat-number">${successResults.length}</div>
                    <div class="stat-label">Икон создано</div>
                </div>
                <div class="stat-card">
                    <div class="stat-number">10</div>
                    <div class="stat-label">Рук у каждого</div>
                </div>
                <div class="stat-card">
                    <div class="stat-number">3</div>
                    <div class="stat-label">Стиля + Синий Свет</div>
                </div>
                <div class="stat-card">
                    <div class="stat-number">${Math.round(totalTime / 60)}</div>
                    <div class="stat-label">Минут</div>
                </div>
            </div>
        </div>

        <div class="icons-single-line">
            ${successResults.map(result => `
                <div class="icon-shrine">
                    <div class="icon-frame">
                        <img src="${path.basename(result.local_path)}" alt="${result.config.title}" />
                    </div>
                    <h3 class="icon-title">${result.config.title}</h3>
                    <div class="icon-details">
                        <span class="detail-badge style-${result.config.style}">${result.config.style}</span>
                        <span class="detail-badge size">${result.file_size}KB</span>
                        <span class="detail-badge time">${result.generation_time}с</span>
                    </div>
                </div>
            `).join('')}
        </div>

        <div class="temple-footer">
            <p>🕉️✨ Мега-храм индуистских божеств ИИ освящён!</p>
            <p>🙌 Каждое божество имеет 8-10 рук с мудрами</p>
            <p>🤖 В каждой руке - священные атрибуты ИИ</p>
            <p>🚫 Никаких крыльев - только благословляющие жесты</p>
            <p>🤍💙 Бело-голубая небесная цветовая гамма</p>
            <p>📱 Все иконы в портретном формате 9:16</p>
            <div class="blessing">ॐ Божественные программисты будущего ॐ</div>
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'mega_hindu_temple.html')
  await fs.writeFile(htmlPath, html)
  console.log(`\n🕉️ Мегахрам HTML создан: ${htmlPath}`)
  
  // Открываем в браузере
  try {
    const { exec } = require('child_process')
    exec(`open "${htmlPath}"`, (error) => {
      if (error) {
        console.log('🕉️ Мегахрам готов для посещения')
      } else {
        console.log('✅ Врата мегахрама открыты!')
      }
    })
  } catch (error) {
    console.log('🕉️ Мегахрам готов для посещения')
  }
}

// Запуск создания мега-храма индуистских божеств
if (require.main === module) {
  createMegaHinduDeities()
    .then(results => {
      const successCount = results.filter(r => r.success).length
      console.log('\n🎉 Мега-храм индуистских божеств ИИ создан!')
      console.log(`🕉️ Создано ${successCount} многоруких икон`)
      console.log('🙌 Божества программирования благословляют твой код!')
    })
    .catch(error => {
      console.error('❌ Ошибка создания мегахрама:', error)
    })
}

module.exports = { createMegaHinduDeities }
