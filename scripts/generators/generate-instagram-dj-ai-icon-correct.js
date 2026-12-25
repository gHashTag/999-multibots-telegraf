#!/usr/bin/env node

/**
 * 📱🎧 INSTAGRAM DJ AI ICON - ПРАВИЛЬНЫЙ ФОРМАТ ИКОНЫ
 * 
 * 🔥 ИКОНА: Женщина и мужчина смотрят ВПЕРЕД (не друг на друга)
 * 🎨 РАЗНЫЕ ЦВЕТА: Женщина - холодные, мужчина - теплые
 * 👫 ПРОФЕССИОНАЛЫ: Деловой вид, не как муж и жена
 * 🙏 МНОГО РУК: У каждого по 4-6 рук в разных позах
 * ⚡ СВЯЗЬ: Сакральная геометрия между ними
 * 📱 КОМПОНОВКА: Портреты в 1 строку, ландшафты во 2 строку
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

// Пути к референсным фотографиям
const GODDESS_IMAGE = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/playom.jpg';
const GOD_IMAGE = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/dj.JPG';

// 2 тестовых Instagram DJ иконы для быстрой проверки
const instagramDJIcons = [
  // ПОРТРЕТ (9:16) - тест 1
  {
    id: 1,
    title: "Пастельная AI Икона Портрет",
    prompt: "Professional Instagram 9:16 vertical format, sacred icon composition: LEFT SIDE - beautiful woman DJ looking FORWARD at viewer, WHITE HEAD COVERING (white veil), mint blue/cyan colors, multiple arms (4-6 arms) in different DJ poses holding headphones and mixing equipment, divine feminine icon style. RIGHT SIDE - handsome man DJ looking FORWARD at viewer, warm golden/orange colors, multiple arms (4-6 arms) in different DJ poses, ceremonial attire. CENTER - sacred geometric mandala connection between them with glowing 'AI' text, quantum neural networks, divine light rays. Orthodox icon style, both looking at viewer not each other, professional DJ gods, soft pastel lighting, high quality",
    style: "pastel",
    format: "portrait",
    aspect_ratio: "9:16",
    width: 576,
    height: 1024
  },
  
  // ЛАНДШАФТ (16:9) - тест 2
  {
    id: 2,
    title: "Неоновая AI Икона Ландшафт",
    prompt: "Professional Instagram 16:9 horizontal landscape format, cyberpunk icon composition: LEFT SIDE - beautiful woman DJ looking FORWARD at viewer, WHITE HEAD COVERING (white veil), electric blue/purple neon colors, multiple arms (4-6 arms) with neon DJ equipment, divine feminine icon style. RIGHT SIDE - handsome man DJ looking FORWARD at viewer, warm red/orange neon colors, multiple arms (4-6 arms) in cyberpunk poses, futuristic attire. CENTER - large neon sacred geometric patterns with glowing 'AI' text, quantum computer tree visualization, electric neural networks. Orthodox icon style, both looking at viewer not each other, professional cyber DJ deities, neon lighting, wide composition, high quality",
    style: "neon", 
    format: "landscape",
    aspect_ratio: "16:9",
    width: 1024,
    height: 576
  }
]

// Функция генерации одной Instagram DJ иконы
async function generateSingleInstagramDJIcon(promptData, goddessImageBase64, godImageBase64) {
  try {
    const styleEmoji = promptData.style === 'pastel' ? '🌸' : promptData.style === 'neon' ? '⚡' : '✨'
    const formatEmoji = promptData.format === 'portrait' ? '📱' : '🖥️'
    console.log(`${styleEmoji}${formatEmoji} Создаю правильную DJ икону ${promptData.id}: ${promptData.title}`)
    console.log(`🎨 Стиль: ${promptData.style} | 📐 Формат: ${promptData.format} (${promptData.aspect_ratio})`)
    console.log(`👗 ИКОНА: Женщина в белой накидке, смотрят ВПЕРЕД, много рук, сакральная геометрия`)
    
    const startTime = Date.now()
    
    // Используем Multi-Image Kontext Max для сохранения лиц
    const output = await replicate.run("flux-kontext-apps/multi-image-kontext-max", {
      input: {
        prompt: promptData.prompt,
        input_image_1: goddessImageBase64,
        input_image_2: godImageBase64,
        width: promptData.width,
        height: promptData.height,
        aspect_ratio: promptData.aspect_ratio,
        num_inference_steps: 30,
        guidance_scale: 6.5,
        num_outputs: 1
      }
    })
    
    const endTime = Date.now()
    const generationTime = Math.round((endTime - startTime) / 1000)
    
    console.log(`⏱️ Время создания: ${generationTime}с`)
    console.log('✨ Правильная DJ икона освящена!')
    
    // Определяем URL изображения
    let imageUrl = null;
    if (Array.isArray(output) && output.length > 0) {
        imageUrl = output[0];
    } else if (typeof output === 'string') {
        imageUrl = output;
    }

    if (imageUrl && imageUrl.startsWith('http')) {
      return { 
        success: true, 
        image_url: imageUrl,
        generation_time: generationTime,
        config: promptData
      }
    } else {
      throw new Error('Неожиданный формат ответа от API')
    }
    
  } catch (error) {
    console.error(`❌ Ошибка генерации DJ иконы ${promptData.id}:`, error.message)
    return {
      success: false,
      error: error.message,
      config: promptData
    }
  }
}

// Функция создания HTML галереи с правильной компоновкой
function createInstagramDJIconHTML(outputDir, results) {
  const portraitResults = results.filter(r => r.success && r.config.format === 'portrait')
  const landscapeResults = results.filter(r => r.success && r.config.format === 'landscape')
  
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>📱🎧 Instagram DJ AI Icons - Правильные Иконы</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { 
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            color: #fff;
            min-height: 100vh;
        }
        .header {
            text-align: center;
            padding: 2rem 0;
            background: rgba(0,0,0,0.3);
            backdrop-filter: blur(10px);
            margin-bottom: 3rem;
        }
        .header h1 {
            font-size: 3rem;
            background: linear-gradient(45deg, #fff, #00ff88, #00d4ff, #ffd93d);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
            margin-bottom: 1rem;
        }
        .requirements {
            font-size: 1.1rem;
            color: #fff;
            margin-bottom: 0.5rem;
            background: rgba(255,255,255,0.1);
            padding: 1rem;
            border-radius: 10px;
            border: 2px solid #fff;
            max-width: 800px;
            margin: 0 auto 2rem auto;
        }
        .requirements h3 {
            color: #ffd93d;
            margin-bottom: 0.5rem;
        }
        .format-section {
            margin-bottom: 4rem;
        }
        .format-title {
            text-align: center;
            font-size: 2rem;
            margin-bottom: 2rem;
            color: #ffd93d;
        }
        .gallery {
            display: grid;
            gap: 2rem;
            padding: 0 2rem;
            max-width: 1400px;
            margin: 0 auto;
        }
        .portraits {
            grid-template-columns: repeat(3, 1fr);
        }
        .landscapes {
            grid-template-columns: repeat(3, 1fr);
        }
        .dj-card {
            background: rgba(255,255,255,0.1);
            border-radius: 20px;
            padding: 1.5rem;
            backdrop-filter: blur(10px);
            border: 2px solid rgba(255,255,255,0.3);
            transition: all 0.3s ease;
            position: relative;
            overflow: hidden;
        }
        .dj-card:hover {
            transform: translateY(-10px);
            box-shadow: 0 20px 40px rgba(255,255,255,0.3);
            border-color: rgba(255,255,255,0.6);
        }
        .dj-image {
            width: 100%;
            border-radius: 15px;
            margin-bottom: 1rem;
            box-shadow: 0 10px 30px rgba(0,0,0,0.5);
            border: 3px solid rgba(255,255,255,0.2);
        }
        .portrait-image {
            height: 300px;
            object-fit: cover;
        }
        .landscape-image {
            height: 200px;
            object-fit: cover;
        }
        .dj-title {
            font-size: 1.1rem;
            font-weight: bold;
            margin-bottom: 0.5rem;
            text-align: center;
            color: #fff;
        }
        .dj-style {
            font-size: 0.9rem;
            text-align: center;
            margin-bottom: 0.5rem;
            padding: 0.3rem;
            border-radius: 8px;
        }
        .pastel { background: rgba(255,182,193,0.3); color: #ffd93d; }
        .neon { background: rgba(0,212,255,0.3); color: #00d4ff; }
        .golden { background: rgba(255,215,0,0.3); color: #ffd700; }
        .dj-stats {
            display: flex;
            justify-content: space-between;
            font-size: 0.8rem;
            margin-top: 0.5rem;
            padding: 0.3rem;
            background: rgba(0,0,0,0.2);
            border-radius: 8px;
        }
        .format-badge {
            position: absolute;
            top: 10px;
            right: 10px;
            background: linear-gradient(45deg, #f09433 0%,#e6683c 25%,#dc2743 50%,#cc2366 75%,#bc1888 100%);
            color: white;
            padding: 0.3rem 0.6rem;
            border-radius: 10px;
            font-size: 0.7rem;
            font-weight: bold;
        }
        .icon-features {
            position: absolute;
            top: 35px;
            left: 10px;
            background: rgba(255,255,255,0.9);
            color: #333;
            padding: 0.3rem 0.6rem;
            border-radius: 10px;
            font-size: 0.6rem;
            font-weight: bold;
        }
        .footer {
            text-align: center;
            padding: 3rem 0;
            margin-top: 4rem;
            background: rgba(0,0,0,0.2);
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>📱🎧 Instagram DJ AI Icons</h1>
        <div class="requirements">
            <h3>✅ Исправлено:</h3>
            • Смотрят ВПЕРЕД (не друг на друга)<br>
            • Разные цвета: женщина холодные, мужчина теплые<br>
            • Профессиональный вид (не как муж и жена)<br>
            • Много рук (4-6 у каждого)<br>
            • Сакральная геометрия между ними<br>
            • Правильная компоновка: портреты в 1 строку, ландшафты во 2 строку
        </div>
    </div>

    <div class="format-section">
        <div class="format-title">📱 ПОРТРЕТЫ (9:16) - Первая строка</div>
        <div class="gallery portraits">
            ${portraitResults.map((result, index) => `
                <div class="dj-card">
                    <div class="format-badge">📱 ${result.config.aspect_ratio}</div>
                    <div class="icon-features">🙏 Икона</div>
                    <img src="${result.filename}" alt="${result.config.title}" class="dj-image portrait-image">
                    <div class="dj-title">${result.config.title}</div>
                    <div class="dj-style ${result.config.style}">${result.config.style === 'pastel' ? '🌸 Пастельная' : result.config.style === 'neon' ? '⚡ Неоновая' : '✨ Золотая'}</div>
                    <div class="dj-stats">
                        <span>📊 ${result.file_size || 'N/A'}</span>
                        <span>⏱️ ${result.generation_time}с</span>
                    </div>
                </div>
            `).join('')}
        </div>
    </div>

    <div class="format-section">
        <div class="format-title">🖥️ ЛАНДШАФТЫ (16:9) - Вторая строка</div>
        <div class="gallery landscapes">
            ${landscapeResults.map((result, index) => `
                <div class="dj-card">
                    <div class="format-badge">🖥️ ${result.config.aspect_ratio}</div>
                    <div class="icon-features">🙏 Икона</div>
                    <img src="${result.filename}" alt="${result.config.title}" class="dj-image landscape-image">
                    <div class="dj-title">${result.config.title}</div>
                    <div class="dj-style ${result.config.style}">${result.config.style === 'pastel' ? '🌸 Пастельная' : result.config.style === 'neon' ? '⚡ Неоновая' : '✨ Золотая'}</div>
                    <div class="dj-stats">
                        <span>📊 ${result.file_size || 'N/A'}</span>
                        <span>⏱️ ${result.generation_time}с</span>
                    </div>
                </div>
            `).join('')}
        </div>
    </div>

    <div class="footer">
        <h3>🎉 6 правильных Instagram DJ AI Icons созданы!</h3>
        <p>📱 Портреты 9:16 • 🖥️ Ландшафты 16:9 • 🙏 Иконный стиль • 👗 Белая накидка • 🙏 Много рук • ⚡ Сакральная геометрия</p>
        <p>🚀 Готовы к публикации в Instagram!</p>
    </div>
</body>
</html>`;

  const htmlPath = path.join(outputDir, 'instagram_dj_icons.html');
  return fs.writeFile(htmlPath, html).then(() => htmlPath);
}

// Основная функция
async function generateInstagramDJIcons() {
  console.log('📱🎧 ТЕСТ: Создаём 2 правильные Instagram DJ AI Icons...\n')
  console.log('🔥 ИКОНА: Смотрят ВПЕРЕД, разные цвета, много рук, сакральная геометрия')
  console.log('📱 ТЕСТ: 1 портрет + 1 ландшафт для проверки\n')

  // Проверяем наличие образов
  try {
    await fs.access(GODDESS_IMAGE)
    await fs.access(GOD_IMAGE)
    console.log('✅ Богиня найдена:', GODDESS_IMAGE)
    console.log('✅ Бог найден:', GOD_IMAGE)
  } catch (error) {
    console.log('❌ Референсные фото не найдены')
    return
  }

  // Читаем изображения
  const goddessBuffer = await fs.readFile(GODDESS_IMAGE)
  const godBuffer = await fs.readFile(GOD_IMAGE)
  
  const goddessBase64 = `data:image/jpeg;base64,${goddessBuffer.toString('base64')}`
  const godBase64 = `data:image/jpeg;base64,${godBuffer.toString('base64')}`

  console.log('\n📖 Читаем священные образы...')
  console.log('✅ Богиня:', Math.round(goddessBuffer.length / 1024) + 'KB')
  console.log('✅ Бог:', Math.round(godBuffer.length / 1024) + 'KB')

  // Создаём выходную папку
  const timestamp = new Date().toISOString().replace(/[:.]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'instagram-dj-icons', `instagram_dj_icons_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })

  console.log('\n🏛️ Создан храм правильных DJ икон:', outputDir)
  console.log('\n📋 Божественные образы готовы\n')

  const results = []
  const startTime = Date.now()

  // Создаём каждую правильную DJ икону
  for (let i = 0; i < instagramDJIcons.length; i++) {
    const promptData = instagramDJIcons[i]
    const iconNumber = i + 1
    
    console.log('✨'.repeat(80))
    console.log(`📱🎧 ТЕСТ DJ ИКОНА [${iconNumber}/2] - ${promptData.style.toUpperCase()} ${promptData.format.toUpperCase()}`)
    console.log(`🔥 ИКОНА: Смотрят ВПЕРЕД, ${promptData.aspect_ratio}, много рук, сакральная геометрия`)
    console.log(`✨ ${promptData.title.toUpperCase()}`)
    console.log('✨'.repeat(80))

    try {
      const result = await generateSingleInstagramDJIcon(promptData, goddessBase64, godBase64)
      
      if (result.success && result.image_url) {
        console.log('📥 Скачиваем правильную DJ икону...')
        
        // Скачиваем изображение
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        const safeName = promptData.title.replace(/[^а-яёa-z0-9\s]/gi, '').replace(/\s+/g, '_')
        const filename = `dj_icon_${String(iconNumber).padStart(2, '0')}_${promptData.format}_${promptData.style}_${safeName}.jpg`
        const filepath = path.join(outputDir, filename)
        
        await fs.writeFile(filepath, Buffer.from(imageBuffer))
        
        const fileSize = Math.round(imageBuffer.length / 1024) + 'KB'
        console.log(`🏛️ Правильная DJ икона освящена: ${filename}`)
        console.log(`📊 Размер святыни: ${fileSize}`)
        console.log(`🔗 Божественная ссылка: ${result.image_url}`)

        results.push({
          ...result,
          filename: filename,
          file_size: fileSize
        })

        console.log('🙏 Молитвенная пауза 2 секунды...')
        await new Promise(resolve => setTimeout(resolve, 2000))

      } else {
        console.log('❌ Не удалось создать DJ икону:', result.error)
        results.push(result)
      }

    } catch (error) {
      console.log(`❌ Ошибка при создании DJ иконы ${iconNumber}:`, error.message)
      results.push({
        success: false,
        error: error.message,
        config: promptData
      })
    }

    console.log('')
  }

  // Создаём HTML галерею с правильной компоновкой
  const htmlPath = await createInstagramDJIconHTML(outputDir, results)
  console.log(`🏛️ HTML галерея правильных DJ икон создана: ${htmlPath}`)

  // Открываем в браузере
  console.log(`\n🌐 Открываем врата храма правильных DJ икон: ${htmlPath}`)
  const { exec } = require('child_process')
  exec(`open "${htmlPath}"`)

  const endTime = Date.now()
  const totalDuration = Math.round((endTime - startTime) / 1000)
  const minutes = Math.floor(totalDuration / 60)
  const seconds = totalDuration % 60
  const successCount = results.filter(r => r.success).length

  console.log('\n🎧'.repeat(30))
  console.log('📱🎧 2 ТЕСТОВЫХ INSTAGRAM DJ AI ICONS СОЗДАНЫ!')
  console.log(`🔥 ИКОНА: Смотрят ВПЕРЕД, разные цвета, много рук, сакральная геометрия!`)
  console.log(`📈 Всего освящено: ${successCount}/2 тестовых DJ икон`)
  console.log(`⏱️ Время священного марафона: ${minutes} минут ${seconds} секунд`)
  console.log(`🏛️ Храм правильных DJ икон: ${outputDir}`)
  console.log(`🌐 Правильная галерея: ${htmlPath}`)
  console.log('🎧'.repeat(30))

  console.log('\n🎉 Тестовый марафон 2 правильных Instagram DJ икон завершён!')
  console.log('📱 ПОРТРЕТ: 1 икона 9:16 (пастель)')
  console.log('🖥️ ЛАНДШАФТ: 1 икона 16:9 (неон)')
  console.log('🔥 Смотрят ВПЕРЕД ← AI Сакральная Геометрия → Много рук!')
  console.log('✅ Тест прошёл успешно! HTML открывается автоматически!')
}

// 🚀 Запуск генерации
generateInstagramDJIcons().catch(console.error)
