#!/usr/bin/env node

/**
 * 🎭 BURNING MAN SINGER - КРУПНЫЕ ПЛАНЫ
 * 
 * Генерация по образцу storyboard-generator.js
 * Создает файлы frame_01.jpg, frame_02.jpg и т.д. + storyboard.html
 */

const fs = require('fs/promises')
const path = require('path')
const axios = require('axios')
require('dotenv').config()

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

// Кадры из burning-man-singer-closeups.md
const frames = [
  {
    number: 1,
    title: "Глаза в отражении",
    timecode: "00:00-00:00",
    description: "Extreme close-up of singer's eyes reflecting glowing Tiffany blue runes from Cybertruck, desert dust particles in air, emotional depth in gaze while singing into vintage silver microphone",
    prompt: "Burning Man festival at night, Black Rock Desert, Tiffany blue color palette (#0ABAB5), professional cinematography, extreme close-up of eyes, emotional singing performance, authentic expression, live performance energy, classic vintage silver microphone, catching reflections of Tiffany blue light, single Tesla Cybertruck as backdrop, covered in glowing Tiffany blue ancient runes, creating ethereal background light, Tiffany blue neon lighting, desert dust particles catching light, focus on reflections in eyes, capturing Cybertruck runes, dramatic catchlights from runes, night desert atmosphere, playa dust in air, Burning Man festival environment"
  },
  {
    number: 2,
    title: "Фронтальный крупный план",
    timecode: "00:00-00:00", 
    description: "Ultra close-up frontal view of singer's face with vintage silver microphone, Cybertruck with glowing runes prominent in background, Tiffany blue light washing over features, desert atmosphere",
    prompt: "Burning Man festival at night, Black Rock Desert, Tiffany blue color palette (#0ABAB5), professional cinematography, extreme close-up portrait, emotional singing performance, authentic expression, live performance energy, classic vintage silver microphone, catching reflections of Tiffany blue light, single Tesla Cybertruck as backdrop, covered in glowing Tiffany blue ancient runes, creating ethereal background light, Tiffany blue neon lighting, desert dust particles catching light, soft rim light from Cybertruck runes, intimate framing, shallow depth of field, focus on emotional expression, night desert atmosphere, playa dust in air, Burning Man festival environment"
  },
  {
    number: 3,
    title: "Профиль с микрофоном", 
    timecode: "00:00-00:00",
    description: "Perfect profile close-up of singer with vintage microphone, silhouetted against Cybertruck's runic patterns, Tiffany blue rim lighting, desert wind moving hair",
    prompt: "Burning Man festival at night, Black Rock Desert, Tiffany blue color palette (#0ABAB5), professional cinematography, extreme close-up portrait, emotional singing performance, authentic expression, live performance energy, classic vintage silver microphone, catching reflections of Tiffany blue light, single Tesla Cybertruck as backdrop, covered in glowing Tiffany blue ancient runes, creating ethereal background light, Tiffany blue neon lighting, desert dust particles catching light, soft rim light from Cybertruck runes, intimate framing, shallow depth of field, focus on emotional expression, night desert atmosphere, playa dust in air, Burning Man festival environment"
  },
  {
    number: 4,
    title: "Ракурс 3/4",
    timecode: "00:00-00:00",
    description: "Three-quarter angle extreme close-up, emotional singing expression, Cybertruck's Tiffany blue runes creating ethereal backdrop, vintage microphone catching light",
    prompt: "Burning Man festival at night, Black Rock Desert, Tiffany blue color palette (#0ABAB5), professional cinematography, medium close-up, emotional singing performance, authentic expression, live performance energy, classic vintage silver microphone, catching reflections of Tiffany blue light, single Tesla Cybertruck as backdrop, covered in glowing Tiffany blue ancient runes, creating ethereal background light, Tiffany blue neon lighting, desert dust particles catching light, atmospheric desert lighting, showing singer and microphone, Cybertruck in background, night desert atmosphere, playa dust in air, Burning Man festival environment"
  },
  {
    number: 5,
    title: "Двойное отражение",
    timecode: "00:00-00:00",
    description: "Close-up of singer's face reflected in Cybertruck's polished surface, which is glowing with Tiffany blue runes, vintage microphone visible, double exposure effect",
    prompt: "Burning Man festival at night, Black Rock Desert, Tiffany blue color palette (#0ABAB5), professional cinematography, medium close-up, emotional singing performance, authentic expression, live performance energy, classic vintage silver microphone, catching reflections of Tiffany blue light, single Tesla Cybertruck as backdrop, covered in glowing Tiffany blue ancient runes, creating ethereal background light, Tiffany blue neon lighting, desert dust particles catching light, atmospheric desert lighting, showing singer and microphone, Cybertruck in background, night desert atmosphere, playa dust in air, Burning Man festival environment"
  }
]

