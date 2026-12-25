#!/usr/bin/env node

/**
 * 🕉️💻 20 БОЖЕСТВЕННЫХ ИКОН - ЛУЧШИЕ СТИЛИ
 * 
 * Создаём 20 вариантов в двух стилях:
 * - 10 Классических икон (пастельные цвета как в исходнике)
 * - 10 Неон-божественных (киберпанк с неоновыми элементами)
 */

const fs = require('fs/promises')
const path = require('path')
const axios = require('axios')
require('dotenv').config()

// Принудительно устанавливаем рабочий токен
process.env.REPLICATE_API_TOKEN = 'r8_BcAdO3Lsy4Er7XAQxmoHjrXskbdGj5m0XyaEv';

// Импорт Replicate
const Replicate = require('replicate')
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
})

// Пути к фотографиям
const PHOTO_1_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/playom.jpg'
const PHOTO_2_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/dj.JPG'

// 10 вариантов классической иконы (пастельные цвета)
const classicalIconPrompts = [
  {
    id: 1,
    title: "Пастельная православная",
    prompt: "Orthodox religious icon style painting of two cyber deities: woman on left, man on right, multiple arms like Hindu gods, each hand holding vibe coding symbols (keyboards, code brackets, AI chips, neural networks), divine golden halos, floating Telegram cloud head with AI runes, soft pastel divine circle background, light colors, gentle tones, Byzantine art style with pastel palette, gold leaf details, sacred geometry, cybernetic holiness, warm lighting",
    style: "classical"
  },
  {
    id: 2,
    title: "Светлая византийская",
    prompt: "Light Byzantine cyber icon: two multi-armed deities, woman left man right, soft pastel colors, gentle divine halos, multiple hands with vibe coding symbols, Telegram logo cloud with floating AI runes, bright background, warm pastel tones, traditional iconography with light cybernetic elements, sacred art with soft lighting",
    style: "classical"
  },
  {
    id: 3,
    title: "Нежная святость",
    prompt: "Gentle sacred icon painting: two cyber gods with multiple arms, woman positioned left man positioned right, soft pastel divine circle, ethereal multiple hands holding vibe coding symbols, floating Telegram head cloud with luminous AI runes, light warm colors, tender holy atmosphere, Byzantine tradition meets gentle cybernetics",
    style: "classical"
  },
  {
    id: 4,
    title: "Мягкая золотая",
    prompt: "Soft golden cyber icon: two multi-armed deities in traditional icon composition, woman on left side man on right side, gentle golden light, pastel background, ornate multiple hands with sacred vibe coding symbols, majestic Telegram cloud with crystalline AI runes, warm golden divine circle, Byzantine luxury with soft colors",
    style: "classical"
  },
  {
    id: 5,
    title: "Теплая божественная",
    prompt: "Warm divine icon: two cyber deities with multiple arms, woman left man right, warm pastel tones, soft divine lighting, multiple hands holding vibe coding symbols, gentle Telegram cloud with AI runes, warm background colors, traditional Orthodox style with gentle cybernetic elements, sacred warmth",
    style: "classical"
  },
  {
    id: 6,
    title: "Ангельская кибер-икона",
    prompt: "Angelic cyber icon painting: two multi-armed divine beings, woman on left man on right, angelic soft colors, gentle pastel background, multiple hands with sacred coding symbols, floating Telegram cloud with ethereal AI runes, soft divine circle, heavenly light tones, Orthodox tradition with gentle technology",
    style: "classical"
  },
  {
    id: 7,
    title: "Райская техно-святость",
    prompt: "Paradise techno-sacred icon: two cyber deities with multiple arms, woman left man right, paradise-like soft colors, gentle divine atmosphere, multiple hands holding vibe coding symbols, celestial Telegram cloud with AI runes, soft pastel divine circle, heavenly cybernetic holiness, warm sacred light",
    style: "classical"
  },
  {
    id: 8,
    title: "Светозарная икона",
    prompt: "Luminous sacred icon: two multi-armed cyber gods, woman positioned left man positioned right, radiant soft light, gentle pastel divine background, ethereal multiple hands with vibe coding symbols, glowing Telegram cloud with AI runes, soft divine illumination, traditional iconography with tender cybernetics",
    style: "classical"
  },
  {
    id: 9,
    title: "Благословенная цифровая",
    prompt: "Blessed digital icon: two cyber deities with multiple arms, woman left man right, blessed soft colors, gentle divine blessing, multiple hands holding sacred coding symbols, blessed Telegram cloud with holy AI runes, soft pastel divine circle, Orthodox blessing meets gentle technology",
    style: "classical"
  },
  {
    id: 10,
    title: "Умиротворенная святость",
    prompt: "Peaceful sacred icon painting: two multi-armed divine cyber beings, woman on left side man on right side, peaceful soft pastel colors, serene divine atmosphere, multiple hands with vibe coding symbols, tranquil Telegram cloud with AI runes, gentle divine circle, Byzantine peace with soft cybernetics",
    style: "classical"
  }
]

