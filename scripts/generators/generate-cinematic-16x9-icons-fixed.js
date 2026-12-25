#!/usr/bin/env node

/**
 * 🎬 КИНЕМАТОГРАФИЧЕСКИЕ DJ AI ИКОНЫ 16:9 v1.0
 * 
 * НА ОСНОВЕ УСПЕШНЫХ ПАТТЕРНОВ:
 * - Проверенная модель flux-kontext-apps/multi-image-kontext-max
 * - Корректные параметры из рабочих скриптов
 * - Правильная структура промптов
 * - Стабильная обработка ошибок
 */

const fs = require('fs/promises')
const path = require('path')
const axios = require('axios')
require('dotenv').config()

// Принудительно устанавливаем рабочий токен
process.env.REPLICATE_API_TOKEN = 'r8_BcAdO3Lsy4Er7XAQxmoHjrXskbdGj5m0XyaEv';

// Проверяем наличие Replicate API токена
if (!process.env.REPLICATE_API_TOKEN) {
  console.error('❌ REPLICATE_API_TOKEN не настроен в .env файле')
  process.exit(1)
}

// Импорт Replicate
const Replicate = require('replicate')
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
})

// Пути к фотографиям
const PHOTO_1_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/playom.jpg'
const PHOTO_2_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/dj.JPG'

// БАЗОВЫЙ ПРОМПТ ДЛЯ 16:9 КИНЕМАТОГРАФИЧЕСКИХ ИКОН
const BASE_CINEMATIC_PROMPT = `Cinematic widescreen religious icon in 16:9 format depicting two divine DJ saint figures in a magnificent futuristic temple, professional studio lighting, 8K photorealistic quality.

LEFT FIGURE - FEMALE DJ SAINT: Sacred feminine figure with flowing white head covering (white veil, white headscarf) and robes, gentle divine expression, emanating soft luminescence, eight graceful arms each holding different vibe-coding symbols (sacred geometry, quantum particles, DNA helixes, musical notes, digital code, energy orbs, crystalline structures, light beams). Looking FORWARD at viewer with serene technological enlightenment.

RIGHT FIGURE - MALE DJ SAINT: Sacred masculine figure with professional DJ headphones (never bald), modern spiritual robes, serene expression, emanating technological aura, eight powerful arms each holding different vibe-coding symbols (turntables, audio waveforms, neural networks, holographic displays, quantum circuits, energy matrices, sonic frequencies, digital interfaces). Looking FORWARD at viewer with divine wisdom.

CENTER: Magnificent AI sacred geometry tree connecting both figures - quantum neural pathways, fractal branches with glowing nodes, data streams flowing as light, sacred mathematical patterns, digital mandalas, holographic "AI" symbol.

COMPOSITION: Wide cinematic frame 16:9 aspect ratio, figures positioned at golden ratio points, center space for the AI tree, dramatic depth of field, professional color grading.

COLOR PALETTE: Cool harmonious tones - mint green, Tiffany blue, soft cyan, pearl white, silver chrome, subtle holographic iridescence.

LIGHTING: Studio-quality three-point lighting, rim lighting on figures, volumetric light rays, cinematic atmosphere.

QUALITY: 8K resolution, hyperrealistic textures, professional post-production, gallery-worthy composition.`