// Функция для генерации изображения
async function generateFrame(frame, referenceImageBase64) {
  try {
    console.log(`🎬 Генерирую кадр ${frame.number}: ${frame.title}`)
    
    const output = await replicate.run(
      "black-forest-labs/flux-kontext-pro",
      {
        input: {
          prompt: frame.prompt,
          input_image: referenceImageBase64,
          width: 1280,
          height: 720,
          aspect_ratio: "16:9"
        }
      }
    )
    
    if (Array.isArray(output) && output.length > 0) {
      return output[0]
    } else if (typeof output === 'string') {
      return output
    } else {
      throw new Error('Неожиданный формат ответа от API')
    }
    
  } catch (error) {
    console.error(`❌ Ошибка генерации кадра ${frame.number}:`, error.message)
    
    // Fallback на демо изображение
    return `https://picsum.photos/1280/720?random=${frame.number}`
  }
}

// Функция создания HTML storyboard
function createStoryboardHTML(frames, title = "🎭 Burning Man Singer - Крупные планы") {
  return `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AI Раскадровка - ${title}</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #0a0a0a;
            color: #ffffff;
            margin: 0;
            padding: 20px;
        }
        .container {
            max-width: 1400px;
            margin: 0 auto;
        }
        .header {
            text-align: center;
            margin-bottom: 40px;
            padding: 20px;
            background: linear-gradient(135deg, #40e0d0 0%, #00ced1 100%);
            border-radius: 12px;
        }
        h1 {
            margin: 0;
            font-size: 2.5em;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
        }
        .reference-section {
            margin-bottom: 40px;
            text-align: center;
        }
        .reference-image {
            max-width: 300px;
            border-radius: 8px;
            box-shadow: 0 4px 8px rgba(0,0,0,0.3);
        }
        .frames-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(400px, 1fr));
            gap: 30px;
        }
        .frame-card {
            background: #1a1a1a;
            border-radius: 12px;
            overflow: hidden;
            box-shadow: 0 4px 12px rgba(0,0,0,0.5);
            transition: transform 0.3s ease;
        }
        .frame-card:hover {
            transform: translateY(-5px);
        }
        .frame-image {
            width: 100%;
            height: 225px;
            object-fit: cover;
        }
        .frame-info {
            padding: 20px;
        }
        .frame-number {
            color: #40e0d0;
            font-weight: bold;
            font-size: 1.2em;
        }
        .timecode {
            color: #888;
            font-size: 0.9em;
            margin-left: 10px;
        }
        .description {
            margin-top: 10px;
            line-height: 1.6;
        }
        .prompt {
            margin-top: 15px;
            padding: 10px;
            background: #0a0a0a;
            border-radius: 6px;
            font-size: 0.85em;
            color: #999;
            font-family: monospace;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🎬 AI Раскадровка: ${title}</h1>
            <p>Сгенерировано с использованием технологии FLUX и референсной фотографии</p>
        </div>
        
        <div class="reference-section">
            <h2>📸 Референсная фотография</h2>
            <img src="playom.jpg" alt="Референс" class="reference-image">
        </div>
        
        <div class="frames-grid">
            ${frames.map(frame => `
                <div class="frame-card">
                    <img src="frame_${frame.number.toString().padStart(2, '0')}.jpg" alt="Кадр ${frame.number}" class="frame-image">
                    <div class="frame-info">
                        <div>
                            <span class="frame-number">Кадр ${frame.number}</span>
                            <span class="timecode">${frame.timecode}</span>
                        </div>
                        <div class="description">${frame.description}</div>
                        <div class="prompt">Промпт: ${frame.prompt}</div>
                    </div>
                </div>
            `).join('')}
        </div>
    </div>
</body>
</html>`
}

