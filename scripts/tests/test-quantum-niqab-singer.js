#!/usr/bin/env node

/**
 * 🎤 ТЕСТ 3 КАДРОВ: ПЕВИЦА В БЕЛОМ НИКАБЕ - КВАНТОВАЯ СТИЛИСТИКА
 * 
 * Кибернетическая, матричная атмосфера с квантовыми рунами и мятно-бирюзовыми оттенками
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

// 3 тестовых промпта с квантовой стилистикой
const quantumNiqabPrompts = [
  {
    id: 1,
    title: "Квантовые глаза",
    prompt: "extreme close-up of beautiful woman in white niqab singing, only eyes visible, cybernetic quantum runes glowing around her face, mint green and tiffany blue digital matrix effects, desert futuristic atmosphere, singing pose with open mouth, photorealistic, cinematic lighting, quantum particles floating"
  },
  {
    id: 2,
    title: "Профиль с рунами",
    prompt: "profile view extreme close-up of woman in white niqab singing, quantum runes projected on fabric, mint green and tiffany blue holographic effects, Matrix-style digital rain, desert cyberpunk setting, microphone in hand, photorealistic, cinematic lighting"
  },
  {
    id: 3,
    title: "Фронтальный портрет",
    prompt: "frontal extreme close-up of woman in white niqab mid-song, mouth open singing, cybernetic quantum symbols floating around, mint green and tiffany blue color scheme, Matrix digital effects, desert futuristic atmosphere, photorealistic, dramatic lighting"
  }
]

console.log('🎤 Тест 3 кадров: Квантовая певица в белом никабе...\n')

async function generateQuantumNiqabFrame(promptData, referenceImageBase64) {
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

async function testQuantumNiqabSinger() {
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
    const testDir = path.join(process.cwd(), 'output', 'quantum-niqab-singer-test', `test_3_frames_${timestamp}`)
    await fs.mkdir(testDir, { recursive: true })
    
    console.log(`📁 Создана директория: ${testDir}\n`)
    
    const results = []
    
    // Генерируем 3 кадра
    for (let i = 0; i < quantumNiqabPrompts.length; i++) {
      const promptData = quantumNiqabPrompts[i]
      
      console.log(`\n🎭 [${i + 1}/3] ${promptData.title}`)
      
      const result = await generateQuantumNiqabFrame(promptData, base64Photo)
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
        if (i < quantumNiqabPrompts.length - 1) {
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
    <title>🎤 Тест: Квантовая певица в белом никабе</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #0d1117 0%, #1a2332 50%, #2d3748 100%);
            color: #e2e8f0;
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
            background: linear-gradient(135deg, #00ffa3 0%, #40e0d0 50%, #00ced1 100%);
            border-radius: 15px;
            color: #0d1117;
            box-shadow: 0 8px 32px rgba(0, 255, 163, 0.3);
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
            background: rgba(255,255,255,0.1);
            border-radius: 10px;
            box-shadow: 0 4px 16px rgba(0,0,0,0.3);
        }
        .color-sample {
            width: 60px;
            height: 60px;
            border-radius: 50%;
            border: 3px solid #00ffa3;
            box-shadow: 0 4px 8px rgba(0,255,163,0.4);
        }
        .mint-green { background: #00ffa3; }
        .tiffany-blue { background: #40e0d0; }
        .cyber-blue { background: #00ced1; }
        .gallery {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
            gap: 30px;
            margin: 40px 0;
        }
        .frame-card {
            background: rgba(255,255,255,0.1);
            border-radius: 15px;
            padding: 20px;
            box-shadow: 0 8px 32px rgba(0,255,163,0.2);
            border: 1px solid rgba(0,255,163,0.3);
            transition: transform 0.3s ease, box-shadow 0.3s ease;
        }
        .frame-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 15px 40px rgba(0,255,163,0.4);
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
            color: #00ffa3;
            margin-bottom: 10px;
            text-align: center;
        }
        .frame-prompt {
            background: rgba(0,255,163,0.1);
            border-radius: 8px;
            padding: 15px;
            margin: 10px 0;
            font-size: 0.9em;
            line-height: 1.4;
            border-left: 3px solid #00ffa3;
        }
        .success { color: #00ffa3; font-weight: bold; }
        .error { color: #ff6b6b; font-style: italic; }
        .stats {
            display: flex;
            justify-content: space-around;
            margin: 30px 0;
            padding: 20px;
            background: rgba(255,255,255,0.1);
            border-radius: 10px;
            box-shadow: 0 4px 16px rgba(0,0,0,0.3);
        }
        .stat-item {
            text-align: center;
        }
        .stat-number {
            font-size: 2em;
            font-weight: bold;
            color: #00ffa3;
        }
        .next-steps {
            margin-top: 40px;
            padding: 20px;
            background: rgba(0,255,163,0.1);
            border-radius: 10px;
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
        .matrix-effect {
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
    <div class="matrix-effect"></div>
    <div class="container">
        <div class="header">
            <h1>🎤 Тест: Квантовая певица в белом никабе</h1>
            <p>Cybernetic Matrix Style - Квантовые руны</p>
            <p>Сгенерировано: ${new Date().toLocaleString()}</p>
        </div>
        
        <div class="color-palette">
            <div>
                <div class="color-sample mint-green"></div>
                <p>Mint Green</p>
            </div>
            <div>
                <div class="color-sample tiffany-blue"></div>
                <p>Tiffany Blue</p>
            </div>
            <div>
                <div class="color-sample cyber-blue"></div>
                <p>Cyber Blue</p>
            </div>
        </div>
        
        <div style="text-align: center; margin: 20px 0;">
            <span class="quantum-badge">🎤 Квантовая певица</span>
            <span class="quantum-badge">🌐 Матричные эффекты</span>
            <span class="quantum-badge">⚡ Кибер-руны</span>
            <span class="quantum-badge">💎 Белый никаб</span>
        </div>
        
        <div class="stats">
            <div class="stat-item">
                <div class="stat-number">${quantumNiqabPrompts.length}</div>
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
            <h3 style="color: #00ffa3;">🎉 Результаты теста:</h3>
            <p>Если кадры соответствуют ожиданиям, можно создать полную версию для всей серии кадров.</p>
            <p><strong>Ключевые элементы:</strong></p>
            <ul>
                <li>🎤 Певица в белом никабе</li>
                <li>⚡ Квантовые руны и кибернетические эффекты</li>
                <li>🌐 Матричная стилистика</li>
                <li>💎 Мятно-бирюзовая цветовая схема</li>
            </ul>
        </div>
    </div>
    
    <script>
        // Простой матричный эффект
        function createMatrixEffect() {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            document.querySelector('.matrix-effect').appendChild(canvas);
            
            const letters = '01';
            const fontSize = 10;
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
        
        createMatrixEffect();
    </script>
</body>
</html>
    `
    
    const htmlPath = path.join(testDir, 'quantum_niqab_test_report.html')
    await fs.writeFile(htmlPath, htmlContent)
    
    // Финальный отчет
    const successful = results.filter(r => r.success).length
    const failed = results.filter(r => !r.success).length
    
    console.log('\n🎤 ТЕСТ КВАНТОВОЙ ПЕВИЦЫ ЗАВЕРШЕН!')
    console.log(`📁 Результаты: ${testDir}`)
    console.log(`✅ Успешно: ${successful}/3`)
    console.log(`❌ Ошибок: ${failed}/3`)
    console.log(`🌐 HTML отчет: ${htmlPath}`)
    
    if (successful > 0) {
      console.log('\n🎨 Квантовая стилистика:')
      console.log('• 🎤 Певица в белом никабе')
      console.log('• ⚡ Квантовые руны и кибернетические эффекты')
      console.log('• 🌐 Матричная атмосфера')
      console.log('• 💎 Мятно-бирюзовая цветовая схема')
    }
    
    return htmlPath
    
  } catch (error) {
    console.error('❌ Критическая ошибка:', error.message)
  }
}

// Запуск если файл вызван напрямую
if (require.main === module) {
  console.log('🎬 Запуск тестовой генерации 3 квантовых кадров...\n')
  testQuantumNiqabSinger()
    .then((htmlPath) => {
      if (htmlPath) {
        console.log(`\n✨ Тест завершен! Откройте файл: ${htmlPath}`)
      }
      process.exit(0)
    })
    .catch(error => {
      console.error('\n💥 Критическая ошибка:', error)
      process.exit(1)
    })
}

module.exports = { testQuantumNiqabSinger }
