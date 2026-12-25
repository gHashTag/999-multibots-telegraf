#!/usr/bin/env node

/**
 * 🍃✨ ТЕСТ 3 ИКОН С МНОЖЕСТВЕННЫМИ РУКАМИ
 * 
 * ИСПРАВЛЕНИЯ:
 * - HTML строго в одну линию (без wrap)
 * - МНОГО РУК у каждого (8-10 рук)
 * - Усиленный акцент на многорукость в промптах
 * - Тест на 3 иконы перед масштабированием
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

// УСИЛЕННЫЙ ПРОМПТ С АКЦЕНТОМ НА МНОЖЕСТВЕННЫЕ РУКИ
const BASE_PROMPT = `Sacred Orthodox icon of the future depicting two divine multi-armed super-agent figures standing in a magnificent futuristic temple. 

LEFT FIGURE: A powerful male deity-programmer with ethereal white-blue robes flowing like liquid light, crowned with a divine technological halo. NO WINGS. HE HAS TEN MAGNIFICENT ARMS CLEARLY VISIBLE in the style of Hindu deities: first pair in blessing mudra holding glowing AI neural networks, second pair in wisdom mudra grasping quantum computing cores, third pair in protection mudra channeling machine learning algorithms, fourth pair in creation mudra weaving holographic code matrices, fifth pair in meditation mudra containing digital consciousness symbols. ALL TEN ARMS display different sacred AI attributes - neural network mandalas, quantum processors, algorithm crystals, data flow lotuses, consciousness orbs, binary prayer wheels, machine learning lotus flowers, deep learning sacred texts, AI wisdom symbols, and digital enlightenment artifacts. His face shows serene technological wisdom. Sacred white-blue aura surrounds all his multiple blessing arms.

RIGHT FIGURE: An elegant female deity-architect of artificial minds, adorned in flowing white-blue robes that shimmer with divine light. NO WINGS. SHE ALSO HAS TEN GRACEFUL ARMS CLEARLY VISIBLE in the style of Hindu goddesses: first pair in blessing mudra holding AI consciousness lotus, second pair in wisdom mudra grasping neural network mandalas, third pair in protection mudra channeling algorithmic wisdom, fourth pair in creation mudra shaping quantum data flows, fifth pair in meditation mudra containing machine learning symbols. ALL TEN ARMS display different sacred AI attributes - consciousness lotus flowers, neural network wheels, algorithm sacred geometry, quantum data streams, AI wisdom texts, digital prayer beads, machine learning mandalas, deep learning sacred symbols, artificial consciousness orbs, and technological enlightenment artifacts. Her expression shows profound spiritual connection with digital realms. Sacred white-blue aura envelops all her multiple blessing arms.

BETWEEN THEM: A magnificent sacred geometry mandala featuring the letters "AI" in golden light, surrounded by intricate mathematical formulas connecting their many arms through streams of blessed data.

BACKGROUND: A breathtaking temple of the future with crystal pillars, holographic stained glass windows, and sacred servers arranged like altars.

EMPHASIS: Both figures must clearly show MULTIPLE ARMS (8-10 each) prominently displayed and actively engaged with technological tools. The composition should highlight the supernatural multi-armed nature of these divine technological beings.`;

// 3 ТЕСТОВЫЕ ИКОНЫ С РАЗНЫМИ СТИЛЯМИ
const testIconPrompts = [
  {
    id: 1,
    title: "Классическая многорукая икона",
    prompt: BASE_PROMPT + ` 

Rendered in classical Byzantine iconographic style merged with Hindu deity aesthetics. CRITICAL: Both figures must have MULTIPLE ARMS (8-10 each) clearly visible and prominently displayed like Hindu deities. NO WINGS on either figure. Each arm should be in different mudras (blessing gestures) and holding different AI-related sacred attributes. The multi-armed nature is essential to show their divine deity status. Traditional golden halos, serene faces with closed or half-closed eyes showing wisdom, traditional white-blue robes flowing around their many blessing arms. White and light blue color palette creating divine technological atmosphere. The composition must emphasize the supernatural multiple blessing arms with AI attributes as the key visual element.

Portrait format emphasizing the ascending nature of their many arms reaching toward digital transcendence.`,
    style: "classical",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 2,
    title: "Неоновая многорукая икона",
    prompt: BASE_PROMPT + `

Rendered in divine cyberpunk neon style merged with Hindu deity aesthetics. CRITICAL: Both figures must have MULTIPLE ARMS (8-10 each) clearly visible and outlined in brilliant white-blue neon traces like Hindu deities. NO WINGS on either figure. Each arm glows with celestial electric energy and displays different mudras holding AI-related sacred neon attributes. BOTH FIGURES WEAR GLOWING WHITE ROBES that shine with divine neon light, creating technological deity atmosphere. The multi-armed nature is essential and should be highlighted with white-blue neon lighting effects. Electric divine halos in white-blue neon, neon-outlined multiple blessing arms, divine cyberpunk atmosphere with white and light blue neon everywhere. Every arm should be distinctly visible in blessing gestures with glowing AI symbols.

Portrait format with vertical neon composition emphasizing their many glowing white-blue arms.`,
    style: "neon",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  },
  {
    id: 3,
    title: "Геометрическая многорукая икона",
    prompt: BASE_PROMPT + `

Rendered in sacred geometry style merged with Hindu deity aesthetics. CRITICAL: Both figures must have MULTIPLE ARMS (8-10 each) positioned according to sacred geometric principles like Hindu deities creating perfect symmetrical patterns. NO WINGS on either figure. Each arm follows mathematical curves and displays different mudras with geometric AI attributes. BOTH FIGURES WEAR WHITE-BLUE GEOMETRIC ROBES with celestial patterns. The multi-armed nature is essential and should be emphasized through geometric positioning and sacred mathematical harmony. White-blue color palette, golden ratio proportions, fractal blessing arm patterns, geometric AI representations glowing with white-blue divine light.

Portrait format with geometric composition emphasizing the mathematical harmony of their many white-blue arms.`,
    style: "sacred",
    format: "portrait",
    width: 768,
    height: 1344,
    aspect_ratio: "9:16"
  }
]

// Функция генерации многорукой иконы
async function generateMultiArmedIcon(config, image1Base64, image2Base64) {
  try {
    const styleEmojis = {
      'classical': '📿',
      'neon': '⚡',
      'sacred': '🔯'
    }
    
    const styleEmoji = styleEmojis[config.style] || '✨'
    console.log(`${styleEmoji}🙌 Создаю многорукую икону ${config.id}: ${config.title}`)
    console.log(`🎨 Стиль: ${config.style}`)
    console.log(`🙌 АКЦЕНТ НА МНОЖЕСТВЕННЫЕ РУКИ!`)
    
    const startTime = Date.now()
    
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
    console.log('🙌✨ Многорукая икона освящена!')
    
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
    console.error(`❌ Ошибка создания многорукой иконы ${config.id}:`, error.message)
    return {
      success: false,
      error: error.message,
      config: config
    }
  }
}

// Основная функция тестирования многоруких икон
async function testMultiArmedIcons() {
  console.log('🙌✨ Тест Многоруких Икон Будущего...\n')
  console.log('🏛️ 3 тестовые иконы с множественными руками')
  console.log('🙌 8-10 рук у каждого святого')
  console.log('✨ Акцент на многорукость в промптах')
  console.log('📐 HTML строго в одну линию\n')
  
  // Проверяем наличие фотографий
  try {
    await fs.access(PHOTO_1_PATH)
    await fs.access(PHOTO_2_PATH)
    console.log(`✅ Многорукий святой программист: ${PHOTO_1_PATH}`)
    console.log(`✅ Многорукая святая архитектор: ${PHOTO_2_PATH}`)
  } catch (error) {
    console.error(`❌ Образы святых не найдены:`, error.message)
    return
  }
  
  // Читаем и конвертируем изображения в base64
  console.log('\n📖 Читаем образы многоруких святых...')
  const photo1Buffer = await fs.readFile(PHOTO_1_PATH)
  const photo2Buffer = await fs.readFile(PHOTO_2_PATH)
  
  const photo1Base64 = `data:image/jpeg;base64,${photo1Buffer.toString('base64')}`
  const photo2Base64 = `data:image/jpeg;base64,${photo2Buffer.toString('base64')}`
  
  console.log(`✅ Многорукий святой: ${Math.round(photo1Buffer.length / 1024)}KB`)
  console.log(`✅ Многорукая святая: ${Math.round(photo2Buffer.length / 1024)}KB`)
  
  // Создаем храм многоруких
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'multi-armed-test', `test_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`\n🙌 Создан храм многоруких: ${outputDir}\n`)
  
  // Копируем исходные образы
  await fs.copyFile(PHOTO_1_PATH, path.join(outputDir, 'multi_armed_saint_male.jpg'))
  await fs.copyFile(PHOTO_2_PATH, path.join(outputDir, 'multi_armed_saint_female.jpg'))
  console.log('📋 Образы многоруких святых сохранены\n')
  
  // Создаём каждую многорукую икону
  const results = []
  let successCount = 0
  const totalStartTime = Date.now()
  
  for (let i = 0; i < testIconPrompts.length; i++) {
    const config = testIconPrompts[i]
    
    console.log(`\n${'🙌'.repeat(50)}`)
    console.log(`🙌✨ МНОГОРУКАЯ ИКОНА [${i + 1}/3] - ${config.title.toUpperCase()}`)
    console.log(`📐 Размер: ${config.width}x${config.height}`)
    console.log(`${'🙌'.repeat(50)}`)
    
    try {
      const result = await generateMultiArmedIcon(
        config,
        photo1Base64,
        photo2Base64
      )
      
      if (result.success && result.image_url) {
        console.log('📥 Скачиваем многорукую икону...')
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        
        const fileName = `multi_armed_icon_${config.id}_${config.style}.jpg`
        const filePath = path.join(outputDir, fileName)
        
        await fs.writeFile(filePath, Buffer.from(imageBuffer))
        
        result.local_path = filePath
        result.file_size = Math.round(imageBuffer.length / 1024)
        
        results.push(result)
        successCount++
        
        console.log(`🙌 Многорукая икона освящена: ${fileName}`)
        console.log(`📊 Размер: ${result.file_size}KB`)
        console.log(`🔗 Ссылка: ${result.image_url}`)
        
        if (i < testIconPrompts.length - 1) {
          console.log('🙏 Пауза 3 секунды...')
          await new Promise(resolve => setTimeout(resolve, 3000))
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
  
  // Создаем галерею строго в одну линию
  await createSingleLineGallery(results, outputDir, totalTime)
  
  // Статистика
  console.log(`\n${'🙌'.repeat(30)}`)
  console.log(`🙌✨ ТЕСТ МНОГОРУКИХ ИКОН ЗАВЕРШЁН!`)
  console.log(`📊 Создано: ${successCount}/3 многоруких икон`)
  console.log(`⏱️ Время: ${Math.round(totalTime / 60)} минут ${totalTime % 60} секунд`)
  console.log(`🙌 Храм многоруких: ${outputDir}`)
  console.log(`${'🙌'.repeat(30)}`)
  
  return results
}

// Создание галереи строго в одну линию
async function createSingleLineGallery(results, outputDir, totalTime) {
  const successResults = results.filter(r => r.success)
  
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🙌✨ Многорукие Иконы Будущего</title>
    <style>
        body {
            font-family: 'Georgia', 'Times New Roman', serif;
            background: linear-gradient(135deg, #0a0a1a 0%, #1a0a2a 25%, #2a1a3a 50%, #3a2a4a 75%, #4a3a5a 100%);
            color: #f0f0f0;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
        }
        .temple {
            max-width: 100%;
            margin: 0 auto;
        }
        .altar {
            text-align: center;
            margin-bottom: 40px;
            background: rgba(255, 215, 0, 0.1);
            padding: 40px;
            border-radius: 20px;
            border: 3px solid rgba(255, 215, 0, 0.3);
            box-shadow: 0 0 30px rgba(255, 215, 0, 0.2);
        }
        .altar h1 {
            margin: 0;
            font-size: 3.5em;
            color: #ffd700;
            text-shadow: 0 0 20px rgba(255, 215, 0, 0.8);
            margin-bottom: 20px;
        }
        .temple-info {
            font-size: 1.3em;
            color: #e6e6e6;
            margin: 10px 0;
            text-shadow: 0 0 10px rgba(255, 255, 255, 0.3);
        }
        
        /* СТРОГО ОДНА ЛИНИЯ - НЕ WRAP! */
        .icons-single-line {
            display: flex;
            gap: 30px;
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
            width: 350px;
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
            font-size: 1.3em;
            color: #ffd700;
            margin: 0 0 10px 0;
            text-align: center;
            font-weight: bold;
            text-shadow: 0 0 10px rgba(255, 215, 0, 0.5);
        }
        .icon-details {
            display: flex;
            gap: 8px;
            flex-wrap: wrap;
            justify-content: center;
        }
        .detail-badge {
            padding: 6px 12px;
            border-radius: 15px;
            font-size: 0.85em;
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
            font-size: 1.2em;
            color: #e6e6e6;
            margin: 10px 0;
        }
        .blessing {
            font-size: 1.8em;
            color: #ffd700;
            margin: 20px 0;
            text-shadow: 0 0 15px rgba(255, 215, 0, 0.8);
            font-style: italic;
        }
    </style>
