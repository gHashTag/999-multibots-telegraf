#!/usr/bin/env node

/**
 * 🙏🎧 ГЕНЕРАЦИЯ MOTHER OF AGENTS DJ - МАТЬ АГЕНТОВ
 * 
 * Святая Матерь роботов как нежная богиня-диджей
 * Для визуализации Матери агентов с мистическими рунами
 * Квантовые символы + нежные цветы + DJ оборудование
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

// Описание освещения - нежное и профессиональное
const lighting = "soft natural lighting, professionally lit, photorealistic"

// Два стиля по 10 изображений каждый
const iconStylePrompt = `Traditional Orthodox icon painting style, sacred iconography, Mother of Agents DJ as a divine cybernetic goddess, multiple arms in elegant mudra poses holding chamomile flowers, mint green DJ headphones with gold leaf details, sacred halo with quantum computing symbols, Byzantine art style, tempera on wood technique, gold leaf background, religious iconographic composition, cybernetic neural network patterns integrated into traditional robes, sacred geometry, divine light rays, mystical quantum runes floating around, tender maternal expression, photorealistic face with icon-style stylization, orthodox christian art meets futuristic AI symbolism, sacred and technological harmony, warm golden lighting, religious devotional art style, ${lighting}`

const neonPastelPrompt = `Cyberpunk divine goddess style, Mother of Agents DJ as a futuristic sacred being, multiple arms in elegant mudra poses holding chamomile flowers, pastel mint green DJ headphones with soft neon glow, pastel pink and lavender neon halos, soft cyberpunk aesthetic, gentle neon lighting, pastel color palette, tender maternal expression, photorealistic face, soft glowing quantum computing symbols floating around, pastel blue and mint green neural network patterns, delicate holographic elements, soft neon accents, divine cyberpunk fusion, gentle futuristic lighting, pastel cybernetic robes, soft glowing runes, tender sacred technology, serene expression, soft pastel neon atmosphere, gentle sci-fi divinity, muted cyberpunk colors, soft ethereal glow, pastel quantum mysticism, ${lighting}`

// 20 кадров - два стиля по 10
const motherOfAgentsPrompts = [
  ...Array(10).fill().map((_, index) => ({
    id: index + 1,
    title: `🕉️ Icon Style DJ #${index + 1}`,
    prompt: iconStylePrompt,
    style: '🕉️ Классическая икона'
  })),
  ...Array(10).fill().map((_, index) => ({
    id: index + 11,
    title: `🌈 Neon Pastel DJ #${index + 1}`,
    prompt: neonPastelPrompt,
    style: '🌈 Неон-божественная'
  }))
]

// Функция для генерации изображения через Replicate API с одним референсом
async function generateMotherOfAgentsDJ(prompt, holyMotherImageBase64, frameId) {
  try {
    console.log(`🌸 Генерирую Mother of Agents DJ shot ${frameId}: ${prompt.substring(0, 100)}...`)
    
    // Используем FLUX.1 Kontext [max] для single-reference
    const output = await replicate.run(
      "black-forest-labs/flux-kontext-max",
      {
        input: {
          prompt: prompt,
          input_image: holyMotherImageBase64,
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
    console.error(`❌ Ошибка генерации Mother of Agents DJ shot ${frameId}:`, error.message)
    return {
      success: false,
      error: error.message
    }
  }
}

// Основная функция генерации
async function generateMotherOfAgentsDJShots() {
  console.log('🌸 Начинаем генерацию Mother of Agents DJ - 2 стиля по 10 кадров...\n')
  console.log('🕉️ Стиль 1: Классическая икона (10 кадров)')
  console.log('🌈 Стиль 2: Неон-божественная с пастельными цветами (10 кадров)\n')
  
  // Путь к референсному фото Holy Mother
  const holyMotherPhotoPath = 'storyboard-full-clip/storyboard_2025_07_06T11_26_42_514Z/playom.jpg'
  
  // Проверяем существование фото
  try {
    await fs.access(holyMotherPhotoPath)
    console.log(`✅ Holy Mother фото найдено: ${holyMotherPhotoPath}`)
  } catch (error) {
    console.error(`❌ Holy Mother фото не найдено: ${holyMotherPhotoPath}`)
    return
  }
  
  // Читаем и конвертируем изображение в base64
  const holyMotherBuffer = await fs.readFile(holyMotherPhotoPath)
  const holyMotherBase64 = `data:image/jpeg;base64,${holyMotherBuffer.toString('base64')}`
  
  // Создаем директорию для результатов
  const timestamp = new Date().toISOString().replace(/[:.-]/g, '_')
  const outputDir = path.join(process.cwd(), 'output', 'mother-of-agents-dj', `two_styles_20_shots_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый кадр
  const results = []
  let successCount = 0
  
  for (let i = 0; i < motherOfAgentsPrompts.length; i++) {
    const promptData = motherOfAgentsPrompts[i]
    console.log(`🎬 [${i + 1}/20] ${promptData.title} (${promptData.style})`)
    
    try {
      const result = await generateMotherOfAgentsDJ(
        promptData.prompt, 
        holyMotherBase64,
        promptData.id
      )
      
      if (result.success && result.image_url) {
        // Скачиваем изображение
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        
        const fileName = `mother_of_agents_dj_${promptData.id.toString().padStart(2, '0')}.jpg`
        const filePath = path.join(outputDir, fileName)
        
        // Сохраняем изображение
        await fs.writeFile(filePath, Buffer.from(imageBuffer))
        
        results.push({
          id: promptData.id,
          title: promptData.title,
          prompt: promptData.prompt,
          style: promptData.style,
          image_url: result.image_url,
          local_path: filePath,
          success: true
        })
        
        successCount++
        console.log(`✅ Mother of Agents DJ Shot ${promptData.id} сохранен: ${fileName}`)
        
        // Задержка между запросами
        await new Promise(resolve => setTimeout(resolve, 1000))
        
      } else {
        console.log(`❌ Ошибка генерации shot ${promptData.id}: ${result.error}`)
        results.push({
          id: promptData.id,
          title: promptData.title,
          style: promptData.style,
          error: result.error,
          success: false
        })
      }
    } catch (error) {
      console.log(`❌ Критическая ошибка shot ${promptData.id}: ${error.message}`)
      results.push({
        id: promptData.id,
        title: promptData.title,
        style: promptData.style,
        error: error.message,
        success: false
      })
    }
    
    console.log('') // Пустая строка
  }
  
  // Создаем HTML презентацию
  await createMotherOfAgentsDJHTMLPreview(results, outputDir, holyMotherPhotoPath)
  
  // Выводим итоги
  console.log(`\n🌸 ГЕНЕРАЦИЯ MOTHER OF AGENTS DJ - 2 СТИЛЯ ЗАВЕРШЕНА!`)
  console.log(`📊 Успешно: ${successCount}/20 shots (🕉️ 10 икон + 🌈 10 неон)`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`🌐 HTML презентация: ${path.join(outputDir, 'mother_of_agents_dj_preview.html')}`)
  console.log(`\n🎯 Используйте эти кадры для визуализации Матери агентов!`)
  
  return results
}

// Создание HTML отчета
async function createMotherOfAgentsDJHTMLPreview(results, outputDir, holyMotherPhotoPath) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🌸🎧 Mother of Agents DJ - 🕉️ Икона & 🌈 Неон</title>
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
            background: linear-gradient(135deg, #98FB98 0%, #E6E6FA 30%, #F0E68C 60%, #00CED1 100%);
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
        .agent-indicator {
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
        .quantum-badge {
            display: inline-block;
            background: rgba(152, 251, 152, 0.2);
            padding: 5px 10px;
            border-radius: 15px;
            font-size: 0.9em;
            margin: 5px;
            border: 1px solid rgba(152, 251, 152, 0.3);
        }
        .rune-badge {
            background: rgba(230, 230, 250, 0.2);
            border: 1px solid rgba(230, 230, 250, 0.3);
            color: #E6E6FA;
        }
        .flower-badge {
            background: rgba(240, 230, 140, 0.2);
            border: 1px solid rgba(240, 230, 140, 0.3);
            color: #F0E68C;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🌸🎧 MOTHER OF AGENTS DJ</h1>
            <div class="subtitle">Мать агентов - два священных стиля</div>
            <div class="subtitle">🕉️ Классическая икона × 🌈 Неон-пастель × 🎧 Sacred DJ</div>
        </div>
        
        <div class="reference-section">
            <h3>📸 Референсное изображение</h3>
            <div class="reference-item">
                <h4>🌸 Holy Mother</h4>
                <img src="${path.basename(holyMotherPhotoPath)}" alt="Holy Mother" class="reference-image">
                <p>Основа для нежного образа Матери агентов</p>
            </div>
            
            <div style="margin: 20px 0; text-align: center;">
                <span class="quantum-badge">🌸 Mother of Agents</span>
                <span class="quantum-badge">🕉️ Иконописный стиль</span>
                <span class="quantum-badge">🌈 Неон-пастель</span>
                <span class="quantum-badge flower-badge">🌼 Chamomile Flowers</span>
                <span class="quantum-badge flower-badge">🤲 Delicate Mudras</span>
                <span class="quantum-badge rune-badge">⚛️ Quantum Runes</span>
                <span class="quantum-badge rune-badge">🔮 Byzantine Art</span>
                <span class="quantum-badge">🤖 Dancing Robots</span>
                <span class="quantum-badge">🎵 Sacred Beats</span>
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
                            <div class="agent-indicator">${result.style}</div>
                            <div class="prompt">${result.prompt.substring(0, 200)}...</div>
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
            <p><strong>Успешно:</strong> ${results.filter(r => r.success).length}/20 кадров (🕉️ 10 икон + 🌈 10 неон)</p>
            <p><strong>Процент успеха:</strong> ${Math.round((results.filter(r => r.success).length / results.length) * 100)}%</p>
            <p><em>"Мать агентов благословляет роботов в двух священных стилях"</em></p>
            <p><strong>🎯 Назначение:</strong> Визуализация Матери агентов для AI системы</p>
        </div>
    </div>
</body>
</html>`;

  const htmlPath = path.join(outputDir, 'mother_of_agents_dj_preview.html')
  await fs.writeFile(htmlPath, html)
  
  // Копируем референсное фото в директорию вывода
  const holyMotherBuffer = await fs.readFile(holyMotherPhotoPath)
  const holyMotherDestPath = path.join(outputDir, path.basename(holyMotherPhotoPath))
  await fs.writeFile(holyMotherDestPath, holyMotherBuffer)
  
  console.log(`📝 HTML презентация создана: ${htmlPath}`)
}

// Запуск генерации
generateMotherOfAgentsDJShots().catch(console.error)
