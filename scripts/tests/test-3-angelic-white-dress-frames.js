#!/usr/bin/env node

/**
 * 👼 ТЕСТ 3 КАДРОВ: ЖЕНЩИНА В БЕЛОМ - АНГЕЛЬСКАЯ СТИЛИСТИКА
 * 
 * Нежная, гламурная, небесная атмосфера с сине-голубыми оттенками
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

// 3 тестовых промпта с ангельской стилистикой
const angelicTestPrompts = [
  {
    id: 1,
    title: "Ангельский портрет",
    prompt: "woman in white dress as focal point of dance floor, soft tiffany blue and ethereal sky blue lights creating angelic atmosphere, Burning Man White Party, heavenly glow, elegant desert celebration, extreme close-up of her serene angelic face with soft blue reflections, gentle glamorous ambiance, celestial lighting"
  },
  {
    id: 2,
    title: "Небесная танцовщица",
    prompt: "woman in white dress as focal point of dance floor, soft tiffany blue and ethereal sky blue lights creating angelic atmosphere, Burning Man White Party, heavenly glow, elegant desert celebration, graceful movement with flowing white fabric, gentle glamorous ambiance, celestial lighting, ethereal dance pose"
  },
  {
    id: 3,
    title: "Божественный центр",
    prompt: "woman in white dress as focal point of dance floor, soft tiffany blue and ethereal sky blue lights creating angelic atmosphere, Burning Man White Party, heavenly glow, elegant desert celebration, wide shot showing her as luminous centerpiece, gentle glamorous ambiance, celestial lighting, angelic presence radiating peace"
  }
]

console.log('👼 Тест 3 кадров: Ангельская женщина в белом платье...\n')

async function generateAngelicFrame(promptData, referenceImageBase64) {
  try {
    console.log(`🎬 Генерирую кадр ${promptData.id}: ${promptData.title}`)
    console.log(`📝 Промпт: ${promptData.prompt}`)
    
    const output = await replicate.run(
      "black-forest-labs/flux-kontext-pro",
      {
        input: {
          prompt: promptData.prompt,
          input_image: referenceImageBase64,
          width: 1280,
          height: 720,
          aspect_ratio: "16:9"
        }
      }
    )
    
    // Обрабатываем результат
    let imageUrl = null
    if (Array.isArray(output) && output.length > 0) {
      imageUrl = output[0]
    } else if (typeof output === 'string') {
      imageUrl = output
    } else {
      throw new Error('Неожиданный формат ответа от API')
    }
    
    if (imageUrl) {
      console.log(`✅ Кадр ${promptData.id} сгенерирован успешно!`)
      console.log(`🔗 URL: ${imageUrl}`)
      return {
        success: true,
        id: promptData.id,
        title: promptData.title,
        prompt: promptData.prompt,
        imageUrl: imageUrl
      }
    } else {
      throw new Error('Не удалось получить URL изображения')
    }
    
  } catch (error) {
    console.error(`❌ Ошибка генерации кадра ${promptData.id}:`, error.message)
    return {
      success: false,
      id: promptData.id,
      title: promptData.title,
      prompt: promptData.prompt,
      error: error.message
    }
  }
}

async function testAngelicWhiteDressFrames() {
  try {
    // Референсное фото
    const referencePath = '/Users/playom/999-multibots-telegraf/storyboard-full-clip/storyboard_2025_07_06T11_26_42_514Z/playom.jpg'
    
    // Проверяем существование фото
    try {
      await fs.access(referencePath)
      console.log(`✅ Референсное фото найдено: ${referencePath}`)
    } catch (error) {
      console.error(`❌ Референсное фото не найдено: ${referencePath}`)
      return
    }
    
    // Читаем и конвертируем в base64
    const photoBuffer = await fs.readFile(referencePath)
    const base64Photo = `data:image/jpeg;base64,${photoBuffer.toString('base64')}`
    
    // Создаем директорию для результатов
    const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
    const testDir = path.join(process.cwd(), 'output', 'angelic-white-dress-test', `test_3_frames_${timestamp}`)
    await fs.mkdir(testDir, { recursive: true })
    
    console.log(`📁 Создана директория: ${testDir}\n`)
    
    const results = []
    
    // Генерируем 3 кадра
    for (let i = 0; i < angelicTestPrompts.length; i++) {
      const promptData = angelicTestPrompts[i]
      
      console.log(`\n🎭 [${i + 1}/3] ${promptData.title}`)
      
      const result = await generateAngelicFrame(promptData, base64Photo)
      results.push(result)
      
      if (result.success) {
        // Скачиваем изображение
        console.log('📥 Скачиваем изображение...')
        const response = await axios.get(result.imageUrl, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        const fileName = `frame_${result.id}_${result.title.replace(/\s+/g, '_').toLowerCase()}.jpg`
        const filePath = path.join(testDir, fileName)
        
        // Сохраняем изображение
        await fs.writeFile(filePath, Buffer.from(imageBuffer))
        result.localPath = fileName
        
        console.log(`💾 Сохранено: ${fileName}`)
        
        // Задержка между запросами
        if (i < angelicTestPrompts.length - 1) {
          console.log('⏱️ Пауза 2 секунды...')
          await new Promise(resolve => setTimeout(resolve, 2000))
        }
      }
      
      console.log('') // Пустая строка
    }
    
    // Копируем референсное фото
    await fs.copyFile(referencePath, path.join(testDir, 'reference_playom.jpg'))
    
    // Создаем HTML отчет
    const htmlContent = `
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>👼 Тест: Ангельская женщина в белом</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #f0f8ff 0%, #e6f3ff 50%, #ddeeff 100%);
            color: #333;
            margin: 0;
            padding: 20px;
        }
        .container {
            max-width: 1400px;
            margin: 0 auto;
        }
        .header {
            text-align: center;
            margin-bottom: 40px;
            padding: 30px;
            background: linear-gradient(135deg, #87ceeb 0%, #b0e0e6 50%, #add8e6 100%);
            border-radius: 15px;
            color: white;
            box-shadow: 0 8px 32px rgba(135, 206, 235, 0.3);
        }
        .header h1 {
            margin: 0;
            font-size: 2.5em;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
        }
        .color-palette {
            display: flex;
            justify-content: center;
            gap: 20px;
            margin: 20px 0;
            padding: 20px;
            background: rgba(255,255,255,0.8);
            border-radius: 10px;
            box-shadow: 0 4px 16px rgba(0,0,0,0.1);
        }
        .color-sample {
            width: 60px;
            height: 60px;
            border-radius: 50%;
            border: 3px solid white;
            box-shadow: 0 4px 8px rgba(0,0,0,0.2);
        }
        .tiffany-blue { background: #87ceeb; }
        .powder-blue { background: #b0e0e6; }
        .light-blue { background: #add8e6; }
        .gallery {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
            gap: 30px;
            margin: 40px 0;
        }
        .frame-card {
            background: rgba(255,255,255,0.9);
            border-radius: 15px;
            padding: 20px;
            box-shadow: 0 8px 32px rgba(135, 206, 235, 0.2);
            transition: transform 0.3s ease, box-shadow 0.3s ease;
        }
        .frame-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 15px 40px rgba(135, 206, 235, 0.4);
        }
        .frame-card img {
            width: 100%;
            height: auto;
            border-radius: 10px;
            margin-bottom: 15px;
        }
        .frame-title {
            font-size: 1.3em;
            font-weight: bold;
            color: #4682b4;
            margin-bottom: 10px;
            text-align: center;
        }
        .frame-prompt {
            background: rgba(135, 206, 235, 0.1);
            border-radius: 8px;
            padding: 15px;
            margin: 10px 0;
            font-size: 0.9em;
            line-height: 1.4;
            border-left: 3px solid #87ceeb;
        }
        .success { color: #27ae60; font-weight: bold; }
        .error { color: #e74c3c; font-style: italic; }
        .stats {
            display: flex;
            justify-content: space-around;
            margin: 30px 0;
            padding: 20px;
            background: rgba(255,255,255,0.8);
            border-radius: 10px;
            box-shadow: 0 4px 16px rgba(0,0,0,0.1);
        }
        .stat-item {
            text-align: center;
        }
        .stat-number {
            font-size: 2em;
            font-weight: bold;
            color: #4682b4;
        }
        .next-steps {
            margin-top: 40px;
            padding: 20px;
            background: rgba(135, 206, 235, 0.1);
            border-radius: 10px;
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
            <h1>👼 Тест: Ангельская женщина в белом</h1>
            <p>Burning Man White Party - Небесная стилистика</p>
            <p>Сгенерировано: ${new Date().toLocaleString()}</p>
        </div>
        
        <div class="color-palette">
            <div>
                <div class="color-sample tiffany-blue"></div>
                <p>Tiffany Blue</p>
            </div>
            <div>
                <div class="color-sample powder-blue"></div>
                <p>Powder Blue</p>
            </div>
            <div>
                <div class="color-sample light-blue"></div>
                <p>Light Blue</p>
            </div>
        </div>
        
        <div style="text-align: center; margin: 20px 0;">
            <span class="angelic-badge">👼 Ангельская атмосфера</span>
            <span class="angelic-badge">💙 Небесные оттенки</span>
            <span class="angelic-badge">✨ Нежное свечение</span>
            <span class="angelic-badge">🤍 Элегантность</span>
        </div>
        
        <div class="stats">
            <div class="stat-item">
                <div class="stat-number">${results.length}</div>
                <div>Всего кадров</div>
            </div>
            <div class="stat-item">
                <div class="stat-number">${results.filter(r => r.success).length}</div>
                <div>Успешно</div>
            </div>
            <div class="stat-item">
                <div class="stat-number">16:9</div>
                <div>Формат</div>
            </div>
        </div>
        
        <div class="gallery">
            <!-- Референсное изображение -->
            <div class="frame-card">
                <div class="frame-title">📸 Референсное изображение</div>
                <img src="reference_playom.jpg" alt="Reference Photo">
                <div class="frame-prompt">
                    <strong>Исходное фото для генерации</strong><br>
                    Используется для сохранения консистентности персонажа
                </div>
            </div>
            
            ${results.map(result => `
                <div class="frame-card">
                    <div class="frame-title">🎬 Кадр ${result.id}: ${result.title}</div>
                    ${result.success ? 
                        `<img src="${result.localPath}" alt="Frame ${result.id}">
                         <div class="success">✅ Генерация успешна</div>` :
                        `<div class="error">❌ Ошибка: ${result.error}</div>`
                    }
                    <div class="frame-prompt">
                        <strong>Промпт:</strong><br>
                        ${result.prompt}
                    </div>
                </div>
            `).join('')}
        </div>
        
        <div class="next-steps">
            <h3 style="color: #4682b4;">🎉 Следующие шаги:</h3>
            <p>Если стилистика устраивает, можно создать полную версию скрипта для 33 кадров с ангельской атмосферой.</p>
            <p><strong>Ключевые изменения:</strong></p>
            <ul>
                <li>❌ Убрали агрессивный "mint green"</li>
                <li>✅ Добавили нежные "soft tiffany blue" и "ethereal sky blue"</li>
                <li>✅ Ангельская, небесная атмосфера</li>
                <li>✅ Элегантное, гламурное освещение</li>
            </ul>
        </div>
    </div>
</body>
</html>
    `
    
    const htmlPath = path.join(testDir, 'angelic_test_report.html')
    await fs.writeFile(htmlPath, htmlContent)
    
    // Финальный отчет
    const successful = results.filter(r => r.success).length
    const failed = results.filter(r => !r.success).length
    
    console.log('\n👼 ТЕСТ АНГЕЛЬСКОЙ СТИЛИСТИКИ ЗАВЕРШЕН!')
    console.log(`📁 Результаты: ${testDir}`)
    console.log(`✅ Успешно: ${successful}/3`)
    console.log(`❌ Ошибок: ${failed}/3`)
    console.log(`🌐 HTML отчет: ${htmlPath}`)
    
    if (successful > 0) {
      console.log('\n🎨 Новая стилистика:')
      console.log('• 👼 Ангельская атмосфера вместо матричной')
      console.log('• 💙 Нежные небесные оттенки')
      console.log('• ✨ Мягкое, элегантное освещение')
      console.log('• 🤍 Гламурная женственность')
    }
    
  } catch (error) {
    console.error('❌ Критическая ошибка:', error.message)
  }
}

// Запуск если файл вызван напрямую
if (require.main === module) {
  console.log('🎬 Запуск тестовой генерации 3 ангельских кадров...\n')
  testAngelicWhiteDressFrames()
    .then(() => {
      console.log('\n✨ Тест завершен!')
      process.exit(0)
    })
    .catch(error => {
      console.error('\n💥 Критическая ошибка:', error)
      process.exit(1)
    })
}

module.exports = { testAngelicWhiteDressFrames }
