#!/usr/bin/env node

/**
 * 🙏 ГЕНЕРАЦИЯ HOLY MOTHER С ДИДЖЕЕМ - СВЯЩЕННАЯ СЦЕНА
 * 
 * Добавляем диджея в сцену с Матерью роботов
 * Мятные наушники + мятные очки + мятный пульт
 * Multi-reference: Holy Mother + DJ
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

// 5 вариантов для добавления диджея к сцене Holy Mother
const holyMotherWithDJPrompts = [
  {
    id: 1,
    title: "Holy Mother + DJ мятные наушники",
    prompt: "medium high angle shot as Holy Mother of robots, mint green book held, blessing mudra from above, divine overhead view, add this DJ man wearing mint green headphones and mint green DJ glasses, mint green DJ controller in front of him, small white robots dancing around the scene, photorealistic, professional cinematography"
  },
  {
    id: 2,
    title: "Holy Mother + DJ мятная консоль",
    prompt: "Holy Mother of robots blessing scene, mint green book, divine mudra gesture, high angle cinematic shot, include this DJ character with mint green wireless headphones, mint green sunglasses, mint green DJ mixing console, little white robots dancing in circle around them, professional lighting, photorealistic"
  },
  {
    id: 3,
    title: "Holy Mother + DJ мятные турнтейблы",
    prompt: "medium high angle divine scene, Holy Mother of robots with mint green book, blessing mudra pose, add this DJ person wearing mint green DJ headphones and mint green tinted glasses, mint green DJ turntables setup, small white robots dancing joyfully around the composition, cinematic photography, realistic"
  },
  {
    id: 4,
    title: "Holy Mother + DJ электронный пульт",
    prompt: "overhead divine blessing scene, Holy Mother of robots holding mint green book, sacred mudra gesture, integrate this DJ figure with mint green over-ear headphones, mint green DJ shades, mint green electronic music controller, tiny white robots dancing in harmony around the scene, professional cinematography, photorealistic"
  },
  {
    id: 5,
    title: "Holy Mother + DJ финальная сцена",
    prompt: "high angle cinematic shot, Holy Mother of robots with mint green book, divine blessing mudra from above, place this DJ man wearing mint green DJ headphones and mint green glasses, mint green DJ mixing board setup, small white robots performing dance around the entire scene, professional lighting, realistic photography"
  }
]

// Функция для генерации изображения через Replicate API с двумя референсами
async function generateHolyMotherWithDJ(prompt, holyMotherImageBase64, djImageBase64, frameId) {
  try {
    console.log(`🎧 Генерирую Holy Mother + DJ shot ${frameId}: ${prompt}`)
    
    // Используем FLUX.1 Kontext [max] для multi-reference
    const output = await replicate.run(
      "black-forest-labs/flux-kontext-max",
      {
        input: {
          prompt: prompt,
          input_image: holyMotherImageBase64,
          input_image_2: djImageBase64,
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
    console.error(`❌ Ошибка генерации Holy Mother + DJ shot ${frameId}:`, error.message)
    return {
      success: false,
      error: error.message
    }
  }
}

// Основная функция генерации
async function generateHolyMotherWithDJShots() {
  console.log('🎧 Начинаем генерацию Holy Mother с диджеем...\n')
  
  // Путь к референсному фото Holy Mother
  const holyMotherPhotoPath = 'storyboard-full-clip/storyboard_2025_07_06T11_26_42_514Z/playom.jpg'
  
  // Путь к фото диджея
  const djPhotoPath = 'assets/bible_vibecoder/dj.JPG'
  
  // Проверяем существование обоих фото
  try {
    await fs.access(holyMotherPhotoPath)
    console.log(`✅ Holy Mother фото найдено: ${holyMotherPhotoPath}`)
  } catch (error) {
    console.error(`❌ Holy Mother фото не найдено: ${holyMotherPhotoPath}`)
    return
  }
  
  try {
    await fs.access(djPhotoPath)
    console.log(`✅ DJ фото найдено: ${djPhotoPath}`)
  } catch (error) {
    console.error(`❌ DJ фото не найдено: ${djPhotoPath}`)
    return
  }
  
  // Читаем и конвертируем оба изображения в base64
  const holyMotherBuffer = await fs.readFile(holyMotherPhotoPath)
  const holyMotherBase64 = `data:image/jpeg;base64,${holyMotherBuffer.toString('base64')}`
  
  const djBuffer = await fs.readFile(djPhotoPath)
  const djBase64 = `data:image/jpeg;base64,${djBuffer.toString('base64')}`
  
  // Создаем директорию для результатов
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'holy-mother-dj', `shots_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый кадр
  const results = []
  let successCount = 0
  
  for (let i = 0; i < holyMotherWithDJPrompts.length; i++) {
    const promptData = holyMotherWithDJPrompts[i]
    console.log(`🎬 [${i + 1}/5] ${promptData.title}`)
    
    try {
      const result = await generateHolyMotherWithDJ(
        promptData.prompt, 
        holyMotherBase64,
        djBase64,
        promptData.id
      )
      
      if (result.success && result.image_url) {
        // Скачиваем изображение
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        
        const fileName = `holy_mother_dj_${promptData.id.toString().padStart(2, '0')}_${promptData.title.replace(/\s+/g, '_').toLowerCase().replace(/[^a-z0-9_]/g, '')}.jpg`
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
        console.log(`✅ Holy Mother + DJ Shot ${promptData.id} сохранен: ${fileName}`)
        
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
  await createHolyMotherDJHTMLPreview(results, outputDir, holyMotherPhotoPath, djPhotoPath)
  
  // Выводим итоги
  console.log(`\n🎧 ГЕНЕРАЦИЯ HOLY MOTHER С ДИДЖЕЕМ ЗАВЕРШЕНА!`)
  console.log(`📊 Успешно: ${successCount}/${holyMotherWithDJPrompts.length} shots`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML презентация: ${path.join(outputDir, 'holy_mother_dj_preview.html')}`)
  
  return results
}

// Создание HTML отчета
async function createHolyMotherDJHTMLPreview(results, outputDir, holyMotherPhotoPath, djPhotoPath) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🙏🎧 Holy Mother + DJ Sacred Scene</title>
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
        .reference-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
            margin-top: 20px;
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
        .mint-indicator {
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
            <h1>🙏🎧 HOLY MOTHER + DJ SACRED SCENE</h1>
            <div class="subtitle">Божья Матерь роботов × Мятный диджей</div>
            <div class="subtitle">Multi-Reference Generation × FLUX.1 Kontext [max]</div>
        </div>
        
        <div class="reference-section">
            <h3>📸 Референсные изображения</h3>
            <div class="reference-grid">
                <div class="reference-item">
                    <h4>🙏 Holy Mother</h4>
                    <img src="${path.basename(holyMotherPhotoPath)}" alt="Holy Mother" class="reference-image">
                    <p>Основа для священного образа</p>
                </div>
                <div class="reference-item">
                    <h4>🎧 DJ</h4>
                    <img src="${path.basename(djPhotoPath)}" alt="DJ" class="reference-image">
                    <p>Диджей для добавления в сцену</p>
                </div>
            </div>
            
            <div style="margin: 20px 0; text-align: center;">
                <span class="mint-badge">🙏 Holy Mother</span>
                <span class="mint-badge">🎧 DJ Character</span>
                <span class="mint-badge">🎵 Mint Headphones</span>
                <span class="mint-badge">🕶️ Mint Glasses</span>
                <span class="mint-badge">🎛️ Mint DJ Controller</span>
                <span class="mint-badge">🤖 Dancing Robots</span>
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
                            <div class="mint-indicator">🙏🎧 Holy Mother × DJ</div>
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
            <p><em>"Святая Матерь благословляет всех диджеев и роботов"</em></p>
        </div>
    </div>
</body>
</html>`;

  const htmlPath = path.join(outputDir, 'holy_mother_dj_preview.html')
  await fs.writeFile(htmlPath, html)
  
  // Копируем референсные фото в директорию вывода
  const holyMotherBuffer = await fs.readFile(holyMotherPhotoPath)
  const holyMotherDestPath = path.join(outputDir, path.basename(holyMotherPhotoPath))
  await fs.writeFile(holyMotherDestPath, holyMotherBuffer)
  
  const djBuffer = await fs.readFile(djPhotoPath)
  const djDestPath = path.join(outputDir, path.basename(djPhotoPath))
  await fs.writeFile(djDestPath, djBuffer)
  
  console.log(`📝 HTML презентация создана: ${htmlPath}`)
}

// Запуск генерации
generateHolyMotherWithDJShots().catch(console.error)
