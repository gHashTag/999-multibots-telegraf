#!/usr/bin/env node

/**
 * 🚗 ПРЯМАЯ ГЕНЕРАЦИЯ 33 КРУПНЫХ ПЛАНОВ CYBERTRUCK
 * 
 * Использует Replicate API напрямую без зависимостей от Telegram бота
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

// 33 промпта для разных углов камеры  
const cybertruckPrompts = [
  {
    id: 1,
    title: "Профиль левый",
    prompt: "extreme close-up left profile of beautiful woman inside Tesla Cybertruck, neon dashboard lights reflecting in her eyes, dramatic cyberpunk lighting, mint green and blue glow from screens, shallow depth of field, cinematic portrait, Burning Man festival atmosphere, professional cinematography"
  },
  {
    id: 2,
    title: "Профиль правый", 
    prompt: "extreme close-up right profile of beautiful woman inside Tesla Cybertruck, holographic displays reflecting on her skin, tiffany blue interior lighting, futuristic steering wheel visible, cyberpunk aesthetic, Burning Man night scene"
  },
  {
    id: 3,
    title: "Фронтальный портрет",
    prompt: "extreme close-up frontal portrait of woman driving Tesla Cybertruck, focused expression, hands gripping futuristic steering wheel, holographic HUD reflections on her face, tiffany blue dashboard glow, professional cinematography"
  },
  {
    id: 4,
    title: "Три четверти левый",
    prompt: "three-quarter left angle close-up of woman in Cybertruck interior, emotional expression, touching large touchscreen display, holographic interface glowing, mint colored ambient lighting, futuristic car design"
  },
  {
    id: 5,
    title: "Три четверти правый",
    prompt: "three-quarter right angle close-up of woman in Tesla Cybertruck, contemplative mood, cyberpunk dashboard illumination, neon reflections in her hair, Burning Man desert backdrop visible through window"
  },
  {
    id: 6,
    title: "Сверху вниз",
    prompt: "high angle close-up shot from above of woman driving Cybertruck, bird's eye view of futuristic interior, holographic displays creating patterns on her face, tiffany blue lighting scheme"
  },
  {
    id: 7,
    title: "Снизу вверх",
    prompt: "low angle close-up shot from below of woman in Tesla Cybertruck, dramatic lighting from dashboard screens, cyberpunk atmosphere, mint green glow highlighting her jawline"
  },
  {
    id: 8,
    title: "Глаза в зеркале",
    prompt: "extreme close-up of eyes in Cybertruck rearview mirror, neon desert lights reflecting in pupils, mysterious expression, mint colored interior lighting, cyberpunk aesthetic, dramatic shadows"
  },
  {
    id: 9,
    title: "Через лобовое стекло",
    prompt: "close-up through Cybertruck windshield, woman's silhouette against starry desert sky, interior ambient lighting creating rim light, contemplative mood, cyberpunk night atmosphere"
  },
  {
    id: 10,
    title: "Через боковое окно левое",
    prompt: "close-up through left side window of Cybertruck, woman driving with focused expression, neon dashboard reflections on glass, Burning Man festival lights in background"
  },
  {
    id: 11,
    title: "Через боковое окно правое",
    prompt: "close-up through right side window of Tesla Cybertruck, woman's profile illuminated by holographic displays, tiffany blue interior glow, desert night scene"
  },
  {
    id: 12,
    title: "Руки на руле",
    prompt: "extreme close-up of hands on Tesla Cybertruck steering wheel, futuristic controls and buttons, holographic interface elements, mint green lighting, cyberpunk aesthetic"
  },
  {
    id: 13,
    title: "Касание экрана",
    prompt: "close-up of finger touching Cybertruck touchscreen, holographic interface responding to touch, woman's face partially visible in reflection, tiffany blue glow"
  },
  {
    id: 14,
    title: "Отражение в экране",
    prompt: "close-up of woman's face reflected in Cybertruck's large display screen, layered holographic interfaces, cyberpunk lighting, mint colored ambient glow"
  },
  {
    id: 15,
    title: "Диагональ слева",
    prompt: "diagonal close-up from left side of woman in Tesla Cybertruck, dynamic angle, futuristic interior design, neon lighting creating dramatic shadows, Burning Man atmosphere"
  },
  {
    id: 16,
    title: "Диагональ справа",
    prompt: "diagonal close-up from right side of woman driving Cybertruck, asymmetrical composition, holographic displays, tiffany blue interior lighting, cyberpunk mood"
  },
  {
    id: 17,
    title: "Макро глаз",
    prompt: "macro close-up of woman's eye inside Cybertruck, holographic reflections in iris, extreme detail, cyberpunk lighting, mint green and blue color palette"
  },
  {
    id: 18,
    title: "Макро губы",
    prompt: "macro close-up of woman's lips inside Tesla Cybertruck, tiffany blue lighting on skin, futuristic interior blurred in background, cyberpunk aesthetic"
  },
  {
    id: 19,
    title: "Силуэт в контровом",
    prompt: "silhouette close-up of woman in Cybertruck against bright desert sunrise, rim lighting, dramatic backlighting, Burning Man landscape, cyberpunk atmosphere"
  },
  {
    id: 20,
    title: "Вид сбоку динамический",
    prompt: "dynamic side view close-up of woman driving Tesla Cybertruck, motion blur effects, holographic speed lines, cyberpunk racing aesthetic, mint green lighting"
  },
  {
    id: 21,
    title: "Угол от двери",
    prompt: "close-up from car door angle of woman in Cybertruck interior, intimate framing, soft tiffany blue lighting, futuristic dashboard in background"
  },
  {
    id: 22,
    title: "Угол от потолка",
    prompt: "overhead close-up from ceiling angle of woman in Tesla Cybertruck, geometric framing, holographic displays creating patterns, cyberpunk lighting scheme"
  },
  {
    id: 23,
    title: "Угол от пола",
    prompt: "ground level close-up looking up at woman in Cybertruck, dramatic low angle, dashboard lights creating uplighting, mint colored interior glow"
  },
  {
    id: 24,
    title: "Отражение в хроме",
    prompt: "close-up of woman's face reflected in chrome surfaces of Cybertruck interior, distorted perspective, cyberpunk reflections, tiffany blue lighting"
  },
  {
    id: 25,
    title: "Сквозь стекло крыши",
    prompt: "close-up through glass roof of Tesla Cybertruck, woman looking up at stars, dreamy expression, interior lighting from below, Burning Man night sky"
  },
  {
    id: 26,
    title: "Деталь приборной панели",
    prompt: "extreme close-up of Cybertruck dashboard with woman's reflection, holographic instruments, futuristic controls, mint green and tiffany blue lighting"
  },
  {
    id: 27,
    title: "Угол через дверь",
    prompt: "close-up angle through open Cybertruck door, woman preparing to drive, anticipation in her expression, cyberpunk interior lighting, desert background"
  },
  {
    id: 28,
    title: "Портрет в движении",
    prompt: "close-up portrait of woman driving Tesla Cybertruck at speed, wind effects, motion blur in background, dynamic cyberpunk lighting, Burning Man race"
  },
  {
    id: 29,
    title: "Интимный крупный план",
    prompt: "intimate extreme close-up of woman's face in Cybertruck, soft focus, romantic lighting, tiffany blue glow on skin, peaceful expression"
  },
  {
    id: 30,
    title: "Технический угол",
    prompt: "technical close-up showing woman and Cybertruck systems, holographic HUD overlay, cyberpunk interface elements, mint green diagnostic lighting"
  },
  {
    id: 31,
    title: "Художественный портрет",
    prompt: "artistic close-up portrait of woman in Tesla Cybertruck, dramatic chiaroscuro lighting, cyberpunk renaissance style, tiffany blue and mint color palette"
  },
  {
    id: 32,
    title: "Кинематографический",
    prompt: "cinematic close-up of woman driving Cybertruck, film noir lighting, dramatic shadows, cyberpunk atmosphere, Burning Man festival backdrop"
  },
  {
    id: 33,
    title: "Эпический финал",
    prompt: "epic close-up finale of woman in Tesla Cybertruck, triumphant expression, all dashboard lights active, holographic celebration, cyberpunk victory scene, Burning Man climax"
  }
]

// Функция для генерации изображения через Replicate API
async function generateCybertruckFrame(prompt, referenceImageBase64, frameId) {
  try {
    console.log(`🎨 Генерирую кадр ${frameId}: ${prompt.substring(0, 60)}...`)
    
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
    console.error(`❌ Ошибка генерации кадра ${frameId}:`, error.message)
    return {
      success: false,
      error: error.message
    }
  }
}

// Основная функция генерации всех кадров
async function generate33CybertruckFrames() {
  console.log('🚗 Начинаем генерацию 33 кадров Cybertruck Interior...\n')
  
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
  const outputDir = path.join(process.cwd(), 'output', 'cybertruck-33-frames', `frames_${timestamp}`)
  await fs.mkdir(outputDir, { recursive: true })
  
  console.log(`📁 Создана директория: ${outputDir}\n`)
  
  // Генерируем каждый кадр
  const results = []
  let successCount = 0
  
  for (let i = 0; i < cybertruckPrompts.length; i++) {
    const promptData = cybertruckPrompts[i]
    console.log(`🎬 [${i + 1}/33] ${promptData.title}`)
    
    try {
      const result = await generateCybertruckFrame(
        promptData.prompt, 
        base64Photo, 
        promptData.id
      )
      
      if (result.success && result.image_url) {
        // Скачиваем изображение
        const response = await axios.get(result.image_url, {
          responseType: 'arraybuffer'
        })
        
        const imageBuffer = response.data
        
        const fileName = `frame_${promptData.id.toString().padStart(2, '0')}_${promptData.title.replace(/\s+/g, '_').toLowerCase()}.jpg`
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
        console.log(`✅ Кадр ${promptData.id} сохранен: ${fileName}`)
        
        // Задержка между запросами
        await new Promise(resolve => setTimeout(resolve, 2000))
        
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
  
  // Создаем отчет
  await createReport(results, outputDir, referencePhotoPath)
  
  // Выводим итоги
  console.log(`\n🎉 ГЕНЕРАЦИЯ ЗАВЕРШЕНА!`)
  console.log(`📊 Успешно: ${successCount}/${cybertruckPrompts.length} кадров`)
  console.log(`📁 Результаты: ${outputDir}`)
  console.log(`📄 Отчет: ${path.join(outputDir, 'generation_report.html')}`)
  
  return results
}

// Создание HTML отчета
async function createReport(results, outputDir, referencePhotoPath) {
  const successCount = results.filter(r => r.success).length
  
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🚗 Cybertruck Interior - 33 кадра</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%);
            color: #ffffff;
            margin: 0;
            padding: 20px;
            min-height: 100vh;
        }
        .container { max-width: 1600px; margin: 0 auto; }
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
        }
        .stats {
            text-align: center;
            margin: 20px 0;
            padding: 20px;
            background: rgba(10, 186, 181, 0.1);
            border-radius: 12px;
            border: 1px solid rgba(10, 186, 181, 0.3);
        }
        .gallery {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 20px;
            margin-top: 30px;
        }
        .frame-card {
            background: linear-gradient(135deg, rgba(26, 26, 46, 0.9), rgba(22, 33, 62, 0.9));
            border-radius: 12px;
            overflow: hidden;
            box-shadow: 0 6px 20px rgba(0,0,0,0.6);
            border: 1px solid rgba(10, 186, 181, 0.2);
        }
        .frame-image {
            width: 100%;
            height: 250px;
            object-fit: cover;
        }
        .frame-info {
            padding: 15px;
        }
        .frame-title {
            font-weight: bold;
            color: #0ABAB5;
            margin-bottom: 10px;
        }
        .error-card {
            background: linear-gradient(135deg, rgba(139, 69, 19, 0.3), rgba(220, 20, 60, 0.3));
            border-color: rgba(220, 20, 60, 0.5);
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🚗 CYBERTRUCK INTERIOR</h1>
            <div>33 крупных плана с разными углами камеры</div>
        </div>
        
        <div class="stats">
            <h3>📊 Результаты генерации</h3>
            <p><strong>Успешно сгенерировано:</strong> ${successCount} из ${results.length} кадров</p>
            <p><strong>Процент успеха:</strong> ${Math.round((successCount / results.length) * 100)}%</p>
            <p><strong>Модель:</strong> FLUX Kontext Pro</p>
            <p><strong>Формат:</strong> 720x1280 (9:16)</p>
        </div>
        
        <div class="gallery">
            ${results.map(result => {
              if (result.success) {
                const imageName = path.basename(result.local_path)
                return `
                    <div class="frame-card">
                        <img src="${imageName}" alt="Кадр ${result.id}" class="frame-image">
                        <div class="frame-info">
                            <div class="frame-title">#${result.id}: ${result.title}</div>
                            <div style="font-size: 0.9em; opacity: 0.8;">${result.prompt.substring(0, 100)}...</div>
                        </div>
                    </div>
                `
              } else {
                return `
                    <div class="frame-card error-card">
                        <div class="frame-info">
                            <div class="frame-title">#${result.id}: ${result.title}</div>
                            <div style="color: #ff6b6b;">❌ ${result.error}</div>
                        </div>
                    </div>
                `
              }
            }).join('')}
        </div>
    </div>
</body>
</html>`

  const reportPath = path.join(outputDir, 'generation_report.html')
  await fs.writeFile(reportPath, html)
  
  console.log(`📄 HTML отчет создан: ${reportPath}`)
}

// Запуск если файл вызван напрямую
if (require.main === module) {
  generate33CybertruckFrames()
    .then(results => {
      const successCount = results.filter(r => r.success).length
      console.log(`\n🎉 Генерация завершена!`)
      console.log(`🎬 Создано ${successCount} кадров с разными углами камеры`)
      process.exit(0)
    })
    .catch(error => {
      console.error('\n❌ Критическая ошибка:', error)
      process.exit(1)
    })
}

module.exports = { generate33CybertruckFrames }
