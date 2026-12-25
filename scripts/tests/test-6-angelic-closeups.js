#!/usr/bin/env node

/**
 * 👼 ТЕСТ 6 КАДРОВ: АНГЕЛЬСКИЕ КРУПНЫЕ ПЛАНЫ
 * 
 * Фокус на крупных планах с нежной небесной стилистикой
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

// 6 промптов с акцентом на крупные планы
const angelicCloseupPrompts = [
  {
    id: 1,
    title: "Ангельский портрет - крупный план",
    prompt: "woman in white dress as focal point of dance floor, soft tiffany blue and ethereal sky blue lights creating angelic atmosphere, Burning Man White Party, heavenly glow, extreme close-up of her serene angelic face with soft blue reflections in her eyes, gentle glamorous ambiance, celestial lighting, peaceful expression"
  },
  {
    id: 2,
    title: "Глаза с небесным отражением",
    prompt: "woman in white dress as focal point of dance floor, soft tiffany blue and ethereal sky blue lights creating angelic atmosphere, Burning Man White Party, heavenly glow, ultra close-up of her eyes with tiffany blue light reflections, gentle glamorous ambiance, celestial lighting, dreamy gaze"
  },
  {
    id: 3,
    title: "Профиль в небесном свете",
    prompt: "woman in white dress as focal point of dance floor, soft tiffany blue and ethereal sky blue lights creating angelic atmosphere, Burning Man White Party, heavenly glow, close-up profile shot with soft blue rim lighting, gentle glamorous ambiance, celestial lighting, ethereal beauty"
  },
  {
    id: 4,
    title: "Руки в молитвенной позе",
    prompt: "woman in white dress as focal point of dance floor, soft tiffany blue and ethereal sky blue lights creating angelic atmosphere, Burning Man White Party, heavenly glow, close-up of her graceful hands in prayer-like dance pose, gentle glamorous ambiance, celestial lighting, spiritual moment"
  },
  {
    id: 5,
    title: "Улыбка в ангельском свете",
    prompt: "woman in white dress as focal point of dance floor, soft tiffany blue and ethereal sky blue lights creating angelic atmosphere, Burning Man White Party, heavenly glow, close-up of her gentle angelic smile with soft blue glow on skin, gentle glamorous ambiance, celestial lighting, pure joy"
  },
  {
    id: 6,
    title: "Плечи и декольте в небесном сиянии",
    prompt: "woman in white dress as focal point of dance floor, soft tiffany blue and ethereal sky blue lights creating angelic atmosphere, Burning Man White Party, heavenly glow, close-up of her shoulders and neckline with white dress catching ethereal light, gentle glamorous ambiance, celestial lighting, elegant grace"
  }
]

console.log('👼 Тест 6 кадров: Ангельские крупные планы...\n')

async function generateAngelicCloseup(promptData, referenceImageBase64) {
  try {
    console.log(`🎬 Генерирую кадр ${promptData.id}: ${promptData.title}`)
    console.log(`📝 Промпт: ${promptData.prompt.substring(0, 100)}...`)
    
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

async function testAngelicCloseups() {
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
    const testDir = path.join(process.cwd(), 'output', 'angelic-closeups-test', `test_6_closeups_${timestamp}`)
    await fs.mkdir(testDir, { recursive: true })
    
    console.log(`📁 Создана директория: ${testDir}\n`)
    
    const results = []
    
    // Генерируем 6 кадров
    for (let i = 0; i < angelicCloseupPrompts.length; i++) {
      const promptData = angelicCloseupPrompts[i]
      
      console.log(`\n🎭 [${i + 1}/6] ${promptData.title}`)
      
      const result = await generateAngelicCloseup(promptData, base64Photo)
      results.push(result)
      
      if (result.success) {
        // Скачиваем изображение
        console.log('📥 Скачиваем изображение...')
        const response = await axios.get(result.imageUrl, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        const fileName = `closeup_${result.id}_${result.title.replace(/\s+/g, '_').toLowerCase().replace(/[^a-z0-9_]/g, '')}.jpg`
        const filePath = path.join(testDir, fileName)
        
        // Сохраняем изображение
        await fs.writeFile(filePath, Buffer.from(imageBuffer))
        result.localPath = fileName
        
        console.log(`💾 Сохранено: ${fileName}`)
        
        // Задержка между запросами
        if (i < angelicCloseupPrompts.length - 1) {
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
    <title>👼 Тест: Ангельские крупные планы</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #f0f8ff 0%, #e6f3ff 50%, #ddeeff 100%);
            color: #333;
            margin: 0;
            padding: 20px;
        }
        .container {
            max-width: 1600px;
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
            font-size: 2.8em;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
        }
        .focus-note {
            background: rgba(135, 206, 235, 0.1);
            border-radius: 10px;
            padding: 20px;
            margin: 20px 0;
            border: 1px solid rgba(135, 206, 235, 0.3);
            text-align: center;
        }
        .closeup-types {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 15px;
            margin: 20px 0;
        }
        .closeup-type {
            background: rgba(135, 206, 235, 0.2);
            padding: 10px;
            border-radius: 8px;
            text-align: center;
            font-size: 0.9em;
            border: 1px solid rgba(135, 206, 235, 0.3);
        }
        .gallery {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(450px, 1fr));
            gap: 25px;
            margin: 40px 0;
        }
        .frame-card {
            background: rgba(255,255,255,0.95);
            border-radius: 15px;
            padding: 20px;
            box-shadow: 0 8px 32px rgba(135, 206, 235, 0.25);
            transition: transform 0.3s ease, box-shadow 0.3s ease;
        }
        .frame-card:hover {
            transform: translateY(-8px);
            box-shadow: 0 20px 50px rgba(135, 206, 235, 0.4);
        }
        .frame-card img {
            width: 100%;
            height: auto;
            border-radius: 12px;
            margin-bottom: 15px;
            box-shadow: 0 4px 16px rgba(0,0,0,0.1);
        }
        .frame-title {
            font-size: 1.3em;
            font-weight: bold;
            color: #4682b4;
            margin-bottom: 10px;
            text-align: center;
        }
        .frame-id {
            background: #87ceeb;
            color: white;
            padding: 4px 12px;
            border-radius: 20px;
            font-size: 0.8em;
            font-weight: bold;
            display: inline-block;
            margin-bottom: 10px;
        }
        .frame-prompt {
            background: rgba(135, 206, 235, 0.08);
            border-radius: 8px;
            padding: 15px;
            margin: 10px 0;
            font-size: 0.9em;
            line-height: 1.5;
            border-left: 3px solid #87ceeb;
        }
        .success { color: #27ae60; font-weight: bold; }
        .error { color: #e74c3c; font-style: italic; }
        .stats {
            display: flex;
            justify-content: space-around;
            margin: 30px 0;
            padding: 25px;
            background: rgba(255,255,255,0.8);
            border-radius: 12px;
            box-shadow: 0 4px 16px rgba(0,0,0,0.1);
        }
        .stat-item {
            text-align: center;
        }
        .stat-number {
            font-size: 2.2em;
            font-weight: bold;
            color: #4682b4;
        }
        .stat-label {
            color: #666;
            margin-top: 5px;
        }
        .next-steps {
            margin-top: 40px;
            padding: 25px;
            background: rgba(135, 206, 235, 0.1);
            border-radius: 12px;
            border: 1px solid rgba(135, 206, 235, 0.3);
        }
        .angelic-badge {
            display: inline-block;
            background: rgba(135, 206, 235, 0.2);
            padding: 6px 12px;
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
            <h1>👼 Ангельские крупные планы</h1>
            <p>Burning Man White Party - Фокус на детали</p>
            <p>Сгенерировано: ${new Date().toLocaleString()}</p>
        </div>
        
        <div class="focus-note">
            <h3 style="color: #4682b4; margin-top: 0;">🎯 Фокус на крупных планах</h3>
            <p>Все 6 кадров сосредоточены на детальных крупных планах с ангельской стилистикой</p>
        </div>
        
        <div class="closeup-types">
            <div class="closeup-type">👼 Ангельский портрет</div>
            <div class="closeup-type">👀 Глаза с отражением</div>
            <div class="closeup-type">🌙 Профиль в свете</div>
            <div class="closeup-type">🙏 Руки в молитве</div>
            <div class="closeup-type">😇 Улыбка в сиянии</div>
            <div class="closeup-type">✨ Плечи и декольте</div>
        </div>
        
        <div style="text-align: center; margin: 25px 0;">
            <span class="angelic-badge">👼 Ангельская красота</span>
            <span class="angelic-badge">💙 Tiffany Blue</span>
            <span class="angelic-badge">✨ Небесное сияние</span>
            <span class="angelic-badge">🎬 Крупные планы</span>
            <span class="angelic-badge">🤍 Элегантность</span>
        </div>
        
        <div class="stats">
            <div class="stat-item">
                <div class="stat-number">${results.length}</div>
                <div class="stat-label">Кадров</div>
            </div>
            <div class="stat-item">
                <div class="stat-number">${results.filter(r => r.success).length}</div>
                <div class="stat-label">Успешно</div>
            </div>
            <div class="stat-item">
                <div class="stat-number">100%</div>
                <div class="stat-label">Крупные планы</div>
            </div>
            <div class="stat-item">
                <div class="stat-number">16:9</div>
                <div class="stat-label">Формат</div>
            </div>
        </div>
        
        <div class="gallery">
            <!-- Референсное изображение -->
            <div class="frame-card">
                <div class="frame-id">REF</div>
                <div class="frame-title">📸 Референсное изображение</div>
                <img src="reference_playom.jpg" alt="Reference Photo">
                <div class="frame-prompt">
                    <strong>Исходное фото для генерации</strong><br>
                    Используется для сохранения консистентности персонажа во всех крупных планах
                </div>
            </div>
            
            ${results.map(result => `
                <div class="frame-card">
                    <div class="frame-id">№${result.id}</div>
                    <div class="frame-title">${result.title}</div>
                    ${result.success ? 
                        `<img src="${result.localPath}" alt="Frame ${result.id}">
                         <div class="success">✅ Крупный план сгенерирован успешно</div>` :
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
            <h3 style="color: #4682b4;">🎉 Результаты тестирования:</h3>
            <p><strong>✅ Успешно сгенерировано ${results.filter(r => r.success).length} из ${results.length} крупных планов</strong></p>
            
            <h4>🎨 Ключевые особенности:</h4>
            <ul>
                <li>👼 Ангельская, небесная атмосфера</li>
                <li>💙 Нежные tiffany blue и sky blue оттенки</li>
                <li>🎬 Фокус на детальных крупных планах</li>
                <li>✨ Мягкое, элегантное освещение</li>
                <li>🤍 Гламурная женственность</li>
            </ul>
            
            <p><strong>Готово для создания полной версии на 33 кадра!</strong></p>
        </div>
    </div>
</body>
</html>
    `
    
    const htmlPath = path.join(testDir, 'angelic_closeups_report.html')
    await fs.writeFile(htmlPath, htmlContent)
    
    // Финальный отчет
    const successful = results.filter(r => r.success).length
    const failed = results.filter(r => !r.success).length
    
    console.log('\n👼 ТЕСТ АНГЕЛЬСКИХ КРУПНЫХ ПЛАНОВ ЗАВЕРШЕН!')
    console.log(`📁 Результаты: ${testDir}`)
    console.log(`✅ Успешно: ${successful}/6`)
    console.log(`❌ Ошибок: ${failed}/6`)
    console.log(`🌐 HTML отчет: ${htmlPath}`)
    
    if (successful > 0) {
      console.log('\n🎬 Типы крупных планов:')
      console.log('• 👼 Ангельский портрет лица')
      console.log('• 👀 Глаза с небесными отражениями')
      console.log('• 🌙 Профиль в мягком свете')
      console.log('• 🙏 Руки в танцевальной молитве')
      console.log('• 😇 Улыбка в ангельском сиянии')
      console.log('• ✨ Плечи и декольте в небесном свете')
    }
    
  } catch (error) {
    console.error('❌ Критическая ошибка:', error.message)
  }
}

// Запуск если файл вызван напрямую
if (require.main === module) {
  console.log('🎬 Запуск тестовой генерации 6 ангельских крупных планов...\n')
  testAngelicCloseups()
    .then(() => {
      console.log('\n✨ Тест завершен!')
      process.exit(0)
    })
    .catch(error => {
      console.error('\n💥 Критическая ошибка:', error)
      process.exit(1)
    })
}

module.exports = { testAngelicCloseups }
