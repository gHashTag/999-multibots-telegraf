#!/usr/bin/env node

/**
 * 🎵 ГЕНЕРАЦИЯ 33 CAMERA SHOTS ДЛЯ МУЗЫКАЛЬНОГО КЛИПА 360°
 * 
 * Полная съемка артиста со всех возможных углов
 * Эффект клипа 360° с разнообразными ракурсами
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

// 33 различных camera shots для музыкального клипа 360°
const musicVideoShotPrompts = [
  // КРУПНЫЕ ПЛАНЫ (1-8)
  {
    id: 1,
    title: "Extreme close-up лицо",
    prompt: "extreme close-up shot, professional cinematography"
  },
  {
    id: 2,
    title: "Close-up портрет",
    prompt: "close-up shot, professional cinematography"
  },
  {
    id: 3,
    title: "Профиль левый крупный",
    prompt: "close-up left profile shot, professional cinematography"
  },
  {
    id: 4,
    title: "Профиль правый крупный",
    prompt: "close-up right profile shot, professional cinematography"
  },
  {
    id: 5,
    title: "Три четверти левый",
    prompt: "three-quarter left angle close-up shot, professional cinematography"
  },
  {
    id: 6,
    title: "Три четверти правый",
    prompt: "three-quarter right angle close-up shot, professional cinematography"
  },
  {
    id: 7,
    title: "Макро глаза",
    prompt: "macro close-up shot, professional cinematography"
  },
  {
    id: 8,
    title: "Крупный план губы",
    prompt: "extreme close-up detail shot, professional cinematography"
  },

  // СРЕДНИЕ ПЛАНЫ (9-16)
  {
    id: 9,
    title: "Medium close-up фронт",
    prompt: "medium close-up shot, professional cinematography"
  },
  {
    id: 10,
    title: "Medium shot центр",
    prompt: "medium shot, professional cinematography"
  },
  {
    id: 11,
    title: "Medium левый угол",
    prompt: "medium shot left angle, professional cinematography"
  },
  {
    id: 12,
    title: "Medium правый угол",
    prompt: "medium shot right angle, professional cinematography"
  },
  {
    id: 13,
    title: "Medium сверху",
    prompt: "medium high angle shot, professional cinematography"
  },
  {
    id: 14,
    title: "Medium снизу",
    prompt: "medium low angle shot, professional cinematography"
  },
  {
    id: 15,
    title: "Medium диагональ",
    prompt: "medium diagonal shot, professional cinematography"
  },
  {
    id: 16,
    title: "Medium wide фронт",
    prompt: "medium wide shot, professional cinematography"
  },

  // ШИРОКИЕ ПЛАНЫ (17-24)
  {
    id: 17,
    title: "Wide shot общий",
    prompt: "wide shot, professional cinematography"
  },
  {
    id: 18,
    title: "Wide левая сторона",
    prompt: "wide shot left side, professional cinematography"
  },
  {
    id: 19,
    title: "Wide правая сторона",
    prompt: "wide shot right side, professional cinematography"
  },
  {
    id: 20,
    title: "Wide сверху вниз",
    prompt: "wide high angle shot, professional cinematography"
  },
  {
    id: 21,
    title: "Wide снизу вверх",
    prompt: "wide low angle shot, professional cinematography"
  },
  {
    id: 22,
    title: "Wide диагональ левый",
    prompt: "wide diagonal left shot, professional cinematography"
  },
  {
    id: 23,
    title: "Wide диагональ правый",
    prompt: "wide diagonal right shot, professional cinematography"
  },
  {
    id: 24,
    title: "Extreme wide общий",
    prompt: "extreme wide shot, professional cinematography"
  },

  // ДИНАМИЧЕСКИЕ И ХУДОЖЕСТВЕННЫЕ УГЛЫ (25-33)
  {
    id: 25,
    title: "Наклонная камера левая",
    prompt: "tilted camera angle left, professional cinematography"
  },
  {
    id: 26,
    title: "Наклонная камера правая",
    prompt: "tilted camera angle right, professional cinematography"
  },
  {
    id: 27,
    title: "Вращение камеры",
    prompt: "rotating camera angle, professional cinematography"
  },
  {
    id: 28,
    title: "Сверху птичий взгляд",
    prompt: "bird's eye view shot, professional cinematography"
  },
  {
    id: 29,
    title: "Снизу лягушачий взгляд",
    prompt: "worm's eye view shot, professional cinematography"
  },
  {
    id: 30,
    title: "Кинематографический",
    prompt: "cinematic shot, professional cinematography"
  },
  {
    id: 31,
    title: "Артистический угол",
    prompt: "artistic angle shot, professional cinematography"
  },
  {
    id: 32,
    title: "Драматический план",
    prompt: "dramatic shot, professional cinematography"
  },
  {
    id: 33,
    title: "Финальный эпический",
    prompt: "epic finale shot, professional cinematography"
  }
]

// Функция для генерации изображения через Replicate API
async function generateMusicVideoShot(prompt, referenceImageBase64, frameId) {
  try {
    console.log(`🎵 Генерирую shot ${frameId}: ${prompt}`)
    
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
    console.error(`❌ Ошибка генерации shot ${frameId}:`, error.message)
    return {
      success: false,
      error: error.message
    }
  }
}

// Основная функция генерации всех кадров
async function generateMusicVideoShots() {
  console.log('🎵 Начинаем генерацию 33 music video shots...\n')
  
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
  const outputDir = path.join(process.cwd(), 'output', 'music-video-360', `shots_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый кадр
  const results = []
  let successCount = 0
  
  for (let i = 0; i < musicVideoShotPrompts.length; i++) {
    const promptData = musicVideoShotPrompts[i]
    console.log(`🎬 [${i + 1}/33] ${promptData.title}`)
    
    try {
      const result = await generateMusicVideoShot(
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
        
        const fileName = `shot_${promptData.id.toString().padStart(2, '0')}_${promptData.title.replace(/\s+/g, '_').toLowerCase().replace(/[^a-z0-9_]/g, '')}.jpg`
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
        console.log(`✅ Shot ${promptData.id} сохранен: ${fileName}`)
        
        // Задержка между запросами
        await new Promise(resolve => setTimeout(resolve, 2000))
        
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
  await createMusicVideoHTMLPreview(results, outputDir, referencePhotoPath)
  
  // Выводим итоги
  console.log(`\n🎵 ГЕНЕРАЦИЯ ЗАВЕРШЕНА!`)
  console.log(`📊 Успешно: ${successCount}/${musicVideoShotPrompts.length} shots`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML презентация: ${path.join(outputDir, 'music_video_360_preview.html')}`)
  
  return results
}

// Создание HTML отчета для music video shots
async function createMusicVideoHTMLPreview(results, outputDir, referencePhotoPath) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🎵 Music Video 360° Shots</title>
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
        .video-description {
            margin-bottom: 40px;
            padding: 25px;
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            border: 1px solid rgba(135, 206, 235, 0.3);
        }
        .video-description h3 {
            color: #87CEEB;
            margin-top: 0;
        }
        .shot-categories {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 20px;
            margin: 30px 0;
        }
        .category-card {
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            padding: 20px;
            border: 1px solid rgba(135, 206, 235, 0.3);
        }
        .category-card h3 {
            color: #87CEEB;
            margin-top: 0;
        }
        .category-progress {
            background: rgba(0,0,0,0.3);
            border-radius: 10px;
            height: 8px;
            margin: 10px 0;
        }
        .category-progress-fill {
            background: linear-gradient(90deg, #87CEEB, #B0E0E6);
            height: 100%;
            border-radius: 10px;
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
        .music-badge {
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
            <h1>🎵 MUSIC VIDEO 360° SHOTS</h1>
            <div class="subtitle">33 Camera Angles × Полная съемка артиста</div>
            <div class="subtitle">Эффект музыкального клипа 360°</div>
        </div>
        
        <div class="video-description">
            <h3>🎬 Концепция музыкального клипа</h3>
            <p><strong>Идея:</strong> Создание эффекта полной съемки артиста со всех возможных углов</p>
            <p><strong>Техника:</strong> 33 разных положения камеры для динамичного клипа</p>
            <p><strong>Результат:</strong> Материал для монтажа профессионального music video</p>
            
            <div style="margin: 20px 0;">
                <span class="music-badge">🎵 Music Video</span>
                <span class="music-badge">🎬 360° Coverage</span>
                <span class="music-badge">🎭 Artist Performance</span>
                <span class="music-badge">📐 16:9 Format</span>
                <span class="music-badge">🎨 Professional Cinematography</span>
            </div>
        </div>
        
        <div class="shot-categories">
            <div class="category-card">
                <h3>🔍 КРУПНЫЕ ПЛАНЫ (1-8)</h3>
                <p>Детальные shots лица и эмоций</p>
                <div class="category-progress">
                    <div class="category-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 1 && r.id <= 8).length / 8) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 1 && r.id <= 8).length}/8 shots</small>
            </div>
            <div class="category-card">
                <h3>🎯 СРЕДНИЕ ПЛАНЫ (9-16)</h3>
                <p>Динамичные углы исполнения</p>
                <div class="category-progress">
                    <div class="category-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 9 && r.id <= 16).length / 8) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 9 && r.id <= 16).length}/8 shots</small>
            </div>
            <div class="category-card">
                <h3>🌅 ШИРОКИЕ ПЛАНЫ (17-24)</h3>
                <p>Общие планы и атмосфера</p>
                <div class="category-progress">
                    <div class="category-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 17 && r.id <= 24).length / 8) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 17 && r.id <= 24).length}/8 shots</small>
            </div>
            <div class="category-card">
                <h3>🎨 ХУДОЖЕСТВЕННЫЕ (25-33)</h3>
                <p>Креативные и финальные углы</p>
                <div class="category-progress">
                    <div class="category-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 25 && r.id <= 33).length / 9) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 25 && r.id <= 33).length}/9 shots</small>
            </div>
        </div>
        
        <div class="reference-section">
            <h2>📸 Референсная фотография артиста</h2>
            <img src="${path.basename(referencePhotoPath)}" alt="Референс" class="reference-image">
            <p>Основа для всех 33 camera shots</p>
        </div>
        
        <div class="frames-grid">
            ${results.map(result => {
              let categoryName = '';
              if (result.id >= 1 && result.id <= 8) categoryName = 'КРУПНЫЕ';
              else if (result.id >= 9 && result.id <= 16) categoryName = 'СРЕДНИЕ';
              else if (result.id >= 17 && result.id <= 24) categoryName = 'ШИРОКИЕ';
              else categoryName = 'ХУДОЖЕСТВЕННЫЕ';
              
              if (result.success) {
                return `
                    <div class="frame-card">
                        <img src="${path.basename(result.local_path)}" alt="Shot ${result.id}" class="frame-image">
                        <div class="frame-info">
                            <div class="shot-indicator">${categoryName}</div>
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
                            <div class="shot-indicator">${categoryName}</div>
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
            <h3>📊 Статистика Music Video 360°</h3>
            <p>Успешно сгенерировано: ${results.filter(r => r.success).length} из ${results.length} camera shots</p>
            <p>Процент успеха: ${Math.round((results.filter(r => r.success).length / results.length) * 100)}%</p>
            <p>Технология: FLUX Kontext Pro для консистентности артиста</p>
            <p>Концепция: 360° съемка для музыкального клипа</p>
            <p>Формат: 1280x720 (16:9)</p>
            <p>Готово для монтажа: Профессиональный music video материал 🎵</p>
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'music_video_360_preview.html')
  await fs.writeFile(htmlPath, html)
  
  // Копируем референсное фото в директорию результатов
  await fs.copyFile(referencePhotoPath, path.join(outputDir, path.basename(referencePhotoPath)))
  
  console.log(`📄 HTML презентация создана: ${htmlPath}`)
}

// Запуск если файл вызван напрямую
if (require.main === module) {
  generateMusicVideoShots()
    .then(results => {
      const successCount = results.filter(r => r.success).length
      console.log(`\n🎵 Генерация music video 360° завершена!`)
      console.log(`🎬 Создано ${successCount} camera shots для клипа`)
      console.log(`📐 Формат: 1280x720 (16:9)`)
      console.log(`🎭 Концепция: Полная съемка артиста 360°`)
      process.exit(0)
    })
    .catch(error => {
      console.error('\n❌ Критическая ошибка:', error)
      process.exit(1)
    })
}

module.exports = { generateMusicVideoShots }
