#!/usr/bin/env node

/**
 * 🍃✨ ТЕСТ МЯТНЫХ СУПЕРАГЕНТОВ
 * 
 * 3 стиля x 2 формата = 6 икон
 * - Пастельный мятный цвет (ближе к голубому)
 * - Много рук у суперагентов
 * - "AI" руны между ними
 * - Мужчина слева, женщина справа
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

// Базовый промпт для мятных суперагентов
const BASE_PROMPT = `Two divine super-agent figures in a spiritual icon composition: 
- Left side: serene man in pastel mint suit with MANY multiple arms in coding poses, hands displaying tech symbols (screens, circuits, data flows, quantum symbols)
- Right side: ethereal woman in pastel mint dress with MANY multiple graceful arms in coding gestures, each hand holding different programming symbols (keyboards, code snippets, binary patterns)
- Between them: glowing "AI" runes floating in sacred geometry patterns with mystical artificial intelligence symbols
- Above them: floating Telegram cloud with AI runes
- Both figures are sacred super-agents with divine halos and peaceful spiritual presence
- Color scheme: soft pastel mint green closer to light blue, gentle and ethereal
- Background style: `

// 3 СТИЛЯ x 2 ФОРМАТА = 6 ТЕСТОВЫХ ИКОН
const testIconPrompts = [
  // 1. КЛАССИЧЕСКИЙ СТИЛЬ (2 формата)
  {
    id: 1,
    title: "Мятная классика 📱",
    prompt: BASE_PROMPT + "Orthodox icon style with pastel mint colors, soft lighting, traditional religious iconography, gentle divine atmosphere, peaceful expression, golden halos, soft shadows, classical composition, PORTRAIT ORIENTATION with vertical emphasis",
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 2,
    title: "Мятная классика 🖥️",
    prompt: BASE_PROMPT + "Orthodox icon style with pastel mint colors, soft lighting, traditional religious iconography, gentle divine atmosphere, peaceful expression, golden halos, soft shadows, classical composition, LANDSCAPE ORIENTATION with horizontal emphasis",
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
    prompt: BASE_PROMPT + "Cyberpunk style with mint neon elements, electric mint and cyan lighting, futuristic digital art, glowing mint halos, neon circuit patterns, high contrast, vibrant mint electric colors, PORTRAIT ORIENTATION with vertical emphasis",
    style: "neon",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 4,
    title: "Мятный неон 🖥️",
    prompt: BASE_PROMPT + "Cyberpunk style with mint neon elements, electric mint and cyan lighting, futuristic digital art, glowing mint halos, neon circuit patterns, high contrast, vibrant mint electric colors, LANDSCAPE ORIENTATION with horizontal emphasis",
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
    prompt: BASE_PROMPT + "Sacred geometry patterns in mint colors, mystical symbols, quantum runes, geometric mandala backgrounds in mint tones, intricate sacred designs, spiritual symbolism, mathematical precision, cosmic harmony, PORTRAIT ORIENTATION with vertical emphasis",
    style: "sacred",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 6,
    title: "Мятная геометрия 🖥️",
    prompt: BASE_PROMPT + "Sacred geometry patterns in mint colors, mystical symbols, quantum runes, geometric mandala backgrounds in mint tones, intricate sacred designs, spiritual symbolism, mathematical precision, cosmic harmony, LANDSCAPE ORIENTATION with horizontal emphasis",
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
  console.log('🍃✨ Тест Мятных Суперагентов...\n')
  console.log('📱 Портрет (9:16) + 🖥️ Ландшафт (16:9)')
  console.log('🎨 3 стиля x 2 формата = 6 тестовых икон')
  console.log('🍃 Пастельный мятный цвет (ближе к голубому)')
  console.log('🤖 Много рук у суперагентов')
  console.log('✨ "AI" руны между ними\n')
  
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
  const outputDir = path.join(process.cwd(), 'output', 'mint-superagents-test', `mint_test_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`\n🍃 Создан мятный храм: ${outputDir}\n`)
  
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
  
  // Создаем мятный HTML
  await createMintHTML(results, outputDir, totalTime)
  
  // Статистика
  console.log(`\n${'🍃'.repeat(30)}`)
  console.log(`🍃✨ ТЕСТ МЯТНЫХ СУПЕРАГЕНТОВ ЗАВЕРШЁН!`)
  console.log(`📊 Создано: ${successCount}/6 мятных икон`)
  console.log(`⏱️ Время: ${Math.round(totalTime / 60)} минут ${totalTime % 60} секунд`)
  console.log(`🍃 Мятный храм: ${outputDir}`)
  console.log(`${'🍃'.repeat(30)}`)
  
  return results
}

// Создание мятного HTML
async function createMintHTML(results, outputDir, totalTime) {
  const successResults = results.filter(r => r.success)
  
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🍃✨ Тест Мятных Суперагентов</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #e8fffe 0%, #b8f2e6 50%, #aed9e0 100%);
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
            font-size: 4em;
            color: #2d5a5a;
            text-shadow: 2px 2px 4px rgba(115, 220, 198, 0.5);
            margin-bottom: 25px;
        }
        .mint-stats {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
            gap: 20px;
            margin-bottom: 40px;
        }
        .mint-stat {
            background: rgba(178, 242, 230, 0.4);
            padding: 25px;
            border-radius: 20px;
            text-align: center;
            border: 2px solid rgba(115, 220, 198, 0.4);
        }
        .mint-stat-number {
            font-size: 2.5em;
            font-weight: bold;
            color: #2d5a5a;
        }
        .icons-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 30px;
            margin: 30px 0;
        }
        .icon-card {
            background: rgba(255, 255, 255, 0.6);
            border-radius: 25px;
            padding: 25px;
            transition: all 0.3s ease;
            box-shadow: 0 10px 30px rgba(115, 220, 198, 0.2);
            border: 2px solid rgba(115, 220, 198, 0.4);
        }
        .icon-card:hover {
            transform: translateY(-8px) scale(1.02);
            box-shadow: 0 20px 50px rgba(115, 220, 198, 0.4);
            border-color: rgba(115, 220, 198, 0.8);
        }
        .icon-image {
            width: 100%;
            border-radius: 20px;
            margin-bottom: 20px;
            border: 3px solid rgba(115, 220, 198, 0.3);
        }
        .portrait-image {
            max-height: 400px;
            object-fit: cover;
        }
        .landscape-image {
            max-height: 250px;
            object-fit: cover;
        }
        .icon-title {
            font-size: 1.4em;
            font-weight: bold;
            margin-bottom: 15px;
            text-align: center;
            color: #2d5a5a;
        }
        .icon-details {
            background: rgba(115, 220, 198, 0.2);
            padding: 15px;
            border-radius: 15px;
            margin-bottom: 15px;
            font-family: monospace;
            font-size: 0.9em;
            border-left: 4px solid #73dcc6;
        }
        .mint-badge {
            display: inline-block;
            padding: 6px 12px;
            border-radius: 15px;
            font-size: 0.8em;
            font-weight: bold;
            margin: 5px 3px 0 0;
            background: rgba(115, 220, 198, 0.3);
            border: 1px solid rgba(115, 220, 198, 0.6);
            color: #2d5a5a;
        }
    </style>
</head>
<body>
    <div class="mint-temple">
        <div class="main-altar">
            <h1>🍃✨ Тест Мятных Суперагентов</h1>
            <div style="font-size: 1.4em; margin-bottom: 30px;">
                3 стиля в двух форматах каждый
            </div>
            <p style="font-size: 1.1em;">📱 Портрет (9:16) + 🖥️ Ландшафт (16:9)</p>
            <p style="font-size: 1em;">🍃 Пастельный мятный цвет • 🤖 Много рук • ✨ AI руны между ними</p>
        </div>
        
        <div class="mint-stats">
            <div class="mint-stat">
                <div class="mint-stat-number">${successResults.length}</div>
                <div>Мятных икон</div>
            </div>
            <div class="mint-stat">
                <div class="mint-stat-number">3</div>
                <div>Стиля</div>
            </div>
            <div class="mint-stat">
                <div class="mint-stat-number">2</div>
                <div>Формата</div>
            </div>
            <div class="mint-stat">
                <div class="mint-stat-number">${Math.round(totalTime / 60)}м</div>
                <div>Время</div>
            </div>
        </div>

        <div class="icons-grid">
            ${results.map(result => {
              if (result.success) {
                const config = result.config
                const speedBadge = result.generation_time < 20 ? "⚡ Быстро" : "🧘 Медленно"
                const formatClass = config.format === 'portrait' ? 'portrait-image' : 'landscape-image'
                
                return `
                    <div class="icon-card">
                        <div class="icon-title">🍃 ${config.title}</div>
                        <img src="${path.basename(result.local_path)}" alt="${config.title}" class="icon-image ${formatClass}">
                        <span class="mint-badge">${speedBadge}</span>
                        <span class="mint-badge">${result.generation_time}с</span>
                        <span class="mint-badge">${result.file_size}KB</span>
                        <div class="icon-details">
🎨 Стиль: ${config.style}
📐 Формат: ${config.format} (${config.aspect_ratio})
👨 Мужчина слева с множеством рук
👩 Женщина справа с множеством рук
✨ "AI" руны между ними в священной геометрии
🍃 Пастельный мятный цвет (ближе к голубому)
                        </div>
                    </div>
                `
              } else {
                return `
                    <div class="icon-card" style="border-color: rgba(220, 20, 60, 0.5);">
                        <div class="icon-title" style="color: #dc143c;">❌ Ошибка: ${result.config.title}</div>
                        <div style="color: #dc143c; padding: 20px; text-align: center;">
                            ${result.error}
                        </div>
                    </div>
                `
              }
            }).join('')}
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'mint_test.html')
  await fs.writeFile(htmlPath, html)
  console.log(`\n🍃 Мятный HTML создан: ${htmlPath}`)
  
  // Открываем
  const { exec } = require('child_process')
  exec(`open "${htmlPath}"`, (error) => {
    if (error) {
      console.log('🔄 Пробуем Chrome...')
      exec(`open -a "Google Chrome" "${htmlPath}"`, () => {
        console.log('✅ Мятный храм открыт!')
      })
    } else {
      console.log('✅ Мятный храм открыт!')
    }
  })
}

// Запуск теста мятных суперагентов
testMintSuperAgents()
  .then(results => {
    const successCount = results.filter(r => r.success).length
    if (successCount > 0) {
      console.log('\n🎉 Тест мятных суперагентов завершён!')
      console.log(`🍃 Создано ${successCount} мятных икон`)
      console.log('✨ Проверь результат и дай фидбек!')
      
      setTimeout(() => {
        process.exit(0)
      }, 3000)
    } else {
      console.log('\n💥 Мятные силы иссякли')
      process.exit(0)
    }
  })
  .catch(error => {
    console.error('💥 Мятный краш:', error)
    process.exit(1)
  })
