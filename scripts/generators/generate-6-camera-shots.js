#!/usr/bin/env node

/**
 * 🎬 ГЕНЕРАЦИЯ 6 CAMERA SHOTS
 * 
 * Одна сцена, разные положения камеры - от крупного до широкого плана
 * Только управление камерой, никаких изменений сцены!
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

// 6 промптов - только camera shots, никаких изменений сцены
const cameraShotPrompts = [
  {
    id: 1,
    title: "Extreme close-up",
    prompt: "extreme close-up shot, professional cinematography"
  },
  {
    id: 2,
    title: "Close-up",
    prompt: "close-up shot, professional cinematography"
  },
  {
    id: 3,
    title: "Medium close-up",
    prompt: "medium close-up shot, professional cinematography"
  },
  {
    id: 4,
    title: "Medium shot",
    prompt: "medium shot, professional cinematography"
  },
  {
    id: 5,
    title: "Medium wide shot",
    prompt: "medium wide shot, professional cinematography"
  },
  {
    id: 6,
    title: "Wide shot",
    prompt: "wide shot, professional cinematography"
  }
]

// Функция для генерации изображения через Replicate API
async function generateCameraShot(prompt, referenceImageBase64, frameId) {
  try {
    console.log(`🎬 Генерирую кадр ${frameId}: ${prompt}`)
    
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
async function generateCameraShots() {
  console.log('🎬 Начинаем генерацию 6 camera shots...\n')
  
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
  const outputDir = path.join(process.cwd(), 'output', 'camera-shots', `frames_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый кадр
  const results = []
  let successCount = 0
  
  for (let i = 0; i < cameraShotPrompts.length; i++) {
    const promptData = cameraShotPrompts[i]
    console.log(`🎬 [${i + 1}/6] ${promptData.title}`)
    
    try {
      const result = await generateCameraShot(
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
        
        const fileName = `shot_${promptData.id.toString().padStart(2, '0')}_${promptData.title.replace(/\s+/g, '_').toLowerCase()}.jpg`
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
  await createCameraShotsHTMLPreview(results, outputDir, referencePhotoPath)
  
  // Выводим итоги
  console.log(`\n🎬 ГЕНЕРАЦИЯ ЗАВЕРШЕНА!`)
  console.log(`📊 Успешно: ${successCount}/${cameraShotPrompts.length} кадров`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML презентация: ${path.join(outputDir, 'camera_shots_preview.html')}`)
  
  return results
}

// Создание HTML отчета для camera shots
async function createCameraShotsHTMLPreview(results, outputDir, referencePhotoPath) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🎬 Camera Shots</title>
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
            background: linear-gradient(135deg, #87CEEB 0%, #B0E0E6 50%, #ADD8E6 100%);
            border-radius: 15px;
            box-shadow: 0 10px 30px rgba(135, 206, 235, 0.3);
        }
        h1 {
            margin: 0;
            font-size: 2.8em;
            text-shadow: 2px 2px 8px rgba(0,0,0,0.5);
            background: linear-gradient(135deg, #ffffff, #87CEEB);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        .subtitle {
            margin-top: 10px;
            font-size: 1.2em;
            opacity: 0.9;
        }
        .camera-description {
            margin-bottom: 40px;
            padding: 25px;
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            border: 1px solid rgba(135, 206, 235, 0.3);
        }
        .camera-description h3 {
            color: #87CEEB;
            margin-top: 0;
        }
        .shot-types {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 15px;
            margin: 20px 0;
        }
        .shot-type {
            background: rgba(26, 26, 46, 0.8);
            border-radius: 8px;
            padding: 15px;
            text-align: center;
            border: 1px solid rgba(135, 206, 235, 0.3);
        }
        .shot-type h4 {
            color: #87CEEB;
            margin: 0 0 5px 0;
            font-size: 1em;
        }
        .shot-type p {
            margin: 0;
            font-size: 0.8em;
            opacity: 0.8;
        }
        .reference-section {
            margin-bottom: 40px;
            text-align: center;
            padding: 20px;
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            border: 1px solid rgba(135, 206, 235, 0.3);
        }
        .reference-image {
            max-width: 300px;
            border-radius: 12px;
            box-shadow: 0 8px 20px rgba(0,0,0,0.4);
            border: 2px solid #87CEEB;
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
            border: 1px solid rgba(135, 206, 235, 0.2);
        }
        .frame-card:hover {
            transform: translateY(-8px);
            box-shadow: 0 15px 35px rgba(135, 206, 235, 0.4);
            border-color: #87CEEB;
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
            color: #87CEEB;
            font-weight: bold;
            font-size: 1.3em;
            text-shadow: 0 2px 4px rgba(0,0,0,0.3);
        }
        .frame-title {
            color: #ffffff;
            font-size: 1.0em;
            font-weight: 600;
        }
        .shot-indicator {
            font-size: 0.8em;
            padding: 4px 8px;
            border-radius: 12px;
            background: rgba(135, 206, 235, 0.2);
            color: #87CEEB;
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
            border-left: 3px solid #87CEEB;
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
            background: rgba(135, 206, 235, 0.1);
            border-radius: 12px;
            border: 1px solid rgba(135, 206, 235, 0.3);
        }
        .camera-badge {
            display: inline-block;
            background: rgba(135, 206, 235, 0.2);
            padding: 5px 10px;
            border-radius: 15px;
            font-size: 0.9em;
            margin: 5px;
            border: 1px solid rgba(135, 206, 235, 0.3);
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🎬 CAMERA SHOTS</h1>
            <div class="subtitle">Одна сцена × Разные положения камеры</div>
            <div class="subtitle">От крупного до широкого плана</div>
        </div>
        
        <div class="camera-description">
            <h3>🎥 Концепция съемки</h3>
            <p><strong>Принцип:</strong> Консистентный персонаж, одна сцена, только изменение положения камеры</p>
            <p><strong>Техника:</strong> Профессиональная кинематография с разными планами</p>
            <p><strong>Важно:</strong> Никаких изменений атмосферы, одежды или сцены - только camera work!</p>
            
            <div style="margin: 20px 0;">
                <span class="camera-badge">🎬 Camera Control</span>
                <span class="camera-badge">📐 16:9 Format</span>
                <span class="camera-badge">🎭 Consistent Character</span>
                <span class="camera-badge">🎨 Professional Cinematography</span>
            </div>
        </div>
        
        <div class="shot-types">
            <div class="shot-type">
                <h4>Extreme Close-up</h4>
                <p>Максимально крупный план</p>
            </div>
            <div class="shot-type">
                <h4>Close-up</h4>
                <p>Крупный план</p>
            </div>
            <div class="shot-type">
                <h4>Medium Close-up</h4>
                <p>Средне-крупный план</p>
            </div>
            <div class="shot-type">
                <h4>Medium Shot</h4>
                <p>Средний план</p>
            </div>
            <div class="shot-type">
                <h4>Medium Wide</h4>
                <p>Средне-широкий план</p>
            </div>
            <div class="shot-type">
                <h4>Wide Shot</h4>
                <p>Широкий план</p>
            </div>
        </div>
        
        <div class="reference-section">
            <h2>📸 Референсная фотография</h2>
            <img src="${path.basename(referencePhotoPath)}" alt="Референс" class="reference-image">
            <p>Исходная сцена для всех camera shots</p>
        </div>
        
        <div class="frames-grid">
            ${results.map(result => {
              const shotType = result.title.toUpperCase();
              
              if (result.success) {
                return `
                    <div class="frame-card">
                        <img src="${path.basename(result.local_path)}" alt="Shot ${result.id}" class="frame-image">
                        <div class="frame-info">
                            <div class="shot-indicator">${shotType}</div>
                            <div class="frame-header">
                                <span class="frame-number">Shot ${result.id}</span>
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
                            <div class="shot-indicator">${shotType}</div>
                            <div class="frame-header">
                                <span class="frame-number">Shot ${result.id}</span>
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
            <p>Успешно сгенерировано: ${results.filter(r => r.success).length} из ${results.length} camera shots</p>
            <p>Процент успеха: ${Math.round((results.filter(r => r.success).length / results.length) * 100)}%</p>
            <p>Технология: FLUX Kontext Pro для консистентности персонажа</p>
            <p>Принцип: Одна сцена × Разные положения камеры</p>
            <p>Формат: 1280x720 (16:9)</p>
            <p>Фокус: Профессиональная кинематография 🎬</p>
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'camera_shots_preview.html')
  await fs.writeFile(htmlPath, html)
  
  // Копируем референсное фото в директорию результатов
  await fs.copyFile(referencePhotoPath, path.join(outputDir, path.basename(referencePhotoPath)))
  
  console.log(`📄 HTML презентация создана: ${htmlPath}`)
}

// Запуск если файл вызван напрямую
if (require.main === module) {
  generateCameraShots()
    .then(results => {
      const successCount = results.filter(r => r.success).length
      console.log(`\n🎬 Генерация camera shots завершена!`)
      console.log(`🎥 Создано ${successCount} кадров с разными планами`)
      console.log(`📐 Формат: 1280x720 (16:9)`)
      console.log(`🎭 Принцип: Одна сцена × Camera control`)
      process.exit(0)
    })
    .catch(error => {
      console.error('\n❌ Критическая ошибка:', error)
      process.exit(1)
    })
}

module.exports = { generateCameraShots }