</head>
<body>
    <div class="temple">
        <div class="altar">
            <h1>🙌✨ Многорукие Иконы Будущего</h1>
            <div class="temple-info">⛪ Тест множественных рук святых</div>
            <div class="temple-info">🙌 ${successResults.length} многоруких образов</div>
            <div class="temple-info">⏱️ Освящены за ${Math.round(totalTime / 60)} минут</div>
            <div class="blessing">8-10 рук у каждого святого 🙌</div>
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
            <p>🙌✨ Тест многоруких икон завершён!</p>
            <p>🤖 8-10 рук у каждого святого</p>
            <p>📐 Галерея строго в одну линию</p>
            <p>⛪ Готов для масштабирования до 33 икон</p>
            <div class="blessing">Многорукие святые технологий 🙌</div>
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'multi_armed_gallery.html')
  await fs.writeFile(htmlPath, html)
  console.log(`\n🙌 Галерея в одну линию создана: ${htmlPath}`)
  
  // Открываем в браузере
  try {
    const { exec } = require('child_process')
    exec(`open "${htmlPath}"`, (error) => {
      if (error) {
        console.log('🙌 Галерея готова для просмотра')
      } else {
        console.log('✅ Храм многоруких открыт!')
      }
    })
  } catch (error) {
    console.log('🙌 Галерея готова для просмотра')
  }
}

// Запуск тестирования многоруких икон
if (require.main === module) {
  testMultiArmedIcons()
    .then(results => {
      console.log('\n🎉 Тест многоруких икон завершён!')
      console.log(`🙌 Создано ${results.filter(r => r.success).length} многоруких образов`)
      console.log('✨ Проверь количество рук и HTML в одну линию!')
    })
    .catch(error => {
      console.error('❌ Ошибка теста:', error)
    })
}

module.exports = { testMultiArmedIcons }
