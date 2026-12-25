#!/usr/bin/env node

/**
 * 📱🎧 INSTAGRAM DJ AI TREE - ПРАВИЛЬНЫЙ ФОРМАТ
 * 
 * Женщина в БЕЛОЙ НАКИДКЕ НА ГОЛОВЕ + мятные наушники
 * Мужчина в наушниках справа
 * Светящаяся надпись "AI" + квантовое древо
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

// 3 правильные Instagram DJ иконы с белой накидкой
const instagramDJCorrect = [
  {
    id: 1,
    title: "Пастельная AI Икона с Белой Накидкой",
    prompt: "Professional Instagram 9:16 vertical format, sacred icon composition: LEFT SIDE - beautiful woman DJ with WHITE HEAD COVERING (white veil, white headscarf), WHITE ROBES like religious icon, mint green DJ headphones over white covering, divine feminine icon style. RIGHT SIDE - handsome man DJ with mint green headphones, ceremonial attire. CENTER - glowing 'AI' text floating between them, sacred quantum tree growing from AI text like chakra system, divine geometric patterns, quantum computer visualization. Soft pastel colors, gentle lighting, Instagram-ready composition, Orthodox icon style with white head covering, high quality divine DJ energy",
    style: "pastel"
  },
  {
    id: 2,
    title: "Неоновая AI Икона с Белой Накидкой",
    prompt: "Professional Instagram 9:16 vertical format, cyberpunk icon composition: LEFT SIDE - beautiful woman DJ with WHITE HEAD COVERING (white veil, white headscarf), WHITE ROBES like religious icon, mint green DJ headphones over white covering, divine feminine icon style. RIGHT SIDE - handsome man DJ with mint green headphones, cyberpunk attire. CENTER - neon glowing 'AI' text floating between them, quantum tree growing from AI like electric chakra system, sacred geometric patterns, quantum computer neon visualization. Electric blue purple neon colors, cyberpunk DJ energy, Instagram-ready composition, Orthodox icon style with white head covering, high quality",
    style: "neon"
  },
  {
    id: 3,
    title: "Золотая AI Икона с Белой Накидкой",
    prompt: "Professional Instagram 9:16 vertical format, golden icon composition: LEFT SIDE - beautiful woman DJ with WHITE HEAD COVERING (white veil, white headscarf), WHITE ROBES like religious icon, mint green DJ headphones over white covering, divine feminine icon style. RIGHT SIDE - handsome man DJ with mint green headphones, golden ceremonial attire. CENTER - golden glowing 'AI' text floating between them, sacred quantum tree growing from AI like divine chakra system, sacred geometric patterns, quantum computer golden visualization. Warm golden colors, divine lighting, Instagram-ready composition, Orthodox icon style with white head covering, high quality divine DJ energy",
    style: "golden"
  }
]

// Функция генерации Instagram DJ иконы
async function generateSingleInstagramDJCorrect(promptData, goddessImageBase64, godImageBase64) {
  try {
    const styleEmoji = promptData.style === 'pastel' ? '🌸' : promptData.style === 'neon' ? '⚡' : '✨'
    console.log(`${styleEmoji} Создаю правильную Instagram DJ ${promptData.id}: ${promptData.title}`)
    console.log(`🎨 Стиль: ${promptData.style}`)
    console.log(`👗 ВАЖНО: Женщина в БЕЛОЙ НАКИДКЕ на голове`)
    
    const startTime = Date.now()
    
    // Используем Multi-Image Kontext Max для сохранения лиц
    const output = await replicate.run("flux-kontext-apps/multi-image-kontext-max", {
      input: {
        prompt: promptData.prompt,
        input_image_1: goddessImageBase64,
        input_image_2: godImageBase64,
        width: 576,
        height: 1024,
        aspect_ratio: "9:16",
        num_inference_steps: 30,
        guidance_scale: 6.5,
        num_outputs: 1
      }
    })
    
    const endTime = Date.now()
    const generationTime = Math.round((endTime - startTime) / 1000)
    
    console.log(`⏱️ Время создания: ${generationTime}с`)
    console.log('✨ Instagram DJ икона с белой накидкой освящена!')
    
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
    console.error(`❌ Ошибка генерации Instagram DJ ${promptData.id}:`, error.message)
    return {
      success: false,
      error: error.message,
      config: promptData
    }
  }
}

// Функция создания HTML галереи
function createInstagramDJCorrectHTML(outputDir, results) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>📱🎧 3 Правильные Instagram DJ AI Tree - Белая Накидка</title>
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
        .subtitle {
            font-size: 1.2rem;
            color: #fff;
            margin-bottom: 0.5rem;
        }
        .important {
            font-size: 1.4rem;
            color: #fff;
            margin-bottom: 0.5rem;
            font-weight: bold;
            background: rgba(255,255,255,0.1);
            padding: 1rem;
            border-radius: 10px;
            border: 2px solid #fff;
        }
        .gallery {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
            gap: 3rem;
            padding: 0 2rem;
            max-width: 1400px;
            margin: 0 auto;
        }
        .dj-card {
            background: rgba(255,255,255,0.1);
            border-radius: 20px;
            padding: 2rem;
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
            height: 500px;
            object-fit: cover;
            border-radius: 15px;
            margin-bottom: 1.5rem;
            box-shadow: 0 10px 30px rgba(0,0,0,0.5);
            border: 3px solid rgba(255,255,255,0.2);
        }
        .dj-title {
            font-size: 1.3rem;
            font-weight: bold;
            margin-bottom: 1rem;
            text-align: center;
            color: #fff;
        }
        .dj-style {
            font-size: 1rem;
            text-align: center;
            margin-bottom: 1rem;
            padding: 0.5rem;
            border-radius: 10px;
        }
        .pastel { background: rgba(255,182,193,0.3); color: #ffd93d; }
        .neon { background: rgba(0,212,255,0.3); color: #00d4ff; }
        .golden { background: rgba(255,215,0,0.3); color: #ffd700; }
        .dj-stats {
            display: flex;
            justify-content: space-between;
            font-size: 1rem;
            margin-top: 1rem;
            padding: 0.5rem;
            background: rgba(0,0,0,0.2);
            border-radius: 10px;
        }
        .instagram-format {
            position: absolute;
            top: 15px;
            right: 15px;
            background: linear-gradient(45deg, #f09433 0%,#e6683c 25%,#dc2743 50%,#cc2366 75%,#bc1888 100%);
            color: white;
            padding: 0.5rem 1rem;
            border-radius: 15px;
            font-size: 0.8rem;
            font-weight: bold;
        }
        .white-veil {
            position: absolute;
            top: 60px;
            left: 15px;
            background: rgba(255,255,255,0.9);
            color: #333;
            padding: 0.5rem 1rem;
            border-radius: 15px;
            font-size: 0.8rem;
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
        <h1>📱🎧 3 Правильные Instagram DJ AI Tree</h1>
        <div class="important">👗 ЖЕНЩИНА В БЕЛОЙ НАКИДКЕ НА ГОЛОВЕ</div>
        <div class="subtitle">🎯 Формат 9:16 для Instagram Stories & Reels</div>
        <div class="subtitle">🎧 Женщина слева (в белой накидке) ← AI Квантовое Древо → Мужчина справа</div>
        <div class="subtitle">🌿 Мятные наушники + Светящаяся надпись "AI"</div>
    </div>

    <div class="gallery">
        ${results.filter(r => r.success).map((result, index) => `
            <div class="dj-card">
                <div class="instagram-format">📱 9:16</div>
                <div class="white-veil">👗 Белая накидка</div>
                <img src="${result.filename}" alt="${result.config.title}" class="dj-image">
                <div class="dj-title">${result.config.title}</div>
                <div class="dj-style ${result.config.style}">${result.config.style === 'pastel' ? '🌸 Пастельная' : result.config.style === 'neon' ? '⚡ Неоновая' : '✨ Золотая'}</div>
                <div class="dj-stats">
                    <span>📊 ${result.file_size || 'N/A'}</span>
                    <span>⏱️ ${result.generation_time}с</span>
                </div>
            </div>
        `).join('')}
    </div>

    <div class="footer">
        <h3>🎉 3 правильные Instagram DJ AI Tree созданы!</h3>
        <p>📱 Формат 9:16 • 👗 Белая накидка • 🎧 Мятные наушники • AI Квантовое древо</p>
        <p>🚀 Готовы к публикации в Instagram Stories и Reels!</p>
    </div>
</body>
</html>`;

  const htmlPath = path.join(outputDir, 'instagram_dj_correct.html');
  return fs.writeFile(htmlPath, html).then(() => htmlPath);
}

// Основная функция
async function generateInstagramDJCorrect() {
  console.log('📱🎧 Создаём 3 ПРАВИЛЬНЫЕ Instagram DJ AI Tree в формате 9:16...\n')
  console.log('👗 ГЛАВНОЕ: Женщина в БЕЛОЙ НАКИДКЕ на голове!')
  console.log('🎧 Женщина слева (в белой накидке) ← AI Квантовое Древо → Мужчина справа\n')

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
  const outputDir = path.join(process.cwd(), 'output', 'instagram-dj-correct', `instagram_dj_correct_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })

  console.log('\n🏛️ Создан правильный Instagram DJ храм:', outputDir)
  console.log('\n📋 Божественные образы сохранены\n')

  const results = []
  const startTime = Date.now()

  // Создаём каждую правильную DJ икону
  for (let i = 0; i < instagramDJCorrect.length; i++) {
    const promptData = instagramDJCorrect[i]
    const iconNumber = i + 1
    
    console.log('✨'.repeat(80))
    console.log(`📱🎧 ПРАВИЛЬНАЯ INSTAGRAM DJ AI [${iconNumber}/3] - ${promptData.style.toUpperCase()}`)
    console.log(`👗 БЕЛАЯ НАКИДКА НА ГОЛОВЕ`)
    console.log(`✨ ${promptData.title.toUpperCase()}`)
    console.log('✨'.repeat(80))

    try {
      const result = await generateSingleInstagramDJCorrect(promptData, goddessBase64, godBase64)
      
      if (result.success && result.image_url) {
        console.log('📥 Скачиваем правильную Instagram DJ икону с белой накидкой...')
        
        // Скачиваем изображение
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        const safeName = promptData.title.replace(/[^а-яёa-z0-9\s]/gi, '').replace(/\s+/g, '_')
        const filename = `instagram_dj_correct_${String(iconNumber).padStart(2, '0')}_${promptData.style}_${safeName}.jpg`
        const filepath = path.join(outputDir, filename)
        
        await fs.writeFile(filepath, Buffer.from(imageBuffer))
        
        const fileSize = Math.round(imageBuffer.length / 1024) + 'KB'
        console.log(`🏛️ Правильная Instagram DJ икона освящена: ${filename}`)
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
        console.log('❌ Не удалось создать правильную DJ икону:', result.error)
        results.push(result)
      }

    } catch (error) {
      console.log(`❌ Ошибка при создании правильной DJ иконы ${iconNumber}:`, error.message)
      results.push({
        success: false,
        error: error.message,
        config: promptData
      })
    }

    console.log('')
  }

  // Создаём HTML галерею
  const htmlPath = await createInstagramDJCorrectHTML(outputDir, results)
  console.log(`🏛️ Правильный Instagram DJ храм HTML создан: ${htmlPath}`)

  // Открываем в браузере
  console.log(`\n🌐 Открываем врата правильного Instagram DJ храма: ${htmlPath}`)
  const { exec } = require('child_process')
  exec(`open "${htmlPath}"`)

  const endTime = Date.now()
  const totalDuration = Math.round((endTime - startTime) / 1000)
  const minutes = Math.floor(totalDuration / 60)
  const seconds = totalDuration % 60
  const successCount = results.filter(r => r.success).length

  console.log('\n🎧'.repeat(30))
  console.log('📱🎧 3 ПРАВИЛЬНЫЕ INSTAGRAM DJ AI TREE СОЗДАНЫ!')
  console.log(`👗 ЖЕНЩИНА В БЕЛОЙ НАКИДКЕ НА ГОЛОВЕ!`)
  console.log(`📊 Всего освящено: ${successCount}/3 правильных DJ икон`)
  console.log(`⏱️ Время священного марафона: ${minutes} минут ${seconds} секунд`)
  console.log(`🏛️ Правильный Instagram DJ храм: ${outputDir}`)
  console.log(`🌐 Виртуальная галерея: ${htmlPath}`)
  console.log('🎧'.repeat(30))

  console.log('\n🎉 Священный марафон 3 правильных Instagram DJ икон завершён!')
  console.log('📱 Создано 3 божественных DJ иконы в формате 9:16')
  console.log('👗 Женщина в БЕЛОЙ НАКИДКЕ слева ← AI Квантовое Древо → Мужчина справа')
  console.log('🌿 Мятные наушники + Светящаяся надпись "AI"!')
  console.log('✅ Врата правильного Instagram DJ храма открыты!')
}

// 🚀 Запуск генерации
generateInstagramDJCorrect().catch(console.error)
