#!/usr/bin/env node

/**
 * 🎭🎧 МИКРОТЕСТ: СКРЕЩИВАНИЕ ДВУХ ФОТО
 * 
 * Тестируем Multi-Image Kontext Max для объединения playom.jpg + dj.JPG
 * Без фильтров, просто смешиваем две фотографии
 */

const fs = require('fs/promises')
const path = require('path')
const axios = require('axios')
require('dotenv').config()

// Принудительно устанавливаем рабочий токен
process.env.REPLICATE_API_TOKEN = 'r8_BcAdO3Lsy4Er7XAQxmoHjrXskbdGj5m0XyaEv';

// Импорт Replicate
const Replicate = require('replicate')
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
})

// Пути к фотографиям
const PHOTO_1_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/playom.jpg'
const PHOTO_2_PATH = '/Users/playom/999-multibots-telegraf/assets/bible_vibecoder/dj.JPG'

// Простые промпты для тестирования скрещивания
const crossTestPrompts = [
  {
    id: 1,
    title: "Базовое скрещивание",
    prompt: "A creative fusion of these two people, artistic blend, professional photography"
  },
  {
    id: 2, 
    title: "DJ микс",
    prompt: "DJ mixing music, combining the essence of both people, electronic music scene, professional lighting"
  },
  {
    id: 3,
    title: "Портрет гибрид",
    prompt: "Portrait combining features from both people, artistic photography, studio lighting, high resolution"
  }
]

// Функция генерации с двумя изображениями
async function generateMultiImageCross(prompt, image1Base64, image2Base64, frameId, title) {
  try {
    console.log(`🎭 Генерирую скрещивание ${frameId}: ${title}`)
    console.log(`📝 Промпт: ${prompt}`)
    
    // Используем Multi-Image Kontext Max
    console.log('🔄 Вызываем flux-kontext-apps/multi-image-kontext-max...')
    
    const output = await replicate.run("flux-kontext-apps/multi-image-kontext-max", {
      input: {
        prompt: prompt,
        input_image_1: image1Base64,
        input_image_2: image2Base64,
        width: 1024,
        height: 1024,
        aspect_ratio: "1:1",
        num_inference_steps: 20,
        guidance_scale: 3.5,
        num_outputs: 1
      }
    })
    
    console.log('✅ API ответил успешно')
    
    // Обрабатываем результат
    if (Array.isArray(output) && output.length > 0) {
      return { success: true, image_url: output[0] }
    } else if (typeof output === 'string') {
      return { success: true, image_url: output }
    } else {
      console.log('🔍 Неожиданный формат вывода:', typeof output, output)
      throw new Error('Неожиданный формат ответа от API')
    }
    
  } catch (error) {
    console.error(`❌ Ошибка генерации скрещивания ${frameId}:`, error.message)
    return {
      success: false,
      error: error.message
    }
  }
}

// Основная функция теста
async function runMultiImageCrossTest() {
  console.log('🎭🎧 Запускаем микротест скрещивания двух фото...\n')
  
  // Проверяем наличие фотографий
  try {
    await fs.access(PHOTO_1_PATH)
    await fs.access(PHOTO_2_PATH)
    console.log(`✅ Фото 1 найдено: ${PHOTO_1_PATH}`)
    console.log(`✅ Фото 2 найдено: ${PHOTO_2_PATH}`)
  } catch (error) {
    console.error(`❌ Фотографии не найдены:`, error.message)
    return
  }
  
  // Читаем и конвертируем изображения в base64
  console.log('\n📖 Читаем изображения...')
  const photo1Buffer = await fs.readFile(PHOTO_1_PATH)
  const photo2Buffer = await fs.readFile(PHOTO_2_PATH)
  
  const photo1Base64 = `data:image/jpeg;base64,${photo1Buffer.toString('base64')}`
  const photo2Base64 = `data:image/jpeg;base64,${photo2Buffer.toString('base64')}`
  
  console.log(`✅ Фото 1 размер: ${Math.round(photo1Buffer.length / 1024)}KB`)
  console.log(`✅ Фото 2 размер: ${Math.round(photo2Buffer.length / 1024)}KB`)
  
  // Создаем директорию для результатов
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'multi-image-cross-test', `cross_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`\n📁 Создана директория: ${outputDir}\n`)
  
  // Копируем исходные фото для сравнения
  await fs.copyFile(PHOTO_1_PATH, path.join(outputDir, 'original_1_playom.jpg'))
  await fs.copyFile(PHOTO_2_PATH, path.join(outputDir, 'original_2_dj.jpg'))
  console.log('📋 Исходные фото скопированы для сравнения\n')
  
  // Генерируем каждый тест
  const results = []
  let successCount = 0
  
  for (let i = 0; i < crossTestPrompts.length; i++) {
    const promptData = crossTestPrompts[i]
    console.log(`\n🎬 [${i + 1}/${crossTestPrompts.length}] ${promptData.title}`)
    console.log('━'.repeat(50))
    
    try {
      const result = await generateMultiImageCross(
        promptData.prompt,
        photo1Base64,
        photo2Base64,
        promptData.id,
        promptData.title
      )
      
      if (result.success && result.image_url) {
        // Скачиваем изображение
        console.log('📥 Скачиваем результат...')
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        
        const fileName = `cross_${promptData.id.toString().padStart(2, '0')}_${promptData.title.replace(/[^a-zA-Z0-9а-яА-Я]/g, '_').toLowerCase()}.jpg`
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
        console.log(`💾 Сохранено: ${fileName}`)
        console.log(`🔗 URL: ${result.image_url}`)
        
        // Задержка между запросами
        if (i < crossTestPrompts.length - 1) {
          console.log('⏱️ Пауза 3 секунды...')
          await new Promise(resolve => setTimeout(resolve, 3000))
        }
        
      } else {
        console.log(`❌ Ошибка генерации: ${result.error}`)
        results.push({
          id: promptData.id,
          title: promptData.title,
          error: result.error,
          success: false
        })
      }
    } catch (error) {
      console.log(`❌ Критическая ошибка: ${error.message}`)
      results.push({
        id: promptData.id,
        title: promptData.title,
        error: error.message,
        success: false
      })
    }
  }
  
  // Создаем HTML превью
  await createCrossTestHTMLPreview(results, outputDir)
  
  // Выводим итоги
  console.log(`\n${'🎭'.repeat(20)}`)
  console.log(`🎭🎧 МИКРОТЕСТ СКРЕЩИВАНИЯ ЗАВЕРШЕН!`)
  console.log(`📊 Успешно: ${successCount}/${crossTestPrompts.length} генераций`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML превью: ${path.join(outputDir, 'cross_test_preview.html')}`)
  console.log(`${'🎭'.repeat(20)}`)
  
  return results
}

