#!/usr/bin/env node

/**
 * 🎤 ГЕНЕРАЦИЯ КРУПНЫХ ПЛАНОВ: ПЕВИЦА В БЕЛОЙ ПАРАНДЖЕ НА КВАНТОВОМ ОБЪЕКТЕ
 * 
 * Женщина в белой парандже поет на секретном объекте с квантовыми рунами,
 * матричными эффектами и мятной цветовой схемой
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

// Промпты для крупных планов певицы с квантовыми эффектами
const singerQuantumPrompts = [
  {
    id: 1,
    title: "Открытие рта для пения",
    prompt: "extreme close-up of beautiful woman in white niqab singing, mouth slightly open mid-song, quantum computer runes floating in mint green air around her, Matrix-style digital effects, tiffany blue and white walls, holographic quantum symbols, mystical singing performance, cyberpunk atmosphere, professional cinematography"
  },
  {
    id: 2,
    title: "Глаза во время пения",
    prompt: "extreme close-up of expressive eyes through white niqab while singing, quantum runes reflecting in pupils, Matrix digital rain effects in mint green, tiffany blue ambient lighting, floating holographic symbols of quantum gods pantheon, emotional singing performance, cyberpunk secret facility"
  },
  {
    id: 3,
    title: "Профиль левый с рунами",
    prompt: "extreme close-up left profile of woman in white niqab singing, quantum computer runes floating around her head, mint green Matrix effects, tiffany blue walls in background, holographic quantum symbols spinning in air, mystical singing atmosphere, cyberpunk lighting"
  },
  {
    id: 4,
    title: "У терминала идентификации",
    prompt: "woman in black niqab standing at biometric scanner, tiffany blue holographic interface, white high-tech walls, mint green security lights, futuristic identification terminal, cyberpunk facility, dramatic lighting"
  },
  {
    id: 5,
    title: "Момент снятия парандже",
    prompt: "woman lifting black niqab at security checkpoint, hands reaching to face covering, tiffany blue scanner light, white walls with mint accents, moment of revelation, cyberpunk atmosphere, cinematic tension"
  },
  {
    id: 6,
    title: "Лицо открывается",
    prompt: "beautiful woman removing black niqab revealing her face, tiffany blue scanner beam, white futuristic walls, mint green accent lighting, moment of identity reveal, cyberpunk security checkpoint, dramatic cinematography"
  },
  {
    id: 7,
    title: "Биометрическое сканирование",
    prompt: "close-up of woman's face being scanned by tiffany blue laser, removed niqab in hand, white high-tech environment, mint green holographic data, facial recognition system, cyberpunk technology, professional lighting"
  },
  {
    id: 8,
    title: "Подтверждение личности",
    prompt: "woman's face illuminated by tiffany blue confirmation light, niqab lowered, white sterile walls, mint green 'ACCESS GRANTED' hologram, successful identification, cyberpunk security system, relief expression"
  },
  {
    id: 9,
    title: "Проход разрешен",
    prompt: "woman walking through opened security gate, niqab back on, tiffany blue access lights, white corridor beyond, mint green clearance indicators, futuristic facility, cyberpunk architecture, smooth passage"
  },
  {
    id: 10,
    title: "Внутри объекта",
    prompt: "woman in black niqab in high-tech laboratory, tiffany blue equipment displays, pristine white surfaces, mint green accent lighting, secret research facility, cyberpunk interior, advanced technology"
  },
  {
    id: 11,
    title: "Секретная лаборатория",
    prompt: "woman in niqab observing holographic data displays, tiffany blue projections, white lab environment, mint green interface elements, futuristic research station, cyberpunk laboratory, mysterious mission"
  },
  {
    id: 12,
    title: "Финальный кадр",
    prompt: "wide shot of woman in black niqab in vast white facility, tiffany blue architectural elements, mint green accent lighting throughout, secret underground complex, cyberpunk headquarters, cinematic establishing shot"
  }
]

// Функция для генерации изображения через Replicate API
async function generateQuantumSingerFrame(prompt, referenceImageBase64, frameId) {
  try {
    console.log(`🎤 Генерирую квантовый кадр ${frameId}: ${prompt.substring(0, 60)}...`)
    
    const output = await replicate.run(
      "black-forest-labs/flux-kontext-pro",
      {
        input: {
          prompt: prompt,
          input_image: referenceImageBase64,
          width: 1280,
          height: 720,
          aspect_ratio: "16:9"
        }
      }
    )
    
    // Обрабатываем результат
    if (Array.isArray(output) && output.length > 0) {
      return {
        success: true,
        image_url: output[0]
      }
    } else if (typeof output === 'string') {
      return {
        success: true,
        image_url: output
      }
    } else {
      throw new Error('Неожиданный формат ответа от API')
    }
    
  } catch (error) {
    console.error(`❌ Ошибка генерации кадра ${frameId}:`, error.message)
    return {
      success: false,
      error: error.message
    }
  }
}

// Основная функция генерации всех кадров
async function generateQuantumSingerFrames() {
  console.log('🎤 Начинаем генерацию крупных планов певицы с квантовыми рунами...\n')
  
  // Используем последнее референсное фото
  const referencePhotoPath = 'storyboard-full-clip/storyboard_2025_07_06T11_26_42_514Z/playom.jpg'
  
  // Проверяем существование фото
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
  
  // Создаем директорию для результатов
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'quantum-singer-closeups', `frames_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый кадр
  const results = []
  let successCount = 0
  
  for (let i = 0; i < singerQuantumPrompts.length; i++) {
    const promptData = singerQuantumPrompts[i]
    console.log(`🎤 [${i + 1}/${singerQuantumPrompts.length}] ${promptData.title}`)
    
    try {
      const result = await generateQuantumSingerFrame(
        promptData.prompt, 
        base64Photo, 
        promptData.id
      )
      
      if (result.success && result.image_url) {
        // Скачиваем изображение
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        
        const fileName = `frame_${promptData.id.toString().padStart(2, '0')}_${promptData.title.replace(/\s+/g, '_').toLowerCase()}.jpg`
        const filePath = path.join(outputDir, fileName)
        
        // Сохраняем изображение
        await fs.writeFile(filePath, Buffer.from(imageBuffer))
        
        results.push({
          id: promptData.id,
          title: promptData.title,
          prompt: promptData.prompt,
          image_url: result.image_url,
          local_path: filePath,
          success: true
        })
        
        successCount++
        console.log(`✅ Кадр ${promptData.id} сохранен: ${fileName}`)
        
        // Задержка между запросами
        await new Promise(resolve => setTimeout(resolve, 2000))
        
      } else {
        console.log(`❌ Ошибка генерации кадра ${promptData.id}: ${result.error}`)
        results.push({
          id: promptData.id,
          title: promptData.title,
          error: result.error,
          success: false
        })
      }
    } catch (error) {
      console.log(`❌ Критическая ошибка кадра ${promptData.id}: ${error.message}`)
      results.push({
        id: promptData.id,
        title: promptData.title,
        error: error.message,
        success: false
      })
    }
    
    console.log('') // Пустая строка
  }
  
  // Создаем HTML презентацию
  await createHTMLPreview(results, outputDir, referencePhotoPath)
  
  // Выводим итоги
  console.log(`\n🎉 ГЕНЕРАЦИЯ КВАНТОВЫХ КАДРОВ ЗАВЕРШЕНА!`)
  console.log(`📊 Успешно: ${successCount}/${singerQuantumPrompts.length} квантовых кадров`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML презентация: ${path.join(outputDir, 'parandzha_scene_preview.html')}`)
  
  return results
}

// Создание HTML отчета
async function createHTMLPreview(results, outputDir, referencePhotoPath) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🕌 Паранджа на секретном объекте</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%);
            color: #ffffff;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
        }
        .container {
            max-width: 1400px;
            margin: 0 auto;
        }
        .header {
            text-align: center;
            margin-bottom: 40px;
            padding: 30px;
            background: linear-gradient(135deg, #0ABAB5 0%, #2E8BC0 50%, #764ba2 100%);
            border-radius: 15px;
            box-shadow: 0 10px 30px rgba(10, 186, 181, 0.3);
        }
        h1 {
            margin: 0;
            font-size: 2.8em;
            text-shadow: 2px 2px 8px rgba(0,0,0,0.5);
            background: linear-gradient(135deg, #ffffff, #0ABAB5);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        .subtitle {
            margin-top: 10px;
            font-size: 1.2em;
            opacity: 0.9;
        }
        .scene-description {
            margin-bottom: 40px;
            padding: 25px;
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            border: 1px solid rgba(10, 186, 181, 0.3);
        }
        .scene-description h3 {
            color: #0ABAB5;
            margin-top: 0;
        }
        .reference-section {
            margin-bottom: 40px;
            text-align: center;
            padding: 20px;
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            border: 1px solid rgba(10, 186, 181, 0.3);
        }
        .reference-image {
            max-width: 300px;
            border-radius: 12px;
            box-shadow: 0 8px 20px rgba(0,0,0,0.4);
            border: 2px solid #0ABAB5;
        }
        .frames-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
            gap: 30px;
            margin-top: 30px;
        }
        .frame-card {
            background: linear-gradient(135deg, rgba(26, 26, 46, 0.9), rgba(22, 33, 62, 0.9));
            border-radius: 15px;
            overflow: hidden;
            box-shadow: 0 8px 25px rgba(0,0,0,0.6);
            transition: all 0.3s ease;
            border: 1px solid rgba(10, 186, 181, 0.2);
        }
        .frame-card:hover {
            transform: translateY(-8px);
            box-shadow: 0 15px 35px rgba(10, 186, 181, 0.4);
            border-color: #0ABAB5;
        }
        .frame-image {
            width: 100%;
            height: 250px;
            object-fit: cover;
        }
        .frame-info {
            padding: 25px;
        }
        .frame-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 15px;
        }
        .frame-number {
            color: #0ABAB5;
            font-weight: bold;
            font-size: 1.4em;
            text-shadow: 0 2px 4px rgba(0,0,0,0.3);
        }
        .frame-title {
            color: #ffffff;
            font-size: 1.1em;
            font-weight: 600;
        }
        .prompt {
            margin-top: 15px;
            padding: 15px;
            background: rgba(0,0,0,0.4);
            border-radius: 8px;
            font-size: 0.9em;
            color: #cccccc;
            font-family: 'Monaco', 'Menlo', monospace;
            line-height: 1.5;
            border-left: 3px solid #0ABAB5;
        }
        .error-card {
            background: linear-gradient(135deg, rgba(139, 69, 19, 0.3), rgba(220, 20, 60, 0.3));
            border-color: rgba(220, 20, 60, 0.5);
        }
        .error-message {
            color: #ff6b6b;
            font-style: italic;
            padding: 15px;
            background: rgba(220, 20, 60, 0.1);
            border-radius: 8px;
            border-left: 3px solid #ff6b6b;
        }
        .stats {
            text-align: center;
            margin-top: 40px;
            padding: 20px;
            background: rgba(10, 186, 181, 0.1);
            border-radius: 12px;
            border: 1px solid rgba(10, 186, 181, 0.3);
        }
        .timeline {
            display: flex;
            flex-wrap: wrap;
            justify-content: center;
            gap: 15px;
            margin: 20px 0;
        }
        .timeline-item {
            background: rgba(10, 186, 181, 0.1);
            padding: 8px 12px;
            border-radius: 20px;
            font-size: 0.9em;
            border: 1px solid rgba(10, 186, 181, 0.3);
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🕌 ПАРАНДЖА НА СЕКРЕТНОМ ОБЪЕКТЕ</h1>
            <div class="subtitle">Тайная миссия в стиле Tiffany Blue × Cyberpunk</div>
            <div class="subtitle">Женщина проходит идентификацию на засекреченном объекте</div>
        </div>
        
        <div class="scene-description">
            <h3>📋 Описание сцены</h3>
            <p><strong>Концепция:</strong> Женщина в черной парандже идет по секретному высокотехнологичному объекту. Стены выполнены в белом цвете с акцентами Tiffany Blue и мятно-зеленой подсветкой.</p>
            <p><strong>Кульминация:</strong> У пункта биометрической идентификации она снимает паранджу, чтобы пройти сканирование лица.</p>
            <p><strong>Стилистика:</strong> Cyberpunk × Minimal × Tiffany Blue aesthetic</p>
            
            <div class="timeline">
                <div class="timeline-item">🚪 Вход</div>
                <div class="timeline-item">🏃‍♀️ Коридор</div>
                <div class="timeline-item">🔍 Подход к контролю</div>
                <div class="timeline-item">👤 Снятие парандже</div>
                <div class="timeline-item">📸 Сканирование</div>
                <div class="timeline-item">✅ Доступ разрешен</div>
                <div class="timeline-item">🏢 Внутри объекта</div>
            </div>
        </div>
        
        <div class="reference-section">
            <h2>📸 Референсная фотография</h2>
            <img src="${path.basename(referencePhotoPath)}" alt="Референс" class="reference-image">
        </div>
        
        <div class="frames-grid">
            ${results.map(result => {
              if (result.success) {
                return `
                    <div class="frame-card">
                        <img src="${path.basename(result.local_path)}" alt="Кадр ${result.id}" class="frame-image">
                        <div class="frame-info">
                            <div class="frame-header">
                                <span class="frame-number">Кадр ${result.id}</span>
                                <span class="frame-title">${result.title}</span>
                            </div>
                            <div class="prompt">${result.prompt}</div>
                        </div>
                    </div>
                `
              } else {
                return `
                    <div class="frame-card error-card">
                        <div class="frame-info">
                            <div class="frame-header">
                                <span class="frame-number">Кадр ${result.id}</span>
                                <span class="frame-title">${result.title}</span>
                            </div>
                            <div class="error-message">❌ Ошибка: ${result.error}</div>
                        </div>
                    </div>
                `
              }
            }).join('')}
        </div>
        
        <div class="stats">
            <h3>📊 Статистика генерации</h3>
            <p>Успешно сгенерировано: ${results.filter(r => r.success).length} из ${results.length} кадров</p>
            <p>Технология: FLUX Kontext Pro для консистентности персонажа</p>
            <p>Стиль: Cyberpunk × Secret Facility × Tiffany Blue</p>
            <p>Формат: 1280x720 (16:9)</p>
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'parandzha_scene_preview.html')
  await fs.writeFile(htmlPath, html)
  
  // Копируем referencer фото в директорию результатов
  await fs.copyFile(referencePhotoPath, path.join(outputDir, path.basename(referencePhotoPath)))
  
  console.log(`📄 HTML презентация создана: ${htmlPath}`)
}

// Запуск если файл вызван напрямую
if (require.main === module) {
  generateQuantumSingerFrames()
    .then(results => {
      const successCount = results.filter(r => r.success).length
      console.log(`\n🎉 Генерация квантовых кадров завершена!`)
      console.log(`🎬 Создано ${successCount} крупных планов певицы`)
      console.log(`📐 Формат: 1280x720 (16:9)`)
      process.exit(0)
    })
    .catch(error => {
      console.error('\n❌ Критическая ошибка:', error)
      process.exit(1)
    })
}

module.exports = { generateQuantumSingerFrames }
