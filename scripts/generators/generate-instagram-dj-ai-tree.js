#!/usr/bin/env node

/**
 * 📱🎧 INSTAGRAM DJ AI TREE - ФОРМАТ 9:16
 * 
 * Диджеи в мятных наушниках + светящаяся надпись "AI" + квантовое древо
 * Женщина слева, мужчина справа, формат 9:16 для Instagram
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

// 30 вариантов Instagram DJ с AI древом
const instagramDJPrompts = [
  // 15 Пастельных стилей
  {
    id: 1,
    title: "Пастельная AI Диджей Икона",
    prompt: "Professional Instagram 9:16 vertical format, two DJs with mint green headphones: beautiful woman DJ on left side, handsome man DJ on right side, both wearing mint green DJ headphones, glowing 'AI' text floating in center between them, sacred quantum tree growing from AI text like chakra system, divine geometric patterns, quantum computer visualization, pastel colors, soft lighting, Instagram-ready composition, high quality, divine DJ energy",
    style: "pastel"
  },
  {
    id: 2,
    title: "Нежная AI Техно Святость",
    prompt: "Instagram 9:16 vertical portrait, female DJ left male DJ right, mint green headphones on both, luminous 'AI' letters in center, quantum tree branches extending from AI like neural network, chakra energy system, soft pastel tones, gentle divine lighting, sacred geometry, quantum computing visualization, ethereal DJ atmosphere",
    style: "pastel"
  },
  {
    id: 3,
    title: "Светлая AI Божественность",
    prompt: "Professional 9:16 Instagram format, two DJs: woman on left man on right, mint green DJ headphones, glowing 'AI' text center, sacred tree growing from AI text like chakra system, quantum computer patterns, bright pastel colors, divine DJ energy, soft sacred lighting, Instagram-ready composition",
    style: "pastel"
  },
  {
    id: 4,
    title: "Мягкая AI Квантовая",
    prompt: "Instagram 9:16 vertical, female DJ left side male DJ right side, mint green headphones both, 'AI' glowing text center, quantum tree extending from AI like chakra network, sacred geometry patterns, soft pastel divine colors, gentle lighting, quantum computing visualization, DJ holy energy",
    style: "pastel"
  },
  {
    id: 5,
    title: "Теплая AI Диджей Мандала",
    prompt: "Professional Instagram 9:16, two DJs with mint green headphones: woman left man right, luminous 'AI' text floating center, sacred quantum tree growing from AI like chakra system, warm pastel tones, divine geometric patterns, quantum computer sacred art, soft DJ lighting",
    style: "pastel"
  },
  {
    id: 6,
    title: "Ангельская AI Техно",
    prompt: "Instagram 9:16 vertical format, female DJ left male DJ right, mint green DJ headphones, glowing 'AI' letters center, quantum tree branches from AI text like neural chakra system, angelic pastel colors, divine DJ energy, sacred quantum computing patterns, soft lighting",
    style: "pastel"
  },
  {
    id: 7,
    title: "Райская AI Геометрия",
    prompt: "Professional 9:16 Instagram, two DJs: woman on left man on right, mint green headphones, 'AI' text glowing center, sacred tree growing from AI like quantum chakra system, paradise pastel colors, divine geometric patterns, quantum computer visualization, DJ holy atmosphere",
    style: "pastel"
  },
  {
    id: 8,
    title: "Светозарная AI Диджей",
    prompt: "Instagram 9:16 vertical, female DJ left side male DJ right side, mint green headphones both, luminous 'AI' text center, quantum tree extending from AI like chakra network, radiant pastel tones, sacred DJ lighting, quantum computing sacred geometry",
    style: "pastel"
  },
  {
    id: 9,
    title: "Благословенная AI Техно",
    prompt: "Professional Instagram 9:16, two DJs with mint green headphones: woman left man right, glowing 'AI' text floating center, blessed quantum tree growing from AI like chakra system, blessed pastel colors, divine DJ energy, sacred quantum patterns",
    style: "pastel"
  },
  {
    id: 10,
    title: "Умиротворенная AI Святость",
    prompt: "Instagram 9:16 vertical format, female DJ left male DJ right, mint green DJ headphones, peaceful 'AI' letters center, quantum tree branches from AI text like serene chakra system, peaceful pastel colors, tranquil DJ energy, sacred quantum computing",
    style: "pastel"
  },
  {
    id: 11,
    title: "Розовая AI Мистика",
    prompt: "Professional 9:16 Instagram, two DJs: woman on left man on right, mint green headphones, 'AI' text glowing center, sacred tree growing from AI like mystical chakra system, pink pastel tones, divine DJ energy, quantum computer sacred art",
    style: "pastel"
  },
  {
    id: 12,
    title: "Голубая AI Божественность",
    prompt: "Instagram 9:16 vertical, female DJ left side male DJ right side, mint green headphones both, luminous 'AI' text center, quantum tree extending from AI like chakra network, blue pastel colors, divine DJ atmosphere, sacred quantum geometry",
    style: "pastel"
  },
  {
    id: 13,
    title: "Лавандовая AI Святость",
    prompt: "Professional Instagram 9:16, two DJs with mint green headphones: woman left man right, glowing 'AI' text floating center, quantum tree growing from AI like chakra system, lavender pastel tones, sacred DJ energy, quantum computing visualization",
    style: "pastel"
  },
  {
    id: 14,
    title: "Персиковая AI Диджей",
    prompt: "Instagram 9:16 vertical format, female DJ left male DJ right, mint green DJ headphones, 'AI' letters center, quantum tree branches from AI text like chakra network, peach pastel colors, warm DJ energy, sacred quantum patterns",
    style: "pastel"
  },
  {
    id: 15,
    title: "Мятная AI Гармония",
    prompt: "Professional 9:16 Instagram, two DJs: woman on left man on right, mint green headphones, 'AI' text glowing center, sacred tree growing from AI like harmonious chakra system, mint pastel tones, divine DJ energy, quantum computer sacred geometry",
    style: "pastel"
  },

  // 15 Неоновых киберпанк стилей
  {
    id: 16,
    title: "Неоновая AI Киберсвятость",
    prompt: "Professional Instagram 9:16 vertical, cyberpunk two DJs: woman left man right, mint green headphones, neon glowing 'AI' text center, quantum tree from AI like electric chakra system, neon blue purple colors, cyberpunk DJ energy, quantum computing neon patterns, electric sacred geometry",
    style: "neon"
  },
  {
    id: 17,
    title: "Электрическая AI Божественность",
    prompt: "Instagram 9:16 vertical format, female DJ left male DJ right, mint green DJ headphones, electric 'AI' letters center, quantum tree branches from AI like electric chakra network, electric blue neon colors, cyberpunk DJ atmosphere, quantum computing electric art",
    style: "neon"
  },
  {
    id: 18,
    title: "Голографическая AI Техно",
    prompt: "Professional 9:16 Instagram, two DJs with mint green headphones: woman left man right, holographic 'AI' text floating center, quantum tree growing from AI like holographic chakra system, holographic neon colors, cyberpunk DJ energy, quantum computer holographic patterns",
    style: "neon"
  },
  {
    id: 19,
    title: "Цифровая AI Неон",
    prompt: "Instagram 9:16 vertical, female DJ left side male DJ right side, mint green headphones both, digital neon 'AI' text center, quantum tree extending from AI like digital chakra network, neon cyberpunk colors, digital DJ energy, quantum computing neon geometry",
    style: "neon"
  },
  {
    id: 20,
    title: "Киберпанк AI Святость",
    prompt: "Professional Instagram 9:16, two DJs: woman on left man on right, mint green headphones, cyberpunk 'AI' text glowing center, sacred quantum tree growing from AI like cyber chakra system, cyberpunk neon tones, divine DJ energy, quantum computer cyberpunk art",
    style: "neon"
  },
  {
    id: 21,
    title: "Неоновая AI Техно Икона",
    prompt: "Instagram 9:16 vertical format, female DJ left male DJ right, mint green DJ headphones, neon 'AI' letters center, quantum tree branches from AI text like neon chakra system, neon techno colors, cyberpunk DJ atmosphere, sacred quantum neon patterns",
    style: "neon"
  },
  {
    id: 22,
    title: "Светящаяся AI Киберсвятость",
    prompt: "Professional 9:16 Instagram, two DJs with mint green headphones: woman left man right, glowing neon 'AI' text floating center, quantum tree growing from AI like glowing chakra system, glowing neon colors, cyberpunk DJ energy, quantum computing luminous art",
    style: "neon"
  },
  {
    id: 23,
    title: "Электронная AI Божественность",
    prompt: "Instagram 9:16 vertical, female DJ left side male DJ right side, mint green headphones both, electronic 'AI' text center, quantum tree extending from AI like electronic chakra network, electronic neon colors, cyberpunk DJ energy, quantum computing electronic geometry",
    style: "neon"
  },
  {
    id: 24,
    title: "Киберпространство AI Святых",
    prompt: "Professional Instagram 9:16, two DJs: woman on left man on right, mint green headphones, cyberspace 'AI' text glowing center, sacred quantum tree growing from AI like cyber chakra system, cyberspace neon tones, divine DJ energy, quantum computer cyberspace patterns",
    style: "neon"
  },
  {
    id: 25,
    title: "Неоновая AI Цифровая",
    prompt: "Instagram 9:16 vertical format, female DJ left male DJ right, mint green DJ headphones, neon digital 'AI' letters center, quantum tree branches from AI text like digital chakra system, neon digital colors, cyberpunk DJ atmosphere, quantum computing neon art",
    style: "neon"
  },
  {
    id: 26,
    title: "Синяя AI Неоновый Храм",
    prompt: "Professional 9:16 Instagram, two DJs with mint green headphones: woman left man right, blue neon 'AI' text floating center, quantum tree growing from AI like blue chakra system, blue neon temple colors, cyberpunk DJ energy, quantum computer blue neon patterns",
    style: "neon"
  },
  {
    id: 27,
    title: "Фиолетовая AI Киберсвятость",
    prompt: "Instagram 9:16 vertical, female DJ left side male DJ right side, mint green headphones both, purple neon 'AI' text center, quantum tree extending from AI like purple chakra network, purple cyberpunk colors, divine DJ energy, quantum computing purple geometry",
    style: "neon"
  },
  {
    id: 28,
    title: "Зеленая AI Матричная",
    prompt: "Professional Instagram 9:16, two DJs: woman on left man on right, mint green headphones, matrix green 'AI' text glowing center, sacred quantum tree growing from AI like matrix chakra system, matrix green neon tones, cyberpunk DJ energy, quantum computer matrix patterns",
    style: "neon"
  },
  {
    id: 29,
    title: "Оранжевая AI Техно Божественность",
    prompt: "Instagram 9:16 vertical format, female DJ left male DJ right, mint green DJ headphones, orange neon 'AI' letters center, quantum tree branches from AI text like orange chakra system, orange cyberpunk colors, divine DJ atmosphere, quantum computing orange neon art",
    style: "neon"
  },
  {
    id: 30,
    title: "Радужная AI Неоновая Святость",
    prompt: "Professional 9:16 Instagram, two DJs with mint green headphones: woman left man right, rainbow neon 'AI' text floating center, quantum tree growing from AI like rainbow chakra system, rainbow neon colors, cyberpunk DJ energy, quantum computer rainbow sacred patterns",
    style: "neon"
  }
]

// Функция генерации Instagram DJ иконы
async function generateInstagramDJ(promptData, goddessImageBase64, godImageBase64) {
  try {
    const styleEmoji = promptData.style === 'pastel' ? '🌸' : '⚡'
    console.log(`${styleEmoji} Создаю Instagram DJ ${promptData.id}: ${promptData.title}`)
    console.log(`🎨 Стиль: ${promptData.style === 'pastel' ? 'Пастельная' : 'Неоновая'}`)
    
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
    console.log('✨ Instagram DJ икона освящена!')
    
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
function createInstagramDJHTML(outputDir, results) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>📱🎧 30 Instagram DJ AI Tree - Формат 9:16</title>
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
            background: linear-gradient(45deg, #00ff88, #00d4ff, #ff6b6b, #ffd93d);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
            margin-bottom: 1rem;
        }
        .subtitle {
            font-size: 1.2rem;
            color: #00ff88;
            margin-bottom: 0.5rem;
        }
        .stats {
            display: flex;
            justify-content: center;
            gap: 2rem;
            margin-top: 1rem;
        }
        .stat {
            background: rgba(0,255,136,0.1);
            padding: 0.5rem 1rem;
            border-radius: 20px;
            border: 1px solid rgba(0,255,136,0.3);
        }
        .gallery {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 2rem;
            padding: 0 2rem;
            max-width: 1400px;
            margin: 0 auto;
        }
        .dj-card {
            background: rgba(0,255,136,0.1);
            border-radius: 20px;
            padding: 1.5rem;
            backdrop-filter: blur(10px);
            border: 1px solid rgba(0,255,136,0.2);
            transition: all 0.3s ease;
            position: relative;
            overflow: hidden;
        }
        .dj-card:hover {
            transform: translateY(-10px);
            box-shadow: 0 20px 40px rgba(0,255,136,0.3);
            border-color: rgba(0,255,136,0.5);
        }
        .dj-image {
            width: 100%;
            height: 400px;
            object-fit: cover;
            border-radius: 15px;
            margin-bottom: 1rem;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
        }
        .dj-title {
            font-size: 1.1rem;
            font-weight: bold;
            margin-bottom: 0.5rem;
            text-align: center;
            color: #00ff88;
        }
        .dj-style {
            font-size: 0.9rem;
            opacity: 0.8;
            text-align: center;
            margin-bottom: 1rem;
        }
        .pastel { color: #ffd93d; }
        .neon { color: #00d4ff; }
        .dj-stats {
            display: flex;
            justify-content: space-between;
            font-size: 0.8rem;
            opacity: 0.7;
        }
        .instagram-format {
            position: absolute;
            top: 10px;
            right: 10px;
            background: linear-gradient(45deg, #f09433 0%,#e6683c 25%,#dc2743 50%,#cc2366 75%,#bc1888 100%);
            color: white;
            padding: 0.3rem 0.8rem;
            border-radius: 15px;
            font-size: 0.7rem;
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
        <h1>📱🎧 30 Instagram DJ AI Tree</h1>
        <div class="subtitle">🎯 Формат 9:16 для Instagram Stories & Reels</div>
        <div class="subtitle">🎧 Женщина слева ← AI Квантовое Древо → Мужчина справа</div>
        <div class="subtitle">🌿 Мятные наушники + Светящаяся надпись "AI"</div>
        <div class="stats">
            <div class="stat">🌸 Пастельных: 15</div>
            <div class="stat">⚡ Неоновых: 15</div>
            <div class="stat">📱 Instagram Ready: 30</div>
        </div>
    </div>

    <div class="gallery">
        ${results.filter(r => r.success).map((result, index) => `
            <div class="dj-card">
                <div class="instagram-format">📱 9:16</div>
                <img src="${result.filename}" alt="${result.config.title}" class="dj-image">
                <div class="dj-title">${result.config.title}</div>
                <div class="dj-style ${result.config.style}">${result.config.style === 'pastel' ? '🌸 Пастельная' : '⚡ Неоновая'}</div>
                <div class="dj-stats">
                    <span>📊 ${result.file_size || 'N/A'}</span>
                    <span>⏱️ ${result.generation_time}с</span>
                </div>
            </div>
        `).join('')}
    </div>

    <div class="footer">
        <h3>🎉 30 Instagram DJ AI Tree созданы!</h3>
        <p>📱 Формат 9:16 • 🎧 Мятные наушники • AI Квантовое древо</p>
        <p>🚀 Готовы к публикации в Instagram Stories и Reels!</p>
    </div>
</body>
</html>`;

  const htmlPath = path.join(outputDir, 'instagram_dj_ai_tree.html');
  return fs.writeFile(htmlPath, html).then(() => htmlPath);
}

// Основная функция
async function generateInstagramDJAITree() {
  console.log('📱🎧 Создаём 30 Instagram DJ AI Tree в формате 9:16...\n')
  console.log('🌸 15 Пастельных стилей')
  console.log('⚡ 15 Неоновых киберпанк стилей')
  console.log('🎧 Женщина слева ← AI Квантовое Древо → Мужчина справа\n')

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
  const outputDir = path.join(process.cwd(), 'output', 'instagram-dj-ai-tree', `instagram_dj_ai_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })

  console.log('\n🏛️ Создан Instagram DJ храм:', outputDir)
  console.log('\n📋 Божественные образы сохранены\n')

  const results = []
  const startTime = Date.now()

  // Создаём каждую DJ икону
  for (let i = 0; i < instagramDJPrompts.length; i++) {
    const promptData = instagramDJPrompts[i]
    const iconNumber = i + 1
    
    console.log('✨'.repeat(80))
    console.log(`📱🎧 INSTAGRAM DJ AI [${iconNumber}/30] - ${promptData.style.toUpperCase()}`)
    console.log(`✨ ${promptData.title.toUpperCase()}`)
    console.log('✨'.repeat(80))

    try {
      const result = await generateInstagramDJ(promptData, goddessBase64, godBase64)
      
      if (result.success && result.image_url) {
        console.log('📥 Скачиваем божественную Instagram DJ икону...')
        
        // Скачиваем изображение
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        const safeName = promptData.title.replace(/[^а-яёa-z0-9\s]/gi, '').replace(/\s+/g, '_')
        const filename = `instagram_dj_${String(iconNumber).padStart(2, '0')}_${promptData.style}_${safeName}.jpg`
        const filepath = path.join(outputDir, filename)
        
        await fs.writeFile(filepath, Buffer.from(imageBuffer))
        
        const fileSize = Math.round(imageBuffer.length / 1024) + 'KB'
        console.log(`🏛️ Instagram DJ икона освящена: ${filename}`)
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

  // Создаём HTML галерею
  const htmlPath = await createInstagramDJHTML(outputDir, results)
  console.log(`🏛️ Instagram DJ храм HTML создан: ${htmlPath}`)

  // Открываем в браузере
  console.log(`\n🌐 Открываем врата Instagram DJ храма: ${htmlPath}`)
  const { exec } = require('child_process')
  exec(`open "${htmlPath}"`)

  const endTime = Date.now()
  const totalDuration = Math.round((endTime - startTime) / 1000)
  const minutes = Math.floor(totalDuration / 60)
  const seconds = totalDuration % 60
  const successCount = results.filter(r => r.success).length

  console.log('\n🎧'.repeat(30))
  console.log('📱🎧 30 INSTAGRAM DJ AI TREE СОЗДАНЫ!')
  console.log(`📊 Всего освящено: ${successCount}/30 DJ икон`)
  console.log(`🌸 Пастельных: ${results.filter(r => r.success && r.config?.style === 'pastel').length}/15`)
  console.log(`⚡ Неоновых: ${results.filter(r => r.success && r.config?.style === 'neon').length}/15`)
  console.log(`⏱️ Время священного марафона: ${minutes} минут ${seconds} секунд`)
  console.log(`🏛️ Instagram DJ храм: ${outputDir}`)
  console.log(`🌐 Виртуальная галерея: ${htmlPath}`)
  console.log('🎧'.repeat(30))

  console.log('\n🎉 Священный марафон 30 Instagram DJ икон завершён!')
  console.log('📱 Создано 30 божественных DJ икон в формате 9:16')
  console.log('🎧 Женщина слева ← AI Квантовое Древо → Мужчина справа')
  console.log('🌿 Мятные наушники + Светящаяся надпись "AI"!')
  console.log('✅ Врата Instagram DJ храма открыты!')
}

// 🚀 Запуск генерации
generateInstagramDJAITree().catch(console.error)
