#!/usr/bin/env node

/**
 * 📚 ГЕНЕРАЦИЯ 33 CAMERA SHOTS С КНИГОЙ "VIBECODING"
 * 
 * Полная съемка артиста со всех возможных углов
 * Эффект клипа 360° с книгой в руках
 * Консистентные цвета и атмосфера + книга VIBECODING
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

// 33 различных camera shots для музыкального клипа 360° С КНИГОЙ
const vibeCodingBookShotPrompts = [
  // КРУПНЫЕ ПЛАНЫ (1-8)
  {
    id: 1,
    title: "Extreme close-up с книгой",
    prompt: "extreme close-up shot holding book with 'VIBECODING' text visible, professional cinematography"
  },
  {
    id: 2,
    title: "Close-up портрет с книгой",
    prompt: "close-up shot holding book titled 'VIBECODING', professional cinematography"
  },
  {
    id: 3,
    title: "Профиль левый с книгой",
    prompt: "close-up left profile shot holding book with 'VIBECODING' title, professional cinematography"
  },
  {
    id: 4,
    title: "Профиль правый с книгой",
    prompt: "close-up right profile shot holding book titled 'VIBECODING', professional cinematography"
  },
  {
    id: 5,
    title: "Три четверти левый с книгой",
    prompt: "three-quarter left angle close-up shot holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 6,
    title: "Три четверти правый с книгой",
    prompt: "three-quarter right angle close-up shot holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 7,
    title: "Макро книга и лицо",
    prompt: "macro close-up shot focusing on 'VIBECODING' book title and face, professional cinematography"
  },
  {
    id: 8,
    title: "Крупный план книга в руках",
    prompt: "extreme close-up detail shot of hands holding 'VIBECODING' book, professional cinematography"
  },

  // СРЕДНИЕ ПЛАНЫ (9-16)
  {
    id: 9,
    title: "Medium close-up с книгой фронт",
    prompt: "medium close-up shot holding 'VIBECODING' book front view, professional cinematography"
  },
  {
    id: 10,
    title: "Medium shot с книгой центр",
    prompt: "medium shot holding book with 'VIBECODING' title, professional cinematography"
  },
  {
    id: 11,
    title: "Medium левый угол с книгой",
    prompt: "medium shot left angle holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 12,
    title: "Medium правый угол с книгой",
    prompt: "medium shot right angle holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 13,
    title: "Medium сверху с книгой",
    prompt: "medium high angle shot holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 14,
    title: "Medium снизу с книгой",
    prompt: "medium low angle shot holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 15,
    title: "Medium диагональ с книгой",
    prompt: "medium diagonal shot holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 16,
    title: "Medium wide с книгой",
    prompt: "medium wide shot holding 'VIBECODING' book, professional cinematography"
  },

  // ШИРОКИЕ ПЛАНЫ (17-24)
  {
    id: 17,
    title: "Wide shot с книгой общий",
    prompt: "wide shot holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 18,
    title: "Wide левая сторона с книгой",
    prompt: "wide shot left side holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 19,
    title: "Wide правая сторона с книгой",
    prompt: "wide shot right side holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 20,
    title: "Wide сверху с книгой",
    prompt: "wide high angle shot holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 21,
    title: "Wide снизу с книгой",
    prompt: "wide low angle shot holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 22,
    title: "Wide диагональ левый с книгой",
    prompt: "wide diagonal left shot holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 23,
    title: "Wide диагональ правый с книгой",
    prompt: "wide diagonal right shot holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 24,
    title: "Extreme wide с книгой",
    prompt: "extreme wide shot holding 'VIBECODING' book, professional cinematography"
  },

  // ДИНАМИЧЕСКИЕ И ХУДОЖЕСТВЕННЫЕ УГЛЫ (25-33)
  {
    id: 25,
    title: "Наклонная камера левая с книгой",
    prompt: "tilted camera angle left holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 26,
    title: "Наклонная камера правая с книгой",
    prompt: "tilted camera angle right holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 27,
    title: "Вращение камеры с книгой",
    prompt: "rotating camera angle holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 28,
    title: "Птичий взгляд с книгой",
    prompt: "bird's eye view shot holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 29,
    title: "Лягушачий взгляд с книгой",
    prompt: "worm's eye view shot holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 30,
    title: "Кинематографический с книгой",
    prompt: "cinematic shot holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 31,
    title: "Артистический угол с книгой",
    prompt: "artistic angle shot holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 32,
    title: "Драматический план с книгой",
    prompt: "dramatic shot holding 'VIBECODING' book, professional cinematography"
  },
  {
    id: 33,
    title: "Финальный эпический с книгой",
    prompt: "epic finale shot holding 'VIBECODING' book, professional cinematography"
  }
]

// Функция для генерации изображения через Replicate API
async function generateVibeCodingBookShot(prompt, referenceImageBase64, frameId) {
  try {
    console.log(`📚 Генерирую shot с книгой ${frameId}: ${prompt}`)
    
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
    console.error(`❌ Ошибка генерации shot с книгой ${frameId}:`, error.message)
    return {
      success: false,
      error: error.message
    }
  }
}

// Основная функция генерации всех кадров с книгой
async function generateVibeCodingBookShots() {
  console.log('📚 Начинаем генерацию 33 music video shots с книгой VIBECODING...\n')
  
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
  const outputDir = path.join(process.cwd(), 'output', 'vibecoding-book-360', `shots_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый кадр
  const results = []
  let successCount = 0
  
  for (let i = 0; i < vibeCodingBookShotPrompts.length; i++) {
    const promptData = vibeCodingBookShotPrompts[i]
    console.log(`🎬 [${i + 1}/33] ${promptData.title}`)
    
    try {
      const result = await generateVibeCodingBookShot(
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
        
        const fileName = `vibecoding_shot_${promptData.id.toString().padStart(2, '0')}_${promptData.title.replace(/\s+/g, '_').toLowerCase().replace(/[^a-z0-9_]/g, '')}.jpg`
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
        console.log(`✅ VIBECODING Shot ${promptData.id} сохранен: ${fileName}`)
        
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
  await createVibeCodingBookHTMLPreview(results, outputDir, referencePhotoPath)
  
  // Выводим итоги
  console.log(`\n📚 ГЕНЕРАЦИЯ VIBECODING BOOK SHOTS ЗАВЕРШЕНА!`)
  console.log(`📊 Успешно: ${successCount}/${vibeCodingBookShotPrompts.length} shots`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML презентация: ${path.join(outputDir, 'vibecoding_book_360_preview.html')}`)
  
  return results
}

// Создание HTML отчета для VIBECODING book shots
async function createVibeCodingBookHTMLPreview(results, outputDir, referencePhotoPath) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>📚 VIBECODING Book 360° Shots</title>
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
            background: linear-gradient(135deg, #9B59B6 0%, #8E44AD 50%, #7B2D8C 100%);
            border-radius: 15px;
            box-shadow: 0 10px 30px rgba(155, 89, 182, 0.3);
        }
        h1 {
            margin: 0;
            font-size: 2.8em;
            text-shadow: 2px 2px 8px rgba(0,0,0,0.5);
            background: linear-gradient(135deg, #ffffff, #9B59B6);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        .subtitle {
            margin-top: 10px;
            font-size: 1.2em;
            opacity: 0.9;
        }
        .book-description {
            margin-bottom: 40px;
            padding: 25px;
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            border: 1px solid rgba(155, 89, 182, 0.3);
        }
        .book-description h3 {
            color: #9B59B6;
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
            border: 1px solid rgba(155, 89, 182, 0.3);
        }
        .category-card h3 {
            color: #9B59B6;
            margin-top: 0;
        }
        .category-progress {
            background: rgba(0,0,0,0.3);
            border-radius: 10px;
            height: 8px;
            margin: 10px 0;
        }
        .category-progress-fill {
            background: linear-gradient(90deg, #9B59B6, #8E44AD);
            height: 100%;
            border-radius: 10px;
        }
        .reference-section {
            margin-bottom: 40px;
            text-align: center;
            padding: 20px;
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            border: 1px solid rgba(155, 89, 182, 0.3);
        }
        .reference-image {
            max-width: 300px;
            border-radius: 12px;
            box-shadow: 0 8px 20px rgba(0,0,0,0.4);
            border: 2px solid #9B59B6;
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
            border: 1px solid rgba(155, 89, 182, 0.2);
        }
        .frame-card:hover {
            transform: translateY(-8px);
            box-shadow: 0 15px 35px rgba(155, 89, 182, 0.4);
            border-color: #9B59B6;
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
            color: #9B59B6;
            font-weight: bold;
            font-size: 1.3em;
            text-shadow: 0 2px 4px rgba(0,0,0,0.3);
        }
        .frame-title {
            color: #ffffff;
            font-size: 1.0em;
            font-weight: 600;
        }
        .book-indicator {
            font-size: 0.8em;
            padding: 4px 8px;
            border-radius: 12px;
            background: rgba(155, 89, 182, 0.2);
            color: #9B59B6;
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
            border-left: 3px solid #9B59B6;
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
            background: rgba(155, 89, 182, 0.1);
            border-radius: 12px;
            border: 1px solid rgba(155, 89, 182, 0.3);
        }
        .book-badge {
            display: inline-block;
            background: rgba(155, 89, 182, 0.2);
            padding: 5px 10px;
            border-radius: 15px;
            font-size: 0.9em;
            margin: 5px;
            border: 1px solid rgba(155, 89, 182, 0.3);
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>📚 VIBECODING BOOK 360°</h1>
            <div class="subtitle">33 Camera Shots × Книга в руках</div>
            <div class="subtitle">Музыкальный клип с программированием</div>
        </div>
        
        <div class="book-description">
            <h3>📖 Концепция с книгой VIBECODING</h3>
            <p><strong>Идея:</strong> Создание полной съемки артиста с книгой "VIBECODING" в руках</p>
            <p><strong>Техника:</strong> 33 разных положения камеры + консистентная книга</p>
            <p><strong>Результат:</strong> Материал для монтажа клипа о программировании</p>
            
            <div style="margin: 20px 0;">
                <span class="book-badge">📚 VIBECODING Book</span>
                <span class="book-badge">🎬 360° Coverage</span>
                <span class="book-badge">💜 Coding Vibes</span>
                <span class="book-badge">📐 16:9 Format</span>
                <span class="book-badge">🎨 Professional</span>
            </div>
        </div>
        
        <div class="shot-categories">
            <div class="category-card">
                <h3>🔍 КРУПНЫЕ ПЛАНЫ С КНИГОЙ (1-8)</h3>
                <p>Детальные shots с книгой VIBECODING</p>
                <div class="category-progress">
                    <div class="category-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 1 && r.id <= 8).length / 8) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 1 && r.id <= 8).length}/8 shots</small>
            </div>
            <div class="category-card">
                <h3>🎯 СРЕДНИЕ ПЛАНЫ С КНИГОЙ (9-16)</h3>
                <p>Динамичные углы с книгой</p>
                <div class="category-progress">
                    <div class="category-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 9 && r.id <= 16).length / 8) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 9 && r.id <= 16).length}/8 shots</small>
            </div>
            <div class="category-card">
                <h3>🌅 ШИРОКИЕ ПЛАНЫ С КНИГОЙ (17-24)</h3>
                <p>Общие планы с книгой</p>
                <div class="category-progress">
                    <div class="category-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 17 && r.id <= 24).length / 8) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 17 && r.id <= 24).length}/8 shots</small>
            </div>
            <div class="category-card">
                <h3>🎨 ХУДОЖЕСТВЕННЫЕ С КНИГОЙ (25-33)</h3>
                <p>Креативные углы с книгой</p>
                <div class="category-progress">
                    <div class="category-progress-fill" style="width: ${(results.filter(r => r.success && r.id >= 25 && r.id <= 33).length / 9) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id >= 25 && r.id <= 33).length}/9 shots</small>
            </div>
        </div>
        
        <div class="reference-section">
            <h2>📸 Референсная фотография</h2>
            <img src="${path.basename(referencePhotoPath)}" alt="Референс" class="reference-image">
            <p>Основа для всех 33 shots с книгой VIBECODING</p>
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
                            <div class="book-indicator">📚 VIBECODING Book</div>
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
            <h3>📊 Статистика генерации VIBECODING</h3>
            <p><strong>Успешно:</strong> ${results.filter(r => r.success).length}/${results.length} кадров</p>
            <p><strong>Процент успеха:</strong> ${Math.round((results.filter(r => r.success).length / results.length) * 100)}%</p>
        </div>
    </div>
</body>
</html>`;

  const htmlPath = path.join(outputDir, 'vibecoding_book_360_preview.html')
  await fs.writeFile(htmlPath, html)
  
  // Копируем референсное фото в директорию вывода
  const referenceBuffer = await fs.readFile(referencePhotoPath)
  const referenceDestPath = path.join(outputDir, path.basename(referencePhotoPath))
  await fs.writeFile(referenceDestPath, referenceBuffer)
  
  console.log(`📝 HTML презентация создана: ${htmlPath}`)
}

// Запуск генерации
generateVibeCodingBookShots().catch(console.error)
