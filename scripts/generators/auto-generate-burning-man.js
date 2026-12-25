#!/usr/bin/env node

/**
 * 🎭 ГЕНЕРАЦИЯ BURNING MAN SINGER КАДРОВ
 * 
 * Автоматическая генерация кадров певицы на Burning Man с Cybertruck
 * Использует референсную фотографию playom.jpg через Replicate API
 */

const fs = require('fs/promises')
const path = require('path')
const axios = require('axios')
const { spawn } = require('child_process')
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

// 5 кадров Burning Man Singer с Cybertruck и Tiffany blue рунами
const burningManFrames = [
  {
    id: 1,
    title: "Глаза в отражении",
    prompt: "extreme close-up shot at Burning Man festival, singer's eyes reflecting glowing Tiffany blue runes from Tesla Cybertruck, Black Rock Desert, emotional singing performance, vintage silver microphone, Tiffany blue color palette (#0ABAB5), professional cinematography, night desert atmosphere, playa dust in air"
  },
  {
    id: 2,
    title: "Фронтальный крупный план",
    prompt: "close-up frontal shot at Burning Man festival, singer with vintage silver microphone, Tesla Cybertruck with glowing Tiffany blue ancient runes in background, Black Rock Desert, emotional performance, Tiffany blue lighting, professional cinematography, night atmosphere"
  },
  {
    id: 3,
    title: "Профиль с микрофоном",
    prompt: "profile close-up shot at Burning Man festival, singer silhouetted with vintage silver microphone, Tesla Cybertruck with Tiffany blue runic patterns backdrop, Black Rock Desert, rim lighting, professional cinematography, night desert scene"
  },
  {
    id: 4,
    title: "Ракурс 3/4",
    prompt: "three-quarter angle close-up shot at Burning Man festival, emotional singing expression, vintage silver microphone, Tesla Cybertruck with glowing Tiffany blue runes creating ethereal backdrop, Black Rock Desert, professional cinematography, night atmosphere"
  },
  {
    id: 5,
    title: "Двойное отражение",
    prompt: "reflection shot at Burning Man festival, singer's face reflected in Tesla Cybertruck's polished surface with glowing Tiffany blue runes, vintage silver microphone visible, Black Rock Desert, double exposure effect, professional cinematography, night scene"
  }
]

// Функция для генерации изображения через Replicate API
async function generateBurningManFrame(prompt, referenceImageBase64, frameId) {
  try {
    console.log(`🎭 Генерирую Burning Man кадр ${frameId}: ${prompt}`)
    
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
    console.error(`❌ Ошибка генерации Burning Man кадра ${frameId}:`, error.message)
    return {
      success: false,
      error: error.message
    }
  }
}

// Основная функция генерации всех кадров Burning Man Singer
async function generateBurningManFrames() {
  console.log('🎭 Начинаем генерацию 5 кадров Burning Man Singer...\n')
  
  // Используем референсное фото
  const referencePhotoPath = './playom.jpg'
  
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
  const outputDir = path.join(process.cwd(), 'output', 'burning-man-singer', `frames_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый кадр
  const results = []
  let successCount = 0
  
  for (let i = 0; i < burningManFrames.length; i++) {
    const frameData = burningManFrames[i]
    console.log(`🎬 [${i + 1}/5] ${frameData.title}`)
    
    try {
      const result = await generateBurningManFrame(
        frameData.prompt, 
        base64Photo, 
        frameData.id
      )
      
      if (result.success && result.image_url) {
        // Скачиваем изображение
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        
        const fileName = `burning_man_frame_${frameData.id.toString().padStart(2, '0')}_${frameData.title.replace(/\s+/g, '_').toLowerCase().replace(/[^a-z0-9_]/g, '')}.jpg`
        const filePath = path.join(outputDir, fileName)
        
        // Сохраняем изображение
        await fs.writeFile(filePath, Buffer.from(imageBuffer))
        
        results.push({
          id: frameData.id,
          title: frameData.title,
          prompt: frameData.prompt,
          image_url: result.image_url,
          local_path: filePath,
          success: true
        })
        
        successCount++
        console.log(`✅ Burning Man кадр ${frameData.id} сохранен: ${fileName}`)
        
        // Задержка между запросами
        await new Promise(resolve => setTimeout(resolve, 2000))
        
      } else {
        console.log(`❌ Ошибка генерации кадра ${frameData.id}: ${result.error}`)
        results.push({
          id: frameData.id,
          title: frameData.title,
          error: result.error,
          success: false
        })
      }
    } catch (error) {
      console.log(`❌ Критическая ошибка кадра ${frameData.id}: ${error.message}`)
      results.push({
        id: frameData.id,
        title: frameData.title,
        error: error.message,
        success: false
      })
    }
    
    console.log('') // Пустая строка
  }
  
  // Создаем HTML презентацию
  await createBurningManHTMLPreview(results, outputDir, referencePhotoPath)
  
  // Выводим итоги
  console.log(`\n🎭 BURNING MAN SINGER КАДРЫ ЗАВЕРШЕНЫ!`)
  console.log(`📊 Успешно: ${successCount}/${burningManFrames.length} кадров`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌌 HTML презентация: ${path.join(outputDir, 'burning_man_singer_preview.html')}`)
  
  // Автоматически открываем браузер
  const htmlPath = path.join(outputDir, 'burning_man_singer_preview.html')
  spawn('open', [htmlPath])
  console.log(`🌌 Браузер открыт!`)
  
  return results
}

