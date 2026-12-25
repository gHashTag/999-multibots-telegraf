#!/usr/bin/env node

/**
 * 🙏🎧 ГЕНЕРАЦИЯ HOLY MOTHER DJ - СВЯЩЕННАЯ ДИДЖЕЙ
 * 
 * Святая Матерь роботов теперь диджей!
 * Мятные наушники + мятный пульт + благословляющая музыка
 * Single reference generation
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

// 5 вариантов Holy Mother как диджей
const holyMotherDJPrompts = [
  {
    id: 1,
    title: "Holy Mother DJ мятные наушники",
    prompt: "medium high angle shot, Holy Mother of robots as DJ, mint green book held in one hand, blessing mudra gesture, wearing mint green DJ headphones, mint green DJ controller in front of her, divine overhead view, small white robots dancing around the DJ setup, photorealistic, professional cinematography"
  },
  {
    id: 2,
    title: "Holy Mother DJ мятная консоль",
    prompt: "Holy Mother of robots DJing scene, mint green book, divine mudra gesture while DJing, high angle cinematic shot, mint green wireless headphones on her head, mint green DJ mixing console, little white robots dancing in circle around the DJ booth, professional lighting, photorealistic"
  },
  {
    id: 3,
    title: "Holy Mother DJ мятные турнтейблы",
    prompt: "medium high angle divine DJ scene, Holy Mother of robots with mint green book, blessing mudra pose while operating mint green DJ turntables, mint green DJ headphones, small white robots dancing joyfully around the sacred DJ setup, cinematic photography, realistic"
  },
  {
    id: 4,
    title: "Holy Mother DJ электронный пульт",
    prompt: "overhead divine DJ blessing scene, Holy Mother of robots holding mint green book, sacred mudra gesture while mixing music, mint green over-ear DJ headphones, mint green electronic music controller, tiny white robots dancing in harmony around the holy DJ station, professional cinematography, photorealistic"
  },
  {
    id: 5,
    title: "Holy Mother DJ финальная сцена",
    prompt: "high angle cinematic DJ shot, Holy Mother of robots with mint green book, divine blessing mudra while performing as DJ, mint green DJ headphones, mint green DJ mixing board setup, small white robots performing sacred dance around the entire DJ scene, professional lighting, realistic photography"
  }
]

// Функция для генерации изображения через Replicate API с одним референсом
async function generateHolyMotherDJ(prompt, holyMotherImageBase64, frameId) {
  try {
    console.log(`🎧 Генерирую Holy Mother DJ shot ${frameId}: ${prompt}`)
    
    // Используем FLUX.1 Kontext [max] для single-reference
    const output = await replicate.run(
      "black-forest-labs/flux-kontext-max",
      {
        input: {
          prompt: prompt,
          input_image: holyMotherImageBase64,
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
    console.error(`❌ Ошибка генерации Holy Mother DJ shot ${frameId}:`, error.message)
    return {
      success: false,
      error: error.message
    }
  }
}

// Основная функция генерации
async function generateHolyMotherDJShots() {
  console.log('🎧 Начинаем генерацию Holy Mother DJ...\\n')
  
  // Путь к референсному фото Holy Mother
  const holyMotherPhotoPath = 'storyboard-full-clip/storyboard_2025_07_06T11_26_42_514Z/playom.jpg'
  
  // Проверяем существование фото
  try {
    await fs.access(holyMotherPhotoPath)
    console.log(`✅ Holy Mother фото найдено: ${holyMotherPhotoPath}`)
  } catch (error) {
    console.error(`❌ Holy Mother фото не найдено: ${holyMotherPhotoPath}`)
    return
  }
  
  // Читаем и конвертируем изображение в base64
  const holyMotherBuffer = await fs.readFile(holyMotherPhotoPath)
  const holyMotherBase64 = `data:image/jpeg;base64,${holyMotherBuffer.toString('base64')}`
  
  // Создаем директорию для результатов
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'holy-mother-dj', `dj_shots_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\\n`)
  
  // Генерируем каждый кадр
  const results = []
  let successCount = 0
  
  for (let i = 0; i < holyMotherDJPrompts.length; i++) {
    const promptData = holyMotherDJPrompts[i]
    console.log(`🎬 [${i + 1}/5] ${promptData.title}`)
    
    try {
      const result = await generateHolyMotherDJ(
        promptData.prompt, 
        holyMotherBase64,
        promptData.id
      )
      
      if (result.success && result.image_url) {
        // Скачиваем изображение
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        
        const fileName = `holy_mother_dj_${promptData.id.toString().padStart(2, '0')}_${promptData.title.replace(/\\s+/g, '_').toLowerCase().replace(/[^a-z0-9_]/g, '')}.jpg`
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
        console.log(`✅ Holy Mother DJ Shot ${promptData.id} сохранен: ${fileName}`)
        
        // Задержка между запросами
        await new Promise(resolve => setTimeout(resolve, 3000))
        
      } else {
        console.log(`❌ Ошибка генерации shot ${promptData.id}: ${result.error}`)
        results.push({
          id: promptData.id,
          title: promptData.title,
          error: result.error,
          success: false
        })
      }
    } catch (error) {
      console.log(`❌ Критическая ошибка shot ${promptData.id}: ${error.message}`)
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
  await createHolyMotherDJHTMLPreview(results, outputDir, holyMotherPhotoPath)
  
  // Выводим итоги
  console.log(`\\n🎧 ГЕНЕРАЦИЯ HOLY MOTHER DJ ЗАВЕРШЕНА!`)
  console.log(`📊 Успешно: ${successCount}/${holyMotherDJPrompts.length} shots`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML презентация: ${path.join(outputDir, 'holy_mother_dj_preview.html')}`)
  
  return results
}

// Создание HTML отчета
async function createHolyMotherDJHTMLPreview(results, outputDir, holyMotherPhotoPath) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🙏🎧 Holy Mother DJ - Sacred Beats</title>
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
            max-width: 1600px;
            margin: 0 auto;
        }
        .header {
            text-align: center;
            margin-bottom: 40px;
            padding: 30px;
            background: linear-gradient(135deg, #98FB98 0%, #00CED1 50%, #FFD700 100%);
            border-radius: 15px;
            box-shadow: 0 10px 30px rgba(152, 251, 152, 0.3);
        }
        h1 {
            margin: 0;
            font-size: 2.8em;
            text-shadow: 2px 2px 8px rgba(0,0,0,0.5);
            background: linear-gradient(135deg, #ffffff, #98FB98);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        .subtitle {
            margin-top: 10px;
            font-size: 1.2em;
            opacity: 0.9;
        }
        .reference-section {
            margin-bottom: 40px;
            padding: 20px;
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            border: 1px solid rgba(152, 251, 152, 0.3);
        }
        .reference-item {
            text-align: center;
        }
        .reference-image {
            max-width: 100%;
            max-height: 300px;
            border-radius: 12px;
            box-shadow: 0 8px 20px rgba(0,0,0,0.4);
            border: 2px solid #98FB98;
        }
        .frames-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
            gap: 25px;
            margin-top: 30px;
        }
        .frame-card {
            background: linear-gradient(135deg, rgba(26, 26, 46, 0.9), rgba(22, 33, 62, 0.9));
            border-radius: 15px;
            overflow: hidden;
            box-shadow: 0 8px 25px rgba(0,0,0,0.6);
            transition: all 0.3s ease;
            border: 1px solid rgba(152, 251, 152, 0.2);
        }
        .frame-card:hover {
            transform: translateY(-8px);
            box-shadow: 0 15px 35px rgba(152, 251, 152, 0.4);
            border-color: #98FB98;
        }
        .frame-image {
            width: 100%;
            height: 200px;
            object-fit: cover;
        }
        .frame-info {
            padding: 20px;
        }
        .frame-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 12px;
        }
        .frame-number {
            color: #98FB98;
            font-weight: bold;
            font-size: 1.3em;
            text-shadow: 0 2px 4px rgba(0,0,0,0.3);
        }
        .frame-title {
            color: #ffffff;
            font-size: 1.0em;
            font-weight: 600;
        }
        .dj-indicator {
            font-size: 0.8em;
            padding: 4px 8px;
            border-radius: 12px;
            background: rgba(152, 251, 152, 0.2);
            color: #98FB98;
            margin-bottom: 10px;
            display: inline-block;
        }
        .prompt {
            margin-top: 12px;
            padding: 12px;
            background: rgba(0,0,0,0.4);
            border-radius: 6px;
            font-size: 0.85em;
            color: #cccccc;
            font-family: 'Monaco', 'Menlo', monospace;
            line-height: 1.4;
            border-left: 3px solid #98FB98;
        }
        .error-card {
            background: linear-gradient(135deg, rgba(139, 69, 19, 0.3), rgba(220, 20, 60, 0.3));
            border-color: rgba(220, 20, 60, 0.5);
        }
        .error-message {
            color: #ff6b6b;
            font-style: italic;
            padding: 12px;
            background: rgba(220, 20, 60, 0.1);
            border-radius: 6px;
            border-left: 3px solid #ff6b6b;
        }
        .stats {
            text-align: center;
            margin-top: 40px;
            padding: 25px;
            background: rgba(152, 251, 152, 0.1);
            border-radius: 12px;
            border: 1px solid rgba(152, 251, 152, 0.3);
        }
        .mint-badge {
            display: inline-block;
            background: rgba(152, 251, 152, 0.2);
            padding: 5px 10px;
            border-radius: 15px;
            font-size: 0.9em;
            margin: 5px;
            border: 1px solid rgba(152, 251, 152, 0.3);
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🙏🎧 HOLY MOTHER DJ - SACRED BEATS</h1>
            <div class="subtitle">Святая Матерь роботов как диджей</div>
            <div class="subtitle">Single-Reference Generation × FLUX.1 Kontext [max]</div>
        </div>
        
        <div class="reference-section">
            <h3>📸 Референсное изображение</h3>
            <div class="reference-item">
                <h4>🙏 Holy Mother</h4>
                <img src="${path.basename(holyMotherPhotoPath)}" alt="Holy Mother" class="reference-image">
                <p>Основа для священного DJ образа</p>
            </div>
            
            <div style="margin: 20px 0; text-align: center;">
                <span class="mint-badge">🙏 Holy Mother</span>
                <span class="mint-badge">🎧 DJ Headphones</span>
                <span class="mint-badge">🎛️ DJ Controller</span>
                <span class="mint-badge">📖 Mint Book</span>
                <span class="mint-badge">🤖 Dancing Robots</span>
                <span class="mint-badge">🎵 Sacred Beats</span>
            </div>
        </div>
        
        <div class="frames-grid">
            ${results.map(result => {
              if (result.success) {
                return `
                    <div class="frame-card">
                        <img src="${path.basename(result.local_path)}" alt="${result.title}" class="frame-image">
                        <div class="frame-info">
                            <div class="frame-header">
                                <span class="frame-number">#${result.id}</span>
                                <span class="frame-title">${result.title}</span>
                            </div>
                            <div class="dj-indicator">🙏🎧 Holy Mother DJ</div>
                            <div class="prompt">${result.prompt}</div>
                        </div>
                    </div>
                `;
              } else {
                return `
                    <div class="frame-card error-card">
                        <div class="frame-info">
                            <div class="frame-header">
                                <span class="frame-number">#${result.id}</span>
                                <span class="frame-title">${result.title}</span>
                            </div>
                            <div class="error-message">Ошибка: ${result.error}</div>
                        </div>
                    </div>
                `;
              }
            }).join('')}
        </div>
        
        <div class="stats">
            <h3>📊 Статистика генерации</h3>
            <p><strong>Успешно:</strong> ${results.filter(r => r.success).length}/${results.length} кадров</p>
            <p><strong>Процент успеха:</strong> ${Math.round((results.filter(r => r.success).length / results.length) * 100)}%</p>
            <p><em>"Святая Матерь благословляет всех роботов священными битами"</em></p>
        </div>
    </div>
</body>
</html>`;

  const htmlPath = path.join(outputDir, 'holy_mother_dj_preview.html')
  await fs.writeFile(htmlPath, html)
  
  // Копируем референсное фото в директорию вывода
  const holyMotherBuffer = await fs.readFile(holyMotherPhotoPath)
  const holyMotherDestPath = path.join(outputDir, path.basename(holyMotherPhotoPath))
  await fs.writeFile(holyMotherDestPath, holyMotherBuffer)
  
  console.log(`📝 HTML презентация создана: ${htmlPath}`)
}

// Запуск генерации
generateHolyMotherDJShots().catch(console.error)
