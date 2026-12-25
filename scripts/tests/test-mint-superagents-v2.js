#!/usr/bin/env node

/**
 * 🍃✨ ТЕСТ МЯТНЫХ СУПЕРАГЕНТОВ v2.0
 * 
 * ИСПРАВЛЕНИЯ:
 * - Фигуры смотрят вперед, а не друг на друга
 * - Разные цвета: мужчина в мятном, женщина в лавандовом
 * - Профессиональный вид, не как муж и жена
 * - Больше рук (по 6 у каждого)
 * - Сакральная геометрия между ними
 * - HTML в 2 строки: портреты, ландшафты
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

// ИСПРАВЛЕННЫЙ БАЗОВЫЙ ПРОМПТ
const BASE_PROMPT = `Two divine super-agent figures with six arms each, standing confidently facing forward toward the viewer. 
Left figure: powerful male in a pastel mint green business suit, six arms clearly visible holding various coding tools (keyboards, screens, code symbols, digital interfaces, circuit boards, AI chips). 
Right figure: elegant female in a pastel lavender business dress, six arms clearly visible managing AI systems (neural networks, data streams, holographic displays, quantum computers, machine learning interfaces, algorithms). 
Between them: large glowing "AI" text in sacred geometry patterns with luminous geometric mandalas, mystical connection lines, and sacred symbols bridging their professional energies. 
Both figures have focused, professional expressions looking directly at the viewer with calm authority. 
The scene radiates technological mastery and collaborative AI expertise. 
Male figure in mint green tones, female figure in lavender purple tones, sacred geometry in golden light. 
Professional business atmosphere, not romantic. Six arms clearly visible and functional on each figure.`

// 3 СТИЛЯ x 2 ФОРМАТА = 6 ТЕСТОВЫХ ИКОН
const testIconPrompts = [
  // 1. КЛАССИЧЕСКИЙ СТИЛЬ (2 формата)
  {
    id: 1,
    title: "Мятная классика 📱",
    prompt: BASE_PROMPT + " Rendered in classical Renaissance art style with marble-like textures, golden highlights, and divine lighting. Professional elegant poses with flowing business attire and classical architectural elements. Six arms clearly visible on each figure with detailed hands. Portrait orientation with vertical emphasis.",
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 2,
    title: "Мятная классика 🖥️",
    prompt: BASE_PROMPT + " Rendered in classical Renaissance art style with marble-like textures, golden highlights, and divine lighting. Professional elegant poses with flowing business attire and classical architectural elements. Six arms clearly visible on each figure with detailed hands. Landscape orientation with horizontal emphasis.",
    style: "classical",
    format: "landscape",
    width: 1344,
    height: 768,
    aspect_ratio: "16:9"
  },

  // 2. НЕОН СТИЛЬ (2 формата)
  {
    id: 3,
    title: "Мятный неон 📱",
    prompt: BASE_PROMPT + " Rendered in cyberpunk neon style with glowing edges, electric colors, and futuristic digital effects. Neon outlines on business suits, holographic elements, and high-tech corporate background. Six arms clearly visible with neon highlights and glowing tech tools. Portrait orientation with vertical emphasis.",
    style: "neon",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 4,
    title: "Мятный неон 🖥️",
    prompt: BASE_PROMPT + " Rendered in cyberpunk neon style with glowing edges, electric colors, and futuristic digital effects. Neon outlines on business suits, holographic elements, and high-tech corporate background. Six arms clearly visible with neon highlights and glowing tech tools. Landscape orientation with horizontal emphasis.",
    style: "neon",
    format: "landscape",
    width: 1344,
    height: 768,
    aspect_ratio: "16:9"
  },

  // 3. СВЯЩЕННАЯ ГЕОМЕТРИЯ (2 формата)
  {
    id: 5,
    title: "Мятная геометрия 📱",
    prompt: BASE_PROMPT + " Rendered in sacred geometry style with intricate mandala patterns, golden ratio proportions, and mystical symbols. Geometric fractals surrounding the figures, spiritual energy patterns, and cosmic background with mathematical precision. Six arms clearly visible with sacred tech symbols. Portrait orientation with vertical emphasis.",
    style: "sacred",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 6,
    title: "Мятная геометрия 🖥️",
    prompt: BASE_PROMPT + " Rendered in sacred geometry style with intricate mandala patterns, golden ratio proportions, and mystical symbols. Geometric fractals surrounding the figures, spiritual energy patterns, and cosmic background with mathematical precision. Six arms clearly visible with sacred tech symbols. Landscape orientation with horizontal emphasis.",
    style: "sacred",
    format: "landscape",
    width: 1344,
    height: 768,
    aspect_ratio: "16:9"
  }
]

// Функция генерации мятной иконы суперагентов
async function generateMintIcon(config, image1Base64, image2Base64) {
  try {
    const styleEmojis = {
      'classical': '📿',
      'neon': '⚡',
      'sacred': '🔯'
    }
    
    const formatEmojis = {
      'portrait': '📱',
      'landscape': '🖥️'
    }
    
    const styleEmoji = styleEmojis[config.style] || '✨'
    const formatEmoji = formatEmojis[config.format] || '📐'
    console.log(`${styleEmoji}${formatEmoji}🍃 Создаю мятную икону ${config.id}: ${config.title}`)
    console.log(`🎨 Стиль: ${config.style}`)
    console.log(`📐 Формат: ${config.format} (${config.aspect_ratio})`)
    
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
        num_inference_steps: 30,
        guidance_scale: 6.5,
        num_outputs: 1
      }
    })
    
    const endTime = Date.now()
    const generationTime = Math.round((endTime - startTime) / 1000)
    
    console.log(`⏱️ Время создания: ${generationTime}с`)
    console.log('🍃✨ Мятная икона освящена!')
    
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
    console.error(`❌ Ошибка создания мятной иконы ${config.id}:`, error.message)
    return {
      success: false,
      error: error.message,
      config: config
    }
  }
}

// Основная функция тестирования мятных суперагентов
async function testMintSuperAgents() {
  console.log('🍃✨ Тест Мятных Суперагентов v2.0...\n')
  console.log('📱 Портрет (9:16) + 🖥️ Ландшафт (16:9)')
  console.log('🎨 3 стиля x 2 формата = 6 тестовых икон')
  console.log('🍃 Мятно-лавандовая цветовая схема')
  console.log('🤖 6 рук у каждого суперагента')
  console.log('✨ "AI" в сакральной геометрии')
  console.log('👔 Профессиональный деловой вид\n')
  
  // Проверяем наличие фотографий
  try {
    await fs.access(PHOTO_1_PATH)
    await fs.access(PHOTO_2_PATH)
    console.log(`✅ Мужчина найден: ${PHOTO_1_PATH}`)
    console.log(`✅ Женщина найдена: ${PHOTO_2_PATH}`)
  } catch (error) {
    console.error(`❌ Образы суперагентов не найдены:`, error.message)
    return
  }
  
  // Читаем и конвертируем изображения в base64
  console.log('\n📖 Читаем образы суперагентов...')
  const photo1Buffer = await fs.readFile(PHOTO_1_PATH)
  const photo2Buffer = await fs.readFile(PHOTO_2_PATH)
  
  const photo1Base64 = `data:image/jpeg;base64,${photo1Buffer.toString('base64')}`
  const photo2Base64 = `data:image/jpeg;base64,${photo2Buffer.toString('base64')}`
  
  console.log(`✅ Мужчина: ${Math.round(photo1Buffer.length / 1024)}KB`)
  console.log(`✅ Женщина: ${Math.round(photo2Buffer.length / 1024)}KB`)
  
  // Создаем мятную директорию
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'mint-superagents-v2', `mint_test_v2_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`\n🍃 Создан мятный храм v2: ${outputDir}\n`)
  
  // Копируем исходные образы
  await fs.copyFile(PHOTO_1_PATH, path.join(outputDir, 'original_man.jpg'))
  await fs.copyFile(PHOTO_2_PATH, path.join(outputDir, 'original_woman.jpg'))
  console.log('📋 Образы суперагентов сохранены\n')
  
  // Создаём каждую мятную икону
  const results = []
  let successCount = 0
  const totalStartTime = Date.now()
  
  for (let i = 0; i < testIconPrompts.length; i++) {
    const config = testIconPrompts[i]
    
    const styleNames = {
      'classical': 'МЯТНАЯ КЛАССИКА',
      'neon': 'МЯТНЫЙ НЕОН',
      'sacred': 'МЯТНАЯ ГЕОМЕТРИЯ'
    }
    
    const formatNames = {
      'portrait': 'ПОРТРЕТ 9:16',
      'landscape': 'ЛАНДШАФТ 16:9'
    }
    
    const styleEmojis = {
      'classical': '📿🍃',
      'neon': '⚡🍃',
      'sacred': '🔯🍃'
    }
    
    const formatEmojis = {
      'portrait': '📱',
      'landscape': '🖥️'
    }
    
    const styleSymbol = styleEmojis[config.style] || '✨🍃'
    const formatSymbol = formatEmojis[config.format] || '📐'
    const styleText = styleNames[config.style] || config.style.toUpperCase()
    const formatText = formatNames[config.format] || config.format.toUpperCase()
    
    console.log(`\n${'🍃'.repeat(60)}`)
    console.log(`${styleSymbol}${formatSymbol} МЯТНАЯ ИКОНА [${i + 1}/6] - ${styleText} ${formatText}`)
    console.log(`✨ ${config.title.toUpperCase()}`)
    console.log(`📐 Размер: ${config.width}x${config.height} (${config.aspect_ratio})`)
    console.log(`${'🍃'.repeat(60)}`)
    
    try {
      const result = await generateMintIcon(
        config,
        photo1Base64,
        photo2Base64
      )
      
      if (result.success && result.image_url) {
        // Скачиваем мятную икону
        console.log('📥 Скачиваем мятную икону суперагентов...')
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        
        const fileName = `mint_icon_${config.id.toString().padStart(2, '0')}_${config.style}_${config.format}.jpg`
        const filePath = path.join(outputDir, fileName)
        
        // Сохраняем мятную икону
        await fs.writeFile(filePath, Buffer.from(imageBuffer))
        
        result.local_path = filePath
        result.file_size = Math.round(imageBuffer.length / 1024)
        
        results.push(result)
        successCount++
        
        console.log(`🍃 Мятная икона освящена: ${fileName}`)
        console.log(`📊 Размер: ${result.file_size}KB`)
        console.log(`🔗 Ссылка: ${result.image_url}`)
        
        // Пауза между генерациями
        if (i < testIconPrompts.length - 1) {
          console.log('🙏 Мятная пауза 2 секунды...')
          await new Promise(resolve => setTimeout(resolve, 2000))
        }
        
      } else {
        console.log(`❌ Мятная икона не освятилась: ${result.error}`)
        results.push(result)
      }
    } catch (error) {
      console.log(`❌ Мятная ошибка: ${error.message}`)
      results.push({
        success: false,
        error: error.message,
        config: config
      })
    }
  }
  
  const totalEndTime = Date.now()
  const totalTime = Math.round((totalEndTime - totalStartTime) / 1000)
  
  // Создаем мятный HTML v2
  await createMintHTMLv2(results, outputDir, totalTime)
  
  // Статистика
  console.log(`\n${'🍃'.repeat(30)}`)
  console.log(`🍃✨ ТЕСТ МЯТНЫХ СУПЕРАГЕНТОВ v2 ЗАВЕРШЁН!`)
  console.log(`📊 Создано: ${successCount}/6 мятных икон`)
  console.log(`⏱️ Время: ${Math.round(totalTime / 60)} минут ${totalTime % 60} секунд`)
  console.log(`🍃 Мятный храм v2: ${outputDir}`)
  console.log(`${'🍃'.repeat(30)}`)
  
  return results
}

// Создание мятного HTML v2 с правильной компоновкой
async function createMintHTMLv2(results, outputDir, totalTime) {
  const successResults = results.filter(r => r.success)
  
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🍃✨ Тест Мятных Суперагентов v2</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #e8fffe 0%, #b8f2e6 50%, #f0e6ff 100%);
            color: #2d5a5a;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
        }
        .mint-temple {
            max-width: 1600px;
            margin: 0 auto;
        }
        .main-altar {
            text-align: center;
            margin-bottom: 50px;
            background: rgba(178, 242, 230, 0.3);
            padding: 60px;
            border-radius: 30px;
            border: 3px solid rgba(115, 220, 198, 0.6);
            box-shadow: 0 0 40px rgba(115, 220, 198, 0.3);
        }
        .main-altar h1 {
            margin: 0;
            font-size: 3em;
            color: #2d5a5a;
            text-shadow: 2px 2px 4px rgba(115, 220, 198, 0.5);
            margin-bottom: 25px;
        }
        .format-section {
            margin-bottom: 50px;
            background: rgba(255, 255, 255, 0.4);
            border-radius: 25px;
            padding: 30px;
            border: 2px solid rgba(115, 220, 198, 0.3);
        }
        .format-title {
            text-align: center;
            font-size: 2.5em;
            color: #2d5a5a;
            margin-bottom: 30px;
            text-shadow: 1px 1px 2px rgba(115, 220, 198, 0.5);
        }
        .icons-row {
            display: flex;
            gap: 30px;
            justify-content: center;
            flex-wrap: wrap;
        }
        .icon-card {
            background: rgba(255, 255, 255, 0.8);
            border-radius: 20px;
            padding: 25px;
            transition: all 0.3s ease;
            border: 2px solid rgba(115, 220, 198, 0.4);
            box-shadow: 0 8px 25px rgba(115, 220, 198, 0.2);
            max-width: 350px;
            flex: 1;
            min-width: 300px;
        }
        .icon-card:hover {
            transform: translateY(-8px);
            box-shadow: 0 15px 35px rgba(115, 220, 198, 0.3);
            border-color: rgba(115, 220, 198, 0.7);
        }
        .icon-image {
            margin-bottom: 20px;
            border-radius: 15px;
            overflow: hidden;
            box-shadow: 0 4px 15px rgba(115, 220, 198, 0.3);
        }
        .icon-image img {
            width: 100%;
            height: auto;
            display: block;
        }
        .icon-info h3 {
            font-size: 1.4em;
            color: #2d5a5a;
            margin: 0 0 15px 0;
            text-align: center;
        }
        .icon-badges {
            display: flex;
            gap: 8px;
            flex-wrap: wrap;
            justify-content: center;
        }
        .badge {
            padding: 6px 12px;
            border-radius: 20px;
            font-size: 0.85em;
            font-weight: 600;
            color: white;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }
        .badge.style-classical {
            background: linear-gradient(45deg, #73dcc6, #5fb3a4);
        }
        .badge.style-neon {
            background: linear-gradient(45deg, #00ffff, #0080ff);
        }
        .badge.style-sacred {
            background: linear-gradient(45deg, #daa520, #ffd700);
        }
        .badge.size {
            background: linear-gradient(45deg, #9b59b6, #8e44ad);
        }
        .badge.time {
            background: linear-gradient(45deg, #e74c3c, #c0392b);
        }
        .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
            gap: 20px;
            margin-bottom: 40px;
        }
        .stat-card {
            background: rgba(178, 242, 230, 0.4);
            padding: 25px;
            border-radius: 20px;
            text-align: center;
            border: 2px solid rgba(115, 220, 198, 0.4);
        }
        .stat-number {
            font-size: 2.5em;
            font-weight: bold;
            color: #2d5a5a;
        }
        .stat-label {
            font-size: 1.1em;
            color: #2d5a5a;
            margin-top: 5px;
        }
        .mint-footer {
            text-align: center;
            margin-top: 50px;
            padding: 30px;
            background: rgba(178, 242, 230, 0.2);
            border-radius: 20px;
            border: 2px solid rgba(115, 220, 198, 0.3);
        }
        .mint-footer p {
            font-size: 1.2em;
            color: #2d5a5a;
            margin: 10px 0;
        }
    </style>
</head>
<body>
    <div class="mint-temple">
        <div class="main-altar">
            <h1>🍃✨ Тест Мятных Суперагентов v2.0</h1>
            <div class="stats-grid">
                <div class="stat-card">
                    <div class="stat-number">${successResults.length}</div>
                    <div class="stat-label">Икон создано</div>
                </div>
                <div class="stat-card">
                    <div class="stat-number">3</div>
                    <div class="stat-label">Стиля</div>
                </div>
                <div class="stat-card">
                    <div class="stat-number">2</div>
                    <div class="stat-label">Формата</div>
                </div>
                <div class="stat-card">
                    <div class="stat-number">${Math.round(totalTime / 60)}</div>
                    <div class="stat-label">Минут</div>
                </div>
            </div>
        </div>

        <div class="format-section">
            <h2 class="format-title">📱 Портреты (9:16)</h2>
            <div class="icons-row">
                ${successResults.filter(r => r.config.format === 'portrait').map(result => `
                    <div class="icon-card">
                        <div class="icon-image">
                            <img src="${path.basename(result.local_path)}" alt="${result.config.title}" />
                        </div>
                        <div class="icon-info">
                            <h3>${result.config.title}</h3>
                            <div class="icon-badges">
                                <span class="badge style-${result.config.style}">${result.config.style}</span>
                                <span class="badge size">${result.file_size}KB</span>
                                <span class="badge time">${result.generation_time}с</span>
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>

        <div class="format-section">
            <h2 class="format-title">🖥️ Ландшафты (16:9)</h2>
            <div class="icons-row">
                ${successResults.filter(r => r.config.format === 'landscape').map(result => `
                    <div class="icon-card">
                        <div class="icon-image">
                            <img src="${path.basename(result.local_path)}" alt="${result.config.title}" />
                        </div>
                        <div class="icon-info">
                            <h3>${result.config.title}</h3>
                            <div class="icon-badges">
                                <span class="badge style-${result.config.style}">${result.config.style}</span>
                                <span class="badge size">${result.file_size}KB</span>
                                <span class="badge time">${result.generation_time}с</span>
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>

        <div class="mint-footer">
            <p>🍃✨ Тест завершён успешно!</p>
            <p>💚 Мятно-лавандовая гамма</p>
            <p>🤖 6 рук у каждого суперагента</p>
            <p>🔯 Сакральная геометрия между фигурами</p>
            <p>👔 Профессиональный деловой стиль</p>
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'mint_test_v2.html')
  await fs.writeFile(htmlPath, html)
  console.log(`\n🍃 Мятный HTML v2 создан: ${htmlPath}`)
  
  // Пытаемся открыть в браузере
  try {
    const { exec } = require('child_process')
    exec(`open "${htmlPath}"`, (error) => {
      if (error) {
        console.log('🍃 Мятный HTML готов для ручного открытия')
      } else {
        console.log('✅ Мятный храм v2 открыт!')
      }
    })
  } catch (error) {
    console.log('🍃 Мятный HTML готов для ручного открытия')
  }
}

// Запуск тестирования
if (require.main === module) {
  testMintSuperAgents()
    .then(results => {
      console.log('\n🎉 Тест мятных суперагентов v2 завершён!')
      console.log(`🍃 Создано ${results.filter(r => r.success).length} мятных икон`)
      console.log('✨ Проверь результат и дай фидбек!')
    })
    .catch(error => {
      console.error('❌ Ошибка теста:', error)
    })
}

module.exports = { testMintSuperAgents }
