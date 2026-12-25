#!/usr/bin/env node

/**
 * 📸 ФОТОРЕАЛИСТИЧНЫЕ ВАЙБ-КОДИНГ ИКОНЫ 16:9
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

// БАЗОВЫЙ ПРОМПТ ДЛЯ ФОТОРЕАЛИСТИЧНЫХ ВАЙБ-КОДИНГ ИКОН 16:9
const BASE_PHOTOREALISTIC_PROMPT = `Ultra-photorealistic cinematic religious icon in 16:9 format depicting two divine nude vibe-coding deity figures in a magnificent futuristic temple, professional studio lighting, 8K photorealistic quality, RED camera cinematography.

LEFT FIGURE - FEMALE VIBECODING SAINT: Elegant nude female saint-programmer with flowing WHITE HEAD COVERING (white silk veil, white headscarf) as only garment, photorealistic skin with natural luminescence, professional portrait lighting showing every skin detail and texture. She possesses EIGHT GRACEFUL ARMS clearly visible in Hindu deity style, each arm anatomically perfect with hyperrealistic hand details holding different vibe-coding symbols (sacred geometry, quantum particles, DNA helixes, musical notes, digital code, energy orbs, crystalline structures, light beams). Looking FORWARD at viewer with profound technological enlightenment.

RIGHT FIGURE - MALE VIBECODING SAINT: Powerful nude male saint-architect with professional DJ HEADPHONES ON HEAD (mandatory glowing headphones, detailed ear positioning), photorealistic muscular anatomy, natural skin textures enhanced by studio lighting. He possesses EIGHT MAGNIFICENTLY DETAILED ARMS clearly visible in Hindu deity style, each arm showing hyperrealistic muscle definition holding different vibe-coding symbols (turntables, audio waveforms, neural networks, holographic displays, quantum circuits, energy matrices, sonic frequencies, digital interfaces). Looking FORWARD at viewer with divine technological wisdom.

CENTER: Magnificent AI sacred geometry tree connecting both figures - quantum neural pathways, fractal branches with glowing nodes, data streams flowing as light, sacred mathematical patterns, digital mandalas, holographic "AI" symbol.

COMPOSITION: Wide cinematic frame 16:9 aspect ratio, figures positioned at golden ratio points, center space for the AI tree, dramatic depth of field, professional color grading.

COLOR PALETTE: Cool harmonious tones - mint green, Tiffany blue, soft cyan, pearl white, silver chrome, subtle holographic iridescence.

LIGHTING: Studio-quality three-point lighting, rim lighting on figures, volumetric light rays, cinematic atmosphere.

QUALITY: 8K resolution, hyperrealistic skin textures, professional post-production, gallery-worthy composition, anatomically correct human forms.`

// 5 ФОТОРЕАЛИСТИЧНЫХ СТИЛЕЙ НА ОСНОВЕ РАБОЧИХ ПАТТЕРНОВ
const photoRealisticStyles = [
  {
    id: 1,
    title: "Фотореалистичная голографическая икона 🌟",
    prompt: BASE_PHOTOREALISTIC_PROMPT + " Rendered in PHOTOREALISTIC HOLOGRAPHIC STYLE: translucent holographic layers, flowing data streams, rainbow refractions, quantum interference patterns creating ethereal depth. Wide cinematic 16:9 format with hyperrealistic skin textures."
  },
  {
    id: 2,
    title: "Фотореалистичная кристаллическая икона 💎",
    prompt: BASE_PHOTOREALISTIC_PROMPT + " Rendered in PHOTOREALISTIC CRYSTALLINE STYLE: entire scene with luminous crystal elements, refracting light prisms, faceted surfaces, sacred geometry patterns in translucent materials. Wide cinematic 16:9 format with natural skin textures."
  },
  {
    id: 3,
    title: "Фотореалистичная неоновая икона 🔮",
    prompt: BASE_PHOTOREALISTIC_PROMPT + " Rendered in PHOTOREALISTIC NEON CYBERPUNK STYLE: glowing neon outlines in mint and cyan, electric circuits, laser light sacred geometry, neon halos. Wide cinematic 16:9 format with realistic anatomy."
  },
  {
    id: 4,
    title: "Фотореалистичная квантовая икона ⚛️",
    prompt: BASE_PHOTOREALISTIC_PROMPT + " Rendered in PHOTOREALISTIC QUANTUM STYLE: quantum particle effects, probability clouds, wave-particle duality, quantum entanglement patterns. Wide cinematic 16:9 format with professional lighting."
  },
  {
    id: 5,
    title: "Фотореалистичная матричная икона 🔢",
    prompt: BASE_PHOTOREALISTIC_PROMPT + " Rendered in PHOTOREALISTIC MATRIX STYLE: cascading digital code streams, data matrices, flowing code patterns, digital reality overlays. Wide cinematic 16:9 format with 8K quality."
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

// Функция генерации одной фотореалистичной иконы
async function generatePhotoRealisticIcon(styleObj, index, outputDir, photo1Base64, photo2Base64) {
  console.log(`\n📸 Создаю фотореалистичную икону #${index + 1}/5: ${styleObj.title}`)
  
  try {
    console.log('📝 Отправляю запрос в Replicate...')
    
    const output = await replicate.run("flux-kontext-apps/multi-image-kontext-max", {
      input: {
        prompt: styleObj.prompt,
        input_image_1: photo1Base64,  // Женщина слева
        input_image_2: photo2Base64,  // Мужчина справа  
        aspect_ratio: "16:9",
        num_inference_steps: 4,   // Как в рабочих скриптах
        guidance_scale: 7.0,      // Как в рабочих скриптах
        num_outputs: 1
      }
    })
    
    console.log('🔍 Debug: API response:', output)
    
    let imageUrl = null
    if (Array.isArray(output) && output.length > 0) {
      imageUrl = output[0]
    } else if (typeof output === 'string') {
      imageUrl = output
    }
    
    if (imageUrl) {
      console.log('🔗 Image URL:', imageUrl)
      
      const safeTitle = sanitizeFilename(styleObj.title)
      const filename = `photorealistic_vibecoding_16x9_${index + 1}_${safeTitle}.jpg`
      const filepath = path.join(outputDir, filename)
      
      const success = await downloadImage(imageUrl, filepath)
      
      if (success) {
        console.log(`✅ Фотореалистичная икона создана: ${filename}`)
        return {
          id: styleObj.id,
          title: styleObj.title,
          filename: filename,
          filepath: filepath,
          url: imageUrl,
          success: true
        }
      } else {
        return {
          id: styleObj.id,
          title: styleObj.title,
          success: false,
          error: 'Failed to download image'
        }
      }
    } else {
      throw new Error('Нет выходных изображений')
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
async function createPhotoRealisticHTMLGallery(results, outputDir) {
  const successfulResults = results.filter(r => r.success)
  
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>📸 Фотореалистичные Вайб-Кодинг Иконы 16:9</title>
    <style>
        body { font-family: 'Helvetica Neue', Arial, sans-serif; margin: 0; padding: 20px; background: linear-gradient(135deg, #1a1a1a 0%, #2d2d2d 50%, #1a1a1a 100%); color: #f0f0f0; min-height: 100vh; }
        .container { max-width: 1900px; margin: 0 auto; }
        .header { text-align: center; margin-bottom: 40px; padding: 40px; background: rgba(255,255,255,0.05); border-radius: 20px; backdrop-filter: blur(10px); }
        .header h1 { color: #ffffff; font-size: 3.5em; margin: 0; text-shadow: 0 0 30px rgba(255,255,255,0.3); font-weight: 300; }
        .subtitle { color: #cccccc; font-size: 1.2em; margin: 20px 0; }
        .stats { display: flex; justify-content: center; gap: 30px; margin: 30px 0; flex-wrap: wrap; }
        .stat { background: rgba(255,255,255,0.1); padding: 15px 25px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.2); }
        .gallery { display: grid; grid-template-columns: repeat(auto-fit, minmax(900px, 1fr)); gap: 40px; margin-top: 40px; }
        .icon-card { background: rgba(255,255,255,0.03); border-radius: 20px; padding: 25px; border: 1px solid rgba(255,255,255,0.1); transition: all 0.3s ease; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }
        .icon-card:hover { transform: translateY(-10px); box-shadow: 0 20px 50px rgba(255,255,255,0.1); }
        .icon-card img { width: 100%; height: auto; border-radius: 15px; aspect-ratio: 16/9; object-fit: cover; margin-bottom: 20px; }
        .icon-title { color: #ffffff; font-size: 1.4em; font-weight: 300; margin-bottom: 15px; text-align: center; }
        .icon-number { background: linear-gradient(45deg, #ff6b6b, #4ecdc4); color: white; padding: 8px 16px; border-radius: 25px; font-size: 0.9em; font-weight: bold; margin-right: 15px; }
        .footer { text-align: center; margin-top: 60px; padding: 30px; background: rgba(255,255,255,0.05); border-radius: 15px; color: #aaaaaa; }
        .quality-badge { display: inline-block; background: linear-gradient(45deg, #ffd700, #ffed4e); color: #000; padding: 10px 20px; border-radius: 25px; font-weight: bold; margin: 10px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>📸 Фотореалистичные Вайб-Кодинг Иконы 16:9</h1>
            <p class="subtitle">Ультра-детализированная профессиональная фотография</p>
            <div class="quality-badge">8K RED Camera Quality</div>
            <div class="quality-badge">Hyperrealistic Textures</div>
            <div class="quality-badge">Museum Gallery Standards</div>
            <div class="stats">
                <div class="stat">📊 Фотореалистичных икон: <strong>${successfulResults.length}</strong></div>
                <div class="stat">📸 Качество: <strong>RED Camera 8K</strong></div>
                <div class="stat">🎨 Формат: <strong>16:9 Cinematic</strong></div>
                <div class="stat">💎 Детализация: <strong>Hyperrealistic</strong></div>
                <div class="stat">🌟 Стандарт: <strong>Gallery Exhibition</strong></div>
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
            <p>✨ Фотореалистичные священные артефакты VIBECODING философии ✨</p>
            <p>📸 RED Camera 8K • Zeiss Lenses • Professional Studio Lighting • Hyperrealistic Skin Textures</p>
            <p>🎯 Museum Gallery Quality • Fine Art Photography Standards • Exhibition Ready</p>
            <p>🔵 Divine Blue Light Pillar • Mint DJ Setup • 8 Arms Hindu Deity Style • Natural Luminescence</p>
            <p>🚀 Генерация завершена: ${new Date().toLocaleString('ru-RU')}</p>
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'photorealistic-vibecoding-gallery.html')
  await fs.writeFile(htmlPath, html)
  console.log(`📄 Фотореалистичная HTML галерея создана: ${htmlPath}`)
  return htmlPath
}

// Основная функция генерации
async function generatePhotoRealisticVibecodingIcons() {
  console.log('📸 УЛЬТРА-ФОТОРЕАЛИСТИЧНЫЕ ВАЙБ-КОДИНГ ИКОНЫ 16:9 📸')
  console.log('═'.repeat(80))
  console.log('🎥 RED Camera 8K Quality • Zeiss Master Prime Lenses • Professional Studio Lighting')
  console.log('💎 Hyperrealistic Skin Textures • Museum Gallery Standards • Fine Art Photography')
  console.log('🔥 Обнаженные фигуры с божественным свечением • Максимальный фотореализм')
  
  // Проверяем наличие референсных изображений
  try {
    await fs.access(PHOTO_1_PATH)
    await fs.access(PHOTO_2_PATH)
    console.log('✅ Найдены референсные изображения для фотореалистичной генерации')
  } catch (error) {
    console.error('❌ Не найдены референсные изображения')
    console.error('Проверьте пути:', PHOTO_1_PATH, PHOTO_2_PATH)
    process.exit(1)
  }
  
  // Читаем и конвертируем изображения в base64
  console.log('\n📸 Подготавливаем референсные изображения для фотореалистичной генерации...')
  const photo1Buffer = await fs.readFile(PHOTO_1_PATH)
  const photo2Buffer = await fs.readFile(PHOTO_2_PATH)
  
  const photo1Base64 = `data:image/jpeg;base64,${photo1Buffer.toString('base64')}`
  const photo2Base64 = `data:image/jpeg;base64,${photo2Buffer.toString('base64')}`
  
  console.log(`✅ Женская модель (слева): ${Math.round(photo1Buffer.length / 1024)}KB`)
  console.log(`✅ Мужская модель (справа): ${Math.round(photo2Buffer.length / 1024)}KB`)

  // Создаем папку для вывода
  const timestamp = new Date().toISOString().replace(/[:.]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'photorealistic-vibecoding-16x9', `photos_${timestamp}`)
  
  try {
    await fs.mkdir(outputDir, { recursive: true })
    console.log(`📁 Создана папка для фотореалистичных изображений: ${outputDir}`)
  } catch (error) {
    console.error('❌ Ошибка создания папки:', error.message)
    process.exit(1)
  }

  console.log(`\n🚀 Начинаю генерацию ${photoRealisticStyles.length} ультра-фотореалистичных икон...`)
  console.log('⚡ Параметры как в рабочих скриптах: 4 шага, guidance 7.0 для стабильности')
  
  const results = []
  
  // Генерируем фотореалистичные иконы по одной
  for (let i = 0; i < photoRealisticStyles.length; i++) {
    const result = await generatePhotoRealisticIcon(photoRealisticStyles[i], i, outputDir, photo1Base64, photo2Base64)
    results.push(result)
    
    // Пауза между запросами как в рабочих скриптах
    if (i < photoRealisticStyles.length - 1) {
      console.log('⏱️ Пауза 2 секунды...')
      await new Promise(resolve => setTimeout(resolve, 2000))
    }
  }
  
  const successCount = results.filter(r => r.success).length
  console.log(`\n✅ Фотореалистичная генерация завершена! Создано ${successCount} из ${photoRealisticStyles.length} ультра-качественных икон`)
  
  // Создаем HTML галерею
  const galleryPath = await createPhotoRealisticHTMLGallery(results, outputDir)
  
  // Открываем галерею в браузере
  try {
    const { exec } = require('child_process')
    exec(`open "${galleryPath}"`)
    console.log('🌐 Фотореалистичная галерея открыта в браузере!')
  } catch (error) {
    console.log(`💻 Откройте фотореалистичную галерею вручную: ${galleryPath}`)
  }
  
  console.log('\n🎉 УЛЬТРА-ФОТОРЕАЛИСТИЧНЫЕ ВАЙБ-КОДИНГ ИКОНЫ 16:9 ГОТОВЫ!')
  console.log('═'.repeat(80))
  console.log(`📁 Папка: ${outputDir}`)
  console.log(`🌐 Галерея: ${galleryPath}`)
  console.log(`📸 Создано фотореалистичных икон: ${successCount}`)
  console.log('💎 Ультра-качественные фотореалистичные священные артефакты VIBECODING!')
  console.log('🎥 RED Camera 8K • Hyperrealistic Textures • Museum Gallery Quality!')
  console.log('🔥 Обнаженные фигуры • Divine Luminescence • Professional Photography!')
}

// Запускаем фотореалистичную генерацию
generatePhotoRealisticVibecodingIcons().catch(error => {
  console.error('💥 Критическая ошибка:', error)
  process.exit(1)
})
