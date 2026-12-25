#!/usr/bin/env node

/**
 * 🤍 ТЕСТ ОДНОГО КАДРА: ЖЕНЩИНА В БЕЛОМ ПЛАТЬЕ НА BURNING MAN WHITE PARTY
 * 
 * Простая генерация одного кадра для проверки настроек перед полной генерацией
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

// Тестовый промпт - самый простой из серии
const testPrompt = "woman in white dress as focal point of dance floor, mint green lights radiating from her position, Burning Man White Party climax, desert celebration peak, Nevada festival highlight, extreme close-up of her serene face with mint reflections"

console.log('🤍 Тест генерации одного кадра: Женщина в белом платье...\n')

async function testSingleWhiteDressFrame() {
  try {
    // Найдем самое свежее референсное фото
    const referencePath = '/Users/playom/999-multibots-telegraf/storyboard-full-clip/storyboard_2025_07_06T11_26_42_514Z/playom.jpg'
    
    // Проверяем существование фото
    try {
      await fs.access(referencePath)
      console.log(`✅ Референсное фото найдено: ${referencePath}`)
    } catch (error) {
      console.error(`❌ Референсное фото не найдено: ${referencePath}`)
      console.error('Попробуйте указать другой путь к референсному изображению')
      return
    }
    
    // Читаем и конвертируем в base64
    const photoBuffer = await fs.readFile(referencePath)
    const base64Photo = `data:image/jpeg;base64,${photoBuffer.toString('base64')}`
    
    console.log('📝 Промпт для теста:')
    console.log(testPrompt)
    console.log('')
    
    console.log('🎯 Начинаем генерацию...')
    
    const output = await replicate.run(
      "black-forest-labs/flux-kontext-pro",
      {
        input: {
          prompt: testPrompt,
          input_image: base64Photo,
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
      console.log('✅ Изображение сгенерировано успешно!')
      console.log(`🔗 URL: ${imageUrl}`)
      
      // Создаем директорию для тестового результата
      const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
      const testDir = path.join(process.cwd(), 'output', 'white-dress-test', `test_${timestamp}`)
      await fs.mkdir(testDir, { recursive: true })
      
      // Скачиваем изображение
      console.log('📥 Скачиваем изображение...')
      const response = await axios.get(imageUrl, {
        responseType: 'arraybuffer'
      })
      
      const imageBuffer = response.data
      const fileName = 'test_white_dress_focal_point.jpg'
      const filePath = path.join(testDir, fileName)
      
      // Сохраняем изображение
      await fs.writeFile(filePath, Buffer.from(imageBuffer))
      
      // Копируем референсное фото для сравнения
      await fs.copyFile(referencePath, path.join(testDir, 'reference_playom.jpg'))
      
      console.log(`💾 Изображение сохранено: ${filePath}`)
      console.log(`📁 Папка с результатом: ${testDir}`)
      
      // Создаем простой HTML для просмотра
      const htmlContent = `
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🤍 Тест: Женщина в белом платье</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #f0ffff 0%, #e0f7fa 100%);
            color: #333;
            margin: 0;
            padding: 20px;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
            text-align: center;
        }
        .header {
            margin-bottom: 40px;
            padding: 30px;
            background: linear-gradient(135deg, #4dd0e1 0%, #00acc1 100%);
            border-radius: 15px;
            color: white;
            box-shadow: 0 8px 32px rgba(0,0,0,0.1);
        }
        .images {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 30px;
            margin: 40px 0;
        }
        .image-card {
            background: rgba(255,255,255,0.9);
            border-radius: 15px;
            padding: 20px;
            box-shadow: 0 8px 32px rgba(0,0,0,0.1);
        }
        .image-card img {
            width: 100%;
            height: auto;
            border-radius: 10px;
            margin-bottom: 15px;
        }
        .image-title {
            font-size: 1.2em;
            font-weight: bold;
            color: #00acc1;
            margin-bottom: 10px;
        }
        .prompt-box {
            background: rgba(255,255,255,0.9);
            border-radius: 10px;
            padding: 20px;
            margin: 20px 0;
            text-align: left;
            box-shadow: 0 4px 16px rgba(0,0,0,0.1);
        }
        .prompt-box strong {
            color: #00acc1;
        }
        .success {
            color: #27ae60;
            font-weight: bold;
            font-size: 1.1em;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🤍 Тест: Женщина в белом платье</h1>
            <p>Burning Man White Party - Focal Point Test</p>
            <p class="success">✅ Генерация прошла успешно!</p>
            <p>Сгенерировано: ${new Date().toLocaleString()}</p>
        </div>
        
        <div class="images">
            <div class="image-card">
                <div class="image-title">📸 Референсное изображение</div>
                <img src="reference_playom.jpg" alt="Reference Photo">
                <p>Исходное фото для генерации</p>
            </div>
            
            <div class="image-card">
                <div class="image-title">🎬 Сгенерированный кадр</div>
                <img src="${fileName}" alt="Generated Scene">
                <p>Женщина в белом платье как центральная точка танцпола</p>
            </div>
        </div>
        
        <div class="prompt-box">
            <strong>Использованный промпт:</strong><br>
            ${testPrompt}
        </div>
        
        <div class="prompt-box">
            <strong>Технические параметры:</strong><br>
            • Модель: FLUX Kontext Pro<br>
            • Разрешение: 1280x720 (16:9)<br>
            • Стиль: Burning Man White Party, мятное освещение<br>
            • Концепция: Женщина в белом как фокальная точка танцпола
        </div>
        
        <div style="margin-top: 40px; padding: 20px; background: rgba(76, 175, 80, 0.1); border-radius: 10px;">
            <h3 style="color: #4CAF50;">🎉 Следующие шаги:</h3>
            <p>Если результат устраивает, можно запустить полную генерацию 33 кадров:</p>
            <p><code>node generate-white-dress-focal-point-fixed.js</code></p>
        </div>
    </div>
</body>
</html>
      `
      
      const htmlPath = path.join(testDir, 'test_result.html')
      await fs.writeFile(htmlPath, htmlContent)
      
      console.log(`🌐 HTML отчет создан: ${htmlPath}`)
      console.log('\n🎉 ТЕСТ ЗАВЕРШЕН УСПЕШНО!')
      console.log('\nЕсли результат устраивает, можете запустить полную генерацию всех 33 кадров.')
      
    } else {
      console.error('❌ Не удалось получить URL изображения')
    }
    
  } catch (error) {
    console.error('❌ Ошибка при генерации:', error.message)
    console.error('\nВозможные причины:')
    console.error('1. Проверьте REPLICATE_API_TOKEN в .env файле')
    console.error('2. Убедитесь, что есть средства на аккаунте Replicate')
    console.error('3. Проверьте доступность API')
  }
}

// Запуск если файл вызван напрямую
if (require.main === module) {
  console.log('🎬 Запуск тестовой генерации одного кадра...\n')
  testSingleWhiteDressFrame()
    .then(() => {
      console.log('\n✨ Тест завершен!')
      process.exit(0)
    })
    .catch(error => {
      console.error('\n💥 Критическая ошибка:', error)
      process.exit(1)
    })
}

module.exports = { testSingleWhiteDressFrame }
