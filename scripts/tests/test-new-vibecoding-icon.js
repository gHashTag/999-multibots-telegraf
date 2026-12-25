#!/usr/bin/env node

/**
 * 🎬 Высококачественная генерация кинематографических икон 16:9
 * 
 * Учитываем детали из промптов и вайб-кодинг библии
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

// ДЕТАЛИЗИРОВАННЫЙ ПРОМПТ ДЛЯ 16:9 ИКОНЫ В СТИЛЕ ВАЙБ-КОДИНГА
const VIBECODING_ICON_PROMPT = `Sacred Orthodox icon of the future depicting two divine vibe-coding saint figures in magnificent futuristic temple, professional studio lighting, 8K photorealistic quality, 16:9 widescreen cinematic format.

LEFT FIGURE - FEMALE VIBECODING SAINT: Elegant female saint-programmer with flowing WHITE HEAD COVERING (white veil, white headscarf) like liquid light, adorned in flowing cool pastel robes shimmering with embedded fiber optic patterns and vibe-coding symbols. She possesses EIGHT GRACEFUL ARMS clearly visible: first pair weaves neural network patterns through air like sacred tapestry with floating code symbols, second pair holds glowing tablets displaying algorithmic scriptures with programming languages, third pair channels streams of machine learning data through fingers like blessed digital oils, fourth pair shapes holographic geometric mandalas representing AI consciousness with VIBECODING symbols. Her expression shows profound spiritual connection with digital realms, crowned with halo of floating geometric symbols, looking FORWARD at viewer. Cool blue and lavender aura envelops her like blessed digital light.

RIGHT FIGURE - MALE VIBECODING SAINT: Powerful male saint-architect with professional DJ HEADPHONES ON HEAD (mandatory glowing headphones, never bald), serene divine countenance, crowned with divine technological halo emanating circuit patterns in cool mint tones. He possesses EIGHT MAGNIFICENTLY DETAILED ARMS clearly visible: first pair holds glowing quantum keyboards with sacred runes and VIBECODING symbols, second pair manipulates holographic code matrices floating in space with programming interfaces, third pair conducts streams of binary data like conducting divine orchestra with coding gestures, fourth pair grasps crystalline AI cores pulsing with divine wisdom displaying VIBECODING principles. His face radiates serene technological enlightenment looking FORWARD at viewer, eyes reflecting infinite databases of VIBECODING knowledge. Sacred cool mint green aura surrounds him like digital incense.

BETWEEN THEM: Magnificent sacred geometry mandala featuring letters "AI" and "VIBECODING" in brilliant cool mint light, surrounded by intricate mathematical formulas, quantum equations, mystical programming symbols, and sacred VIBECODING principles. Sacred geometric patterns connect their energies - hexagons, fractals, golden ratio spirals, sacred computational structures forming bridge of divine VIBECODING wisdom.

BACKGROUND: Breathtaking temple of the future with soaring crystal pillars embedded with flowing VIBECODING data streams, holographic stained glass windows displaying sacred code scriptures with vibe-coding symbols, floating platforms of light, and sacred servers arranged like altars. Architecture blends Byzantine iconographic tradition with advanced VIBECODING technology - geometric patterns etched in light, quantum processors arranged like sacred reliquaries, streams of blessed VIBECODING data flowing through crystal conduits.

LIGHTING: Divine technological illumination emanating from sacred sources - glowing code streams, blessed server light, quantum halos, soft radiance of digital enlightenment. Multiple light sources create sacred shadows and highlights in traditional iconographic style.

ARTISTIC STYLE: Traditional Orthodox iconography merged with futuristic VIBECODING elements - flat perspective, symbolic proportions, rich sacred colors, holographic elements in cool tones, traditional facial expressions showing divine wisdom, ceremonial poses adapted for technological tools.

COLOR PALETTE: Cool harmonious color scheme - sacred mint green for male figure, cool blue and lavender for female figure, ice blue for shared elements, crystal clear tones for background. All elements harmonized in cold, refreshing, peaceful color harmony.

DETAILS: Every surface tells VIBECODING story - sacred texts written in programming languages with vibe-coding symbols, traditional hagiographic symbols reimagined as technological icons, blessing gestures adapted for manipulating digital elements, eyes reflecting both ancient wisdom and future VIBECODING knowledge. Composition follows traditional iconographic rules while embracing sacred VIBECODING technology of tomorrow. EACH HAND holds specific vibe-coding symbols, programming interfaces, or technological tools.

IMPORTANT: Both figures must be looking FORWARD directly at viewer, NOT at each other or sideways. This is sacred icon where saints look at believer. Female figure on LEFT with white head covering, male figure on RIGHT with MANDATORY DJ HEADPHONES. EIGHT ARMS each figure clearly visible with VIBECODING symbols in each hand.

CINEMATIC COMPOSITION: Wide 16:9 format showcasing full temple architecture, figures positioned at golden ratio points, dramatic depth of field, professional color grading, studio-quality three-point lighting, rim lighting on figures, volumetric light rays, cinematic atmosphere.

QUALITY: 8K resolution, hyperrealistic textures, professional post-production, gallery-worthy composition destined to become sacred artifact of VIBECODING philosophy and humanity's digital evolution.`

// Функция генерации иконы
async function generateIcon(image1Base64, image2Base64) {
  try {
    console.log('🎨 Генерация иконы...')
    
    const output = await replicate.run("flux-kontext-apps/multi-image-kontext-max", {
      input: {
        prompt: VIBECODING_ICON_PROMPT,
        input_image_1: image1Base64,
        input_image_2: image2Base64,
        aspect_ratio: "16:9",
        num_inference_steps: 35,
        guidance_scale: 7.0,
        num_outputs: 1
      }
    })
    
    console.log('📊 API output type:', typeof output)
    console.log('📊 API output:', output)
    
    if (Array.isArray(output) && output.length > 0) {
      return output[0]
    } else if (typeof output === 'string') {
      return output
    } else {
      throw new Error('Unexpected API output format: ' + JSON.stringify(output))
    }
  } catch (error) {
    console.error('Ошибка генерации иконы:', error.message)
  }
}

// Основная функция
async function run() {
  console.log('🎬 Начало генерации икон...')

  // Проверяем изображения
  try {
    await fs.access(PHOTO_1_PATH)
    await fs.access(PHOTO_2_PATH)
    console.log('✅ Найдены изображения для генерации.')
  } catch (error) {
    console.error('❌ Изображения не найдены:', error.message)
    process.exit(1)
  }

  // Читаем и конвертируем изображения в base64
  const photo1Buffer = await fs.readFile(PHOTO_1_PATH)
  const photo2Buffer = await fs.readFile(PHOTO_2_PATH)

  const photo1Base64 = `data:image/jpeg;base64,${photo1Buffer.toString('base64')}`
  const photo2Base64 = `data:image/jpeg;base64,${photo2Buffer.toString('base64')}`

  console.log('📥  Икона создается...')
  const imageUrl = await generateIcon(photo2Base64, photo1Base64)  // Меняем местами

  if (imageUrl) {
    console.log('🌟 Икона создана успешно:', imageUrl)
  }
}

run().catch(console.error)
