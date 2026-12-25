#!/usr/bin/env node

/**
 * 👼 ГЕНЕРАЦИЯ 6 АНГЕЛЬСКИХ КРУПНЫХ ПЛАНОВ
 * 
 * Женщина в белом платье - ангельская стилистика, крупные планы
 * Используется проверенная структура из рабочих скриптов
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

// 6 промптов для ангельских крупных планов
const angelicCloseupPrompts = [
  {
    id: 1,
    title: "Ангельский портрет",
    prompt: "woman in white dress as focal point of dance floor, soft tiffany blue and ethereal sky blue lights creating angelic atmosphere, Burning Man White Party, heavenly glow, elegant desert celebration, extreme close-up of her serene angelic face with soft blue reflections in her eyes, gentle glamorous ambiance, celestial lighting, peaceful expression"
  },
  {
    id: 2,
    title: "Глаза с небесным отражением",
    prompt: "woman in white dress as focal point of dance floor, soft tiffany blue and ethereal sky blue lights creating angelic atmosphere, Burning Man White Party, heavenly glow, elegant desert celebration, ultra close-up of her eyes with tiffany blue light reflections, gentle glamorous ambiance, celestial lighting, dreamy gaze"
  },
  {
    id: 3,
    title: "Профиль в небесном свете",
    prompt: "woman in white dress as focal point of dance floor, soft tiffany blue and ethereal sky blue lights creating angelic atmosphere, Burning Man White Party, heavenly glow, elegant desert celebration, close-up profile shot with soft blue rim lighting, gentle glamorous ambiance, celestial lighting, ethereal beauty"
  },
  {
    id: 4,
    title: "Руки в молитвенной позе",
    prompt: "woman in white dress as focal point of dance floor, soft tiffany blue and ethereal sky blue lights creating angelic atmosphere, Burning Man White Party, heavenly glow, elegant desert celebration, close-up of her graceful hands in prayer-like dance pose, gentle glamorous ambiance, celestial lighting, spiritual moment"
  },
  {
    id: 5,
    title: "Улыбка в ангельском свете",
    prompt: "woman in white dress as focal point of dance floor, soft tiffany blue and ethereal sky blue lights creating angelic atmosphere, Burning Man White Party, heavenly glow, elegant desert celebration, close-up of her gentle angelic smile with soft blue glow on skin, gentle glamorous ambiance, celestial lighting, pure joy"
  },
  {
    id: 6,
    title: "Плечи и декольте",
    prompt: "woman in white dress as focal point of dance floor, soft tiffany blue and ethereal sky blue lights creating angelic atmosphere, Burning Man White Party, heavenly glow, elegant desert celebration, close-up of her shoulders and neckline with white dress catching ethereal light, gentle glamorous ambiance, celestial lighting, elegant grace"
  }
]

// Функция для генерации изображения через Replicate API
async function generateAngelicFrame(prompt, referenceImageBase64, frameId) {
  try {
    console.log(`👼 Генерирую кадр ${frameId}: ${prompt.substring(0, 60)}...`)
    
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
async function generateAngelicCloseups() {
  console.log('👼 Начинаем генерацию ангельских крупных планов...\n')
  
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
  const outputDir = path.join(process.cwd(), 'output', 'angelic-closeups', `frames_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый кадр
  const results = []
  let successCount = 0
  
  for (let i = 0; i < angelicCloseupPrompts.length; i++) {
    const promptData = angelicCloseupPrompts[i]
    console.log(`🎬 [${i + 1}/6] ${promptData.title}`)
    
    try {
      const result = await generateAngelicFrame(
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
  await createAngelicHTMLPreview(results, outputDir, referencePhotoPath)
  
  // Выводим итоги
  console.log(`\n👼 ГЕНЕРАЦИЯ ЗАВЕРШЕНА!`)
  console.log(`📊 Успешно: ${successCount}/${angelicCloseupPrompts.length} кадров`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML презентация: ${path.join(outputDir, 'angelic_closeups_preview.html')}`)
  
  return results
}

// Создание HTML отчета для ангельских крупных планов
async function createAngelicHTMLPreview(results, outputDir, referencePhotoPath) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>👼 Ангельские крупные планы</title>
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
        .festival-description {
            margin-bottom: 40px;
            padding: 25px;
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            border: 1px solid rgba(135, 206, 235, 0.3);
        }
        .festival-description h3 {
            color: #87CEEB;
            margin-top: 0;
        }
        .scene-parts {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 20px;
            margin: 30px 0;
        }
        .part-card {
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            padding: 20px;
            border: 1px solid rgba(135, 206, 235, 0.3);
        }
        .part-card h3 {
            color: #87CEEB;
            margin-top: 0;
        }
        .part-progress {
            background: rgba(0,0,0,0.3);
            border-radius: 10px;
            height: 8px;
            margin: 10px 0;
        }
        .part-progress-fill {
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
        .part-indicator {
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
        .angelic-badge {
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
            <h1>👼 АНГЕЛЬСКИЕ КРУПНЫЕ ПЛАНЫ</h1>
            <div class="subtitle">Женщина в белом платье × Небесная стилистика × Крупные планы</div>
            <div class="subtitle">Burning Man White Party в ангельском свете</div>
        </div>
        
        <div class="festival-description">
            <h3>🎬 Концепция крупных планов</h3>
            <p><strong>Стиль:</strong> Ангельская, небесная атмосфера с нежными tiffany blue оттенками</p>
            <p><strong>Фокус:</strong> Детальные крупные планы разных частей и эмоций</p>
            <p><strong>Освещение:</strong> Мягкое, элегантное, небесное сияние вместо агрессивного зеленого</p>
            
            <div style="margin: 20px 0;">
                <span class="angelic-badge">👼 Ангельская красота</span>
                <span class="angelic-badge">💙 Tiffany Blue</span>
                <span class="angelic-badge">✨ Небесное сияние</span>
                <span class="angelic-badge">🎬 Крупные планы</span>
                <span class="angelic-badge">🤍 Элегантность</span>
            </div>
        </div>
        
        <div class="scene-parts">
            <div class="part-card">
                <h3>👼 Портреты</h3>
                <p>Ангельские крупные планы лица</p>
                <div class="part-progress">
                    <div class="part-progress-fill" style="width: ${(results.filter(r => r.success && (r.id === 1 || r.id === 2)).length / 2) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && (r.id === 1 || r.id === 2)).length}/2 кадров</small>
            </div>
            <div class="part-card">
                <h3>🌙 Профили</h3>
                <p>Боковые планы в свете</p>
                <div class="part-progress">
                    <div class="part-progress-fill" style="width: ${(results.filter(r => r.success && r.id === 3).length / 1) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && r.id === 3).length}/1 кадр</small>
            </div>
            <div class="part-card">
                <h3>🙏 Детали</h3>
                <p>Руки, улыбка, плечи</p>
                <div class="part-progress">
                    <div class="part-progress-fill" style="width: ${(results.filter(r => r.success && (r.id === 4 || r.id === 5 || r.id === 6)).length / 3) * 100}%"></div>
                </div>
                <small>${results.filter(r => r.success && (r.id === 4 || r.id === 5 || r.id === 6)).length}/3 кадра</small>
            </div>
        </div>
        
        <div class="reference-section">
            <h2>📸 Референсная фотография</h2>
            <img src="${path.basename(referencePhotoPath)}" alt="Референс" class="reference-image">
        </div>
        
        <div class="frames-grid">
            ${results.map(result => {
              let partName = '';
              if (result.id === 1 || result.id === 2) partName = 'ПОРТРЕТЫ';
              else if (result.id === 3) partName = 'ПРОФИЛЬ';
              else partName = 'ДЕТАЛИ';
              
              if (result.success) {
                return `
                    <div class="frame-card">
                        <img src="${path.basename(result.local_path)}" alt="Кадр ${result.id}" class="frame-image">
                        <div class="frame-info">
                            <div class="part-indicator">${partName}</div>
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
                            <div class="part-indicator">${partName}</div>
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
            <p>Процент успеха: ${Math.round((results.filter(r => r.success).length / results.length) * 100)}%</p>
            <p>Технология: FLUX Kontext Pro для консистентности персонажа</p>
            <p>Стиль: Ангельские крупные планы × Tiffany Blue × Небесное освещение</p>
            <p>Формат: 1280x720 (16:9)</p>
            <p>Концепция: Женщина в белом как ангельская красота 👼</p>
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'angelic_closeups_preview.html')
  await fs.writeFile(htmlPath, html)
  
  // Копируем референсное фото в директорию результатов
  await fs.copyFile(referencePhotoPath, path.join(outputDir, path.basename(referencePhotoPath)))
  
  console.log(`📄 HTML презентация создана: ${htmlPath}`)
}

// Запуск если файл вызван напрямую
if (require.main === module) {
  generateAngelicCloseups()
    .then(results => {
      const successCount = results.filter(r => r.success).length
      console.log(`\n👼 Генерация ангельских крупных планов завершена!`)
      console.log(`🎬 Создано ${successCount} кадров небесной красоты`)
      console.log(`📐 Формат: 1280x720 (16:9)`)
      console.log(`💙 Стиль: Tiffany Blue × Ангельская атмосфера`)
      process.exit(0)
    })
    .catch(error => {
      console.error('\n❌ Критическая ошибка:', error)
      process.exit(1)
    })
}

module.exports = { generateAngelicCloseups }