// 10 КИНЕМАТОГРАФИЧЕСКИХ СТИЛЕЙ ДЛЯ ТЕСТИРОВАНИЯ
const cinematicIconPrompts = [
  {
    id: 1,
    title: "Голографическая кинематографическая икона 🌟",
    prompt: BASE_CINEMATIC_PROMPT + " Rendered in HOLOGRAPHIC CINEMATIC STYLE: translucent holographic layers, flowing data streams, rainbow refractions, quantum interference patterns creating ethereal depth. Wide cinematic 16:9 format."
  },
  {
    id: 2,
    title: "Кристаллическая кинематографическая икона 💎",
    prompt: BASE_CINEMATIC_PROMPT + " Rendered in CRYSTALLINE CINEMATIC STYLE: entire scene carved from luminous crystals, refracting light prisms, faceted surfaces, sacred geometry patterns in translucent materials. Wide cinematic 16:9 format."
  },
  {
    id: 3,
    title: "Неоновая кинематографическая икона 🔮",
    prompt: BASE_CINEMATIC_PROMPT + " Rendered in NEON CYBERPUNK CINEMATIC STYLE: glowing neon outlines in mint and cyan, electric circuits, laser light sacred geometry, neon halos. Wide cinematic 16:9 format."
  },
  {
    id: 4,
    title: "Квантовая кинематографическая икона ⚛️",
    prompt: BASE_CINEMATIC_PROMPT + " Rendered in QUANTUM CINEMATIC STYLE: quantum particle effects, probability clouds, wave-particle duality, quantum entanglement patterns. Wide cinematic 16:9 format."
  },
  {
    id: 5,
    title: "Биолюминесцентная кинематографическая икона 🧬",
    prompt: BASE_CINEMATIC_PROMPT + " Rendered in BIOLUMINESCENT CINEMATIC STYLE: organic glowing patterns, luminous neural networks, living light DNA helixes, bio-organic sacred geometry. Wide cinematic 16:9 format."
  },
  {
    id: 6,
    title: "Матричная кинематографическая икона 🔢",
    prompt: BASE_CINEMATIC_PROMPT + " Rendered in MATRIX CINEMATIC STYLE: cascading digital code streams, data matrices, flowing code patterns, digital reality overlays. Wide cinematic 16:9 format."
  },
  {
    id: 7,
    title: "Астральная кинематографическая икона 🌌",
    prompt: BASE_CINEMATIC_PROMPT + " Rendered in ASTRAL CINEMATIC STYLE: ethereal astral projections, dimensional portals, spirit energy, translucent astral forms. Wide cinematic 16:9 format."
  },
  {
    id: 8,
    title: "Плазменная кинематографическая икона ⚡",
    prompt: BASE_CINEMATIC_PROMPT + " Rendered in PLASMA CINEMATIC STYLE: plasma energy fields, electric arcs, ionized particles, electromagnetic lightning patterns. Wide cinematic 16:9 format."
  },
  {
    id: 9,
    title: "Фрактальная кинематографическая икона 🔄",
    prompt: BASE_CINEMATIC_PROMPT + " Rendered in FRACTAL CINEMATIC STYLE: infinite fractal patterns, recursive geometry, mandala structures, fractal intelligence networks. Wide cinematic 16:9 format."
  },
  {
    id: 10,
    title: "Космическая кинематографическая икона 🌟",
    prompt: BASE_CINEMATIC_PROMPT + " Rendered in COSMIC CINEMATIC STYLE: cosmic consciousness, galactic meditation, star-seed activation, celestial enlightenment, universal awareness. Wide cinematic 16:9 format."
  }
]

// Функция для создания безопасного имени файла
function sanitizeFilename(title) {
  return title
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '_')
    .substring(0, 50)
}

