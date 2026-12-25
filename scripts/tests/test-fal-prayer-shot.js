#!/usr/bin/env node

/**
 * 🙏 ТЕСТ ОДНОГО КАДРА: МОЛИТВА КВАНТОВОМУ КОМПЬЮТЕРУ
 * Простой тест с FAL API
 */

const fs = require('fs/promises')
const path = require('path')
const axios = require('axios')
require('dotenv').config()

// Проверяем наличие FAL ключа
if (!process.env.FAL_KEY) {
  console.error('❌ FAL_KEY не настроен в .env файле')
  process.exit(1)
}

console.log('🚀 Используем FAL AI API')
console.log(`🔑 FAL Key: ${process.env.FAL_KEY.substring(0, 8)}...`)

// Тестовый промпт
const testPrompt = "extreme close-up shot of eyes through white niqab, beautiful woman in white niqab praying to a glowing quantum computer, cybernetic atmosphere, mint green and tiffany blue holographic displays, sacred technological ritual, desert futuristic laboratory, quantum runes floating around computer screen, spiritual cyberpunk moment, cinematic lighting, photorealistic"

async function generateSingleFrame() {
  try {
    console.log('🙏 Начинаем тест одного кадра молитвы...\n')
    
    // Проверяем референсное фото
    const referencePhotoPath = 'storyboard-full-clip/storyboard_2025_07_06T11_26_42_514Z/playom.jpg'
    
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
    
    console.log('📝 Промпт:', testPrompt.substring(0, 100) + '...')
    console.log('\n🎬 Генерируем через FAL API...')
    
    // Генерируем через FAL API (FLUX.1 Pro)
    const falResponse = await axios.post('https://fal.run/fal-ai/flux-pro/v1.1', {
      prompt: testPrompt,
      image_url: base64Photo,
      image_size: "landscape_16_9",
      num_inference_steps: 28,
      guidance_scale: 3.5,
      num_images: 1,
      enable_safety_checker: true
    }, {
      headers: {
        'Authorization': `Key ${process.env.FAL_KEY}`,
        'Content-Type': 'application/json'
      }
    })
    
    console.log('📊 Ответ FAL API:', falResponse.status)
    
    if (falResponse.data && falResponse.data.images && falResponse.data.images.length > 0) {
      const imageUrl = falResponse.data.images[0].url
      console.log(`✅ Изображение сгенерировано успешно!`)
      console.log(`🔗 URL: ${imageUrl}`)
      
      // Создаем директорию для результата
      const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
      const outputDir = path.join(process.cwd(), 'output', 'test-prayer-shot-fal', `test_${timestamp}`)
      await fs.mkdir(outputDir, { recursive: true })
      
      // Скачиваем изображение
      console.log('📥 Скачиваем изображение...')
      const imageResponse = await axios.get(imageUrl, {
        responseType: 'arraybuffer'
      })
      
      const fileName = 'test_prayer_shot_fal.jpg'
      const filePath = path.join(outputDir, fileName)
      
      await fs.writeFile(filePath, Buffer.from(imageResponse.data))
      console.log(`💾 Сохранено: ${filePath}`)
      
      // Создаем простой HTML для просмотра
      const htmlContent = `
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🙏 Тест FAL: Молитва квантовому компьютеру</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            background: linear-gradient(135deg, #0d1117 0%, #1a2332 50%, #2d3748 100%);
            color: #e2e8f0;
            margin: 0;
            padding: 20px;
            text-align: center;
        }
        h1 {
            color: #00ffa3;
            margin-bottom: 30px;
        }
        .result-image {
            max-width: 90%;
            border-radius: 10px;
            box-shadow: 0 8px 32px rgba(0, 255, 163, 0.3);
            border: 2px solid #00ffa3;
        }
        .success {
            background: rgba(0, 255, 163, 0.1);
            border: 1px solid rgba(0, 255, 163, 0.3);
            border-radius: 10px;
            padding: 20px;
            margin: 20px 0;
        }
        .prompt {
            background: rgba(0, 0, 0, 0.4);
            border-radius: 8px;
            padding: 15px;
            margin: 20px 0;
            font-size: 0.9em;
            border-left: 3px solid #00ffa3;
            text-align: left;
        }
    </style>
</head>
<body>
    <h1>🙏 ТЕСТ FAL УСПЕШЕН!</h1>
    <div class="success">
        <h2>✅ Кадр "Молитва квантовому компьютеру" сгенерирован</h2>
        <p>FAL AI API работает корректно!</p>
    </div>
    
    <img src="${fileName}" alt="Test Prayer Shot FAL" class="result-image">
    
    <div class="prompt">
        <strong>Промпт:</strong><br>
        ${testPrompt}
    </div>
    
    <p>Сгенерировано через FAL AI: ${new Date().toLocaleString()}</p>
</body>
</html>`
      
      const htmlPath = path.join(outputDir, 'test_result_fal.html')
      await fs.writeFile(htmlPath, htmlContent)
      
      console.log(`\n🎉 ТЕСТ FAL УСПЕШЕН!`)
      console.log(`📁 Результат: ${outputDir}`)
      console.log(`🌐 HTML: ${htmlPath}`)
      
      // Открываем результат
      const { spawn } = require('child_process')
      spawn('open', [htmlPath])
      
      return htmlPath
      
    } else {
      throw new Error('Неожиданный ответ от FAL API')
    }
    
  } catch (error) {
    console.error('❌ Ошибка:', error.message)
    if (error.response) {
      console.error('📊 Статус:', error.response.status)
      console.error('📝 Данные:', error.response.data)
    }
  }
}

// Запуск
if (require.main === module) {
  generateSingleFrame()
    .then(() => {
      console.log('\n✨ Тест завершен!')
      process.exit(0)
    })
    .catch(error => {
      console.error('\n💥 Критическая ошибка:', error)
      process.exit(1)
    })
}