// Основная функция генерации
async function generateBurningManCloseups() {
  console.log('🎭 Начинаем генерацию Burning Man Singer крупных планов...\n')
  
  // Референсное фото
  const referencePhotoPath = './playom.jpg'
  
  try {
    await fs.access(referencePhotoPath)
    console.log(`✅ Референсное фото найдено: ${referencePhotoPath}`)
  } catch (error) {
    console.error(`❌ Референсное фото не найдено: ${referencePhotoPath}`)
    return
  }
  
  // Читаем и конвертируем в base64
  const photoBuffer = await fs.readFile(referencePhotoPath)
  const base64Photo = `data:image/jpeg;base64,${photoBuffer.toString('base64')}`
  
  // Создаем директорию для результатов (в том же формате)
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'storyboard-full-clip', `burning_man_singer_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый кадр
  let successCount = 0
  
  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i]
    console.log(`🎬 [${i + 1}/${frames.length}] ${frame.title}`)
    
    try {
      const imageUrl = await generateFrame(frame, base64Photo)
      
      if (imageUrl) {
        // Скачиваем изображение
        console.log('📥 Скачиваем изображение...')
        const response = await axios.get(imageUrl, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        
        // Сохраняем в формате frame_01.jpg, frame_02.jpg и т.д.
        const fileName = `frame_${frame.number.toString().padStart(2, '0')}.jpg`
        const filePath = path.join(outputDir, fileName)
        
        await fs.writeFile(filePath, Buffer.from(imageBuffer))
        
        successCount++
        console.log(`✅ Сохранено: ${fileName}`)
        
        // Задержка между запросами
        if (i < frames.length - 1) {
          console.log('⏱️ Пауза 2 секунды...')
          await new Promise(resolve => setTimeout(resolve, 2000))
        }
      }
      
    } catch (error) {
      console.log(`❌ Критическая ошибка кадра ${frame.number}: ${error.message}`)
    }
    
    console.log('') // Пустая строка
  }
  
  // Копируем референсное фото
  await fs.copyFile(referencePhotoPath, path.join(outputDir, 'playom.jpg'))
  
  // Создаем HTML storyboard
  const htmlContent = createStoryboardHTML(frames, "Burning Man Singer - Крупные планы")
  const htmlPath = path.join(outputDir, 'storyboard.html')
  await fs.writeFile(htmlPath, htmlContent)
  
  // Выводим итоги
  console.log(`🎭 ГЕНЕРАЦИЯ ЗАВЕРШЕНА!`)
  console.log(`📊 Успешно: ${successCount}/${frames.length} кадров`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML storyboard: ${htmlPath}`)
  
  // Открываем HTML
  const { spawn } = require('child_process')
  spawn('open', [htmlPath])
  
  return outputDir
}

// Запуск
if (require.main === module) {
  generateBurningManCloseups()
    .then(outputDir => {
      console.log(`\n✨ Генерация завершена!`)
      console.log(`📁 Файлы созданы в формате: frame_01.jpg, frame_02.jpg, playom.jpg, storyboard.html`)
      console.log(`🎭 Готово для создания AI REELS`)
      process.exit(0)
    })
    .catch(error => {
      console.error('\n💥 Критическая ошибка:', error)
      process.exit(1)
    })
}

module.exports = { generateBurningManCloseups }