// Создание HTML отчета для Burning Man Singer
async function createBurningManHTMLPreview(results, outputDir, referencePhotoPath) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🎭 Burning Man Singer - Cybertruck Frames</title>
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
            background: linear-gradient(135deg, #40e0d0 0%, #00ced1 50%, #20b2aa 100%);
            border-radius: 15px;
            box-shadow: 0 10px 30px rgba(64, 224, 208, 0.3);
        }
        h1 {
            margin: 0;
            font-size: 2.8em;
            text-shadow: 2px 2px 8px rgba(0,0,0,0.5);
            background: linear-gradient(135deg, #ffffff, #40e0d0);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        .subtitle {
            margin-top: 10px;
            font-size: 1.2em;
            opacity: 0.9;
        }
        .burning-description {
            margin-bottom: 40px;
            padding: 25px;
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            border: 1px solid rgba(64, 224, 208, 0.3);
        }
        .burning-description h3 {
            color: #40e0d0;
            margin-top: 0;
        }
        .reference-section {
            margin-bottom: 40px;
            text-align: center;
            padding: 20px;
            background: rgba(26, 26, 46, 0.8);
            border-radius: 12px;
            border: 1px solid rgba(64, 224, 208, 0.3);
        }
        .reference-image {
            max-width: 300px;
            border-radius: 12px;
            box-shadow: 0 8px 20px rgba(0,0,0,0.4);
            border: 2px solid #40e0d0;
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
            border: 1px solid rgba(64, 224, 208, 0.2);
        }
        .frame-card:hover {
            transform: translateY(-8px);
            box-shadow: 0 15px 35px rgba(64, 224, 208, 0.4);
            border-color: #40e0d0;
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
            color: #40e0d0;
            font-weight: bold;
            font-size: 1.3em;
            text-shadow: 0 2px 4px rgba(0,0,0,0.3);
        }
        .frame-title {
            color: #ffffff;
            font-size: 1.0em;
            font-weight: 600;
        }
        .burning-indicator {
            font-size: 0.8em;
            padding: 4px 8px;
            border-radius: 12px;
            background: rgba(64, 224, 208, 0.2);
            color: #40e0d0;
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
            border-left: 3px solid #40e0d0;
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
            background: rgba(64, 224, 208, 0.1);
            border-radius: 12px;
            border: 1px solid rgba(64, 224, 208, 0.3);
        }
        .burning-badge {
            display: inline-block;
            background: rgba(64, 224, 208, 0.2);
            padding: 5px 10px;
            border-radius: 15px;
            font-size: 0.9em;
            margin: 5px;
            border: 1px solid rgba(64, 224, 208, 0.3);
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🎭 BURNING MAN SINGER</h1>
            <div class="subtitle">Певица на Burning Man с Tesla Cybertruck</div>
            <div class="subtitle">5 Cinematic Frames × Tiffany Blue Runes</div>
        </div>
        
        <div class="burning-description">
            <h3>✨ Концепция Burning Man Singer</h3>
            <p><strong>Образ:</strong> Певица на фестивале Burning Man в пустыне Black Rock Desert</p>
            <p><strong>Атрибуты:</strong> Винтажный серебряный микрофон + Tesla Cybertruck с светящимися Tiffany blue рунами</p>
            <p><strong>Стиль:</strong> Профессиональная кинематография + ночная атмосфера пустыни</p>
            <p><strong>Цветовая палитра:</strong> Tiffany blue (#0ABAB5) + пустынные оттенки</p>
            
            <div style="margin: 20px 0;">
                <span class="burning-badge">🎭 Burning Man</span>
                <span class="burning-badge">🚚 Cybertruck</span>
                <span class="burning-badge">🎤 Vintage Mic</span>
                <span class="burning-badge">💫 Tiffany Blue</span>
                <span class="burning-badge">🎬 Cinematic</span>
                <span class="burning-badge">🌃 Desert Night</span>
            </div>
        </div>
        
        <div class="reference-section">
            <h2>📸 Референсная фотография</h2>
            <img src="${path.basename(referencePhotoPath)}" alt="Референс" class="reference-image">
            <p>Основа для генерации кадров Burning Man Singer</p>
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
                            <div class="burning-indicator">🎭 Burning Man Singer</div>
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
            <p><em>"Пусть музыка звучит в пустыне Black Rock Desert!"</em></p>
        </div>
    </div>
</body>
</html>`;

  const htmlPath = path.join(outputDir, 'burning_man_singer_preview.html')
  await fs.writeFile(htmlPath, html)
  
  // Копируем референсное фото в директорию вывода
  const referenceBuffer = await fs.readFile(referencePhotoPath)
  const referenceDestPath = path.join(outputDir, path.basename(referencePhotoPath))
  await fs.writeFile(referenceDestPath, referenceBuffer)
  
  console.log(`📝 HTML презентация создана: ${htmlPath}`)
}

// Запуск генерации
generateBurningManFrames().catch(console.error)
        }
        .header {
            text-align: center;
            margin-bottom: 40px;
            padding: 30px;
            background: linear-gradient(135deg, #40e0d0 0%, #00ced1 50%, #20b2aa 100%);
            border-radius: 15px;
            color: #0a0a0a;
            box-shadow: 0 8px 32px rgba(64, 224, 208, 0.3);
            animation: glow 2s ease-in-out infinite alternate;
        }
        @keyframes glow {
            from { box-shadow: 0 8px 32px rgba(64, 224, 208, 0.3); }
            to { box-shadow: 0 8px 32px rgba(64, 224, 208, 0.6); }
        }
        h1 {
            margin: 0;
            font-size: 2.8em;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
        }
        .live-status {
            background: rgba(0, 255, 0, 0.2);
            border: 1px solid rgba(0, 255, 0, 0.5);
            border-radius: 10px;
            padding: 15px;
            margin: 20px 0;
            text-align: center;
            animation: pulse 1.5s ease-in-out infinite;
        }
        @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.7; }
        }
        .frames-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
            gap: 25px;
            margin-top: 30px;
        }
        .frame-card {
            background: rgba(255,255,255,0.1);
            border-radius: 15px;
            overflow: hidden;
            box-shadow: 0 8px 32px rgba(64,224,208,0.2);
            border: 1px solid rgba(64,224,208,0.3);
            transition: all 0.3s ease;
        }
        .frame-card:hover {
            transform: translateY(-8px);
            box-shadow: 0 15px 40px rgba(64,224,208,0.4);
        }
        .frame-image {
            width: 100%;
            height: 200px;
            object-fit: cover;
        }
        .frame-info {
            padding: 20px;
        }
        .frame-title {
            color: #40e0d0;
            font-size: 1.2em;
            font-weight: bold;
            margin-bottom: 10px;
        }
        .description {
            margin-top: 10px;
            line-height: 1.4;
            font-size: 0.9em;
            color: #cccccc;
        }
        .loading {
            background: linear-gradient(90deg, transparent, rgba(64, 224, 208, 0.3), transparent);
            animation: loading 2s linear infinite;
        }
        @keyframes loading {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(100%); }
        }
        .timestamp {
            position: fixed;
            top: 20px;
            right: 20px;
            background: rgba(0,0,0,0.7);
            padding: 10px;
            border-radius: 5px;
            font-family: monospace;
        }
    </style>
    <script>
        // Автоматическое обновление временной метки
        function updateTimestamp() {
            const now = new Date().toLocaleTimeString();
            document.getElementById('timestamp').textContent = 'LIVE: ' + now;
        }
        setInterval(updateTimestamp, 1000);
        window.onload = updateTimestamp;
    </script>
</head>
<body>
    <div class="timestamp" id="timestamp">LIVE</div>
    <div class="container">
        <div class="header">
            <h1>🎭 Burning Man Singer</h1>
            <div>LIVE GENERATION - Автоматическое обновление</div>
        </div>
        
        <div class="live-status">
            <h3>🔴 ГЕНЕРАЦИЯ В РЕАЛЬНОМ ВРЕМЕНИ</h3>
            <p>Страница обновляется каждые 10 секунд • Кадры появляются по мере готовности</p>
            <p>Директория: ${path.basename(outputDir)}</p>
        </div>
        
        <div class="frames-grid">
            ${frames.map(frame => `
                <div class="frame-card">
                    <img src="frame_${frame.number.toString().padStart(2, '0')}.jpg" 
                         alt="Кадр ${frame.number}" 
                         class="frame-image"
                         onerror="this.style.display='none'; this.nextElementSibling.style.display='block'">
                    <div class="loading" style="display:none; height:200px; background:#333; position:relative; overflow:hidden;">
                        <div style="position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); color:#40e0d0;">
                            Генерация кадра ${frame.number}...
                        </div>
                    </div>
                    <div class="frame-info">
                        <div class="frame-title">Кадр ${frame.number}: ${frame.title}</div>
                        <div class="description">${frame.description}</div>
                    </div>
                </div>
            `).join('')}
        </div>
    </div>
</body>
</html>`
}

// Главная функция
async function autoGenerateBurningMan() {
  console.log('🎭 АВТОМАТИЧЕСКАЯ ГЕНЕРАЦИЯ BURNING MAN SINGER')
  console.log('🚀 Запуск с автоматическим открытием браузера...\n')
  
  // Создаем директорию
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'storyboard-full-clip', `auto_burning_man_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Директория: ${outputDir}`)
  
  // Создаем LIVE HTML сразу
  const htmlContent = createLiveHTML(frames, outputDir)
  const htmlPath = path.join(outputDir, 'storyboard.html')
  await fs.writeFile(htmlPath, htmlContent)
  
  // АВТОМАТИЧЕСКИ ОТКРЫВАЕМ БРАУЗЕР
  console.log('🌐 Открываем браузер...')
  spawn('open', [htmlPath])
  
  // Копируем референс
  const referencePhotoPath = './playom.jpg'
  await fs.copyFile(referencePhotoPath, path.join(outputDir, 'playom.jpg'))
  
  // Читаем референс в base64
  const photoBuffer = await fs.readFile(referencePhotoPath)
  const base64Photo = `data:image/jpeg;base64,${photoBuffer.toString('base64')}`
  
  console.log('✅ Браузер открыт! Генерация началась...\n')
  
  // Генерируем кадры
  let successCount = 0
  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i]
    console.log(`🎬 [${i + 1}/5] ${frame.title}`)
    
    try {
      const imageUrl = await generateFrame(frame, base64Photo)
      
      if (imageUrl) {
        console.log('📥 Скачиваем...')
        const response = await axios.get(imageUrl, {
          responseType: 'arraybuffer'
        })
        
        const fileName = `frame_${frame.number.toString().padStart(2, '0')}.jpg`
        const filePath = path.join(outputDir, fileName)
        
        await fs.writeFile(filePath, Buffer.from(response.data))
        successCount++
        
        console.log(`✅ ${fileName} готов`)
        console.log(`🌐 Обновление в браузере через 10 сек...`)
        
        // Пауза между кадрами
        if (i < frames.length - 1) {
          console.log('⏱️ Пауза...\n')
          await new Promise(resolve => setTimeout(resolve, 1500))
        }
      }
    } catch (error) {
      console.log(`❌ Ошибка кадра ${frame.number}: ${error.message}`)
    }
  }
  
  console.log(`\n🎉 ГЕНЕРАЦИЯ ЗАВЕРШЕНА!`)
  console.log(`✅ Создано: ${successCount}/5 кадров`)
  console.log(`🌐 Браузер: ${htmlPath}`)
  console.log(`📁 Файлы: ${outputDir}`)
  
  return htmlPath
}

// Запуск
if (require.main === module) {
  autoGenerateBurningMan()
    .then(htmlPath => {
      console.log('\n🚀 Автоматическая генерация завершена!')
      console.log('🌐 Браузер обновится автоматически')
    })
    .catch(error => {
      console.error('\n💥 Ошибка:', error.message)
    })
}
