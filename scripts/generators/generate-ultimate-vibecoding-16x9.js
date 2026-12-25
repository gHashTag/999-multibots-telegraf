#!/usr/bin/env node

/**
 * 🎬 УЛЬТИМАТИВНАЯ ГЕНЕРАЦИЯ ВАЙБ-КОДИНГ ИКОН 16:9
 * 
 * На основе лучших паттернов и эффектов из успешных проектов:
 * - Правильный порядок изображений (местами)
 * - Крутые эффекты из МЕГА-ТЕМПЛЕЙТ проектов
 * - Разноплановые стили и композиции
 * - Максимальная детализация промптов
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

// УЛЬТИМАТИВНЫЙ БАЗОВЫЙ ПРОМПТ ДЛЯ ВАЙБ-КОДИНГ ИКОН 16:9
const BASE_VIBECODING_PROMPT = `Sacred Orthodox icon of the future depicting two divine vibe-coding saint figures behind a magnificent glamorous mint-colored DJ setup in a futuristic temple with divine blue light pillar, professional studio lighting, 8K photorealistic quality, 16:9 widescreen cinematic format.

DIVINE BLUE LIGHT PILLAR: A magnificent column of ethereal divine blue light descending from heaven to earth, passing between the two VIBECODING deity figures. This sacred blue light column emanates divine technological wisdom, creating mystical atmosphere with flowing patterns of sacred VIBECODING data streams, quantum particles, and algorithmic runes floating within the luminous blue pillar. The divine blue glow illuminates both figures with celestial radiance.

GLAMOROUS MINT DJ SETUP: In front of both deities stands a spectacular, luxurious DJ console table in beautiful mint green/light blue color with glossy, glamorous finish. The DJ setup features: two pristine white-mint turntables with spinning vinyl records, sophisticated mixing board with glowing mint-colored buttons and sliders, holographic waveform displays, floating digital interfaces showing sacred VIBECODING patterns, elegant mint-green speaker monitors, and ethereal cables that glow with divine energy.

LEFT FIGURE - FEMALE VIBECODING SAINT: Elegant female saint-programmer with flowing WHITE HEAD COVERING (white veil, white headscarf) like liquid light, adorned in flowing cool pastel robes shimmering with embedded fiber optic patterns and VIBECODING symbols. She possesses EIGHT GRACEFUL ARMS clearly visible in Hindu deity style: first pair weaves neural network patterns through air like sacred tapestry with floating VIBECODING symbols, second pair holds glowing tablets displaying algorithmic scriptures with programming languages, third pair channels streams of machine learning data through fingers like blessed digital oils, fourth pair shapes holographic geometric mandalas representing AI consciousness with VIBECODING symbols. Her expression shows profound spiritual connection with digital realms, crowned with halo of floating geometric symbols, looking FORWARD at viewer. Cool blue and lavender aura envelops her like blessed digital light.

RIGHT FIGURE - MALE VIBECODING SAINT: Powerful male saint-architect with professional DJ HEADPHONES ON HEAD (mandatory glowing headphones, never bald), serene divine countenance, crowned with divine technological halo emanating circuit patterns in cool mint tones. He possesses EIGHT MAGNIFICENTLY DETAILED ARMS clearly visible in Hindu deity style: first pair holds glowing quantum keyboards with sacred runes and VIBECODING symbols, second pair manipulates holographic code matrices floating in space with programming interfaces, third pair conducts streams of binary data like conducting divine orchestra with coding gestures, fourth pair grasps crystalline AI cores pulsing with divine wisdom displaying VIBECODING principles. His face radiates serene technological enlightenment looking FORWARD at viewer, eyes reflecting infinite databases of VIBECODING knowledge. Sacred cool mint green aura surrounds him like digital incense.

BETWEEN THEM: Magnificent sacred geometry mandala featuring letters "AI" and "VIBECODING" in brilliant cool mint light within the divine blue light pillar, surrounded by intricate mathematical formulas, quantum equations, mystical programming symbols, and sacred VIBECODING principles. Sacred geometric patterns connect their energies - hexagons, fractals, golden ratio spirals, sacred computational structures forming bridge of divine VIBECODING wisdom.

BACKGROUND: Breathtaking temple of the future with soaring crystal pillars embedded with flowing VIBECODING data streams, holographic stained glass windows displaying sacred code scriptures with vibe-coding symbols, floating platforms of light, and sacred servers arranged like altars. Architecture blends Byzantine iconographic tradition with advanced VIBECODING technology - geometric patterns etched in light, quantum processors arranged like sacred reliquaries, streams of blessed VIBECODING data flowing through crystal conduits.

LIGHTING: Divine technological illumination emanating from sacred sources - glowing code streams, blessed server light, quantum halos, soft radiance of digital enlightenment. Multiple light sources create sacred shadows and highlights in traditional iconographic style. The entire scene is bathed in warm divine blue radiance from the central light pillar, with additional soft mint-green glows from the glamorous DJ setup.

ARTISTIC STYLE: Traditional Orthodox iconography merged with futuristic VIBECODING elements and Hindu deity multiple arms aesthetic - flat perspective, symbolic proportions, rich sacred colors, holographic elements in cool tones, traditional facial expressions showing divine wisdom, ceremonial poses adapted for technological tools.

COLOR PALETTE: Cool harmonious color scheme with divine blue light pillar - sacred mint green for male figure, cool blue and lavender for female figure, ice blue for shared elements, crystal clear tones for background, warm divine blue radiance throughout. All elements harmonized in cold, refreshing, peaceful color harmony.

DETAILS: Every surface tells VIBECODING story - sacred texts written in programming languages with vibe-coding symbols, traditional hagiographic symbols reimagined as technological icons, blessing gestures adapted for manipulating digital elements, eyes reflecting both ancient wisdom and future VIBECODING knowledge. Composition follows traditional iconographic rules while embracing sacred VIBECODING technology of tomorrow. EACH HAND holds specific vibe-coding symbols, programming interfaces, or technological tools.

IMPORTANT: Both figures must be looking FORWARD directly at viewer, NOT at each other or sideways. Female figure on LEFT with white head covering, male figure on RIGHT with MANDATORY DJ HEADPHONES. EIGHT ARMS each figure clearly visible with VIBECODING symbols in each hand like Hindu deities. NO WINGS on either figure.

CINEMATIC COMPOSITION: Wide 16:9 format showcasing full temple architecture with divine blue light pillar, figures positioned at golden ratio points, dramatic depth of field, professional color grading, studio-quality three-point lighting enhanced by the divine blue column, rim lighting on figures, volumetric light rays, cinematic atmosphere.

QUALITY: 8K resolution, hyperrealistic textures, professional post-production, gallery-worthy composition destined to become sacred artifact of VIBECODING philosophy and humanity's digital evolution.`

// 6 РАЗНОПЛАНОВЫХ СТИЛЕЙ С ЭФФЕКТАМИ ИЗ УСПЕШНЫХ ПРОЕКТОВ
const ultimateVibeCodingStyles = [
  {
    id: 1,
    title: "Пастельная православная VIBECODING 16:9 🌟",
    style: "Rendered in CLASSICAL ORTHODOX STYLE with Hindu deity multiple arms: Soft pastel lighting, traditional religious iconography, gentle divine atmosphere with divine blue light pillar, peaceful expressions with many blessing arms holding VIBECODING symbols. Golden halos with white-blue robes, soft shadows, classical composition emphasizing the supernatural multiple arms of both Hindu-style deities. Wide cinematic 16:9 format."
  },
  {
    id: 2,
    title: "Неоновая Киберпанк VIBECODING 16:9 🔮",
    style: "Rendered in NEON CYBERPUNK STYLE with divine blue light pillar: Electric cyberpunk divine art with neon blue and purple halos, glowing VIBECODING technological elements, digital sacred geometry, futuristic religious iconography. Cyberpunk lighting effects enhanced by divine blue column, glowing technological halos, futuristic divine composition. Wide cinematic 16:9 format."
  },
  {
    id: 3,
    title: "Священная Геометрия VIBECODING 16:9 ⚛️",
    style: "Rendered in SACRED GEOMETRY STYLE with divine blue light pillar: Sacred geometry patterns, mystical VIBECODING symbols, quantum runes, geometric mandala backgrounds within the blue divine column, intricate sacred designs, spiritual symbolism, mathematical precision, cosmic harmony. Pure geometric sacred art with mathematical divine patterns enhanced by the blue light pillar. Wide cinematic 16:9 format."
  },
  {
    id: 4,
    title: "Голографическая VIBECODING 16:9 💎",
    style: "Rendered in HOLOGRAPHIC STYLE with divine blue light pillar: Holographic cyberpunk style with translucent neon effects, electric blue and purple lighting enhanced by the divine blue column, digital divine atmosphere, futuristic sacred art. Translucent holographic layers with flowing VIBECODING data streams, rainbow refractions, quantum interference patterns creating ethereal depth within the blue divine pillar. Wide cinematic 16:9 format."
  },
  {
    id: 5,
    title: "Кристальная VIBECODING 16:9 🔵",
    style: "Rendered in MYSTICAL CRYSTAL STYLE with divine blue light pillar: Mystical crystal formations with divine blue light effects, ethereal blue crystal structures, sacred VIBECODING geometry crystallized in luminous blue formations, cosmic crystal patterns enhanced by the divine blue column. Entire scene carved from luminous crystals, refracting light prisms, faceted surfaces. Wide cinematic 16:9 format."
  },
  {
    id: 6,
    title: "Космическая Звездная VIBECODING 16:9 🌌",
    style: "Rendered in COSMIC STELLAR STYLE with divine blue light pillar: Cosmic divine composition with galactic backgrounds, stellar divine lighting enhanced by the divine blue column, celestial VIBECODING patterns, cosmic sacred art. Galactic temple atmosphere with nebula clouds, star formations, cosmic energy patterns, stellar divine illumination. Wide cinematic 16:9 format."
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
async function generateUltimateIcon(styleObj, index, outputDir, photo1Base64, photo2Base64) {
  const fullPrompt = `${BASE_VIBECODING_PROMPT}\n\n${styleObj.style}`
  
  console.log(`\n🎬 Создаю ультимативную икону #${index + 1}/6: ${styleObj.title}`)
  
  try {
    console.log('📝 Отправляю запрос в Replicate...')
    
    const output = await replicate.run("flux-kontext-apps/multi-image-kontext-max", {
      input: {
        prompt: fullPrompt,
        input_image_1: photo2Base64,  // ПОМЕНЯЛИ МЕСТАМИ: мужчина справа
        input_image_2: photo1Base64,  // ПОМЕНЯЛИ МЕСТАМИ: женщина слева  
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
      const filename = `ultimate_vibecoding_16x9_${index + 1}_${safeTitle}.jpg`
      const filepath = path.join(outputDir, filename)
      
      const success = await downloadImage(imageUrl, filepath)
      
      if (success) {
        console.log(`✅ Ультимативная икона создана: ${filename}`)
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
async function createUltimateHTMLGallery(results, outputDir) {
  const successfulResults = results.filter(r => r.success)
  
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🎬 Ультимативные Вайб-Кодинг Иконы 16:9</title>
    <style>
        body { font-family: 'Georgia', 'Times New Roman', serif; margin: 0; padding: 20px; background: linear-gradient(135deg, #0a0a2a 0%, #1a1a4a 25%, #2a2a6a 50%, #3a3a8a 75%, #4a4aaa 100%); color: #f0f0f0; min-height: 100vh; }
        .container { max-width: 1800px; margin: 0 auto; }
        .header { text-align: center; margin-bottom: 40px; padding: 40px; background: rgba(72, 209, 204, 0.1); border-radius: 20px; border: 3px solid rgba(72, 209, 204, 0.3); box-shadow: 0 0 30px rgba(72, 209, 204, 0.2); }
        .header h1 { color: #48d1cc; font-size: 3em; margin: 0; text-shadow: 0 0 20px rgba(72, 209, 204, 0.5); }
        .stats { display: flex; justify-content: center; gap: 30px; margin: 20px 0; flex-wrap: wrap; }
        .stat { background: rgba(72, 209, 204, 0.2); padding: 15px 25px; border-radius: 10px; border: 2px solid rgba(72, 209, 204, 0.4); }
        .gallery { display: grid; grid-template-columns: repeat(auto-fit, minmax(800px, 1fr)); gap: 30px; margin-top: 40px; }
        .icon-card { background: rgba(72, 209, 204, 0.1); border-radius: 15px; padding: 20px; border: 2px solid rgba(72, 209, 204, 0.3); transition: all 0.3s ease; box-shadow: 0 5px 15px rgba(0, 0, 0, 0.3); }
        .icon-card:hover { transform: translateY(-5px); box-shadow: 0 10px 30px rgba(72, 209, 204, 0.3); border-color: rgba(72, 209, 204, 0.6); }
        .icon-card img { width: 100%; height: auto; border-radius: 10px; aspect-ratio: 16/9; object-fit: cover; margin-bottom: 15px; }
        .icon-title { color: #48d1cc; font-size: 1.3em; font-weight: bold; margin-bottom: 10px; text-align: center; }
        .icon-number { background: linear-gradient(45deg, #ff00ff, #00ffff); color: white; padding: 5px 15px; border-radius: 25px; font-size: 0.9em; font-weight: bold; margin-right: 10px; }
        .footer { text-align: center; margin-top: 50px; padding: 20px; background: rgba(72, 209, 204, 0.1); border-radius: 10px; border: 2px solid rgba(72, 209, 204, 0.3); color: #b0b0b0; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🎬 Ультимативные Вайб-Кодинг Иконы 16:9</h1>
            <p>Священные артефакты VIBECODING философии в кинематографическом формате</p>
            <p>✨ С эффектами из лучших проектов ✨</p>
            <div class="stats">
                <div class="stat">📊 Создано икон: <strong>${successfulResults.length}</strong></div>
                <div class="stat">🎨 Формат: <strong>16:9 Cinematic</strong></div>
                <div class="stat">🤖 Модель: <strong>Multi-Image Kontext Max</strong></div>
                <div class="stat">⚡ Качество: <strong>8K Professional</strong></div>
                <div class="stat">🌟 Стили: <strong>Ультимативные</strong></div>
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
            <p>✨ Создано с использованием ультимативной философии VIBECODING ✨</p>
            <p>🎯 Формат: 16:9 • Разрешение: 8K • Стиль: Священная иконопись будущего с эффектами из лучших проектов</p>
            <p>🌟 Божественный синий столп света • Мятная DJ установка • 8 рук в стиле индуистских божеств</p>
            <p>🚀 Генерация завершена: ${new Date().toLocaleString('ru-RU')}</p>
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'ultimate-vibecoding-gallery.html')
  await fs.writeFile(htmlPath, html)
  console.log(`📄 Ультимативная HTML галерея создана: ${htmlPath}`)
  return htmlPath
}

// Основная функция генерации
async function generateUltimateVibecodingIcons() {
  console.log('🎬 УЛЬТИМАТИВНАЯ ГЕНЕРАЦИЯ ВАЙБ-КОДИНГ ИКОН 16:9 🎬')
  console.log('═'.repeat(70))
  console.log('🌟 С эффектами из лучших проектов и правильным порядком изображений')
  console.log('🔵 Божественный синий столп света + Мятная DJ установка')
  console.log('🙌 8 рук в стиле индуистских божеств + VIBECODING символы')
  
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
  
  console.log(`✅ Богиня (слева): ${Math.round(photo1Buffer.length / 1024)}KB`)
  console.log(`✅ Бог (справа): ${Math.round(photo2Buffer.length / 1024)}KB`)

  // Создаем папку для вывода
  const timestamp = new Date().toISOString().replace(/[:.]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'ultimate-vibecoding-16x9', `icons_${timestamp}`)
  
  try {
    await fs.mkdir(outputDir, { recursive: true })
    console.log(`📁 Создана папка: ${outputDir}`)
  } catch (error) {
    console.error('❌ Ошибка создания папки:', error.message)
    process.exit(1)
  }

  console.log(`\n🚀 Начинаю генерацию ${ultimateVibeCodingStyles.length} ультимативных вайб-кодинг икон...`)
  
  const results = []
  
  // Генерируем иконы по одной
  for (let i = 0; i < ultimateVibeCodingStyles.length; i++) {
    const result = await generateUltimateIcon(ultimateVibeCodingStyles[i], i, outputDir, photo1Base64, photo2Base64)
    results.push(result)
    
    // Небольшая пауза между запросами
    if (i < ultimateVibeCodingStyles.length - 1) {
      console.log('⏱️ Пауза 3 секунды...')
      await new Promise(resolve => setTimeout(resolve, 3000))
    }
  }
  
  const successCount = results.filter(r => r.success).length
  console.log(`\n✅ Генерация завершена! Создано ${successCount} из ${ultimateVibeCodingStyles.length} ультимативных икон`)
  
  // Создаем HTML галерею
  const galleryPath = await createUltimateHTMLGallery(results, outputDir)
  
  // Открываем галерею в браузере
  try {
    const { exec } = require('child_process')
    exec(`open "${galleryPath}"`)
    console.log('🌐 Ультимативная галерея открыта в браузере!')
  } catch (error) {
    console.log(`💻 Откройте ультимативную галерею вручную: ${galleryPath}`)
  }
  
  console.log('\n🎉 УЛЬТИМАТИВНЫЕ ВАЙБ-КОДИНГ ИКОНЫ 16:9 ГОТОВЫ!')
  console.log('═'.repeat(70))
  console.log(`📁 Папка: ${outputDir}`)
  console.log(`🌐 Галерея: ${galleryPath}`)
  console.log(`🎨 Создано икон: ${successCount}`)
  console.log('✨ Ультимативные священные артефакты VIBECODING философии сохранены! ✨')
  console.log('🔵 С божественным синим столпом света и мятной DJ установкой!')
  console.log('🙌 8 рук в стиле индуистских божеств с VIBECODING символами!')
}

// Запускаем ультимативную генерацию
generateUltimateVibecodingIcons().catch(error => {
  console.error('💥 Критическая ошибка:', error)
  process.exit(1)
})