// 10 вариантов неон-божественной (киберпанк)
const neonIconPrompts = [
  {
    id: 11,
    title: "Неоновая киберсвятость",
    prompt: "Cyberpunk religious icon: two multi-armed deities, woman left man right, neon halos, multiple hands with vibe coding symbols (holographic keyboards, glowing code, AI neural chips), Telegram logo cloud with floating AI runes, soft cyber-divine circle, electric blue and gold colors, digital sacred art, futuristic iconography",
    style: "neon"
  },
  {
    id: 12,
    title: "Электрическая божественность",
    prompt: "Electric divine cyberpunk icon: two cyber gods with multiple neon arms, woman positioned left man positioned right, electric halos, glowing multiple hands holding vibe coding symbols, neon Telegram cloud with electric AI runes, cyberpunk divine circle, neon sacred geometry, electric blue and purple colors",
    style: "neon"
  },
  {
    id: 13,
    title: "Голографические святые",
    prompt: "Holographic sacred cyberpunk icon: two multi-armed cyber deities, woman left man right, holographic halos, multiple hands with glowing vibe coding symbols, holographic Telegram cloud with neon AI runes, cyberpunk divine background, neon sacred art, futuristic holy technology",
    style: "neon"
  },
  {
    id: 14,
    title: "Цифровая неон-икона",
    prompt: "Digital neon icon painting: two cyber gods with multiple arms, woman on left side man on right side, digital neon halos, glowing multiple hands holding vibe coding symbols, neon Telegram cloud with cyberpunk AI runes, electric divine circle, neon Orthodox meets cyberpunk",
    style: "neon"
  },
  {
    id: 15,
    title: "Киберпанк святость",
    prompt: "Cyberpunk sacred icon: two multi-armed divine beings, woman left man right, cyberpunk neon lighting, multiple hands with glowing coding symbols, electric Telegram cloud with neon AI runes, cyberpunk divine atmosphere, neon sacred geometry, futuristic religious art",
    style: "neon"
  },
  {
    id: 16,
    title: "Неоновая техно-икона",
    prompt: "Neon techno icon painting: two cyber deities with multiple arms, woman positioned left man positioned right, techno neon halos, glowing multiple hands with vibe coding symbols, neon Telegram cloud with electric AI runes, techno divine circle, cyberpunk sacred technology",
    style: "neon"
  },
  {
    id: 17,
    title: "Светящаяся киберсвятость",
    prompt: "Glowing cyber-sacred icon: two multi-armed cyber gods, woman left man right, glowing neon halos, luminous multiple hands holding vibe coding symbols, glowing Telegram cloud with radiant AI runes, neon divine background, cyberpunk holy light, electric sacred art",
    style: "neon"
  },
  {
    id: 18,
    title: "Электронная божественность",
    prompt: "Electronic divine icon: two cyber deities with multiple arms, woman on left man on right, electronic neon halos, multiple hands with electronic coding symbols, digital Telegram cloud with electronic AI runes, cyberpunk divine circle, electronic sacred geometry",
    style: "neon"
  },
  {
    id: 19,
    title: "Киберпространство святых",
    prompt: "Cyberspace sacred icon painting: two multi-armed divine cyber beings, woman left man right, cyberspace neon lighting, multiple hands with glowing vibe coding symbols, cyberspace Telegram cloud with neon AI runes, cyberpunk divine matrix, digital sacred space",
    style: "neon"
  },
  {
    id: 20,
    title: "Неоновая цифровая икона",
    prompt: "Neon digital icon: two cyber gods with multiple arms, woman positioned left man positioned right, neon digital halos, glowing multiple hands holding vibe coding symbols, neon Telegram cloud with cyberpunk AI runes, digital divine circle, neon sacred cybernetics",
    style: "neon"
  }
]

