#!/usr/bin/env node

/**
 * 🚗 ГЕНЕРАЦИЯ КРУПНЫХ ПЛАНОВ CYBERTRUCK INTERIOR
 * 
 * Использует внутреннюю систему FLUX Kontext для создания
 * 5 кадров с крупными планами актрисы за рулем кибертрака
 */

const { generateFluxKontextForInngest } = require('./src/services/generateFluxKontext.ts')
const fs = require('fs/promises')
const path = require('path')

// Промпты для 5 кадров
const cybertruckPrompts = [
  {
    id: 1,
    title: "Профиль с отражением",
    prompt: "extreme close-up profile of beautiful woman inside Tesla Cybertruck, neon dashboard lights reflecting in her eyes, dramatic cyberpunk lighting, mint green and blue glow from screens, shallow depth of field, cinematic portrait, Burning Man festival atmosphere, professional cinematography"
  },
  {
    id: 2, 
    title: "Фронтальный за рулем",
    prompt: "extreme close-up frontal portrait of woman driving Tesla Cybertruck, focused expression, hands gripping futuristic steering wheel, holographic HUD reflections on her face, tiffany blue dashboard glow, professional cinematography, Burning Man night scene"
  },
  {
    id: 3,
    title: "Глаза в зеркале",
    prompt: "extreme close-up of eyes in Cybertruck rearview mirror, neon desert lights reflecting in pupils, mysterious expression, mint colored interior lighting, cyberpunk aesthetic, dramatic shadows, Burning Man festival background"
  },
  {
    id: 4,
    title: "Касание экрана",
    prompt: "three-quarter close-up of woman in Cybertruck interior, emotional expression, touching large touchscreen display, holographic interface glowing, tiffany blue ambient lighting, futuristic car interior design, Burning Man atmosphere"
  },
  {
    id: 5,
    title: "Через боковое окно", 
    prompt: "close-up through Cybertruck side window, woman's silhouette against starry desert sky, interior ambient lighting creating rim light, contemplative mood, cyberpunk night atmosphere, professional car photography, Burning Man setting"
  }
]

async function generateCybertruckInteriorFrames() {
  console.log('🚗 Начинаем генерацию кадров Cybertruck Interior...\n')
  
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
  
  // Читаем фото для передачи в FLUX Kontext
  const photoBuffer = await fs.readFile(referencePhotoPath)
  const base64Photo = `data:image/jpeg;base64,${photoBuffer.toString('base64')}`
  
  // Создаем директорию для результатов
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'temp', 'cybertruck-interior', `frames_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый кадр
  const results = []
  
  for (const promptData of cybertruckPrompts) {
    console.log(`🎨 Генерируем кадр ${promptData.id}: ${promptData.title}`)
    console.log(`📝 Промпт: ${promptData.prompt.substring(0, 80)}...`)
    
    try {
      const result = await generateFluxKontextForInngest({
        prompt: promptData.prompt,
        inputImageUrl: base64Photo,
        modelType: 'pro',
        telegram_id: '144022504',
        username: 'cybertruck_test',
        is_ru: true
      })
      
      if (result.success && result.image_url) {
        // Скачиваем изображение
        const response = await fetch(result.image_url)
        const imageBuffer = await response.arrayBuffer()
        
        const fileName = `frame_${promptData.id.toString().padStart(2, '0')}_${promptData.title.replace(/\s+/g, '_').toLowerCase()}.jpg`
        const filePath = path.join(outputDir, fileName)
        
        await fs.writeFile(filePath, Buffer.from(imageBuffer))
        
        results.push({
          id: promptData.id,
          title: promptData.title,
          prompt: promptData.prompt,
          image_url: result.image_url,
          local_path: filePath,
          success: true
        })
        
        console.log(`✅ Кадр ${promptData.id} сохранен: ${fileName}`)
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
      console.log(`❌ Ошибка кадра ${promptData.id}: ${error.message}`)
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
  const successCount = results.filter(r => r.success).length
  console.log(`\n🎉 ГЕНЕРАЦИЯ ЗАВЕРШЕНА!`)
  console.log(`📊 Успешно: ${successCount}/${cybertruckPrompts.length} кадров`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML презентация: ${path.join(outputDir, 'cybertruck_preview.html')}`)
  
  return results
}

async function createHTMLPreview(results, outputDir, referencePhotoPath) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🚗 Cybertruck Interior - Крупные планы</title>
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
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🚗 CYBERTRUCK INTERIOR</h1>
            <div class="subtitle">Крупные планы актрисы за рулем Tesla Cybertruck</div>
            <div class="subtitle">Burning Man × Cyberpunk × Tiffany Blue Aesthetic</div>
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
            <p>Стиль: Cyberpunk × Burning Man × Tiffany Blue</p>
        </div>
    </div>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'cybertruck_preview.html')
  await fs.writeFile(htmlPath, html)
  
  // Копируем референсное фото
  await fs.copyFile(referencePhotoPath, path.join(outputDir, path.basename(referencePhotoPath)))
  
  console.log(`📄 HTML презентация создана: ${htmlPath}`)
}

// Запуск если файл вызван напрямую
if (require.main === module) {
  generateCybertruckInteriorFrames()
    .then(results => {
      console.log('\n🎉 Генерация завершена успешно!')
      process.exit(0)
    })
    .catch(error => {
      console.error('\n❌ Ошибка генерации:', error)
      process.exit(1)
    })
}

module.exports = { generateCybertruckInteriorFrames }
