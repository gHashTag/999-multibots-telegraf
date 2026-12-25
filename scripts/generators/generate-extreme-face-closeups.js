#!/usr/bin/env node

/**
 * 🔍 ГЕНЕРАЦИЯ ЭКСТРЕМАЛЬНЫХ КРУПНЫХ ПЛАНОВ ЛИЦА
 * 
 * Креативная нарезка с очень крупными планами:
 * - Половина лица, глаза, губы
 * - Художественные детали лица
 * - Максимальное приближение для эмоциональных кадров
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

// Экстремальные крупные планы лица - креативная нарезка
const extremeFaceCloseups = [
  {
    id: 1,
    title: "Половина лица - левая",
    prompt: "extreme close-up of half face, left side only, dramatic lighting, professional cinematography, macro detail"
  },
  {
    id: 2,
    title: "Половина лица - правая",
    prompt: "extreme close-up of half face, right side only, dramatic lighting, professional cinematography, macro detail"
  },
  {
    id: 3,
    title: "Только глаза крупно",
    prompt: "extreme macro close-up of eyes only, detailed iris, dramatic eyelashes, professional cinematography"
  },
  {
    id: 4,
    title: "Один глаз макро",
    prompt: "extreme macro close-up of single eye, intricate iris details, professional cinematography"
  },
  {
    id: 5,
    title: "Только губы",
    prompt: "extreme close-up of lips only, sensual detail, texture focus, professional cinematography"
  },
  {
    id: 6,
    title: "Нос и губы",
    prompt: "extreme close-up of nose and lips, facial texture detail, professional cinematography"
  },
  {
    id: 7,
    title: "Глаз и щека",
    prompt: "extreme close-up of eye and cheek, skin texture detail, professional cinematography"
  },
  {
    id: 8,
    title: "Профиль губ",
    prompt: "extreme close-up profile of lips, side view detail, professional cinematography"
  },
  {
    id: 9,
    title: "Ресницы макро",
    prompt: "extreme macro close-up of eyelashes, detailed texture, professional cinematography"
  },
  {
    id: 10,
    title: "Бровь и глаз",
    prompt: "extreme close-up of eyebrow and eye, dramatic detail, professional cinematography"
  },
  {
    id: 11,
    title: "Угол губ",
    prompt: "extreme close-up of corner of mouth, lip detail, professional cinematography"
  },
  {
    id: 12,
    title: "Скула и глаз",
    prompt: "extreme close-up of cheekbone and eye, facial structure detail, professional cinematography"
  },
  {
    id: 13,
    title: "Половина улыбки",
    prompt: "extreme close-up of half smile, lip curve detail, professional cinematography"
  },
  {
    id: 14,
    title: "Глаз с тенью",
    prompt: "extreme close-up of eye with dramatic shadow, lighting detail, professional cinematography"
  },
  {
    id: 15,
    title: "Макро кожа лица",
    prompt: "extreme macro close-up of facial skin texture, pore detail, professional cinematography"
  }
]

// Функция для генерации изображения через Replicate API
async function generateExtremeCloseup(prompt, referenceImageBase64, frameId) {
  try {
    console.log(`🔍 Генерирую extreme closeup ${frameId}: ${prompt}`)
    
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
    console.error(`❌ Ошибка генерации closeup ${frameId}:`, error.message)
    return {
      success: false,
      error: error.message
    }
  }
}

// Основная функция генерации всех экстремальных крупных планов
async function generateExtremeCloseups() {
  console.log('🔍 Начинаем генерацию экстремальных крупных планов лица...\n')
  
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
  const outputDir = path.join(process.cwd(), 'output', 'extreme-face-closeups', `closeups_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый кадр
  const results = []
  let successCount = 0
  
  for (let i = 0; i < extremeFaceCloseups.length; i++) {
    const promptData = extremeFaceCloseups[i]
    console.log(`🎬 [${i + 1}/${extremeFaceCloseups.length}] ${promptData.title}`)
    
    try {
      const result = await generateExtremeCloseup(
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
        
        const fileName = `closeup_${promptData.id.toString().padStart(2, '0')}_${promptData.title.replace(/\s+/g, '_').toLowerCase().replace(/[^a-z0-9_]/g, '')}.jpg`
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
        console.log(`✅ Closeup ${promptData.id} сохранен: ${fileName}`)
        
        // Задержка между запросами
        await new Promise(resolve => setTimeout(resolve, 2000))
        
      } else {
        console.log(`❌ Ошибка генерации closeup ${promptData.id}: ${result.error}`)
        results.push({
          id: promptData.id,
          title: promptData.title,
          error: result.error,
          success: false
        })
      }
    } catch (error) {
      console.log(`❌ Критическая ошибка closeup ${promptData.id}: ${error.message}`)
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
  await createExtremeCloseupHTMLPreview(results, outputDir, referencePhotoPath)
  
  // Выводим итоги
  console.log(`\n🔍 ГЕНЕРАЦИЯ ЭКСТРЕМАЛЬНЫХ КРУПНЫХ ПЛАНОВ ЗАВЕРШЕНА!`)
  console.log(`📊 Успешно: ${successCount}/${extremeFaceCloseups.length} closeups`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML презентация: ${path.join(outputDir, 'extreme_closeups_preview.html')}`)
  
  return results
}

// Создание HTML отчета для экстремальных крупных планов
async function createExtremeCloseupHTMLPreview(results, outputDir, referencePhotoPath) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🔍 Extreme Face Closeups</title>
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
            background: linear-gradient(135deg, #FF6B6B 0%, #FF8E8E 50%, #FFB6B6 100%);
            border-radius: 15px;
            box-shadow: 0 10px 30px rgba(255, 107, 107, 0.3);
        }
        h1 {
            margin: 0;
            font-size: 2.8em;
            text-shadow: 2px 2px 8px rgba(0,0,0,0.5);
            background: linear-gradient(135deg, #ffffff, #FF6B6B);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        .subtitle {
            margin-top: 10px;
            font-size: 1.2em;
            opacity: 0.9;
        }
        .closeup-description {
            margin-bottom: 40px;
            padding: 25px;
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            border: 1px solid rgba(255, 107, 107, 0.3);
        }
        .closeup-description h3 {
            color: #FF6B6B;
            margin-top: 0;
        }
        .reference-section {
            margin-bottom: 40px;
            text-align: center;
            padding: 20px;
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            border: 1px solid rgba(255, 107, 107, 0.3);
        }
        .reference-image {
            max-width: 300px;
            border-radius: 12px;
            box-shadow: 0 8px 20px rgba(0,0,0,0.4);
            border: 2px solid #FF6B6B;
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
            border: 1px solid rgba(255, 107, 107, 0.2);
        }
        .frame-card:hover {
            transform: translateY(-8px);
            box-shadow: 0 15px 35px rgba(255, 107, 107, 0.4);
            border-color: #FF6B6B;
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
            color: #FF6B6B;
            font-weight: bold;
            font-size: 1.3em;
            text-shadow: 0 2px 4px rgba(0,0,0,0.3);
        }
        .frame-title {
            color: #ffffff;
            font-size: 1.0em;
            font-weight: 600;
        }
        .closeup-indicator {
            font-size: 0.8em;
            padding: 4px 8px;
            border-radius: 12px;
            background: rgba(255, 107, 107, 0.2);
            color: #FF6B6B;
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
            border-left: 3px solid #FF6B6B;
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
            background: rgba(255, 107, 107, 0.1);
            border-radius: 12px;
            border: 1px solid rgba(255, 107, 107, 0.3);
        }
        .closeup-badge {
            display: inline-block;
            background: rgba(255, 107, 107, 0.2);
            padding: 5px 10px;
            border-radius: 15px;
            font-size: 0.9em;
            margin: 5px;
            border: 1px solid rgba(255, 107, 107, 0.3);
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🔍 EXTREME FACE CLOSEUPS</h1>
            <div class="subtitle">Экстремальные крупные планы лица</div>
            <div class="subtitle">Креативная нарезка × Максимальное приближение</div>
        </div>
        
        <div class="closeup-description">
            <h3>🎬 Концепция экстремальных крупных планов</h3>
            <p><strong>Идея:</strong> Создание максимально приближенных кадров лица с фокусом на детали</p>
            <p><strong>Техника:</strong> Половина лица, глаза, губы, макро-съемка</p>
            <p><strong>Результат:</strong> Эмоциональные и художественные кадры для креативного монтажа</p>
            
            <div style="margin: 20px 0;">
                <span class="closeup-badge">🔍 Macro Details</span>
                <span class="closeup-badge">👁️ Eyes Focus</span>
                <span class="closeup-badge">💋 Lips Close-up</span>
                <span class="closeup-badge">📐 16:9 Format</span>
                <span class="closeup-badge">🎨 Artistic Vision</span>
            </div>
        </div>
        
        <div class="reference-section">
            <h2>📸 Референсная фотография</h2>
            <img src="${path.basename(referencePhotoPath)}" alt="Референс" class="reference-image">
            <p>Основа для экстремальных крупных планов</p>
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
                            <div class="closeup-indicator">🔍 Extreme Close-up</div>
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
        </div>
    </div>
</body>
</html>`;

  const htmlPath = path.join(outputDir, 'extreme_closeups_preview.html')
  await fs.writeFile(htmlPath, html)
  
  // Копируем референсное фото в директорию вывода
  const referenceBuffer = await fs.readFile(referencePhotoPath)
  const referenceDestPath = path.join(outputDir, path.basename(referencePhotoPath))
  await fs.writeFile(referenceDestPath, referenceBuffer)
  
  console.log(`📝 HTML презентация создана: ${htmlPath}`)
}

// Запуск генерации
generateExtremeCloseups().catch(console.error)