// Объединяем все промпты
const allIconPrompts = [...classicalIconPrompts, ...neonIconPrompts]

// Функция генерации божественной иконы
async function generateDivineIcon(config, image1Base64, image2Base64) {
  try {
    const styleEmoji = config.style === 'classical' ? '📿' : '⚡'
    console.log(`${styleEmoji} Создаю икону ${config.id}: ${config.title}`)
    console.log(`🎨 Стиль: ${config.style === 'classical' ? 'Классическая (пастельная)' : 'Неон-божественная'}`)
    
    const startTime = Date.now()
    
    // Используем Multi-Image Kontext Max для сохранения лиц
    const output = await replicate.run("flux-kontext-apps/multi-image-kontext-max", {
      input: {
        prompt: config.prompt,
        input_image_1: image1Base64,
        input_image_2: image2Base64,
        width: 1024,
        height: 1024,
        aspect_ratio: "1:1",
        num_inference_steps: 30, // Высокое качество
        guidance_scale: 6.5, // Оптимальное следование промпту
        num_outputs: 1
      }
    })
    
    const endTime = Date.now()
    const generationTime = Math.round((endTime - startTime) / 1000)
    
    console.log(`⏱️ Время создания: ${generationTime}с`)
    console.log('✨ Икона освящена!')
    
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

// Основная функция создания 20 икон
async function create20DivineIcons() {
  console.log('🕉️💻 Создаём 20 божественных икон в лучших стилях...\n')
  console.log('📿 10 Классических (пастельные цвета)')
  console.log('⚡ 10 Неон-божественных (киберпанк)')
  console.log('🎭 Женщина слева, мужчина справа, множество рук\n')
  
  // Проверяем наличие фотографий
  try {
    await fs.access(PHOTO_1_PATH)
    await fs.access(PHOTO_2_PATH)
    console.log(`✅ Богиня найдена: ${PHOTO_1_PATH}`)
    console.log(`✅ Бог найден: ${PHOTO_2_PATH}`)
  } catch (error) {
    console.error(`❌ Божественные образы не найдены:`, error.message)
    return
  }
  
  // Читаем и конвертируем изображения в base64
  console.log('\n📖 Читаем священные образы...')
  const photo1Buffer = await fs.readFile(PHOTO_1_PATH)
  const photo2Buffer = await fs.readFile(PHOTO_2_PATH)
  
  const photo1Base64 = `data:image/jpeg;base64,${photo1Buffer.toString('base64')}`
  const photo2Base64 = `data:image/jpeg;base64,${photo2Buffer.toString('base64')}`
  
  console.log(`✅ Богиня: ${Math.round(photo1Buffer.length / 1024)}KB`)
  console.log(`✅ Бог: ${Math.round(photo2Buffer.length / 1024)}KB`)
  
  // Создаем священную мегадиректорию
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'divine-icons-mega', `mega_divine_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`\n🏛️ Создан мегахрам: ${outputDir}\n`)
  
  // Копируем исходные образы
  await fs.copyFile(PHOTO_1_PATH, path.join(outputDir, 'original_goddess.jpg'))
  await fs.copyFile(PHOTO_2_PATH, path.join(outputDir, 'original_god.jpg'))
  console.log('📋 Божественные образы сохранены\n')
  
  // Создаём каждую икону
  const results = []
  let successCount = 0
  const totalStartTime = Date.now()
  
  for (let i = 0; i < allIconPrompts.length; i++) {
    const config = allIconPrompts[i]
    const styleSymbol = config.style === 'classical' ? '📿🌟' : '⚡🔮'
    const styleText = config.style === 'classical' ? 'КЛАССИЧЕСКАЯ ПАСТЕЛЬНАЯ' : 'НЕОН-БОЖЕСТВЕННАЯ'
    
    console.log(`\n${'✨'.repeat(70)}`)
    console.log(`${styleSymbol} ИКОНА [${i + 1}/20] - ${styleText}`)
    console.log(`✨ ${config.title.toUpperCase()}`)
    console.log(`${'✨'.repeat(70)}`)
    
    try {
      const result = await generateDivineIcon(
        config,
        photo1Base64,
        photo2Base64
      )
      
      if (result.success && result.image_url) {
        // Скачиваем священное изображение
        console.log('📥 Скачиваем божественную икону...')
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        
        const fileName = `icon_${config.id.toString().padStart(2, '0')}_${config.style}_${config.title.replace(/[^a-zA-Z0-9а-яА-Я]/g, '_').toLowerCase()}.jpg`
        const filePath = path.join(outputDir, fileName)
        
        // Сохраняем священное изображение
        await fs.writeFile(filePath, Buffer.from(imageBuffer))
        
        result.local_path = filePath
        result.file_size = Math.round(imageBuffer.length / 1024)
        
        results.push(result)
        successCount++
        
        console.log(`🏛️ Икона освящена: ${fileName}`)
        console.log(`📊 Размер святыни: ${result.file_size}KB`)
        console.log(`🔗 Божественная ссылка: ${result.image_url}`)
        
        // Молитвенная пауза между созданием икон
        if (i < allIconPrompts.length - 1) {
          console.log('🙏 Молитвенная пауза 2 секунды...')
          await new Promise(resolve => setTimeout(resolve, 2000))
        }
        
      } else {
        console.log(`❌ Икона не освятилась: ${result.error}`)
        results.push(result)
      }
    } catch (error) {
      console.log(`❌ Божественная ошибка: ${error.message}`)
      results.push({
        success: false,
        error: error.message,
        config: config
      })
    }
  }
  
  const totalEndTime = Date.now()
  const totalTime = Math.round((totalEndTime - totalStartTime) / 1000)
  
  // Создаем мегахрам HTML для просмотра всех икон
  await createMegaTempleHTML(results, outputDir, totalTime)
  
  // Выводим итоговую священную статистику
  const classicalSuccess = results.filter(r => r.success && r.config.style === 'classical').length
  const neonSuccess = results.filter(r => r.success && r.config.style === 'neon').length
  
  console.log(`\n${'🕉️'.repeat(30)}`)
  console.log(`🕉️💻 20 БОЖЕСТВЕННЫХ ИКОН СОЗДАНЫ!`)
  console.log(`📊 Всего освящено: ${successCount}/20 икон`)
  console.log(`📿 Классических (пастельных): ${classicalSuccess}/10`)
  console.log(`⚡ Неон-божественных: ${neonSuccess}/10`)
  console.log(`⏱️ Время священного марафона: ${Math.round(totalTime / 60)} минут ${totalTime % 60} секунд`)
  console.log(`🏛️ Мегахрам: ${outputDir}`)
  console.log(`🌐 Виртуальная галерея: ${path.join(outputDir, 'mega_temple.html')}`)
  console.log(`${'🕉️'.repeat(30)}`)
  
  return results
}

// Создание мегахрама HTML для всех 20 икон
async function createMegaTempleHTML(results, outputDir, totalTime) {
  const successResults = results.filter(r => r.success)
  const classicalResults = results.filter(r => r.success && r.config.style === 'classical')
  const neonResults = results.filter(r => r.success && r.config.style === 'neon')
  const avgTime = successResults.length > 0 ? 
    Math.round(successResults.reduce((sum, r) => sum + r.generation_time, 0) / successResults.length) : 0
  
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🕉️💻 Мегахрам 20 Божественных Икон</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: radial-gradient(circle, #0a0a2e 0%, #16213e 50%, #0a0a0a 100%);
            color: #ffffff;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
        }
        .mega-temple {
            max-width: 1800px;
            margin: 0 auto;
        }
        .main-altar {
            text-align: center;
            margin-bottom: 50px;
            background: linear-gradient(135deg, rgba(255,215,0,0.15) 0%, rgba(138,43,226,0.15) 50%, rgba(0,191,255,0.15) 100%);
            padding: 60px;
            border-radius: 30px;
            border: 3px solid rgba(255,215,0,0.4);
            box-shadow: 0 0 60px rgba(255,215,0,0.3);
        }
        .main-altar h1 {
            margin: 0;
            font-size: 4.5em;
            background: linear-gradient(45deg, #FFD700, #FF6B6B, #4ECDC4, #45B7D1, #96CEB4, #00BFFF);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.5);
            margin-bottom: 25px;
        }
        .mega-stats {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 25px;
            margin-bottom: 50px;
        }
        .mega-stat {
            background: rgba(255,215,0,0.1);
            padding: 30px;
            border-radius: 20px;
            text-align: center;
            border: 2px solid rgba(255,215,0,0.3);
            box-shadow: 0 5px 20px rgba(255,215,0,0.15);
        }
        .mega-stat-number {
            font-size: 3em;
            font-weight: bold;
            color: #FFD700;
            text-shadow: 0 0 15px rgba(255,215,0,0.6);
        }
        .style-sections {
            margin-bottom: 50px;
        }
        .style-header {
            text-align: center;
            margin: 50px 0 30px 0;
            padding: 30px;
            border-radius: 20px;
            font-size: 2.5em;
            font-weight: bold;
        }
        .classical-header {
            background: linear-gradient(135deg, rgba(255,215,0,0.2) 0%, rgba(255,182,193,0.2) 100%);
            color: #FFD700;
            border: 2px solid rgba(255,215,0,0.4);
        }
        .neon-header {
            background: linear-gradient(135deg, rgba(0,191,255,0.2) 0%, rgba(138,43,226,0.2) 100%);
            color: #00BFFF;
            border: 2px solid rgba(0,191,255,0.4);
        }
        .icons-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
            gap: 30px;
            margin: 30px 0;
        }
        .icon-card {
            border-radius: 25px;
            padding: 25px;
            transition: all 0.3s ease;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
        }
        .classical-card {
            background: linear-gradient(135deg, rgba(255,215,0,0.1) 0%, rgba(255,182,193,0.1) 100%);
            border: 2px solid rgba(255,215,0,0.3);
        }
        .neon-card {
            background: linear-gradient(135deg, rgba(0,191,255,0.1) 0%, rgba(138,43,226,0.1) 100%);
            border: 2px solid rgba(0,191,255,0.3);
        }
        .icon-card:hover {
            transform: translateY(-8px) scale(1.02);
            box-shadow: 0 20px 50px rgba(255,215,0,0.2);
        }
        .classical-card:hover { border-color: rgba(255,215,0,0.6); }
        .neon-card:hover { border-color: rgba(0,191,255,0.6); }
        .icon-image {
            width: 100%;
            border-radius: 20px;
            margin-bottom: 20px;
            border: 3px solid rgba(255,255,255,0.2);
        }
        .icon-title {
            font-size: 1.4em;
            font-weight: bold;
            margin-bottom: 15px;
            text-align: center;
        }
        .classical-title { color: #FFD700; }
        .neon-title { color: #00BFFF; }
        .icon-details {
            background: rgba(0,0,0,0.4);
            padding: 15px;
            border-radius: 15px;
            margin-bottom: 15px;
            font-family: monospace;
            font-size: 0.9em;
        }
        .classical-details { border-left: 4px solid #FFD700; }
        .neon-details { border-left: 4px solid #00BFFF; }
        .divine-badge {
            display: inline-block;
            padding: 6px 12px;
            border-radius: 15px;
            font-size: 0.8em;
            font-weight: bold;
            margin: 5px 3px 0 0;
        }
        .classical-badge {
            background: rgba(255,215,0,0.2);
            border: 1px solid rgba(255,215,0,0.4);
            color: #FFD700;
        }
        .neon-badge {
            background: rgba(0,191,255,0.2);
            border: 1px solid rgba(0,191,255,0.4);
            color: #00BFFF;
        }
        .originals-shrine {
            display: flex;
            gap: 30px;
            margin-bottom: 50px;
            justify-content: center;
        }
        .original-card {
            background: rgba(255,255,255,0.05);
            padding: 25px;
            border-radius: 20px;
            text-align: center;
            border: 2px solid rgba(255,215,0,0.3);
        }
        .original-card img {
            max-width: 150px;
            max-height: 150px;
            border-radius: 15px;
            object-fit: cover;
            border: 3px solid rgba(255,215,0,0.5);
        }
        .original-card h3 {
            color: #FFD700;
            margin: 15px 0 5px 0;
        }
    </style>
</head>
<body>
    <div class="mega-temple">
        <div class="main-altar">
            <h1>🕉️💻 Мегахрам 20 Божественных Икон</h1>
            <div style="font-size: 1.4em; color: #FFD700; margin-bottom: 30px;">
                Священная коллекция многоруких божеств вайб-кодинга
            </div>
            <p style="font-size: 1.1em;">10 Классических пастельных + 10 Неон-божественных киберпанк икон</p>
        </div>
        
        <div class="mega-stats">
            <div class="mega-stat">
                <div class="mega-stat-number">${results.filter(r => r.success).length}</div>
                <div>Освящённых икон</div>
            </div>
            <div class="mega-stat">
                <div class="mega-stat-number">${classicalResults.length}</div>
                <div>Классических</div>
            </div>
            <div class="mega-stat">
                <div class="mega-stat-number">${neonResults.length}</div>
                <div>Неон-божественных</div>
            </div>
            <div class="mega-stat">
                <div class="mega-stat-number">${avgTime}с</div>
                <div>Среднее время</div>
            </div>
            <div class="mega-stat">
                <div class="mega-stat-number">${Math.round(totalTime / 60)}м</div>
                <div>Общее время</div>
            </div>
        </div>

        <div class="originals-shrine">
            <div class="original-card">
                <h3>👩 Божественная Богиня</h3>
                <img src="original_goddess.jpg" alt="Goddess">
                <p>Левая сторона икон</p>
            </div>
            <div class="original-card">
                <h3>👨 Священный Бог</h3>
                <img src="original_god.jpg" alt="God">
                <p>Правая сторона икон</p>
            </div>
        </div>

        <div class="style-sections">
            <div class="classical-header">
                📿 КЛАССИЧЕСКИЕ ПАСТЕЛЬНЫЕ ИКОНЫ (${classicalResults.length}/10)
            </div>
            <div class="icons-grid">
                ${classicalResults.map(result => {
                  const config = result.config
                  let speedBadge = ''
                  if (result.generation_time <= 15) speedBadge = '<span class="divine-badge classical-badge">⚡ Быстрое</span>'
                  else if (result.generation_time <= 25) speedBadge = '<span class="divine-badge classical-badge">🕐 Среднее</span>'
                  else speedBadge = '<span class="divine-badge classical-badge">🧘 Медленное</span>'
                  
                  return `
                    <div class="icon-card classical-card">
                        <div class="icon-title classical-title">📿 ${config.title}</div>
                        <img src="${path.basename(result.local_path)}" alt="${config.title}" class="icon-image">
                        ${speedBadge}
                        <span class="divine-badge classical-badge">${result.generation_time}с</span>
                        <span class="divine-badge classical-badge">${result.file_size}KB</span>
                        <div class="icon-details classical-details">
🎨 Стиль: Православная икона с пастельными тонами
👥 Композиция: Женщина слева, мужчина справа
🤲 Особенность: Множество рук с символами кодинга
☁️ Элементы: Облако Телеграм с рунами ИИ
⭕ Цвета: Мягкие пастельные как в исходнике
                        </div>
                    </div>
                  `
                }).join('')}
            </div>

            <div class="neon-header">
                ⚡ НЕОН-БОЖЕСТВЕННЫЕ КИБЕРПАНК ИКОНЫ (${neonResults.length}/10)
            </div>
            <div class="icons-grid">
                ${neonResults.map(result => {
                  const config = result.config
                  let speedBadge = ''
                  if (result.generation_time <= 15) speedBadge = '<span class="divine-badge neon-badge">⚡ Быстрое</span>'
                  else if (result.generation_time <= 25) speedBadge = '<span class="divine-badge neon-badge">🕐 Среднее</span>'
                  else speedBadge = '<span class="divine-badge neon-badge">🧘 Медленное</span>'
                  
                  return `
                    <div class="icon-card neon-card">
                        <div class="icon-title neon-title">⚡ ${config.title}</div>
                        <img src="${path.basename(result.local_path)}" alt="${config.title}" class="icon-image">
                        ${speedBadge}
                        <span class="divine-badge neon-badge">${result.generation_time}с</span>
                        <span class="divine-badge neon-badge">${result.file_size}KB</span>
                        <div class="icon-details neon-details">
🎨 Стиль: Киберпанк с неоновыми элементами
👥 Композиция: Женщина слева, мужчина справа
🤲 Особенность: Множество рук с символами кодинга
☁️ Элементы: Облако Телеграм с рунами ИИ
⭕ Эффекты: Неоновые нимбы и электрические цвета
                        </div>
                    </div>
                  `
                }).join('')}
            </div>
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'mega_temple.html')
  await fs.writeFile(htmlPath, html)
  console.log(`\n🏛️ Мегахрам HTML создан: ${htmlPath}`)
  
  // Автоматическое открытие мегахрама
  console.log(`\n🌐 Открываем врата мегахрама: ${htmlPath}`)
  
  const { exec } = require('child_process')
  exec(`open "${htmlPath}"`, (error) => {
    if (error) {
      console.log('🔄 Пробуем Chrome...')
      exec(`open -a "Google Chrome" "${htmlPath}"`, (error2) => {
        if (error2) {
          exec(`open -a Safari "${htmlPath}"`, (error3) => {
            if (error3) {
              console.log('⚠️ Откройте мегахрам вручную:')
              console.log(`🏛️ ${htmlPath}`)
            } else {
              console.log('✅ Мегахрам открыт в Safari')
            }
          })
        } else {
          console.log('✅ Мегахрам открыт в Chrome')
        }
      })
    } else {
      console.log('✅ Врата мегахрама открыты!')
    }
  })
}

// Запуск создания 20 божественных икон
create20DivineIcons()
  .then(results => {
    const successCount = results.filter(r => r.success).length
    if (successCount > 0) {
      console.log('\n🎉 Священный марафон 20 икон завершён!')
      console.log(`🕉️ Создано ${successCount} божественных икон`)
      console.log('📿 Божества вайб-кодинга благословляют ваш код!')
      
      // Финальная пауза
      setTimeout(() => {
        process.exit(0)
      }, 5000)
    } else {
      console.log('\n💥 Священные силы иссякли')
      process.exit(0)
    }
  })
  .catch(error => {
    console.error('💥 Мегакризис:', error)
    process.exit(1)
  })
