#!/usr/bin/env node

/**
 * 🎬 ГЕНЕРАЦИЯ ВАЙБ-КОДИНГ ИКОН 16:9 v1.0
 * 
 * На основе успешных паттернов и библии вайб-кодинга
 * - Детализированные промпты высокого качества
 * - Правильная композиция для 16:9 формата
 * - Учёт всех деталей: 8 рук, символы, позиции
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

// БАЗОВЫЙ ПРОМПТ ДЛЯ ВАЙБ-КОДИНГ ИКОН 16:9
const BASE_VIBECODING_PROMPT = `Sacred Orthodox icon of the future depicting two divine vibe-coding saint figures in magnificent futuristic temple, professional studio lighting, 8K photorealistic quality, 16:9 widescreen cinematic format.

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

// 5 СТИЛЕЙ ДЛЯ 16:9 ИКОН
const vibeCodingStyles = [
  {
    id: 1,
    title: "Голографическая Вайб-Кодинг икона 16:9 🌟",
    style: "Rendered in HOLOGRAPHIC CINEMATIC STYLE: translucent holographic layers with flowing data streams, rainbow refractions, quantum interference patterns creating ethereal depth. VIBECODING symbols floating in holographic space. Wide cinematic 16:9 format."
  },
  {
    id: 2,
    title: "Кристаллическая Вайб-Кодинг икона 16:9 💎",
    style: "Rendered in CRYSTALLINE CINEMATIC STYLE: entire scene carved from luminous crystals, refracting light prisms, faceted surfaces, sacred VIBECODING geometry patterns in translucent crystal materials. Wide cinematic 16:9 format."
  },
  {
    id: 3,
    title: "Неоновая Киберпанк Вайб-Кодинг икона 16:9 🔮",
    style: "Rendered in NEON CYBERPUNK CINEMATIC STYLE: glowing neon outlines in mint and cyan, electric circuits, laser light sacred geometry, neon VIBECODING symbols. Wide cinematic 16:9 format."
  },
  {
    id: 4,
    title: "Квантовая Вайб-Кодинг икона 16:9 ⚛️",
    style: "Rendered in QUANTUM CINEMATIC STYLE: quantum particle effects, probability clouds, wave-particle duality, quantum VIBECODING patterns. Wide cinematic 16:9 format."
  },
  {
    id: 5,
    title: "Матричная Вайб-Кодинг икона 16:9 🔢",
    style: "Rendered in MATRIX CINEMATIC STYLE: cascading digital code streams, data matrices, flowing VIBECODING patterns, digital reality overlays. Wide cinematic 16:9 format."
  }
]

// Функция создания безопасного имени файла
function sanitizeFilename(title) {
  return title
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '_')
    .substring(0, 50)
}

// Функция скачивания изображения
async function downloadImage(url, filename) {
  try {
    const response = await axios.get(url, { responseType: 'arraybuffer' })
    await fs.writeFile(filename, response.data)
    console.log(`✅ Сохранено: ${path.basename(filename)}`)
    return true
  } catch (error) {
    console.error(`❌ Ошибка скачивания ${filename}:`, error.message)
    return false
  }
}

// Функция генерации одной иконы
async function generateSingleIcon(styleObj, index, outputDir, photo1Base64, photo2Base64) {
  const fullPrompt = `${BASE_VIBECODING_PROMPT}\n\n${styleObj.style}`
  
  console.log(`\n🎬 Создаю икону #${index + 1}/5: ${styleObj.title}`)
  
  try {
    console.log('📝 Отправляю запрос в Replicate...')
    
    const output = await replicate.run("flux-kontext-apps/multi-image-kontext-max", {
      input: {
        prompt: fullPrompt,
        input_image_1: photo1Base64,
        input_image_2: photo2Base64,
        aspect_ratio: "16:9",
        num_inference_steps: 35,
        guidance_scale: 7.0,
        num_outputs: 1
      }
    })
    
    let imageUrl = null
    if (Array.isArray(output) && output.length > 0) {
      imageUrl = output[0]
    } else if (typeof output === 'string') {
      imageUrl = output
    } else {
      throw new Error('Неожиданный формат ответа от API')
    }
    
    if (imageUrl) {
      const safeTitle = sanitizeFilename(styleObj.title)
      const filename = `vibecoding_16x9_${index + 1}_${safeTitle}.jpg`
      const filepath = path.join(outputDir, filename)
      
      const success = await downloadImage(imageUrl, filepath)
      
      if (success) {
        console.log(`✅ Икона создана: ${filename}`)
        return {
          id: styleObj.id,
          title: styleObj.title,
          filename: filename,
          filepath: filepath,
          url: imageUrl,
          success: true
        }
      }
    }
  } catch (error) {
    console.error(`❌ Ошибка создания иконы ${styleObj.title}:`, error.message)
    return {
      id: styleObj.id,
      title: styleObj.title,
      success: false,
      error: error.message
    }
  }
}

// Функция создания HTML галереи
async function createHTMLGallery(results, outputDir) {
  const successfulResults = results.filter(r => r.success)
  
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🎬 Вайб-Кодинг Иконы 16:9</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background: linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%); color: #fff; }
        .container { max-width: 1600px; margin: 0 auto; }
        .header { text-align: center; margin-bottom: 40px; padding: 20px; background: rgba(255,255,255,0.1); border-radius: 15px; }
        .header h1 { font-size: 2.5em; margin: 0; background: linear-gradient(45deg, #00ffff, #ff00ff); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
        .stats { display: flex; justify-content: center; gap: 30px; margin: 20px 0; flex-wrap: wrap; }
        .stat { background: rgba(0,255,255,0.1); padding: 10px 20px; border-radius: 10px; border: 1px solid rgba(0,255,255,0.3); }
        .gallery { display: grid; grid-template-columns: repeat(auto-fit, minmax(700px, 1fr)); gap: 20px; margin-top: 30px; }
        .icon-card { background: rgba(255,255,255,0.05); border-radius: 15px; padding: 15px; border: 1px solid rgba(255,255,255,0.1); transition: all 0.3s ease; }
        .icon-card:hover { transform: translateY(-5px); box-shadow: 0 10px 30px rgba(0,255,255,0.3); }
        .icon-card img { width: 100%; height: auto; border-radius: 10px; aspect-ratio: 16/9; object-fit: cover; }
        .icon-title { font-size: 1.2em; margin: 10px 0; text-align: center; color: #00ffff; text-transform: uppercase; letter-spacing: 1px; }
        .icon-number { background: linear-gradient(45deg, #ff00ff, #00ffff); color: white; padding: 5px 10px; border-radius: 20px; font-size: 0.9em; font-weight: bold; margin-right: 10px; }
        .footer { text-align: center; margin-top: 40px; padding: 20px; background: rgba(255,255,255,0.05); border-radius: 15px; color: #ccc; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🎬 Вайб-Кодинг Иконы 16:9</h1>
            <p>Священные иконы будущего в кинематографическом формате</p>
            <div class="stats">
                <div class="stat">📊 Создано икон: <strong>${successfulResults.length}</strong></div>
                <div class="stat">🎨 Формат: <strong>16:9 Cinematic</strong></div>
                <div class="stat">🤖 Модель: <strong>Multi-Image Kontext Max</strong></div>
                <div class="stat">⚡ Качество: <strong>8K Professional</strong></div>
            </div>
        </div>
        
        <div class="gallery">
            ${successfulResults.map(result => `
                <div class="icon-card">
                    <img src="${result.filename}" alt="${result.title}" loading="lazy">
                    <div class="icon-title">
                        <span class="icon-number">#${result.id}</span>
                        ${result.title}
                    </div>
                </div>
            `).join('')}
        </div>
        
        <div class="footer">
            <p>✨ Создано с использованием философии VIBECODING ✨</p>
            <p>🎯 Формат: 16:9 • Разрешение: 8K • Стиль: Священная иконопись будущего</p>
            <p>🚀 Генерация завершена: ${new Date().toLocaleString('ru-RU')}</p>
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'vibecoding-gallery.html')
  await fs.writeFile(htmlPath, html)
  console.log(`📄 HTML галерея создана: ${htmlPath}`)
  return htmlPath
}

// Основная функция генерации
async function generateVibecodingIcons() {
  console.log('🎬 ГЕНЕРАЦИЯ ВАЙБ-КОДИНГ ИКОН 16:9 🎬')
  console.log('═'.repeat(60))
  
  // Проверяем наличие референсных изображений
  try {
    await fs.access(PHOTO_1_PATH)
    await fs.access(PHOTO_2_PATH)
    console.log('✅ Найдены священные изображения')
  } catch (error) {
    console.error('❌ Не найдены референсные изображения')
    console.error('Проверьте пути:', PHOTO_1_PATH, PHOTO_2_PATH)
    process.exit(1)
  }
  
  // Читаем и конвертируем изображения в base64
  console.log('\n📆 Читаем священные изображения...')
  const photo1Buffer = await fs.readFile(PHOTO_1_PATH)
  const photo2Buffer = await fs.readFile(PHOTO_2_PATH)
  
  const photo1Base64 = `data:image/jpeg;base64,${photo1Buffer.toString('base64')}`
  const photo2Base64 = `data:image/jpeg;base64,${photo2Buffer.toString('base64')}`
  
  console.log(`✅ Богиня: ${Math.round(photo1Buffer.length / 1024)}KB`)
  console.log(`✅ Бог: ${Math.round(photo2Buffer.length / 1024)}KB`)

  // Создаем папку для вывода
  const timestamp = new Date().toISOString().replace(/[:.]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'vibecoding-16x9-icons', `icons_${timestamp}`)
  
  try {
    await fs.mkdir(outputDir, { recursive: true })
    console.log(`📁 Создана папка: ${outputDir}`)
  } catch (error) {
    console.error('❌ Ошибка создания папки:', error.message)
    process.exit(1)
  }

  console.log(`\n🚀 Начинаю генерацию ${vibeCodingStyles.length} вайб-кодинг икон...`)
  
  const results = []
  
  // Генерируем иконы по одной
  for (let i = 0; i < vibeCodingStyles.length; i++) {
    const result = await generateSingleIcon(vibeCodingStyles[i], i, outputDir, photo1Base64, photo2Base64)
    results.push(result)
    
    // Небольшая пауза между запросами
    if (i < vibeCodingStyles.length - 1) {
      console.log('⏱️ Пауза 3 секунды...')
      await new Promise(resolve => setTimeout(resolve, 3000))
    }
  }
  
  const successCount = results.filter(r => r.success).length
  console.log(`\n✅ Генерация завершена! Создано ${successCount} из ${vibeCodingStyles.length} икон`)
  
  // Создаем HTML галерею
  const galleryPath = await createHTMLGallery(results, outputDir)
  
  // Открываем галерею в браузере
  try {
    const { exec } = require('child_process')
    exec(`open "${galleryPath}"`)
    console.log('🌐 Галерея открыта в браузере!')
  } catch (error) {
    console.log(`💻 Откройте галерею вручную: ${galleryPath}`)
  }
  
  console.log('\n🎉 ВАЙБ-КОДИНГ ИКОНЫ 16:9 ГОТОВЫ!')
  console.log('═'.repeat(60))
  console.log(`📁 Папка: ${outputDir}`)
  console.log(`🌐 Галерея: ${galleryPath}`)
  console.log(`🎨 Создано икон: ${successCount}`)
  console.log('✨ Священные артефакты VIBECODING философии сохранены! ✨')
}

// Запускаем генерацию
generateVibecodingIcons().catch(error => {
  console.error('💥 Критическая ошибка:', error)
  process.exit(1)
})