// Создание HTML превью
async function createCrossTestHTMLPreview(results, outputDir) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🎭🎧 Multi-Image Cross Test</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: #ffffff;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
        }
        .header {
            text-align: center;
            margin-bottom: 40px;
            background: rgba(255,255,255,0.1);
            padding: 30px;
            border-radius: 20px;
            backdrop-filter: blur(10px);
        }
        .header h1 {
            margin: 0;
            font-size: 3em;
            background: linear-gradient(45deg, #ff6b6b, #4ecdc4, #45b7d1);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
        }
        .originals {
            display: flex;
            gap: 20px;
            margin-bottom: 40px;
            justify-content: center;
        }
        .original-card {
            background: rgba(255,255,255,0.1);
            padding: 20px;
            border-radius: 15px;
            backdrop-filter: blur(10px);
            text-align: center;
        }
        .original-card img {
            max-width: 200px;
            max-height: 200px;
            border-radius: 10px;
            object-fit: cover;
        }
        .results-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
            gap: 30px;
            margin-top: 30px;
        }
        .result-card {
            background: rgba(255,255,255,0.1);
            border-radius: 20px;
            padding: 25px;
            backdrop-filter: blur(10px);
            border: 1px solid rgba(255,255,255,0.2);
            transition: transform 0.3s ease;
        }
        .result-card:hover {
            transform: translateY(-5px);
        }
        .result-card img {
            width: 100%;
            border-radius: 15px;
            margin-bottom: 15px;
        }
        .result-title {
            font-size: 1.5em;
            font-weight: bold;
            margin-bottom: 10px;
            color: #4ecdc4;
        }
        .result-prompt {
            background: rgba(0,0,0,0.3);
            padding: 15px;
            border-radius: 10px;
            font-family: monospace;
            font-size: 0.9em;
            line-height: 1.4;
        }
        .success { border-left: 5px solid #4ecdc4; }
        .error { border-left: 5px solid #ff6b6b; }
        .error-text { color: #ff6b6b; font-weight: bold; }
        .stats {
            background: rgba(255,255,255,0.1);
            padding: 20px;
            border-radius: 15px;
            text-align: center;
            margin-bottom: 30px;
            backdrop-filter: blur(10px);
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🎭🎧 Multi-Image Cross Test</h1>
            <p>Скрещивание двух фотографий с помощью Multi-Image Kontext Max</p>
        </div>
        
        <div class="stats">
            <h2>📊 Статистика теста</h2>
            <p><strong>Успешных генераций:</strong> ${results.filter(r => r.success).length}/${results.length}</p>
            <p><strong>Модель:</strong> flux-kontext-apps/multi-image-kontext-max</p>
            <p><strong>Время теста:</strong> ${new Date().toLocaleString('ru-RU')}</p>
        </div>

        <div class="originals">
            <div class="original-card">
                <h3>🎭 Исходное фото 1</h3>
                <img src="original_1_playom.jpg" alt="Playom">
                <p>playom.jpg</p>
            </div>
            <div class="original-card">
                <h3>🎧 Исходное фото 2</h3>
                <img src="original_2_dj.jpg" alt="DJ">
                <p>dj.JPG</p>
            </div>
        </div>

        <div class="results-grid">
            ${results.map(result => `
                <div class="result-card ${result.success ? 'success' : 'error'}">
                    <div class="result-title">${result.title}</div>
                    ${result.success ? 
                        `<img src="${path.basename(result.local_path)}" alt="${result.title}">
                         <div class="result-prompt">${result.prompt}</div>` :
                        `<div class="error-text">❌ Ошибка: ${result.error}</div>`
                    }
                </div>
            `).join('')}
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'cross_test_preview.html')
  await fs.writeFile(htmlPath, html)
  console.log(`📄 HTML превью создан: ${htmlPath}`)
}

// Запуск теста
runMultiImageCrossTest()
  .then(results => {
    const successCount = results.filter(r => r.success).length
    if (successCount > 0) {
      console.log('\n🎉 Микротест завершён успешно!')
      // Автоматически открываем превью
      const outputDir = results[0]?.local_path ? path.dirname(results[0].local_path) : null
      if (outputDir) {
        const htmlPath = path.join(outputDir, 'cross_test_preview.html')
        require('child_process').exec(`open "${htmlPath}"`)
      }
    } else {
      console.log('\n💥 Все генерации не удались')
    }
    process.exit(0)
  })
  .catch(error => {
    console.error('💥 Критическая ошибка:', error)
    process.exit(1)
  })
