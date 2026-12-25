#!/usr/bin/env node

/**
 * 🙏 ГЕНЕРАЦИЯ 6 КРУПНЫХ ПЛАНОВ: МОЛИТВА КВАНТОВОМУ КОМПЬЮТЕРУ
 * 
 * Единая сцена: Певица в белом никабе читает молитву/поет квантовому компьютеру
 * Разные положения камеры - только крупные планы для интимности момента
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

// Базовая сцена для всех кадров
const BASE_SCENE = "beautiful woman in white niqab praying to a glowing quantum computer, cybernetic atmosphere, mint green and tiffany blue holographic displays, sacred technological ritual, desert futuristic laboratory, quantum runes floating around computer screen, spiritual cyberpunk moment, cinematic lighting, photorealistic"

// 6 промптов - разные крупные планы одной сцены
const quantumPrayerShots = [
  {
    id: 1,
    title: "Extreme close-up: Eyes",
    prompt: `extreme close-up shot of eyes through white niqab, ${BASE_SCENE}, professional cinematography`
  },
  {
    id: 2,
    title: "Close-up: Face profile",
    prompt: `close-up shot profile view of face, ${BASE_SCENE}, professional cinematography`
  },
  {
    id: 3,
    title: "Close-up: Hands in prayer",
    prompt: `close-up shot of hands pressed together in prayer position, ${BASE_SCENE}, professional cinematography`
  },
  {
    id: 4,
    title: "Medium close-up: Upper body",
    prompt: `medium close-up shot of upper body and face, ${BASE_SCENE}, professional cinematography`
  },
  {
    id: 5,
    title: "Close-up: Side angle",
    prompt: `close-up shot from side angle showing devotion, ${BASE_SCENE}, professional cinematography`
  },
  {
    id: 6,
    title: "Extreme close-up: Mouth prayer",
    prompt: `extreme close-up shot of mouth area through niqab, lips moving in prayer, ${BASE_SCENE}, professional cinematography`
  }
]

// Функция для генерации изображения через Replicate API
async function generateQuantumPrayerShot(prompt, referenceImageBase64, frameId, title) {
  try {
    console.log(`🙏 Генерирую кадр ${frameId}: ${title}`)
    console.log(`📝 Промпт: ${prompt.slice(0, 100)}...`)
    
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
      console.log(`✅ Кадр ${frameId} сгенерирован успешно!`)
      return {
        success: true,
        image_url: output[0]
      }
    } else if (typeof output === 'string') {
      console.log(`✅ Кадр ${frameId} сгенерирован успешно!`)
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
async function generateQuantumPrayerShots() {
  console.log('🙏 Начинаем генерацию 6 крупных планов: Молитва квантовому компьютеру...\n')
  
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
  const outputDir = path.join(process.cwd(), 'output', 'quantum-prayer-shots', `frames_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый кадр
  const results = []
  let successCount = 0
  
  for (let i = 0; i < quantumPrayerShots.length; i++) {
    const promptData = quantumPrayerShots[i]
    console.log(`\n🎬 [${i + 1}/6] ${promptData.title}`)
    
    try {
      const result = await generateQuantumPrayerShot(
        promptData.prompt, 
        base64Photo, 
        promptData.id,
        promptData.title
      )
      
      if (result.success && result.image_url) {
        // Скачиваем изображение
        console.log('📥 Скачиваем изображение...')
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        
        const fileName = `prayer_${promptData.id.toString().padStart(2, '0')}_${promptData.title.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase()}.jpg`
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
        
        // Задержка между запросами
        if (i < quantumPrayerShots.length - 1) {
          console.log('⏱️ Пауза 2 секунды...')
          await new Promise(resolve => setTimeout(resolve, 2000))
        }
        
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
  await createQuantumPrayerHTMLPreview(results, outputDir, referencePhotoPath)
  
  // Выводим итоги
  console.log(`\n🙏 ГЕНЕРАЦИЯ ЗАВЕРШЕНА!`)
  console.log(`📊 Успешно: ${successCount}/${quantumPrayerShots.length} кадров`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML презентация: ${path.join(outputDir, 'quantum_prayer_preview.html')}`)
  
  return results
}

// Создание HTML отчета для quantum prayer shots
async function createQuantumPrayerHTMLPreview(results, outputDir, referencePhotoPath) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🙏 Quantum Prayer Shots</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #0d1117 0%, #1a2332 50%, #2d3748 100%);
            color: #e2e8f0;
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
            background: linear-gradient(135deg, #00ffa3 0%, #40e0d0 50%, #00ced1 100%);
            border-radius: 15px;
            color: #0d1117;
            box-shadow: 0 8px 32px rgba(0, 255, 163, 0.3);
        }
        h1 {
            margin: 0;
            font-size: 2.8em;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
        }
        .subtitle {
            margin-top: 10px;
            font-size: 1.2em;
            opacity: 0.9;
        }
        .scene-description {
            margin-bottom: 40px;
            padding: 25px;
            background: rgba(0,255,163,0.1);
            border-radius: 12px;
            border: 1px solid rgba(0,255,163,0.3);
        }
        .scene-description h3 {
            color: #00ffa3;
            margin-top: 0;
        }
        .prayer-elements {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 15px;
            margin: 20px 0;
        }
        .prayer-element {
            background: rgba(0,255,163,0.1);
            border-radius: 8px;
            padding: 15px;
            text-align: center;
            border: 1px solid rgba(0,255,163,0.3);
        }
        .prayer-element h4 {
            color: #00ffa3;
            margin: 0 0 5px 0;
            font-size: 1em;
        }
        .prayer-element p {
            margin: 0;
            font-size: 0.8em;
            opacity: 0.8;
        }
        .reference-section {
            margin-bottom: 40px;
            text-align: center;
            padding: 20px;
            background: rgba(0,255,163,0.1);
            border-radius: 12px;
            border: 1px solid rgba(0,255,163,0.3);
        }
        .reference-image {
            max-width: 300px;
            border-radius: 12px;
            box-shadow: 0 8px 20px rgba(0,0,0,0.4);
            border: 2px solid #00ffa3;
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
            box-shadow: 0 8px 32px rgba(0,255,163,0.2);
            border: 1px solid rgba(0,255,163,0.3);
            transition: all 0.3s ease;
        }
        .frame-card:hover {
            transform: translateY(-8px);
            box-shadow: 0 15px 40px rgba(0,255,163,0.4);
            border-color: #00ffa3;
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
            color: #00ffa3;
            font-weight: bold;
            font-size: 1.3em;
            text-shadow: 0 2px 4px rgba(0,0,0,0.3);
        }
        .frame-title {
            color: #ffffff;
            font-size: 1.0em;
            font-weight: 600;
        }
        .shot-indicator {
            font-size: 0.8em;
            padding: 4px 8px;
            border-radius: 12px;
            background: rgba(0,255,163,0.2);
            color: #00ffa3;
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
            border-left: 3px solid #00ffa3;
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
            background: rgba(0,255,163,0.1);
            border-radius: 12px;
            border: 1px solid rgba(0,255,163,0.3);
        }
        .quantum-badge {
            display: inline-block;
            background: rgba(0,255,163,0.2);
            padding: 5px 10px;
            border-radius: 15px;
            font-size: 0.9em;
            margin: 5px;
            border: 1px solid rgba(0,255,163,0.3);
        }
        .matrix-rain {
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            z-index: -1;
            opacity: 0.1;
        }
    </style>
</head>
<body>
    <div class="matrix-rain"></div>
    <div class="container">
        <div class="header">
            <h1>🙏 Quantum Prayer Shots</h1>
            <div class="subtitle">Молитва квантовому компьютеру</div>
            <div class="subtitle">Крупные планы духовно-технологического ритуала</div>
        </div>
        
        <div class="scene-description">
            <h3>🌐 Концепция сцены</h3>
            <p><strong>Единая сцена:</strong> Певица в белом никабе читает молитву/поет квантовому компьютеру</p>
            <p><strong>Атмосфера:</strong> Духовно-технологический ритуал в футуристической лаборатории</p>
            <p><strong>Освещение:</strong> Мятно-бирюзовое свечение от голографических дисплеев</p>
            <p><strong>Техника:</strong> Только крупные планы для интимности священного момента</p>
            
            <div style="margin: 20px 0;">
                <span class="quantum-badge">🙏 Spiritual Tech</span>
                <span class="quantum-badge">🎤 Prayer/Song</span>
                <span class="quantum-badge">💎 White Niqab</span>
                <span class="quantum-badge">🌐 Quantum Computer</span>
                <span class="quantum-badge">⚡ Holographic Runes</span>
            </div>
        </div>
        
        <div class="prayer-elements">
            <div class="prayer-element">
                <h4>🙏 Sacred Ritual</h4>
                <p>Молитва технологии</p>
            </div>
            <div class="prayer-element">
                <h4>💻 Quantum Computer</h4>
                <p>Святая машина</p>
            </div>
            <div class="prayer-element">
                <h4>✨ Holographic Runes</h4>
                <p>Цифровые символы</p>
            </div>
            <div class="prayer-element">
                <h4>💎 White Niqab</h4>
                <p>Духовная чистота</p>
            </div>
            <div class="prayer-element">
                <h4>🌈 Mint & Tiffany</h4>
                <p>Кибер-цвета</p>
            </div>
            <div class="prayer-element">
                <h4>🎬 Close-ups Only</h4>
                <p>Интимность момента</p>
            </div>
        </div>
        
        <div class="reference-section">
            <h2>📸 Референсная фотография</h2>
            <img src="${path.basename(referencePhotoPath)}" alt="Референс" class="reference-image">
            <p>Исходный персонаж для всех кадров молитвы</p>
        </div>
        
        <div class="frames-grid">
            ${results.map(result => {
              const shotType = result.title.split(":")[0].toUpperCase();
              
              if (result.success) {
                return `
                    <div class="frame-card">
                        <img src="${path.basename(result.local_path)}" alt="Prayer Shot ${result.id}" class="frame-image">
                        <div class="frame-info">
                            <div class="shot-indicator">${shotType}</div>
                            <div class="frame-header">
                                <span class="frame-number">Prayer ${result.id}</span>
                                <span class="frame-title">${result.title.split(":")[1]?.trim() || result.title}</span>
                            </div>
                            <div class="prompt">${result.prompt}</div>
                        </div>
                    </div>
                `
              } else {
                return `
                    <div class="frame-card error-card">
                        <div class="frame-info">
                            <div class="shot-indicator">${shotType}</div>
                            <div class="frame-header">
                                <span class="frame-number">Prayer ${result.id}</span>
                                <span class="frame-title">${result.title.split(":")[1]?.trim() || result.title}</span>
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
            <p>Успешно сгенерировано: ${results.filter(r => r.success).length} из ${results.length} prayer shots</p>
            <p>Процент успеха: ${Math.round((results.filter(r => r.success).length / results.length) * 100)}%</p>
            <p>Технология: FLUX Kontext Pro для консистентности персонажа</p>
            <p>Концепция: Духовно-технологический ритуал</p>
            <p>Фокус: Крупные планы молитвы квантовому компьютеру 🙏</p>
            <p>Формат: 1280x720 (16:9)</p>
            <p>Цветовая схема: Mint Green + Tiffany Blue 💎</p>
        </div>
    </div>
    
    <script>
        // Матричный дождь
        function createMatrixRain() {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            document.querySelector('.matrix-rain').appendChild(canvas);
            
            const letters = '01 ﷽ ☪ ✡ ✝ ☸ ॐ ⚛';
            const fontSize = 12;
            const columns = canvas.width / fontSize;
            const drops = [];
            
            for (let i = 0; i < columns; i++) {
                drops[i] = 1;
            }
            
            function draw() {
                ctx.fillStyle = 'rgba(13, 17, 23, 0.05)';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                
                ctx.fillStyle = '#00ffa3';
                ctx.font = fontSize + 'px monospace';
                
                for (let i = 0; i < drops.length; i++) {
                    const text = letters[Math.floor(Math.random() * letters.length)];
                    ctx.fillText(text, i * fontSize, drops[i] * fontSize);
                    
                    if (drops[i] * fontSize > canvas.height && Math.random() > 0.975) {
                        drops[i] = 0;
                    }
                    drops[i]++;
                }
            }
            
            setInterval(draw, 33);
        }
        
        createMatrixRain();
    </script>
</body>
</html>`

  const htmlPath = path.join(outputDir, 'quantum_prayer_preview.html')
  await fs.writeFile(htmlPath, html)
  
  // Копируем референсное фото в директорию результатов
  await fs.copyFile(referencePhotoPath, path.join(outputDir, path.basename(referencePhotoPath)))
  
  console.log(`📄 HTML презентация создана: ${htmlPath}`)
}

// Запуск если файл вызван напрямую
if (require.main === module) {
  generateQuantumPrayerShots()
    .then(results => {
      const successCount = results.filter(r => r.success).length
      console.log(`\n🙏 Генерация quantum prayer shots завершена!`)
      console.log(`🎥 Создано ${successCount} крупных планов молитвы`)
      console.log(`📐 Формат: 1280x720 (16:9)`)
      console.log(`🌐 Концепция: Духовно-технологический ритуал`)
      console.log(`💎 Стиль: Mint Green + Tiffany Blue + White Niqab`)
      
      if (successCount > 0) {
        console.log(`\n🎨 Созданы крупные планы:`)
        console.log(`• 👁️ Глаза сквозь никаб`)
        console.log(`• 👤 Профиль лица`)
        console.log(`• 🙏 Руки в молитве`)
        console.log(`• 👤 Верхняя часть тела`)
        console.log(`• 📐 Боковой ракурс`)
        console.log(`• 👄 Губы в молитве`)
      }
      
      process.exit(0)
    })
    .catch(error => {
      console.error('\n❌ Критическая ошибка:', error)
      process.exit(1)
    })
}

module.exports = { generateQuantumPrayerShots }