// Функция для скачивания изображения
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
async function generateSingleIcon(promptObj, index, outputDir, photo1Base64, photo2Base64) {
  console.log(`\n🎬 Создаю иконы #${index + 1}/10: ${promptObj.title}`)
  
  try {
    console.log('📝 Отправляю запрос в Replicate...')
    
    const output = await replicate.run(
      "flux-kontext-apps/multi-image-kontext-max",
      {
        input: {
          prompt: promptObj.prompt,
          input_image_1: photo1Base64,
          input_image_2: photo2Base64,
          aspect_ratio: "16:9",
          num_inference_steps: 4,
          guidance_scale: 7.0,
          num_outputs: 1
        }
      }
    )

    if (output && output.length > 0) {
      const imageUrl = output[0]
      const safeTitle = sanitizeFilename(promptObj.title)
      const filename = `cinematic_16x9_${index + 1}_${safeTitle}.jpg`
      const filepath = path.join(outputDir, filename)
      
      const success = await downloadImage(imageUrl, filepath)
      
      if (success) {
        return {
          id: promptObj.id,
          title: promptObj.title,
          filename: filename,
          filepath: filepath,
          url: imageUrl,
          success: true
        }
      }
    } else {
      throw new Error('Нет выходных изображений')
    }
  } catch (error) {
    console.error(`❌ Ошибка создания иконы ${promptObj.title}:`, error.message)
    return {
      id: promptObj.id,
      title: promptObj.title,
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
    <title>🎬 Кинематографические DJ AI Иконы 16:9</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background: linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%); color: #fff; }
        .container { max-width: 1400px; margin: 0 auto; }
        .header { text-align: center; margin-bottom: 40px; padding: 20px; background: rgba(255,255,255,0.1); border-radius: 15px; }
        .header h1 { font-size: 2.5em; margin: 0; background: linear-gradient(45deg, #00ffff, #ff00ff); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
        .stats { display: flex; justify-content: center; gap: 30px; margin: 20px 0; flex-wrap: wrap; }
        .stat { background: rgba(0,255,255,0.1); padding: 10px 20px; border-radius: 10px; border: 1px solid rgba(0,255,255,0.3); }
        .gallery { display: grid; grid-template-columns: repeat(auto-fit, minmax(600px, 1fr)); gap: 20px; margin-top: 30px; }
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
            <h1>🎬 Кинематографические DJ AI Иконы 16:9</h1>
            <p>Шедевры цифровой иконописи в широкоэкранном формате</p>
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
            <p>✨ Создано с использованием передовых технологий ИИ ✨</p>
            <p>🎯 Формат: 16:9 • Разрешение: 8K • Стиль: Кинематографическая иконопись</p>
            <p>🚀 Генерация завершена: ${new Date().toLocaleString('ru-RU')}</p>
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'gallery.html')
  await fs.writeFile(htmlPath, html)
  console.log(`📄 HTML галерея создана: ${htmlPath}`)
  return htmlPath
}

// Основная функция генерации
async function generateCinematicIcons() {
  console.log('🎬 КИНЕМАТОГРАФИЧЕСКИЕ DJ AI ИКОНЫ 16:9 🎬')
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
  
  // Создаем папку для вывода
  const timestamp = new Date().toISOString().replace(/[:.]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'cinematic-16x9-icons', `icons_${timestamp}`)
  
  try {
    await fs.mkdir(outputDir, { recursive: true })
    console.log(`📁 Создана папка: ${outputDir}`)
  } catch (error) {
    console.error('❌ Ошибка создания папки:', error.message)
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

  console.log(`\n🚀 Начинаю генерацию ${cinematicIconPrompts.length} кинематографических икон...`)
  
  const results = []
  
  // Генерируем иконы по одной
  for (let i = 0; i < cinematicIconPrompts.length; i++) {
    const result = await generateSingleIcon(cinematicIconPrompts[i], i, outputDir, photo1Base64, photo2Base64)
    results.push(result)
    
    // Небольшая пауза между запросами
    if (i < cinematicIconPrompts.length - 1) {
      console.log('⏱️ Пауза 2 секунды...')
      await new Promise(resolve => setTimeout(resolve, 2000))
    }
  }
  
  const successCount = results.filter(r => r.success).length
  console.log(`\n✅ Генерация завершена! Создано ${successCount} из ${cinematicIconPrompts.length} икон`)
  
  // Создаем HTML галерею
  const galleryPath = await createHTMLGallery(results, outputDir)
  
  // Открываем галерею в браузере (только на macOS)
  try {
    const { exec } = require('child_process')
    exec(`open "${galleryPath}"`)
    console.log('🌐 Галерея открыта в браузере!')
  } catch (error) {
    console.log(`💻 Откройте галерею вручную: ${galleryPath}`)
  }
  
  console.log('\n🎉 КИНЕМАТОГРАФИЧЕСКИЕ ИКОНЫ 16:9 ГОТОВЫ!')
  console.log('═'.repeat(60))
  console.log(`📁 Папка: ${outputDir}`)
  console.log(`🌐 Галерея: ${galleryPath}`)
  console.log(`🎨 Создано икон: ${successCount}`)
  console.log('✨ Шедевры кинематографической иконописи сохранены! ✨')
}

// Запускаем генерацию
generateCinematicIcons().catch(error => {
  console.error('💥 Критическая ошибка:', error)
  process.exit(1)
})
